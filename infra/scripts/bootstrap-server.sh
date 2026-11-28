#!/usr/bin/env bash
# One-time hardening and Docker setup for a fresh Ubuntu VPS. Run as root:
#   sudo bash infra/scripts/bootstrap-server.sh "<deploy user's SSH public key>"
# Safe to re-run. See docs/runbooks/vps.md.
set -euo pipefail

DEPLOY_USER=deploy
BASE_DIR=/opt/egebelik
DEPLOY_PUBKEY="${1:-}"

[[ $EUID -eq 0 ]] || { echo "Run as root." >&2; exit 1; }
[[ -n "$DEPLOY_PUBKEY" ]] || { echo "Usage: $0 '<ssh public key for the deploy user>'" >&2; exit 1; }

. /etc/os-release
major="${VERSION_ID%%.*}"
if [[ "$ID" != "ubuntu" || "$major" -lt 22 ]]; then
  echo "Ubuntu 22.04 or newer is required (found: $PRETTY_NAME)." >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get -y upgrade
apt-get -y install ca-certificates curl gnupg ufw fail2ban unattended-upgrades rsync openssl git
dpkg-reconfigure -f noninteractive unattended-upgrades

# Docker Engine + Compose plugin from Docker's apt repository.
if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update
  apt-get -y install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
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

# SSH: keys only. Root may still log in with a key (prohibit-password) so the admin
# is not locked out; refuse to change anything unless the admin already has a key.
admin_user="${SUDO_USER:-root}"
admin_home="$(getent passwd "$admin_user" | cut -d: -f6)"
if [[ ! -s "$admin_home/.ssh/authorized_keys" ]]; then
  echo "WARNING: $admin_user has no SSH key in $admin_home/.ssh/authorized_keys;" >&2
  echo "         password login stays enabled. Add your key and re-run." >&2
else
  cat > /etc/ssh/sshd_config.d/10-egebelik.conf <<'SSHD'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
SSHD
  sshd -t && systemctl reload ssh
fi

# Firewall: SSH and HTTP(S) only. Note: Docker-published ports bypass ufw, which is
# why the stack publishes nothing except Caddy (80/443) and 127.0.0.1-bound Studio ports.
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

systemctl enable --now fail2ban

docker network inspect edge >/dev/null 2>&1 || docker network create edge

install -d -m 750 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$BASE_DIR" "$BASE_DIR/infra" "$BASE_DIR/data"
install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$BASE_DIR/env"

echo "Bootstrap done. Next: infra/scripts/generate-secrets.sh for each environment (as $DEPLOY_USER)."
