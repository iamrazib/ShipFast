# syntax=docker/dockerfile:1

# ==========================================
# Stage 1: Build the React application
# ==========================================
FROM node:24-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./

RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund

COPY . .

ARG APP_VERSION=development

ENV VITE_APP_VERSION=${APP_VERSION}

RUN npm run lint && npm run build


# ==========================================
# Stage 2: Production web server
# ==========================================
FROM nginx/nginx-unprivileged:alpine AS runtime

ARG APP_VERSION=development

LABEL org.opencontainers.image.title="ShipFast Frontend"
LABEL org.opencontainers.image.revision="${APP_VERSION}"

COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=builder /app/dist/ /usr/share/nginx/html/

USER 101

EXPOSE 8080

HEALTHCHECK --interval=15s \
            --timeout=5s \
            --start-period=10s \
            --retries=3 \
    CMD wget -q -O /dev/null \
        http://127.0.0.1:8080/health || exit 1

CMD ["nginx", "-g", "daemon off;"]