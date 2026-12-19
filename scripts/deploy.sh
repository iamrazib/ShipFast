#!/usr/bin/env bash
set -Eeuo pipefail

cd /opt/shipfast

NEW_TAG="${1:?Usage: deploy.sh IMAGE_TAG}"

if [[ ! "$NEW_TAG" =~ ^[a-f0-9]{40}$ ]]; then
    echo "Invalid Git commit SHA"
    exit 1
fi

exec 9>.deploy.lock
flock -n 9 || {
    echo "Another deployment is running"
    exit 1
}

COMPOSE=(docker compose -f docker-compose.prod.yml)

OLD_TAG=$(sed -n 's/^IMAGE_TAG=//p' .env)

if [[ ! "$OLD_TAG" =~ ^[a-f0-9]{40}$ ]]; then
    echo "Invalid existing image tag"
    exit 1
fi

set_tag() {
    sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$1/" .env
}

verify() {
    curl -fsS --max-time 10 \
        http://127.0.0.1/api/health >/dev/null &&
    curl -fsS --max-time 10 \
        http://127.0.0.1/api/version |
        grep -Fq "$1"
}

rollback() {
    echo "Rolling back to $OLD_TAG"

    set_tag "$OLD_TAG"

    "${COMPOSE[@]}" up -d --no-deps \
        --wait --wait-timeout 120 backend frontend

    verify "$OLD_TAG"

    echo "Rollback successful"
}

echo "Current version: $OLD_TAG"
echo "Target version:  $NEW_TAG"

echo "Pulling production images"

if ! IMAGE_TAG="$NEW_TAG" \
    "${COMPOSE[@]}" pull backend frontend; then
    echo "Image pull failed. Existing deployment unchanged."
    exit 1
fi

set_tag "$NEW_TAG"

if "${COMPOSE[@]}" up -d --no-deps \
    --wait --wait-timeout 120 backend frontend &&
    verify "$NEW_TAG"; then

    mkdir -p releases

    echo "$OLD_TAG" > releases/previous
    echo "$NEW_TAG" > releases/current

    printf '%s %s -> %s SUCCESS\n' \
        "$(date -Is)" "$OLD_TAG" "$NEW_TAG" \
        >> releases/deployment.log

    echo "Deployment successful: $NEW_TAG"

else
    echo "Deployment verification failed"

    if rollback; then
        echo "Previous version restored"
    else
        echo "CRITICAL: Rollback failed"
    fi

    exit 1
fi
