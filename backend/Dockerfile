# syntax=docker/dockerfile:1

# ==========================================
# Stage 1: Production dependencies
# ==========================================
FROM node:24-trixie-slim AS dependencies

WORKDIR /app

COPY package.json package-lock.json ./

RUN --mount=type=cache,target=/root/.npm \
    npm ci --omit=dev --no-audit --no-fund


# ==========================================
# Stage 2: Source validation
# ==========================================
FROM dependencies AS validation

COPY src ./src

RUN node --check src/server.js && \
    node --check src/config/database.js && \
    node --check src/routes/shipments.js


# ==========================================
# Stage 3: Distroless production runtime
# ==========================================
FROM gcr.io/distroless/nodejs24-debian13:nonroot

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

ARG APP_VERSION=development

ENV APP_VERSION=${APP_VERSION}

LABEL org.opencontainers.image.title="ShipFast Backend"
LABEL org.opencontainers.image.revision="${APP_VERSION}"

COPY --from=dependencies --chown=65532:65532 \
    /app/node_modules ./node_modules

COPY --from=validation --chown=65532:65532 \
    /app/src ./src

USER 65532:65532

EXPOSE 3000

HEALTHCHECK --interval=15s \
            --timeout=5s \
            --start-period=20s \
            --retries=3 \
    CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:3000/api/health',{signal:AbortSignal.timeout(4000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]

CMD ["src/server.js"]