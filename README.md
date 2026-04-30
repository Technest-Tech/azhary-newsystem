# Azhary Academy — New System

Full-stack student/teacher management system. **Laravel 12 REST API** + **Next.js 16 (App Router)** frontend. Replaces the legacy PHP/Blade `old_system/` (kept in this repo for migration reference).

## Layout

| Path | Purpose |
| --- | --- |
| `backend/` | Laravel 12 API + queued WhatsApp jobs + cycle services |
| `frontend/` | Next.js 16 admin/teacher dashboard (TypeScript, React Query, CSS modules) |
| `old_system/` | Legacy PHP/Blade app — read-only reference for the data-migration command |

## Quick start (local dev)

```bash
# Backend
cd backend
cp .env.example .env
php artisan key:generate
php artisan migrate
php artisan db:seed             # if seeders are configured
php artisan serve               # http://localhost:8000

# Frontend (in a second shell)
cd frontend
cp .env.example .env.local      # set NEXT_PUBLIC_API_URL=http://localhost:8000
npm install
npm run dev                     # http://localhost:3000
```

## Deployment

See **[SERVER_NOTES.md](SERVER_NOTES.md)** for the full Digital Ocean droplet runbook (server `192.241.158.144`, domain `system.azharyfr.com`).

## Tests

```bash
cd backend && php artisan test          # 35 feature/unit tests
cd frontend && npx tsc --noEmit         # TypeScript typecheck
```

## Architecture: closed-cycle billing

The core domain is **Course → Package → Round → Payment → Notification**. The plan and design docs live at `/Users/ahmedomar/.claude/plans/now-the-most-critical-partitioned-octopus.md` (locally) — the short version:

- Every student has one **active** `payment_cycle` for new submissions.
- When a course pushes the cycle past `package_limit_minutes`, the **CourseSplitService** splits it transactionally into a completing-half (current cycle) + overflow (newly-opened next active cycle), audit-logs both halves, and marks the original cycle `awaiting_payment`.
- Internal math is in **integer minutes** (no float drift).
- Every state change is appended to `course_audit_logs` with actor, before/after, and reason.
- `azhary:migrate-legacy` artisan command ports the old MySQL schema into the new one.
