#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
COMPOSE_FILE="$PROJECT_DIR/docker-compose.demo.yml"

cd "$PROJECT_DIR"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker Desktop is not installed."
  echo "Install it first from https://www.docker.com/products/docker-desktop/"
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "Docker Desktop is not running."
  echo "Open Docker Desktop, wait until it says it is running, then try again."
  exit 1
fi

for port in 3000 18025; do
  if lsof -ti "tcp:$port" >/dev/null 2>&1; then
    echo "Port $port is already in use."
    echo "Close the process using port $port and run this script again."
    exit 1
  fi
done

echo "Starting PostgreSQL and Mailpit..."
docker compose -f "$COMPOSE_FILE" up -d postgres mailpit

echo "Waiting for PostgreSQL..."
until docker compose -f "$COMPOSE_FILE" exec -T postgres pg_isready -U postgres -d pedro_workflow >/dev/null 2>&1; do
  sleep 2
done

echo "Building application image..."
docker compose -f "$COMPOSE_FILE" build app worker

echo "Applying database migrations..."
docker compose -f "$COMPOSE_FILE" run --rm app npx prisma migrate deploy

echo "Seeding the database..."
docker compose -f "$COMPOSE_FILE" run --rm app npm run db:seed

echo "Starting application services..."
docker compose -f "$COMPOSE_FILE" up -d app worker scheduler nginx

echo "Waiting for the web app..."
until curl -fsS http://127.0.0.1:3000/api/health/ready >/dev/null 2>&1; do
  sleep 2
done

echo
echo "PEDro local demo is ready."
echo "Admin login: http://localhost:3000/admin/login"
echo "Email preview (Mailpit): http://localhost:18025"
echo "Default admin email: admin@example.com"
echo "Default admin password: ChangeMe123!"

if command -v open >/dev/null 2>&1; then
  open "http://localhost:3000/admin/login"
  open "http://localhost:18025"
fi
