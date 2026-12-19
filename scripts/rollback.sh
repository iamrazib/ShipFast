#!/usr/bin/env bash
set -euo pipefail

cd /opt/shipfast

if [[ ! -s releases/previous ]]; then
    echo "No previous release recorded"
    exit 1
fi

PREVIOUS=$(cat releases/previous)

echo "Restoring release: $PREVIOUS"

exec bash scripts/deploy.sh "$PREVIOUS"
