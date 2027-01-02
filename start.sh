#!/bin/sh
# BuildSpark container entrypoint.
# Schema + seed are applied out-of-band (via fly mpg proxy) and are already
# present; this script just starts the server. It keeps best-effort retries
# that are safe to fail.

set -e

echo "==> BuildSpark starting..."

# Best-effort schema push (direct connection). Missing CLI files are fine —
# schema is already applied; app queries still work.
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

echo "--> Launching Next.js server on 0.0.0.0:3000..."
exec node server.js
