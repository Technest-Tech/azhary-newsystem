# SERVER NOTES — Azhary Academy New System

Living deploy + ops runbook. Anything an agent or human needs to ship a change to production should live here. Update it whenever a deploy step changes.

---

## 1. Topology

| Thing | Value |
| --- | --- |
| Droplet IP | `192.241.158.144` |
| Domain | `system.azharyfr.com` |
| Repo | `git@github.com:Technest-Tech/azhary-newsystem.git` |
| OS (assumed) | Ubuntu 22.04 LTS |
| Backend | Laravel 12 (PHP 8.2+, MySQL 8) on `php-fpm` behind nginx, port `8000` (proxied) |
| Frontend | Next.js 16 (Node 20+) on `pm2`, port `3000` (proxied) |
| Web server | nginx, served at `https://system.azharyfr.com` |
| TLS | Let's Encrypt (certbot, autorenew) |
| Queue worker | `php artisan queue:work` via systemd unit |
| WhatsApp | wasenderapi.com — key in `backend/.env` as `WASENDER_API_KEY` |
| Browsershot | renders course report PNGs — needs Chromium installed on the host |

**Server layout on disk** (this is the convention used throughout this doc):

```
/var/www/azhary/
├── backend/        # Laravel checkout
├── frontend/       # Next.js checkout
└── shared/
    ├── backend/.env
    ├── backend/storage          ← symlinked into backend/storage
    └── backend/database/        ← if you want SQLite for dev backups
```

In practice the simplest workable setup is just one git checkout in `/var/www/azhary` and operate from there (no atomic-deploy `releases/` folder). The instructions below assume that flat layout.

---

## 2. First-time provisioning

Run these once on a fresh droplet. Everything is idempotent — re-running won't break things.

### 2.1 Base packages

```bash
ssh root@192.241.158.144     # or your sudo user

apt update && apt upgrade -y
apt install -y git curl unzip nginx mysql-server software-properties-common ufw \
    redis-server certbot python3-certbot-nginx

# PHP 8.2 + extensions Laravel needs
add-apt-repository ppa:ondrej/php -y
apt update
apt install -y php8.2 php8.2-fpm php8.2-cli php8.2-mysql php8.2-mbstring \
    php8.2-xml php8.2-zip php8.2-curl php8.2-gd php8.2-bcmath \
    php8.2-intl php8.2-sqlite3 php8.2-redis

# Composer
php -r "copy('https://getcomposer.org/installer', 'composer-setup.php');"
php composer-setup.php --install-dir=/usr/local/bin --filename=composer
rm composer-setup.php

# Node 20 + pm2
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs
npm install -g pm2

# Chromium for Browsershot (course-report PNG rendering)
apt install -y chromium-browser fonts-noto-color-emoji libxss1 libgconf-2-4 \
    libxcomposite1 libxcursor1 libxdamage1 libxfixes3 libxi6 libxrandr2 \
    libgbm1 libpangocairo-1.0-0 libasound2

# Firewall
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable
```

### 2.2 MySQL setup

```bash
mysql_secure_installation        # set root pw, drop test db, etc.

mysql -u root -p <<SQL
CREATE DATABASE azhary CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'azhary'@'localhost' IDENTIFIED BY 'CHANGE_ME_strong_password';
GRANT ALL PRIVILEGES ON azhary.* TO 'azhary'@'localhost';

# Optional: legacy DB for the data migration command. Drop this when migration is finished.
CREATE DATABASE azhary_legacy CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON azhary_legacy.* TO 'azhary'@'localhost';

FLUSH PRIVILEGES;
SQL
```

If you have a dump of the old system database, import it into `azhary_legacy`:

```bash
scp old_system_dump.sql root@192.241.158.144:/tmp/
ssh root@192.241.158.144 'mysql -u azhary -p azhary_legacy < /tmp/old_system_dump.sql'
```

### 2.3 Clone the repo

The droplet already has SSH access to GitHub:

```bash
mkdir -p /var/www
cd /var/www
git clone git@github.com:Technest-Tech/azhary-newsystem.git azhary
cd azhary
```

### 2.4 Backend setup

