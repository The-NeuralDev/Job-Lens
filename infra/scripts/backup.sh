#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BUCKET_PATH:-/mnt/bucket}/backups"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="${BACKUP_DIR}/joblens_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"

docker compose -f docker-compose.prod.yml exec -T db \
  pg_dump -U "${POSTGRES_USER:-joblens}" -d "${POSTGRES_DB:-joblens}" \
  | gzip -9 > "${OUT_FILE}"

# Prune backups older than retention window
find "${BACKUP_DIR}" -type f -name "joblens_*.sql.gz" -mtime +"${RETENTION_DAYS}" -delete

echo "Backup saved: ${OUT_FILE}"
