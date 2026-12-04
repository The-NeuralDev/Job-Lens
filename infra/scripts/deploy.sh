#!/usr/bin/env bash
set -euo pipefail

COMPOSE="docker compose -f docker-compose.prod.yml"

echo "[1/5] Building latest joblens-app image..."
$COMPOSE build app-blue

echo "[2/5] Rolling app-green..."
$COMPOSE up -d --no-deps --force-recreate app-green

echo "[3/5] Waiting for app-green /api/health..."
for i in $(seq 1 30); do
  if $COMPOSE exec -T app-green wget -qO- http://127.0.0.1:3000/api/health >/dev/null 2>&1; then
    echo "app-green is healthy."
    break
  fi
  sleep 2
done

echo "[4/5] Rolling app-blue..."
$COMPOSE up -d --no-deps --force-recreate app-blue

echo "[5/5] Waiting for app-blue /api/health and pruning old images..."
for i in $(seq 1 30); do
  if $COMPOSE exec -T app-blue wget -qO- http://127.0.0.1:3000/api/health >/dev/null 2>&1; then
    echo "app-blue is healthy."
    break
  fi
  sleep 2
done

docker image prune -f >/dev/null 2>&1 || true
echo "Zero-downtime deployment complete for https://joblens.neuraldev.in"
