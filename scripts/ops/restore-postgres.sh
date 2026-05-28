#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 /absolute/or/relative/path/to/backup.sql.gz"
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BACKUP_FILE="$1"
SERVICE_NAME="${POSTGRES_SERVICE_NAME:-postgres}"

if [[ ! -f "$BACKUP_FILE" ]]; then
  echo "Backup file not found: $BACKUP_FILE"
  exit 1
fi

cd "$ROOT_DIR"
gunzip -c "$BACKUP_FILE" | docker compose -f docker-compose.prod.yml exec -T "$SERVICE_NAME" psql -U postgres -d pedro_workflow

echo "Restore completed from $BACKUP_FILE"

