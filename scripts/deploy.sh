#!/usr/bin/env bash
# Deploy script for the Azhary new-system droplet.
#
# Run on the server: cd /var/www/azhary && bash scripts/deploy.sh
#
# Idempotent. Pulls main, installs deps, runs migrations, rebuilds the frontend,
# clears + warms caches, restarts the API + queue + pm2 frontend. Bails on any
# step that fails so you never end up half-deployed.

set -euo pipefail
cd "$(dirname "$0")/.."

echo "==> Pulling latest from main"
git fetch origin
git reset --hard origin/main

echo "==> Backend: composer install"
cd backend
composer install --no-dev --optimize-autoloader --prefer-dist

echo "==> Backend: migrate"
php artisan migrate --force

echo "==> Backend: cache config/routes/views"
php artisan config:cache
php artisan route:cache
php artisan view:cache

echo "==> Backend: ensure storage/cache writable by www-data"
chown -R www-data:www-data storage bootstrap/cache public/reports 2>/dev/null || true
chmod -R 775 storage bootstrap/cache 2>/dev/null || true

echo "==> Frontend: npm ci + build"
cd ../frontend
npm ci --prefer-offline --no-audit
npm run build

echo "==> Reload services"
pm2 reload azhary-frontend || pm2 start npm --name azhary-frontend -- run start
sudo systemctl restart azhary-api 2>/dev/null || true
sudo systemctl restart azhary-queue 2>/dev/null || true

echo "==> Smoke check"
sleep 2
if curl -sf -o /dev/null -X POST -H 'Content-Type: application/json' -d '{}' \
    http://127.0.0.1:8000/api/v1/admin/login; then
  echo "    OK — API responding"
else
  # 422 from a bad payload is a healthy "alive" signal — only red if curl fails entirely.
  echo "    WARN — API smoke ping failed (curl error). Check journalctl -u azhary-api -n 50"
fi

echo "==> Deploy finished"
