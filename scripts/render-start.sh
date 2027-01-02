#!/bin/sh
set -e
echo "==> BuildSpark starting on Render..."

if [ -n "$DATABASE_URL" ] && ! echo "$DATABASE_URL" | grep -q "sslmode="; then
  case "$DATABASE_URL" in
    *\?*) DATABASE_URL="${DATABASE_URL}&sslmode=require" ;;
    *)    DATABASE_URL="${DATABASE_URL}?sslmode=require" ;;
  esac
  export DATABASE_URL
fi

if [ -f ./node_modules/.bin/prisma ] && [ -f ./prisma/schema.prisma ]; then
  echo "--> Applying database schema..."
  ./node_modules/.bin/prisma db push --accept-data-loss --skip-generate \
    && echo "--> Schema ready" \
    || echo "--> Schema push failed; continuing with existing schema"
fi

if [ -f ./prisma/release.js ]; then
  echo "--> Seeding default users if missing..."
  node prisma/release.js \
    && echo "--> Seed ready" \
    || echo "--> Seed skipped"
fi

PORT="${PORT:-3000}"
echo "--> Next.js listening on 0.0.0.0:${PORT}"
exec ./node_modules/.bin/next start -H 0.0.0.0 -p "$PORT"