```bash
cd /var/www/azhary/backend

cp .env.example .env
php artisan key:generate

# Edit .env — minimal production values:
#   APP_ENV=production
#   APP_DEBUG=false
#   APP_URL=https://system.azharyfr.com
#   DB_CONNECTION=mysql
#   DB_HOST=127.0.0.1
#   DB_DATABASE=azhary
#   DB_USERNAME=azhary
#   DB_PASSWORD=CHANGE_ME_strong_password
#   QUEUE_CONNECTION=database          (or redis)
#   SESSION_DRIVER=database            (or redis)
#   CACHE_STORE=redis
#   WASENDER_API_KEY=<the-real-key>
#
#   # Only while running the data migration:
#   LEGACY_DB_CONNECTION=mysql
#   LEGACY_DB_HOST=127.0.0.1
#   LEGACY_DB_DATABASE=azhary_legacy
#   LEGACY_DB_USERNAME=azhary
#   LEGACY_DB_PASSWORD=CHANGE_ME_strong_password

composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan storage:link
php artisan config:cache && php artisan route:cache && php artisan view:cache

# Storage perms — nginx/php-fpm need write access:
chown -R www-data:www-data storage bootstrap/cache public/reports
chmod -R 775 storage bootstrap/cache
mkdir -p public/reports && chown -R www-data:www-data public/reports
```

### 2.5 Frontend setup

```bash
cd /var/www/azhary/frontend

cp .env.example .env.local       # not used by build, but keeps dev parity
# For the production build:
echo 'NEXT_PUBLIC_API_URL=https://system.azharyfr.com' > .env.production

npm install
npm run build

# Run with pm2 — survives reboots, auto-restarts on crash:
pm2 start npm --name azhary-frontend -- run start
pm2 save
pm2 startup systemd      # follow the printed instructions
```

### 2.6 Queue worker (systemd)

```bash
cat > /etc/systemd/system/azhary-queue.service <<'EOF'
[Unit]
Description=Azhary Laravel queue worker
After=network.target mysql.service redis-server.service

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/var/www/azhary/backend
ExecStart=/usr/bin/php artisan queue:work --tries=3 --timeout=120 --sleep=3
Restart=always
RestartSec=5
StandardOutput=append:/var/log/azhary-queue.log
StandardError=append:/var/log/azhary-queue.log

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now azhary-queue
systemctl status azhary-queue
```

### 2.7 nginx + TLS

```bash
cat > /etc/nginx/sites-available/system.azharyfr.com <<'EOF'
# ──────────────────────────────────────────────────────────────────
# Frontend (Next.js) at the root, backend (Laravel) at /api
# ──────────────────────────────────────────────────────────────────
server {
    listen 80;
    server_name system.azharyfr.com;

    # Laravel API + storage assets
    location /api/ {
        proxy_pass         http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header   Host              $host;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        proxy_set_header   Upgrade           $http_upgrade;
        proxy_set_header   Connection        "upgrade";
        client_max_body_size 25m;     # souvenir image uploads
    }
    location /storage/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
    }
    location /reports/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
    }

    # Next.js
    location / {
        proxy_pass         http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header   Host              $host;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        proxy_set_header   Upgrade           $http_upgrade;
        proxy_set_header   Connection        "upgrade";
    }
}
EOF

ln -sf /etc/nginx/sites-available/system.azharyfr.com /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

# Issue cert + flip to HTTPS:
certbot --nginx -d system.azharyfr.com --redirect --non-interactive --agree-tos -m e.nawaisheh@gmail.com
```

The Laravel API itself listens on `127.0.0.1:8000` via `php artisan serve` — for production strength run it under php-fpm + a separate nginx upstream. The simpler setup is a long-running `serve` under systemd:

```bash
cat > /etc/systemd/system/azhary-api.service <<'EOF'
[Unit]
Description=Azhary Laravel API (artisan serve)
After=network.target mysql.service

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/var/www/azhary/backend
ExecStart=/usr/bin/php artisan serve --host=127.0.0.1 --port=8000
Restart=always
RestartSec=5
StandardOutput=append:/var/log/azhary-api.log
StandardError=append:/var/log/azhary-api.log

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload && systemctl enable --now azhary-api
```

> **Better long-term:** swap `artisan serve` for php-fpm + an nginx `fastcgi_pass` upstream pointing at Laravel's `public/index.php`. Out of scope for the initial bring-up; the systemd unit above is fine for first-day traffic.

### 2.8 Seed an admin user

