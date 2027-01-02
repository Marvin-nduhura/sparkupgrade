# syntax=docker/dockerfile:1
FROM node:20-alpine AS base

# ── Stage 1: Install ALL dependencies (full node_modules) ──────────
FROM base AS deps
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --legacy-peer-deps

# ── Stage 2: Build Next.js ─────────────────────────────────────────
FROM base AS builder
RUN apk add --no-cache openssl
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
ENV NEXT_TELEMETRY_DISABLED=1
RUN npx prisma generate
RUN npm run build

# ── Stage 3: Database migrator/seeder (runs release command) ───────
# Keeps FULL node_modules so prisma CLI + bcryptjs work correctly.
FROM base AS migrator
RUN apk add --no-cache openssl
WORKDIR /app

ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY prisma/release.js ./prisma/release.js

CMD ["node", "prisma/release.js"]

# ── Stage 4: Production runner (Next.js standalone) ─────────────────
FROM base AS runner
RUN apk add --no-cache openssl curl
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Next.js standalone server
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma

# Prisma client runtime needed by the standalone server
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma
# Prisma CLI + engines so db push can run inside the container at startup
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/prisma ./node_modules/prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma/engines ./node_modules/@prisma/engines
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.bin ./node_modules/.bin
# bcryptjs needed by the seed step
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/bcryptjs ./node_modules/bcryptjs
# pdfkit (external) + its runtime deps for report downloads
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/pdfkit ./node_modules/pdfkit
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/fontkit ./node_modules/fontkit
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/linebreak ./node_modules/linebreak
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/png-js ./node_modules/png-js
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/unicode-properties ./node_modules/unicode-properties
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/unicode-trie ./node_modules/unicode-trie
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/restructure ./node_modules/restructure
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/brotli ./node_modules/brotli
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/dfa ./node_modules/dfa
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/base64-js ./node_modules/base64-js
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/pako ./node_modules/pako
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/fflate ./node_modules/fflate
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@noble ./node_modules/@noble

# Uploads volume mount point
RUN mkdir -p /data/uploads && chown nextjs:nodejs /data/uploads

COPY --chown=nextjs:nodejs start.sh ./start.sh
RUN chmod +x ./start.sh && chown nextjs:nodejs ./start.sh

USER nextjs

EXPOSE 3000

CMD ["./start.sh"]
