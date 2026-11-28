#!/usr/bin/env bash
# Adds an eGebelik vhost to the host's existing Apache and gets its Let's Encrypt
# certificate. Other sites are not touched; a failed config test rolls back. Run as root:
#   bash infra/scripts/setup-apache.sh production you@example.com
#   bash infra/scripts/setup-apache.sh staging you@example.com   # asks for the staging password once
set -euo pipefail

ENV_NAME="${1:-}"
ACME_EMAIL="${2:-}"
case "$ENV_NAME" in
  production) DOMAINS=(egebelik.com www.egebelik.com) ;;
  staging) DOMAINS=(staging.egebelik.com) ;;
  *) echo "Usage: $0 production|staging <letsencrypt-email>" >&2; exit 1 ;;
esac
[[ -n "$ACME_EMAIL" ]] || { echo "Usage: $0 $ENV_NAME <letsencrypt-email>" >&2; exit 1; }
[[ $EUID -eq 0 ]] || { echo "Run as root." >&2; exit 1; }
command -v apache2ctl >/dev/null || { echo "apache2 not found." >&2; exit 1; }

INFRA_DIR="$(cd "$(dirname "$0")/.." && pwd)"
SITE="egebelik-$ENV_NAME"
TARGET="/etc/apache2/sites-available/$SITE.conf"
WEBROOT=/var/www/egebelik-acme
PRIMARY="${DOMAINS[0]}"

export DEBIAN_FRONTEND=noninteractive
apt-get -y install certbot apache2-utils
# Usually already on for an Apache serving HTTPS; a2enmod is a no-op then.
a2enmod -q proxy proxy_http headers rewrite ssl >/dev/null
install -d "$WEBROOT/.well-known/acme-challenge"

if [[ "$ENV_NAME" == staging && ! -s /etc/apache2/egebelik-staging.htpasswd ]]; then
  read -r -p "Staging username: " staging_user
  htpasswd -B -c /etc/apache2/egebelik-staging.htpasswd "$staging_user"
  chown root:www-data /etc/apache2/egebelik-staging.htpasswd
  chmod 640 /etc/apache2/egebelik-staging.htpasswd
fi

backup=""
[[ -f "$TARGET" ]] && { backup="$(mktemp)"; cp "$TARGET" "$backup"; }

apply_or_rollback() {
  if apache2ctl configtest; then
    systemctl reload apache2
  else
    echo "Apache config test failed; restoring the previous state." >&2
    if [[ -n "$backup" ]]; then cp "$backup" "$TARGET"; else a2dissite -q "$SITE" || true; rm -f "$TARGET"; fi
    apache2ctl configtest && systemctl reload apache2
    exit 1
  fi
}

cert="/etc/letsencrypt/live/$PRIMARY/fullchain.pem"
if [[ ! -f "$cert" ]]; then
  echo "==> Phase 1: HTTP-only vhost for the ACME challenge"
  # The :80 block of the full vhost, so the 443 block cannot fail on a missing certificate.
  awk '/^<VirtualHost \*:80>/,/^<\/VirtualHost>/' "$INFRA_DIR/apache/$SITE.conf" > "$TARGET"
  a2ensite -q "$SITE"
  apply_or_rollback

  domain_args=()
  for d in "${DOMAINS[@]}"; do domain_args+=(-d "$d"); done
  certbot certonly --webroot -w "$WEBROOT" "${domain_args[@]}" \
    --email "$ACME_EMAIL" --agree-tos --non-interactive --cert-name "$PRIMARY" \
    --deploy-hook "systemctl reload apache2"
fi

echo "==> Phase 2: full vhost"
cp "$INFRA_DIR/apache/$SITE.conf" "$TARGET"
a2ensite -q "$SITE"
apply_or_rollback
echo "Done: https://$PRIMARY now proxies to the $ENV_NAME app. Certificates renew via certbot's timer."
