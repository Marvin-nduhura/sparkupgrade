#!/bin/bash
# End-to-end login verification against the live Fly app.
B="https://sparkupgrade.fly.dev"
J="$(mktemp)"
CSRF=$(curl -s -m 40 -c "$J" "$B/api/auth/csrf" | grep -o '"csrfToken":"[^"]*"' | cut -d'"' -f4)
echo "csrf=${CSRF:0:12}..."
curl -s -m 90 -b "$J" -c "$J" -X POST "$B/api/auth/callback/credentials" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  --data-urlencode "csrfToken=$CSRF" \
  --data-urlencode "email=admin@sparkconst.co.ug" \
  --data-urlencode "password=Admin@2024!" \
  --data-urlencode "callbackUrl=$B/dashboard" \
  -o /dev/null -w "callback HTTP %{http_code}\n"
echo "--- session ---"
curl -s -m 40 -b "$J" "$B/api/auth/session"
echo
