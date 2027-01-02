#!/bin/sh
# Docker entrypoint for Render (and any other host).
# Do not switch the paid Render service to Node — this image is the runtime.

set -e

echo "==> BuildSpark starting..."

if [ -n "$DATABASE_URL" ] && ! echo "$DATABASE_URL" | grep -q "sslmode="; then
  case "$DATABASE_URL" in
    *\?*) DATABASE_URL="${DATABASE_URL}&sslmode=require" ;;
    *)    DATABASE_URL="${DATABASE_URL}?sslmode=require" ;;
  esac
  export DATABASE_URL
fi

if [ -f ./node_modules/.bin/prisma ] && [ -f ./prisma/schema.prisma ]; then
  echo "--> Ensuring database schema..."
  DATABASE_URL="${DIRECT_DATABASE_URL:-$DATABASE_URL}" \
    ./node_modules/.bin/prisma db push --accept-data-loss \
    --schema=./prisma/schema.prisma --skip-generate \
    && echo "--> Schema ready" \
    || echo "--> NOTE: schema push skipped/failed; using existing schema"
else
  echo "--> Prisma CLI/schema not bundled; skipping schema push"
fi

if [ -f ./node_modules/bcryptjs ] && [ -f ./prisma/release.js ]; then
  echo "--> Seeding users/settings..."
  node prisma/release.js \
    && echo "--> Seed ready" \
    || echo "--> NOTE: seed skipped/failed; users already exist"
else
  echo "--> Seed deps not bundled; skipping seed"
fi

PORT="${PORT:-3000}"
export PORT
export HOSTNAME="${HOSTNAME:-0.0.0.0}"
echo "--> Launching Next.js on ${HOSTNAME}:${PORT}..."
exec node server.js
