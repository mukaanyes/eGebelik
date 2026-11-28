#!/usr/bin/env bash
# Creates /opt/egebelik/env/<env>.env with fresh Supabase secrets. Run once per
# environment on the server, as the deploy user, from the synced infra/ directory:
#   SMTP_HOST=... SMTP_PORT=... SMTP_USER=... SMTP_PASS=... SMTP_ADMIN_EMAIL=... \
#     bash infra/scripts/generate-secrets.sh production
# Refuses to overwrite an existing file: rotating keys logs every user out.
set -euo pipefail

ENV_NAME="${1:-}"
case "$ENV_NAME" in
  production) SITE_URL="https://egebelik.com"; APP_LOCAL_PORT=3100; STUDIO_LOCAL_PORT=8001 ;;
  staging) SITE_URL="https://staging.egebelik.com"; APP_LOCAL_PORT=3101; STUDIO_LOCAL_PORT=8002 ;;
  *) echo "Usage: $0 production|staging" >&2; exit 1 ;;
esac

INFRA_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BASE_DIR="${BASE_DIR:-/opt/egebelik}"
OUT="$BASE_DIR/env/$ENV_NAME.env"
[[ -e "$OUT" ]] && { echo "$OUT already exists; not overwriting." >&2; exit 1; }

: "${SMTP_HOST:?set SMTP_HOST (e.g. host.docker.internal for a mail server on this VPS)}"
: "${SMTP_PORT:?set SMTP_PORT}"
: "${SMTP_ADMIN_EMAIL:?set SMTP_ADMIN_EMAIL (the From address)}"
SMTP_USER="${SMTP_USER:-}"
SMTP_PASS="${SMTP_PASS:-}"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
umask 077
cp "$INFRA_DIR/supabase/.env.example" "$work/.env"
cp "$INFRA_DIR/supabase/utils/generate-keys.sh" "$INFRA_DIR/supabase/utils/add-new-auth-keys.sh" "$work/"
# add-new-auth-keys.sh also edits a docker-compose.yml next to it; give it a throwaway copy
# so the vendored file stays untouched. The app keeps using the legacy ANON_KEY for now.
cp "$INFRA_DIR/supabase/docker-compose.yml" "$work/"
(cd "$work" && sh generate-keys.sh --update-env >/dev/null && sh add-new-auth-keys.sh --update-env >/dev/null)

set_var() {
  local v="$2"
  # Compose interpolates $ in env files; single quotes keep such values literal.
  if [[ "$v" == *'$'* ]]; then
    [[ "$v" == *"'"* ]] && { echo "$1 must not contain both \$ and '." >&2; exit 1; }
    v="'$v'"
  fi
  set -- "$1" "$v"
  # awk + ENVIRON so values with any characters (e.g. SMTP passwords) are written literally.
  KEY="$1" VAL="$2" awk '
    BEGIN { k = ENVIRON["KEY"]; v = ENVIRON["VAL"]; done = 0 }
    index($0, k "=") == 1 { print k "=" v; done = 1; next }
    { print }
    END { if (!done) print k "=" v }
  ' "$work/.env" > "$work/.env.tmp"
  mv "$work/.env.tmp" "$work/.env"
}

set_var SITE_URL "$SITE_URL"
set_var ADDITIONAL_REDIRECT_URLS ""
# The Supabase API is internal only; GoTrue links are built from SITE_URL by our templates.
set_var API_EXTERNAL_URL "http://kong:8000/auth/v1"
set_var SUPABASE_PUBLIC_URL "http://localhost:$STUDIO_LOCAL_PORT"
set_var ENABLE_EMAIL_SIGNUP true
set_var ENABLE_EMAIL_AUTOCONFIRM false
set_var ENABLE_PHONE_SIGNUP false
set_var ENABLE_PHONE_AUTOCONFIRM false
set_var ENABLE_ANONYMOUS_USERS false
set_var DISABLE_SIGNUP false
set_var SMTP_HOST "$SMTP_HOST"
set_var SMTP_PORT "$SMTP_PORT"
set_var SMTP_USER "$SMTP_USER"
set_var SMTP_PASS "$SMTP_PASS"
set_var SMTP_ADMIN_EMAIL "$SMTP_ADMIN_EMAIL"
set_var SMTP_SENDER_NAME "eGebelik"
set_var DASHBOARD_USERNAME "egebelik"
# eGebelik stack (infra/stack/compose.yml)
set_var APP_IMAGE_TAG "latest"
set_var APP_LOCAL_PORT "$APP_LOCAL_PORT"
set_var DATA_DIR "$BASE_DIR/data/$ENV_NAME"
set_var STUDIO_LOCAL_PORT "$STUDIO_LOCAL_PORT"

mkdir -p "$BASE_DIR/data/$ENV_NAME"
install -m 600 "$work/.env" "$OUT"
echo "Wrote $OUT. Studio login: DASHBOARD_USERNAME / DASHBOARD_PASSWORD in that file."