```bash
cd /var/www/azhary/backend
php artisan tinker
# >>> \App\Models\Admin::create(['name' => 'Owner', 'email' => 'admin@azhary.com', 'password' => 'change-me', 'role' => 'admin']);
```

### 2.9 Data migration from old_system (one-shot)

Run only if you have the old DB loaded into `azhary_legacy`:

```bash
cd /var/www/azhary/backend

# Dry run first — reports counts but does not write:
php artisan azhary:migrate-legacy --dry-run

# Real run. Add --truncate to wipe the new tables before importing.
php artisan azhary:migrate-legacy --truncate

# Spot-check totals match aggregates from the legacy DB:
mysql -u azhary -p -e "
  SELECT COUNT(*) FROM azhary.courses;
  SELECT SUM(income) FROM azhary.courses;
  SELECT COUNT(*) FROM azhary_legacy.courses;
  SELECT SUM(income) FROM azhary_legacy.courses;"
```

---

## 3. Day-to-day deploy

```bash
ssh root@192.241.158.144
cd /var/www/azhary

# Pull latest
git pull origin main

# Backend
cd backend
composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan config:cache && php artisan route:cache && php artisan view:cache
chown -R www-data:www-data storage bootstrap/cache public/reports

# Frontend
cd ../frontend
npm ci
npm run build
pm2 reload azhary-frontend

# Restart Laravel + queue
systemctl restart azhary-api
systemctl restart azhary-queue

# Quick sanity:
curl -sf https://system.azharyfr.com/api/v1/admin/login -X POST -H 'Content-Type: application/json' -d '{}'
# Expect a 422 with validation errors — confirms the API is up.
```

A reusable `deploy.sh` lives at `scripts/deploy.sh` (see §5).

### Rolling back

```bash
cd /var/www/azhary
git log --oneline -5
git checkout <previous-sha>
# repeat the build steps above
```

If a migration is the problem:

```bash
cd /var/www/azhary/backend
php artisan migrate:rollback --step=1 --force
```

---

## 4. Operational tasks

### Tail logs

```bash
tail -f /var/www/azhary/backend/storage/logs/laravel.log
journalctl -u azhary-api -f
journalctl -u azhary-queue -f
pm2 logs azhary-frontend
tail -f /var/log/nginx/access.log /var/log/nginx/error.log
```

### Re-render a stuck WhatsApp report

```bash
cd /var/www/azhary/backend
php artisan tinker
# >>> \App\Jobs\SendWhatsAppCourseReport::dispatch(\App\Models\Course::find(123));
```

Or hit the admin UI: **Courses → row actions → "Send WhatsApp"**.

### Database backups

```bash
# On the droplet: nightly cron at 3am
mkdir -p /root/backups
cat > /etc/cron.d/azhary-backup <<'EOF'
0 3 * * * root mysqldump -u azhary -pCHANGE_ME azhary | gzip > /root/backups/azhary-$(date +\%Y-\%m-\%d).sql.gz && find /root/backups -name 'azhary-*.sql.gz' -mtime +14 -delete
EOF
```

### Clear caches

```bash
cd /var/www/azhary/backend
php artisan cache:clear
php artisan config:clear && php artisan config:cache
php artisan route:clear && php artisan route:cache
```

### Reset a forgotten admin password

```bash
cd /var/www/azhary/backend
php artisan tinker
# >>> $admin = \App\Models\Admin::where('email','admin@azhary.com')->first();
# >>> $admin->password = 'new-password'; $admin->save();
```

### Manual cycle interventions

Every override is HTTPS-callable (Sanctum admin token) and audit-logged:

| Action | Endpoint |
| --- | --- |
| Override `n_value` for a course | `PATCH /api/v1/admin/courses/{id}/n-value` |
| Rename a lesson | `PATCH /api/v1/admin/courses/{id}/lesson-name` |
| Move a course between cycles | `POST /api/v1/admin/courses/{id}/move-cycle` |
| Revert an approval | `POST /api/v1/admin/courses/{id}/revert-approval` |
| Restore soft-deleted course | `POST /api/v1/admin/courses/{id}/restore` |
| Activate payment | `POST /api/v1/admin/payment-cycles/{id}/activate` |
| Force-pay a cycle | `POST /api/v1/admin/payment-cycles/{id}/force-pay` |
| Roll back a payment | `POST /api/v1/admin/payment-cycles/{id}/rollback` |
| Edit cycle terms | `PATCH /api/v1/admin/payment-cycles/{id}` |
| Resend WhatsApp report | `POST /api/v1/admin/courses/{id}/whatsapp/send` |
| Approve / reject absence | `POST /api/v1/admin/notifications/{id}/{approve|reject}` |
| Audit log search | `GET /api/v1/admin/audit-log?action=…&actor_type=…` |

