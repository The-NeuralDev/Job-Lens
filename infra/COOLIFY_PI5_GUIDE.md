# Coolify Setup on Raspberry Pi 5 (Ubuntu Server ARM64) for `joblens.neuraldev.in`

**Coolify** is a 100% open-source (Apache-2.0), forever-free, ARM64-native self-hosted PaaS that gives you a full GCP/Vercel-style web console: Git-push deploys, zero-downtime rolling updates, Traefik reverse proxy, live logs, terminal, and scheduled DB backups.

---

## 0. Clean Reset & Fresh Ubuntu Server 24.04 LTS Install (128 GB M.2 NVMe SSD)

Since you previously ran Ubuntu Desktop switched to CLI mode, doing a clean flash of **Ubuntu Server 24.04 LTS (64-bit / ARM64)** removes all leftover desktop/GUI packages, frees several GBs on your 128 GB NVMe SSD, and gives you a clean server network stack.

### Option A — Flash NVMe Directly from Your Mac (Fastest if you have a USB-to-NVMe adapter)
1. Install **Raspberry Pi Imager** on your Mac.
2. Insert the 128 GB M.2 NVMe SSD into a USB-NVMe adapter.
3. Choose:
   - **Device**: `Raspberry Pi 5`
   - **OS**: `Other general-purpose OS` → `Ubuntu` → **`Ubuntu Server 24.04 LTS (64-bit)`** *(no Desktop)*
   - **Storage**: Your 128 GB NVMe SSD *(this wipes the old OS completely)*
