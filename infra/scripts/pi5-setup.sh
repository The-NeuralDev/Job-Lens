#!/usr/bin/env bash
set -euo pipefail

# JobLens Raspberry Pi 5 (Ubuntu Server ARM64) Bootstrap Script
# Run on the Pi 5 as a user with sudo privileges:
#   chmod +x infra/scripts/pi5-setup.sh
#   sudo ./infra/scripts/pi5-setup.sh

if [[ $EUID -ne 0 ]]; then
  echo "Please run as root (sudo ./infra/scripts/pi5-setup.sh)"
  exit 1
fi

TARGET_USER="${SUDO_USER:-ubuntu}"

echo "=== [1/6] Updating Ubuntu Server & enabling automatic security patches ==="
apt-get update && apt-get upgrade -y
apt-get install -y \
  ca-certificates \
  curl \
  gnupg \
  lsb-release \
  ufw \
  fail2ban \
  unattended-upgrades \
  htop \
  i2c-tools \
  smartmontools

dpkg-reconfigure -f noninteractive unattended-upgrades

echo "=== [2/6] Installing Docker Engine & Compose v2 (ARM64) ==="
if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
    $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
usermod -aG docker "${TARGET_USER}"

echo "=== [3/6] Installing Cockpit (Open-Source Server Console on :9090) ==="
apt-get install -y cockpit cockpit-storaged
systemctl enable --now cockpit.socket

echo "=== [4/6] Hardening Firewall (UFW) & Fail2ban ==="
ufw default deny incoming
ufw default allow outgoing
# Allow SSH and Cockpit ONLY from local LAN (192.168.0.0/16 & 10.0.0.0/8)
ufw allow from 192.168.0.0/16 to any port 22 proto tcp
ufw allow from 10.0.0.0/8 to any port 22 proto tcp
ufw allow from 192.168.0.0/16 to any port 9090 proto tcp
ufw allow from 10.0.0.0/8 to any port 9090 proto tcp
ufw --force enable

systemctl enable --now fail2ban

echo "=== [5/6] Preparing Bucket Directories (/mnt/bucket) ==="
mkdir -p /mnt/bucket/uploads /mnt/bucket/backups
chown -R "${TARGET_USER}:${TARGET_USER}" /mnt/bucket

echo "=== [6/6] Enabling Weekly Docker Image Prune Cron ==="
cat <<'EOF' > /etc/cron.weekly/docker-prune
#!/bin/sh
docker image prune -f >/dev/null 2>&1
EOF
chmod +x /etc/cron.weekly/docker-prune

echo ""
echo "Pi 5 base setup complete!"
echo "Next steps:"
echo "  1. Plug in your USB 3.1 flash drive, check with 'lsblk', format as ext4, and mount at /mnt/bucket with 'defaults,noatime,nofail' in /etc/fstab."
echo "  2. Log out and back in so '${TARGET_USER}' has Docker permissions."
echo "  3. Start the Ops Console stack: docker compose -f infra/monitoring/docker-compose.ops.yml up -d"
echo "  4. Configure .env and start JobLens: docker compose -f docker-compose.prod.yml up -d --build"
