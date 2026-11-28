#!/usr/bin/env bash
# Deploys one environment on the VPS: pulls images, applies pending SQL migrations
# shipped inside the app image, then (re)starts the stack and waits for the app.
#   bash infra/scripts/deploy.sh staging sha-abc1234
#   bash infra/scripts/deploy.sh production sha-abc1234
# Run from the environment's own synced copy (/opt/egebelik/infra/<env>), so a staging
# deploy never changes the files production runs from.
# Rollback = run again with the previous tag (printed at the end). Migrations are
# expand-only (CLAUDE.md §6), so an older app image runs against the newer schema.
set -euo pipefail

ENV_NAME="${1:-}"
TAG="${2:-}"
[[ "$ENV_NAME" =~ ^(production|staging)$ && -n "$TAG" ]] || {
  echo "Usage: $0 production|staging <image-tag>" >&2
  exit 1
}

INFRA_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BASE_DIR="${BASE_DIR:-/opt/egebelik}"
ENV_FILE="$BASE_DIR/env/$ENV_NAME.env"
IMAGE="ghcr.io/mukaanyes/egebelik:$TAG"
[[ -f "$ENV_FILE" ]] || { echo "$ENV_FILE missing; run generate-secrets.sh first." >&2; exit 1; }

# One deploy per environment at a time.
exec 9>"$BASE_DIR/env/.$ENV_NAME.lock"
flock -n 9 || { echo "Another $ENV_NAME deploy is running." >&2; exit 1; }

env_get() {
  local line
  line="$(grep -m1 "^$1=" "$ENV_FILE" || true)"
  line="${line#*=}"
  line="${line#\'}"
  printf '%s' "${line%\'}"
}

env_set() {
  KEY="$1" VAL="$2" awk '
    BEGIN { k = ENVIRON["KEY"]; v = ENVIRON["VAL"]; done = 0 }
    index($0, k "=") == 1 { print k "=" v; done = 1; next }
    { print }
    END { if (!done) print k "=" v }
  ' "$ENV_FILE" > "$ENV_FILE.tmp"
  chmod 600 "$ENV_FILE.tmp"
  mv "$ENV_FILE.tmp" "$ENV_FILE"
}

PREVIOUS_TAG="$(env_get APP_IMAGE_TAG)"
# Shell env overrides --env-file; the file is only updated once the deploy succeeded.
export APP_IMAGE_TAG="$TAG"

compose() {
  docker compose -p "egebelik-$ENV_NAME" --env-file "$ENV_FILE" \
    -f "$INFRA_DIR/supabase/docker-compose.yml" -f "$INFRA_DIR/stack/compose.yml" "$@"
}

PGPASSWORD_VALUE="$(env_get POSTGRES_PASSWORD)"
psql_db() {
  # $1 = role. TCP inside the container so password auth applies like the CLI's.
  local role="$1"
  shift
  compose exec -T -e PGPASSWORD="$PGPASSWORD_VALUE" -e PGOPTIONS="-c client_min_messages=warning" db \
    psql -h 127.0.0.1 -U "$role" -d postgres -v ON_ERROR_STOP=1 -X -q "$@"
}

echo "==> Pulling images ($IMAGE)"
compose pull --quiet

echo "==> Starting database"
compose up -d --wait db

echo "==> Checking migrations"
mig_dir="$(mktemp -d)"
trap 'rm -rf "$mig_dir"' EXIT
cid="$(docker create "$IMAGE")"
docker cp "$cid:/app/supabase/migrations/." "$mig_dir/"
docker rm "$cid" >/dev/null

# Same table the Supabase CLI uses, so `supabase migration list` stays meaningful.
psql_db postgres <<'SQL'
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text primary key,
  statements text[],
  name text
);
SQL
applied="$(psql_db postgres -At -c 'select version from supabase_migrations.schema_migrations')"

pending=()
for f in "$mig_dir"/*.sql; do
  [[ -e "$f" ]] || continue
  base="$(basename "$f" .sql)"
  version="${base%%_*}"
  grep -qxF "$version" <<<"$applied" || pending+=("$f")
done

if ((${#pending[@]} == 0)); then
  echo "    No pending migrations."
else
  if [[ "$ENV_NAME" == "production" ]]; then
    # Not a backup strategy (backups are deferred): a safety net for this one migration run.
    dump_dir="$BASE_DIR/data/$ENV_NAME/pre-migration-dumps"
    mkdir -p "$dump_dir"
    dump="$dump_dir/$(date -u +%Y%m%dT%H%M%SZ)-$TAG.dump"
    echo "==> Dumping database to $dump"
    compose exec -T -e PGPASSWORD="$PGPASSWORD_VALUE" db \
      pg_dump -h 127.0.0.1 -U supabase_admin -d postgres -Fc >"$dump"
    chmod 600 "$dump"
    ls -1t "$dump_dir"/*.dump | tail -n +6 | xargs -r rm --
  fi
  for f in "${pending[@]}"; do
    base="$(basename "$f" .sql)"
    version="${base%%_*}"
    name="${base#*_}"
    echo "==> Applying $base"
    # File and bookkeeping row commit together or not at all.
    {
      cat "$f"
      printf "\ninsert into supabase_migrations.schema_migrations (version, name) values ('%s', '%s');\n" "$version" "$name"
    } | psql_db postgres --single-transaction
  done
fi

echo "==> Starting stack"
compose up -d --remove-orphans --wait --wait-timeout 180

# Persisted so a plain `docker compose up` (e.g. after a reboot) keeps this release.
env_set APP_IMAGE_TAG "$TAG"

echo "==> Deployed $ENV_NAME at $TAG (previous: ${PREVIOUS_TAG:-none})"
echo "    Rollback: bash $0 $ENV_NAME ${PREVIOUS_TAG:-<tag>}"
docker image prune -f --filter "until=168h" >/dev/null || true
