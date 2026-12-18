
# ShipFast Logistics Platform

ShipFast is a containerized shipment management
application developed for the Module 10 DevOps assignment.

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

## Architecture

```mermaid
flowchart TD
    A[Developer] --> B[GitHub Repository]
    B --> C[GitHub Actions CI]
    C --> D[Build Backend Image]
    C --> E[Build Frontend Image]
    D --> F[Docker Hub]
    E --> F
    F --> G[AWS EC2]
    G --> H[Nginx Frontend]
    H --> I[Express Backend]
    I --> J[PostgreSQL]
    J --> K[(Persistent Volume)]
```

## Task 1: Containerization

Multi-stage Dockerfiles separate development and build
dependencies from the production runtime.

The application containers run as non-root users.

## Task 2: Docker Compose

All three application services are managed through
Docker Compose.

### Database Persistence Test

| Operation | Shipment Records |
|---|---:|
| Initial data | 5 |
| After compose down and up | 5 |
| After compose down -v and up | 0 |

The named database volume retained records during a
normal restart. Removing the volume permanently deleted
the sample data.

## Task 3: Continuous Integration

GitHub Actions builds and publishes the backend and
frontend Docker images using full Git commit SHA tags.

## Task 4: Continuous Deployment

Implementation in progress.

## Task 5: Reflection

Measurements and evaluation in progress.
