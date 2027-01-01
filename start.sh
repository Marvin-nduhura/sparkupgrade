#!/bin/sh
# BuildSpark container entrypoint
# 1. Pushes DB schema using the DIRECT connection (DDL not allowed via pgbouncer)
# 2. Seeds users + company settings (idempotent)
# 3. Starts the Next.js server (which uses the pooled DATABASE_URL)

set -e

echo "==> BuildSpark starting..."

DIRECT_URL="${DIRECT_DATABASE_URL:-$DATABASE_URL}"

echo "--> Pushing database schema (direct connection)..."
DATABASE_URL="$DIRECT_URL" ./node_modules/.bin/prisma db push \
  --accept-data-loss --schema=./prisma/schema.prisma \
  && echo "--> Schema ready" \
  || echo "--> WARNING: schema push failed; continuing"

echo "--> Seeding users/settings..."
node prisma/release.js \
  && echo "--> Seed ready" \
  || echo "--> WARNING: seed failed; continuing"

echo "--> Launching Next.js server on 0.0.0.0:3000..."
exec node server.js