All of these surfaces also have UI buttons under **Admin → Courses / Payment / Notifications / Recovery / Audit log / Student detail**.

---

## 5. Helper scripts (lives in `scripts/`)

`scripts/deploy.sh` — pull, install, migrate, build, restart. Run on the droplet.

`scripts/health.sh` — curl-based smoke test. Run from anywhere.

(Both are committed to the repo — read them, don't trust them blindly.)

---

## 6. Directory & ownership reference

```
/var/www/azhary                  www-data:www-data
├── backend/storage              writable by www-data
├── backend/bootstrap/cache      writable by www-data
├── backend/public/reports       writable by www-data  (PNG dumps for WhatsApp)
└── frontend/.next               writable by user running pm2
```

```
/etc/systemd/system/azhary-api.service
/etc/systemd/system/azhary-queue.service
/etc/nginx/sites-available/system.azharyfr.com
/etc/letsencrypt/live/system.azharyfr.com/   ← certs, autorenewed
/var/log/azhary-api.log
/var/log/azhary-queue.log
```

---

## 7. Known gotchas

1. **Route ordering** — `/courses/stats`, `/payment-cycles/stats`, `/notifications/stats` are registered **before** the resource routes so they don't get swallowed by `{course}` / `{paymentCycle}` route params. If you add new aggregate endpoints, follow the same pattern.
2. **Browsershot needs Chromium**. If WhatsApp reports come back "Browsershot not available" in the recovery dashboard, the Chromium package isn't installed or `puppeteer` can't reach it. Reinstall the package list in §2.1.
3. **WASENDER_API_KEY must be set in `.env`**. It used to have a hardcoded fallback in code; that was removed. If the key is missing, sends are silently skipped and a row is written to `whatsapp_deliveries` with status=`failed`.
4. **Soft deletes everywhere.** Models like Student, Teacher, Course, PaymentCycle use SoftDeletes. When debugging "missing" data, check `withTrashed()` — the row may just be deleted_at-stamped.
5. **Queue must be running** for WhatsApp sends to fire. If `azhary-queue` is stopped, jobs pile up but never execute. `systemctl status azhary-queue` to confirm.
6. **Sanctum tokens** are bearer tokens stored in `localStorage` on the frontend. CORS isn't an issue on a single-domain proxy setup (frontend at `/`, backend at `/api/`) but if you split domains you'll need to configure `config/cors.php` and re-cache.

---

## 8. Contacts & access

| Who | Why | How |
| --- | --- | --- |
| Repo | Technest-Tech/azhary-newsystem | Already SSH-trusted from this droplet |
| Domain DNS | Cloudflare/registrar | A record `system.azharyfr.com` → `192.241.158.144` |
| WhatsApp gateway | wasenderapi.com dashboard | Account owner: e.nawaisheh@gmail.com |
| Owner email | `e.nawaisheh@gmail.com` | Used for Let's Encrypt notifications too |

---

## 9. When things really break

1. **Frontend white-screens** — check `pm2 logs azhary-frontend`. Most likely a runtime error in React; revert the last deploy with `git checkout <prev-sha> && npm run build && pm2 reload azhary-frontend`.
2. **API 500s** — `tail -f backend/storage/logs/laravel.log`. If it's a migration, run `php artisan migrate:rollback --step=1`.
3. **MySQL down** — `systemctl status mysql`. Restart with `systemctl restart mysql`. Backups are in `/root/backups/`.
4. **Disk full** — most likely Browsershot's PNG cache or Laravel logs. `du -sh /var/www/azhary/backend/public/reports/* | sort -h | tail` and `journalctl --vacuum-time=7d`.
5. **Cert expired** — `certbot renew --force-renewal && systemctl reload nginx`.

This file is the authoritative deploy doc. **Update it whenever you change a deploy step.** A future agent's first action when working on production will be to read it.
