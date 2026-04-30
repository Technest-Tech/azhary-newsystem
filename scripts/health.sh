#!/usr/bin/env bash
# Quick health check — run from anywhere with curl. Useful as a poor-man's
# uptime monitor or as a post-deploy sanity check from your laptop.

set -euo pipefail

DOMAIN="${1:-https://system.azharyfr.com}"
echo "Hitting $DOMAIN"

# Frontend should respond with 200 + HTML.
fe_status=$(curl -sf -o /dev/null -w '%{http_code}' "$DOMAIN" || true)
echo "  frontend         $fe_status"

# Login endpoint should respond 422 to an empty payload (validation), proving Laravel is alive.
api_status=$(curl -sf -o /dev/null -w '%{http_code}' \
  -X POST -H 'Content-Type: application/json' -d '{}' \
  "$DOMAIN/api/v1/admin/login" || echo "fail")
echo "  api/admin/login  $api_status"

# TLS check.
tls_expiry=$(echo | openssl s_client -servername "${DOMAIN#https://}" -connect "${DOMAIN#https://}:443" 2>/dev/null \
  | openssl x509 -noout -enddate 2>/dev/null \
  | sed 's/notAfter=//')
echo "  tls expires      $tls_expiry"
