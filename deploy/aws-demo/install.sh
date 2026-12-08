#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

domain=${1:?Pass the PEDro demo domain}
image=${2:?Pass the PEDro demo image tag}
[[ "$domain" =~ ^pedro\.[a-z0-9.-]+$ && "$image" =~ ^pedro:[a-z0-9.-]+$ ]]

root=/opt/portfolio
app_dir="$root/apps/pedro"
route="$root/routes/pedro.caddy"
script_dir=$(cd "$(dirname "$0")" && pwd)
docker image inspect "$image" >/dev/null
install -d -m 0700 "$app_dir"
exec 9>"$root/apps/.deploy.lock"
flock -w 120 9

runtime="$app_dir/runtime.env"
if [[ ! -s "$runtime" ]]; then
  cat > "$runtime" <<EOF
PEDRO_DB_PASSWORD=$(openssl rand -hex 24)
PEDRO_SESSION_SECRET=$(openssl rand -hex 32)
PEDRO_JOB_SECRET=$(openssl rand -hex 32)
PEDRO_ADMIN_PASSWORD=$(openssl rand -hex 24)
EOF
fi

# shellcheck disable=SC1090
source "$runtime"
# shellcheck disable=SC1091
source "$root/secrets/platform.env"

docker exec -i -e PGPASSWORD="$POSTGRES_ADMIN_PASSWORD" portfolio-postgres \
  psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_ADMIN_USER" -d postgres \
  -v pedro_password="$PEDRO_DB_PASSWORD" <<'SQL'
SELECT format('CREATE ROLE pedro LOGIN PASSWORD %L', :'pedro_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pedro') \gexec
SELECT 'CREATE DATABASE pedro OWNER pedro'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'pedro') \gexec
REVOKE CONNECT ON DATABASE pedro FROM PUBLIC;
SQL

install -m 0600 "$script_dir/compose.yml" "$app_dir/compose.yml"
printf 'PEDRO_IMAGE=%s\nPEDRO_DOMAIN=%s\n' "$image" "$domain" > "$app_dir/release.env"
compose=(docker compose --env-file "$runtime" --env-file "$app_dir/release.env" -f "$app_dir/compose.yml")
"${compose[@]}" config --quiet
"${compose[@]}" up --no-build -d --wait --wait-timeout 180

route_tmp=$(mktemp "$root/routes/.pedro.XXXXXX")
route_previous=$(mktemp "$root/routes/.pedro-previous.XXXXXX")
trap 'rm -f -- "$route_tmp" "$route_previous"' EXIT
if [[ -e "$route" ]]; then
  cp "$route" "$route_previous"
fi
sed "s|{{DOMAIN}}|$domain|g" "$script_dir/route.caddy.template" > "$route_tmp"
chmod 0640 "$route_tmp"
mv -f -- "$route_tmp" "$route"
if ! docker exec portfolio-caddy caddy validate --config /etc/caddy/Caddyfile ||
   ! docker exec portfolio-caddy caddy reload --config /etc/caddy/Caddyfile; then
  if [[ -s "$route_previous" ]]; then
    mv -f -- "$route_previous" "$route"
  else
    rm -f -- "$route"
  fi
  exit 1
fi

"${compose[@]}" ps
printf 'PEDro deployment active at https://%s/admin/login\n' "$domain"