4. Click **Edit Settings (OS Customization)**:
   - Set **hostname** (e.g. `pi5-server`)
   - Set **username** & password
   - Enable **SSH** → **Allow public-key authentication only** (paste your Mac's `~/.ssh/id_ed25519.pub` or `~/.ssh/id_rsa.pub`)
   - Configure **Wi-Fi** only if not using Ethernet *(wired Ethernet is strongly recommended for a 24×7 server)*
5. Put the NVMe SSD back into the Pi 5, power on, and SSH in: `ssh <user>@<pi5-lan-ip>`.

### Option B — Wipe & Flash NVMe Directly on the Pi 5 (Using a Spare microSD Card)
If you don't have a USB-NVMe adapter:
1. Flash **Raspberry Pi OS Lite (64-bit)** onto a spare microSD card using Raspberry Pi Imager (with SSH enabled) and boot the Pi 5 from the microSD card *(remove/unmount NVMe partitions if needed, or boot with SD priority)*.
2. SSH into the Pi 5 booted from the microSD card and verify the NVMe device (`/dev/nvme0n1`):
   ```bash
   lsblk
   ```
3. Download **Ubuntu Server 24.04 LTS (ARM64 for Raspberry Pi)** and flash it cleanly over `/dev/nvme0n1`:
   ```bash
   sudo apt-get update && sudo apt-get install -y xz-utils wget
   wget -O ubuntu-server.img.xz https://cdimage.ubuntu.com/releases/24.04/release/ubuntu-24.04.2-preinstalled-server-arm64+raspi.img.xz
   xzcat ubuntu-server.img.xz | sudo dd of=/dev/nvme0n1 bs=4M status=progress conv=fsync
   sync
   ```
4. Ensure the Pi 5 EEPROM prioritizes NVMe boot (`BOOT_ORDER=0xf416` if not already set via `sudo rpi-eeprom-config --edit`), then power off, remove the microSD card, and power on:
   ```bash
   sudo poweroff
   ```
5. On first boot of Ubuntu Server, SSH in (`ssh ubuntu@<pi5-lan-ip>`, default password `ubuntu` — it will prompt you to change it immediately), and set a **static LAN IP / DHCP reservation** for the Pi 5 in your home router so its local IP never changes.

---

## 1. Harden Ubuntu Server (Before Installing Coolify)

Update Ubuntu Server and enable automatic security updates + UFW firewall:
```bash
sudo apt-get update && sudo apt-get upgrade -y
sudo apt-get install -y curl ufw fail2ban unattended-upgrades i2c-tools
sudo dpkg-reconfigure -f noninteractive unattended-upgrades

sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow from 192.168.0.0/16 to any port 22 proto tcp
sudo ufw allow from 10.0.0.0/8 to any port 22 proto tcp
sudo ufw allow from 192.168.0.0/16 to any port 8000 proto tcp
sudo ufw allow from 10.0.0.0/8 to any port 8000 proto tcp
sudo ufw --force enable
sudo systemctl enable --now fail2ban
```

---

## 2. Install Coolify (Official One-Line Installer for ARM64)

Coolify automatically installs Docker Engine, Docker Compose, and its own Traefik proxy on your 128 GB M.2 NVMe SSD:

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | sudo bash
```

Once finished (~2–4 minutes), open the Coolify console from your laptop on the same LAN:
- **`http://<pi5-lan-ip>:8000`**
- Create your admin account on first visit and select **Localhost** as the server.

---

## 3. Create Databases in Coolify (on 128 GB NVMe SSD)

Inside the Coolify console → **Projects → New Project (`JobLens`) → + New Resource**:
1. **PostgreSQL 16**:
   - Click **Databases → PostgreSQL** (runs directly on your 128 GB M.2 NVMe SSD).
   - Enable **Scheduled Backups** in Coolify → **S3 Storage** pointing to **Cloudflare R2** (10 GB/month forever-free, S3-compatible) for off-site backups.
   - Copy the internal `DATABASE_URL` (e.g. `postgresql://postgres:...@...:5432/postgres`).
2. **Redis 7**:
   - Click **Databases → Redis**.
   - Copy the internal `REDIS_URL` (e.g. `redis://default:...@...:6379`).

---

## 4. Deploy JobLens in Coolify

1. In Coolify → **+ New Resource → Public/Private Git Repository** (select your `Jobs Search` repo).
2. **Build Pack**: Choose **Dockerfile** (Coolify will use your existing `Dockerfile`).
3. **Ports Exposes**: `3000`.
4. **Health Check**:
   - Path: `/api/health`
   - Method: `GET`, Expected status: `200` (enables **zero-downtime rolling deploys** automatically!).
5. **Persistent Storage (Mounts)**:
   - Add a Coolify **Volume Mount** → Name: `joblens-uploads`, Destination Path (Container): `/app/uploads` (stored on NVMe SSD; can be migrated to Cloudflare R2 object storage later if PDFs grow large).
6. **Environment Variables** (add in Coolify UI):
   - `DATABASE_URL` = *(internal Coolify Postgres URL)*
   - `REDIS_URL` = *(internal Coolify Redis URL)*
   - `AUTH_URL` = `https://joblens.neuraldev.in`
   - `NEXTAUTH_URL` = `https://joblens.neuraldev.in`
   - `AUTH_TRUST_HOST` = `true`
   - `NEXTAUTH_SECRET` = *(32+ byte random secret)*
   - `API_KEY_ENCRYPTION_SECRET` = *(separate 32+ byte random secret)*
   - `GOOGLE_AI_API_KEY` = *(optional fallback for initial resume parsing)*
7. **Domain**: Set to `https://joblens.neuraldev.in` (or `http://joblens.neuraldev.in` if Cloudflare terminates TLS).

---

## 5. Expose `console-settings.neuraldev.in` & `joblens.neuraldev.in` via Cloudflare Tunnel (0 Open Ports)

Installing `cloudflared` as a native Ubuntu systemd service (ARM64) ensures your tunnel stays up even if Docker/Coolify restarts:

1. In **Cloudflare Zero Trust** → **Networks → Tunnels → Create a tunnel (`Cloudflared`)**:
   - Name it `pi5-server` and copy your **Tunnel Token**.
   - Add **Public Hostnames**:
     - `console-settings.neuraldev.in` → `HTTP` → `localhost:8000`
     - `joblens.neuraldev.in` → `HTTP` → `localhost:80`
2. Protect `console-settings.neuraldev.in` under **Zero Trust → Access → Applications → Add an application (Self-hosted)** allowing only your email (forever-free up to 50 users).
3. Install & start `cloudflared` on your Pi 5:
   ```bash
   curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64.deb -o cloudflared.deb
   sudo dpkg -i cloudflared.deb && rm cloudflared.deb
   sudo cloudflared service install YOUR_TUNNEL_TOKEN
   ```
4. In Coolify → **Settings → Instance Domain**, set `https://console-settings.neuraldev.in`.
5. Keep `ports 80/443/8000` closed on your home router.

---

## 6. Pi 5 NVMe Hygiene & Waveshare UPS HAT (E)

- **Weekly Docker cleanup** (keeps 128 GB NVMe healthy):
  ```bash
  echo '#!/bin/sh\ndocker image prune -f >/dev/null 2>&1' | sudo tee /etc/cron.weekly/docker-prune >/dev/null
  sudo chmod +x /etc/cron.weekly/docker-prune
  ```
- **Waveshare UPS HAT (E)**: Enable `dtparam=i2c_arm=on` in `/boot/firmware/config.txt` and run Waveshare's battery monitor service to trigger `sudo shutdown -h now` below 15% battery.
