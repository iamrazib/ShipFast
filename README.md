
# ShipFast Logistics Platform

ShipFast is a containerized shipment management
application developed for the Module 10 DevOps assignment.

Developer# Sk. Razibul Islam

## Technology Stack

- Frontend: React and Vite
- Backend: Node.js and Express
- Database: PostgreSQL
- Web Server: Nginx
- Containerization: Docker
- Orchestration: Docker Compose
- CI/CD: GitHub Actions
- Container Registry: Docker Hub
- Deployment Target: AWS EC2

## Application Features

- Shipment creation and tracking
- Shipment status management
- Dashboard and shipment statistics
- Application health monitoring
- Commit-based version tracking

## Local Deployment

Provision the database password in
`secrets/db_password.txt` before starting the application.
Use a securely generated random password.

Run:

    docker compose up -d --build --wait

Open:

    http://localhost:8080

## Project Links

- GitHub: the public repository containing this README.
- [Backend Docker Hub tags](https://hub.docker.com/r/skrazibulislam/shipfast-backend/tags)
- [Frontend Docker Hub tags](https://hub.docker.com/r/skrazibulislam/shipfast-frontend/tags)
- [Production application](http://65.1.132.242/) | [Health](http://65.1.132.242/api/health) | [Version](http://65.1.132.242/api/version)

## Architecture

```mermaid
flowchart TD
    A[Push to main] --> B[GitHub Actions CI]
    B --> C[Build backend and frontend]
    C --> D[Docker Hub: full commit SHA tags]
    D --> E[CD job after CI success]
    E -->|Authenticated SSH| F[EC2 deploy script]
    F -->|Pull prebuilt images| D
    F --> G[Docker Compose update]
    G --> H{Health and version checks pass?}
    H -->|Yes| I[Record release and verify public API]
    H -->|No| J[Restore previous working images]
    J --> K[Report failed deployment]
    subgraph EC2[Production runtime]
        L[Host Nginx port 80] --> M[Frontend Nginx loopback 8080]
        M --> N[Express backend port 3000]
        N --> O[PostgreSQL internal network]
        O --> P[(Persistent volume)]
    end
    G --> M
    Q[Browser] --> L
```

## Task 1: Containerization 

Multi-stage Dockerfiles separate build tools and development dependencies from runtime artifacts. The backend uses production dependencies and a distroless Node.js 24 Debian 13 non-root runtime. The frontend copies compiled Vite assets into a lightweight unprivileged Nginx runtime. Secrets are supplied at runtime rather than embedded in images. Dependency manifests are copied before application code to maximize layer reuse.

| Image | Single-stage disk usage | Optimized disk usage | Reduction |
|---|---:|---:|---:|
| Backend | 1.66 GB | 251 MB | 84.88% |
| Frontend | 1.96 GB | 91.4 MB | 95.34% |
| Combined | 3.62 GB | 342.4 MB | 90.54% |

These are local Docker-reported disk usage measurements, using decimal units. Registry transfer sizes and EC2 measurements may differ. PostgreSQL uses the third-party `postgres:17-alpine` image.

### Question 1.1: Why use multi-stage Docker builds?

A single-stage Dockerfile may run the application successfully, but it introduces unnecessary dependencies, larger images and additional security risks. In ShipFast, the conventional backend image reported 1.66 GB of disk usage, whereas the optimized multi-stage image reported only 251 MB, representing an approximately 84.88% reduction.

Similarly, the frontend image was reduced from 1.96 GB to 91.4 MB, achieving approximately 95.34% reduction. The combined reported image sizes decreased from 3.62 GB to 342.4 MB.

These improvements were achieved by using a minimal distroless backend runtime, installing only production dependencies for the backend and transferring only compiled frontend assets into an unprivileged Nginx runtime. Both optimized images use non-root users. Dependency-layer caching also reduced the measured backend rebuild time from 8.81 seconds to 8.02 seconds, an improvement of 9.04%.

Therefore, multi-stage builds provide measurable advantages in image size, deployment efficiency, dependency isolation and runtime security.

## Task 2: Docker Compose 

Docker Compose manages all three services. Production uses `docker-compose.prod.yml` with prebuilt registry images. The frontend is bound to `127.0.0.1:8080` behind host Nginx. The backend and database have no published host ports. PostgreSQL is isolated on the internal data network and uses a named volume and runtime password secret. Production PostgreSQL is configured with user `70:70`. All three services have health checks; the backend waits for database readiness and the frontend waits for backend health.

### Question 2.1: What happens when `docker compose down -v` is executed?

| Operation | Shipment records |
|---|---:|
| Initial data | 5 |
| After compose down and up | 5 |
| After compose down -v and up | 0 |

The ShipFast database initially contained five sample shipment records. After executing `docker compose down`, the PostgreSQL named volume, `shipfast_postgres_data`, remained available. Restarting the application preserved all five shipment records, demonstrating successful database persistence.

However, executing `docker compose down -v` removed the containers, networks and persistent database volume. When the stack was restarted, Docker created a new volume, PostgreSQL initialized an empty database, and the backend recreated the shipments table. A subsequent SQL query confirmed that the number of shipment records had decreased from five to zero.

In production, this operation could cause permanent loss of customer information and business transactions. Production database volumes must therefore be protected through automated backups, access controls, recovery testing and controlled deployment procedures. Routine application deployments should replace application containers without deleting persistent database volumes.

## Task 3: Continuous Integration 

The `.github/workflows/ci-cd.yml` workflow runs on pushes to `main` and supports manual dispatch. Docker Buildx builds both images for `linux/amd64` and publishes them to Docker Hub with full Git commit SHA tags. The `APP_VERSION` build argument exposes the deployed version through the API. Registry and SSH credentials are supplied through GitHub Actions secrets; SSH host verification is enabled and temporary runner credentials are removed after deployment.

### Question 3.1: Which Git commit is running in production?

ShipFast uses full Git commit SHA tags rather than relying on `latest`. Each backend and frontend image can therefore be traced to the source revision that produced it. Run:

```bash
curl -fsS http://65.1.132.242/api/version
```

The final recovery workflow on 19 December 2026 verified commit `714620253b5967737a34cc4037bec6cc63297160` through its public health/version checks. The same SHA identifies the registry images and GitHub commit. The deployment history and running container tags provide additional verification. This single request can identify the version within seconds under normal network conditions; no separate 30-second timing trial was recorded. Later deployments will change the returned SHA.

### Question 3.2: CI pipeline performance optimization

The initial CI pipeline required 61 seconds to build and publish the ShipFast application images. To improve performance, GitHub Actions build caching was introduced using Docker Buildx with separate cache scopes for the backend and frontend.

| Measurement | Duration |
|---|---:|
| Initial CI run | 61 s |
| Optimized CI run | 50 s |
| Time saved | 11 s |
| Improvement | 18.03% |

The optimized pipeline completed in 50 seconds, saving 11 seconds and reducing execution time by 18.03%. This improvement was achieved by reusing unchanged Docker build layers, particularly dependency installation layers.

The optimization reduces unnecessary processing, accelerates software delivery and improves CI pipeline efficiency without compromising the application's runtime security.

## Task 4: Continuous Deployment 

The CD job runs only after CI succeeds. It connects to EC2 through authenticated SSH and invokes `/opt/shipfast/scripts/deploy.sh` with the commit SHA. The script pulls both prebuilt images before changing the active tag, updates the application containers using Docker Compose, waits for health checks and verifies application health and version. No application image is built on EC2. PostgreSQL is retained during application updates.

Successful releases are tracked in `releases/current`, `releases/previous` and `releases/deployment.log`. If image pulling fails, the existing deployment remains unchanged. If startup or deployment verification fails after the update begins, the script attempts to restore the previous release and returns a non-zero exit code. The workflow additionally verifies the public application endpoint.

### Question 4.1: Deliberate backend failure and rollback

To evaluate the reliability of the continuous deployment pipeline, an intentional startup exception was introduced into the backend's `server.js` after database initialization and before the Express server began listening:

```javascript
throw new Error("Intentional startup failure for rollback test");
```

The deliberately broken commit was `76edb76cc6eab1cda577119eb4f28789790827b9`. GitHub Actions successfully built and published the backend and frontend Docker images to Docker Hub. However, during production deployment, the backend became unhealthy, preventing the frontend from starting because its backend dependency was unhealthy.

The deployment script detected the failure and automatically initiated a rollback to the previous working commit, `0d837ea3cd65dbf24cb846b2279fc6f51512e286`. Both application containers were recreated using the previously published images and subsequently passed their health checks.

The pipeline terminated with exit code 1, visibly reporting the failed deployment despite successful recovery. Production was not left broken, although temporary downtime during container replacement was possible and was not measured.

The rollback required neither rebuilding images on EC2 nor manually modifying production application code. The existing Docker Hub images, commit-based tagging strategy and automated deployment script provided the necessary recovery mechanism.

The intentional change was then reverted and pushed to `main`. Both CI and CD completed successfully, deploying corrected commit `714620253b5967737a34cc4037bec6cc63297160`. The recovery screenshot records a 24-second CD job, a 19-second deployment step and successful public verification. The public health response reported `healthy`, database `connected` and the expected SHA.

| Experiment | Observed result |
|---|---|
| Broken backend image build and pull | Successful |
| Backend startup and health check | Failed as intended |
| Automatic rollback | Previous release restored; application containers healthy |
| Failed workflow exit code | 1 |
| Revert and redeploy | Both CI and CD passed; public health verified |

#### Additional recovery tests

Manual rollback was tested from `d797b300d13de0ef182a09f5a84cf4278d42544a` to `33f9012db02b2a7e87c92e90af97763d7a4cf5b3`, followed by restoration of the newer release. All three containers were healthy and all five production shipment records were preserved in that test.

An invalid-image deployment using a 40-character all-zero SHA failed during image pulling with exit code 1. The existing production version remained unchanged and healthy. This demonstrates pre-deployment protection, distinct from automatic rollback after an unhealthy deployment.

For authorized manual recovery, the existing rollback script can restore the recorded previous release without rebuilding images:

```bash
cd /opt/shipfast
sudo bash scripts/rollback.sh
curl -fsS http://127.0.0.1/api/health
curl -fsS http://127.0.0.1/api/version
```

Normal deployment and automatic rollback require no interactive server intervention.

### Question 4.2: Why is “build once, deploy the same image everywhere” safer?

Building once ensures that the same application artifact and dependencies are used throughout deployment.  
ShipFast builds its frontend and backend images through GitHub Actions and publishes them to Docker Hub using commit-specific tags.  
AWS EC2 pulls these prebuilt images rather than compiling source code on the production server.  
This reduces environmental inconsistencies, unnecessary build dependencies and production configuration errors.  
It also enables reliable rollback by redeploying a previously verified image version.

## Task 5: Reflection — VM vs Container 

**To:** Chief Technology Officer, ShipFast  
**Subject:** Evaluation of container-based production deployment

### Deployment performance and resource utilization

| Metric | Traditional VM | Docker |
|---|---:|---:|
| Average deployment time | 9.93 s | 12.28 s |
| Host memory usage | 494 MiB | 587 MiB |
| Combined container memory | Not applicable | 53.15 MiB |

Three warm-cache Docker deployment trials recorded 12.30, 12.26 and 12.27 seconds. Docker deployment was approximately 23.67% slower under the measured conditions. However, the Docker benchmark included automated container health verification and excluded image downloading. Therefore, the measurements are not strictly equivalent. The later 24-second CD job is a separate observation, not a replacement for the benchmark.

The Docker environment consumed 93 MiB more host memory, representing an increase of 18.83%. Individual container memory consumption was 3.508 MiB for the frontend, 20.90 MiB for the backend and 28.74 MiB for PostgreSQL. All three containers reported 0.00% CPU utilization during the idle measurement; this does not establish performance under load. Despite the additional resource consumption, containerization provides reproducible deployment environments, isolated services, automated health checks and commit-based release management.

### Remaining risks

The production architecture relies on a single EC2 instance, creating a single point of failure. Docker Hub outages, insufficient disk space, compromised deployment credentials and database corruption could interrupt operations. Health checks may miss logical application errors. Container replacement can introduce temporary downtime, while application rollback may not reverse incompatible database schema changes. Temporary broad SSH access used for GitHub-hosted runner testing is unsuitable as a permanent configuration. Public HTTP should be upgraded to HTTPS for real production traffic.

### Recommended improvement

With one additional week, I would implement centralized monitoring using Prometheus and Grafana. Monitoring application availability, response times, container resource consumption and deployment failures would improve incident detection and support proactive operational decisions.

Overall, containerization offers stronger deployment consistency, maintainability and demonstrated recovery capabilities, although measured deployment time and host memory consumption were higher than the traditional VM approach.

## Submission Evidence

The following index identifies the screenshots to retain for submission. Filenames are suggested labels from the implementation process; verify the actual files in `evidence/screenshots/` before submission.

| Evidence | Screenshot or record |
|---|---|
| Successful CI/CD workflow | `28-ci-cd-pipeline-success.png` or final recovery workflow |
| Docker Hub commit-based tags | Backend and frontend registry tag screenshots |
| Application running via EC2 public IP | Browser screenshot |
| EC2 running containers | Docker ps or Compose status screenshot |
| Image sizes | Docker images screenshots before and after optimization |
| Manual rollback | `29-production-rollback-success.png` |
| Latest release restored | `30-latest-release-restored.png` |
| Database persistence | `31-database-persistence.png` |
| Failed image pull protection | `32-failed-deployment-protection.png` |
| Deliberate startup error | `33-intentional-backend-failure.png` |
| Failed CI/CD workflow | `34-failed-ci-cd-pipeline.png` |
| Automatic rollback logs | `35-automatic-rollback-success.png` |
| Recovery health verification | `36-production-health-after-failure.png` |
| Successful corrected deployment | `37-recovery-pipeline-success.png` |
| VM and Docker benchmarks | Terminal outputs and measurement screenshots |

