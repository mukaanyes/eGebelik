#!/usr/bin/env bash
# One-time setup on the VPS (Debian 12+ or Ubuntu 22.04+). The server already runs other
# services, so by default this only installs what eGebelik needs and reports conflicts;
# firewall and SSH changes are opt-in. Apache keeps serving 80/443; see setup-apache.sh. Run as root:
#   bash infra/scripts/bootstrap-server.sh [--firewall] [--harden-ssh] "<deploy user's SSH public key>"
# Safe to re-run. See docs/runbooks/vps.md.
set -euo pipefail

DEPLOY_USER=deploy
BASE_DIR=/opt/egebelik
DO_FIREWALL=false
DO_SSH=false
DEPLOY_PUBKEY=""
for arg in "$@"; do
  case "$arg" in
    --firewall) DO_FIREWALL=true ;;
    --harden-ssh) DO_SSH=true ;;
    -*) echo "Unknown option: $arg" >&2; exit 1 ;;
    *) DEPLOY_PUBKEY="$arg" ;;
  esac
done

[[ $EUID -eq 0 ]] || { echo "Run as root." >&2; exit 1; }
[[ -n "$DEPLOY_PUBKEY" ]] || {
  echo "Usage: $0 [--firewall] [--harden-ssh] '<ssh public key for the deploy user>'" >&2
  exit 1
}

. /etc/os-release
major="${VERSION_ID%%.*}"
case "$ID" in
  debian) [[ "$major" -ge 12 ]] || { echo "Debian 12 or newer is required (found: $PRETTY_NAME)." >&2; exit 1; } ;;
  ubuntu) [[ "$major" -ge 22 ]] || { echo "Ubuntu 22.04 or newer is required (found: $PRETTY_NAME)." >&2; exit 1; } ;;
  *) echo "Unsupported OS: $PRETTY_NAME (Debian 12+ or Ubuntu 22.04+)." >&2; exit 1 ;;
esac

echo "==> Preflight"
# The host's Apache owns 80/443 and proxies to the apps on loopback ports
# (setup-apache.sh). Those ports and the Studio tunnel ports must be free or ours.
command -v apache2ctl >/dev/null || echo "    WARNING: apache2 not found; setup-apache.sh needs it." >&2
conflicts=0
for port in 3100 3101 8001 8002; do
  if ss -Hltnp "sport = :$port" | grep -q . && ! ss -Hltnp "sport = :$port" | grep -q docker-proxy; then
    echo "    Port $port is already used by another service:" >&2
    ss -Hltnp "sport = :$port" >&2
    conflicts=1
  fi
done
((conflicts == 0)) || { echo "    Free these ports or change them in generate-secrets.sh and infra/apache/. Nothing changed." >&2; exit 1; }

export DEBIAN_FRONTEND=noninteractive
apt-get update
# No full upgrade: this host runs other services; unattended-upgrades applies security fixes.
apt-get -y install ca-certificates curl gnupg fail2ban unattended-upgrades rsync openssl git
dpkg-reconfigure -f noninteractive unattended-upgrades

# Docker Engine + Compose plugin from Docker's apt repository, unless Docker is already there.
if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL "https://download.docker.com/linux/${ID}/gpg" -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/${ID} ${VERSION_CODENAME} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update
  apt-get -y install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
elif ! docker compose version >/dev/null 2>&1; then
  echo "Docker is installed but the Compose v2 plugin is missing (docker compose)." >&2
  echo "Install docker-compose-plugin for your Docker packages, then re-run." >&2
  exit 1
fi
systemctl enable --now docker

# Deploy user: runs docker compose, no password, SSH key only.
if ! id "$DEPLOY_USER" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" "$DEPLOY_USER"
fi
usermod -aG docker "$DEPLOY_USER"
install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh"
auth_keys="/home/$DEPLOY_USER/.ssh/authorized_keys"
touch "$auth_keys"
grep -qxF "$DEPLOY_PUBKEY" "$auth_keys" || echo "$DEPLOY_PUBKEY" >> "$auth_keys"
chown "$DEPLOY_USER:$DEPLOY_USER" "$auth_keys"
chmod 600 "$auth_keys"

if $DO_SSH; then
  # Keys only. Root may still log in with a key (prohibit-password) so the admin is not
  # locked out; refuse unless the admin already has a key.
  admin_user="${SUDO_USER:-root}"
  admin_home="$(getent passwd "$admin_user" | cut -d: -f6)"
  if [[ ! -s "$admin_home/.ssh/authorized_keys" ]]; then
    echo "WARNING: $admin_user has no key in $admin_home/.ssh/authorized_keys; SSH left unchanged." >&2
  else
    cat > /etc/ssh/sshd_config.d/10-egebelik.conf <<'SSHD'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
SSHD
    sshd -t && systemctl reload ssh
  fi
else
  echo "==> SSH left unchanged (pass --harden-ssh for key-only login)."
fi

if $DO_FIREWALL; then
  apt-get -y install ufw
  # Keep every port that is already listening publicly, so existing services keep working.
  # Docker-published ports bypass ufw anyway; the stack only publishes on 127.0.0.1.
  ufw default deny incoming
  ufw default allow outgoing
  for p in 22/tcp 80/tcp 443/tcp 443/udp; do ufw allow "$p"; done
  ss -Hltn | awk '{print $4}' | grep -vE '^(127\.|\[::1\])' | sed -E 's/.*:([0-9]+)$/\1/' | sort -un |
    while read -r p; do ufw allow "$p/tcp"; done
  ufw --force enable
  ufw status verbose
else
  echo "==> Firewall left unchanged (pass --firewall to enable ufw; existing listening ports stay open)."
fi

systemctl enable --now fail2ban

install -d -m 750 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$BASE_DIR" "$BASE_DIR/infra" "$BASE_DIR/data"
install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$BASE_DIR/env"

echo "Bootstrap done. Next: generate-secrets.sh per environment (as $DEPLOY_USER), then setup-apache.sh (as root)."
