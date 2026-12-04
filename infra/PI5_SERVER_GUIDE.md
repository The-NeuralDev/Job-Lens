# Raspberry Pi 5 (Ubuntu Server) — Open-Source "GCP-Style" Cloud Console Setup

This guide turns a fresh **Ubuntu Server (ARM64)** installation on your Raspberry Pi 5 into a hardened, 24×7 self-hosted cloud server with a **100% open-source, forever-free** operations console.

---

## What Your Open-Source Console Includes

| Console Tool | License | Role (GCP Equivalent) | Local Port |
| :--- | :--- | :--- | :--- |
| **Cockpit** | LGPL-2.1 | Host OS, CPU/RAM, NVMe & USB storage, systemd, web terminal (*Compute Engine*) | `:9090` (LAN) |
| **Dockge** | MIT | Docker Compose stacks, live container logs, shell, one-click restarts (*Cloud Run*) | `127.0.0.1:5001` |
| **Grafana + Prometheus + cAdvisor + Node Exporter** | Apache-2.0 | CPU temp, NVMe IOPS, network, container RAM dashboards (*Cloud Monitoring*) | `127.0.0.1:3002` |
| **Uptime Kuma** | MIT | 24×7 `/api/health` checks + Discord/Telegram/Email alerts (*Cloud Uptime*) | `127.0.0.1:3001` |

---

## Step 1: Bootstrap Ubuntu Server on Pi 5

SSH into your Pi 5, clone this repository onto your **128 GB M.2 NVMe SSD**, and run:

```bash
chmod +x infra/scripts/pi5-setup.sh
sudo ./infra/scripts/pi5-setup.sh
```

Log out and log back in so your user picks up the `docker` group.

---

## Step 2: Format & Mount the USB 3.1 Flash Drive Bucket

1. Plug in your USB 3.1 flash drive and identify its device name (for example `/dev/sda1`):
   ```bash
   lsblk
   ```
2. Format as `ext4` (replace `/dev/sda1` with your actual partition):
   ```bash
   sudo mkfs.ext4 -L joblens-bucket /dev/sda1
   ```
3. Get the UUID and add it to `/etc/fstab` with `noatime,nofail`:
   ```bash
   sudo blkid /dev/sda1
   # Add to /etc/fstab (replace YOUR_UUID):
   # UUID=YOUR_UUID  /mnt/bucket  ext4  defaults,noatime,nofail  0  2
   sudo mount -a
   sudo mkdir -p /mnt/bucket/uploads /mnt/bucket/backups
   sudo chown -R $USER:$USER /mnt/bucket
   ```

---

## Step 3: Enable Waveshare UPS HAT (E) Graceful Shutdown

1. Enable I2C on Ubuntu Server (if not already enabled in `/boot/firmware/config.txt`):
   ```bash
   dtparam=i2c_arm=on
   ```
2. Run Waveshare's official UPS HAT (E) Python battery monitor service (`systemd`) so when AC power is lost and battery drops below **15%**, Ubuntu executes `sudo shutdown -h now` cleanly—flushing PostgreSQL WAL and preventing SSD corruption.

---

## Step 4: Start the Open-Source Ops Console Stack

```bash
docker compose -f infra/monitoring/docker-compose.ops.yml up -d
```

- **Cockpit** is accessible on your local LAN at `https://<pi5-lan-ip>:9090`.
- **Dockge**, **Uptime Kuma**, and **Grafana** bind strictly to `127.0.0.1` so they are never exposed without authentication.
- To access them remotely from anywhere, add them as private hostnames in your **Cloudflare Tunnel** (e.g., `dockge.neuraldev.in` → `http://host.docker.internal:5001`, `grafana.neuraldev.in` → `http://host.docker.internal:3002`, `status.neuraldev.in` → `http://host.docker.internal:3001`) and protect those subdomains with **Cloudflare Zero Trust Access** (forever-free for up to 50 users, requiring email OTP / GitHub / Google login before a packet ever reaches your Pi 5).

---

## Step 5: Configure `.env` & Launch JobLens (`https://joblens.neuraldev.in`)

1. Ensure `.env` on the Pi 5 includes:
   - `POSTGRES_PASSWORD` (strong random password)
   - `NEXTAUTH_SECRET` (32+ byte random string)
   - `API_KEY_ENCRYPTION_SECRET` (separate 32+ byte random string)
   - `CLOUDFLARE_TUNNEL_TOKEN` (from Cloudflare Zero Trust → Tunnels)
   - `BUCKET_PATH=/mnt/bucket`
2. In Cloudflare Tunnel public hostnames, route:
   - `joblens.neuraldev.in` → `http://caddy:80`
3. Launch the production stack:
   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   ```
4. For future updates with **zero downtime**:
   ```bash
   ./infra/scripts/deploy.sh
   ```
5. Schedule automated daily DB backups to `/mnt/bucket/backups` (`crontab -e`):
   ```cron
   0 3 * * * cd /path/to/jobs-search && ./infra/scripts/backup.sh >> /mnt/bucket/backups/backup.log 2>&1
   ```
