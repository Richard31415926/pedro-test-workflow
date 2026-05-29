#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
COMPOSE_FILE="$PROJECT_DIR/docker-compose.demo.yml"

cd "$PROJECT_DIR"

docker compose -f "$COMPOSE_FILE" down

echo "PEDro local demo has been stopped."
