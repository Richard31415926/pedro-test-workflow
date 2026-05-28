#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BACKUP_DIR="${BACKUP_DIR:-$ROOT_DIR/storage/backups}"
SERVICE_NAME="${POSTGRES_SERVICE_NAME:-postgres}"
TIMESTAMP="$(date +"%Y%m%d-%H%M%S")"
OUTPUT_FILE="$BACKUP_DIR/pedro-workflow-$TIMESTAMP.sql.gz"

mkdir -p "$BACKUP_DIR"

cd "$ROOT_DIR"
docker compose -f docker-compose.prod.yml exec -T "$SERVICE_NAME" pg_dump -U postgres pedro_workflow | gzip > "$OUTPUT_FILE"

echo "Backup written to $OUTPUT_FILE"

