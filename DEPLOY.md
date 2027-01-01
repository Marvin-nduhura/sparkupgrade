# 🚀 BuildSpark — Fly.io Deployment Guide

## Prerequisites

Install the Fly.io CLI on your computer:
```bash
# macOS / Linux
curl -L https://fly.io/install.sh | sh

# Windows
powershell -Command "iwr https://fly.io/install.ps1 -useb | iex"
```

Create a free account at https://fly.io and log in:
```bash
fly auth login
```

---

## Step 1: First-time Setup (do this once)

Run these commands from inside the `buildspark` folder:

```bash
# 1. Create the app on Fly.io (choose a unique name)
fly apps create buildspark
# If "buildspark" is taken, try: fly apps create buildspark-sparkco

# 2. Create the PostgreSQL database
fly postgres create --name buildspark-db --region jnb --initial-cluster-size 1 --vm-size shared-cpu-1x --volume-size 1

# 3. Attach the database to the app (sets DATABASE_URL automatically)
fly postgres attach buildspark-db --app buildspark

# 4. Create persistent volume for file uploads (1GB = free tier)
fly volumes create buildspark_data --region jnb --size 1 --app buildspark

# 5. Set all environment variables
fly secrets set --app buildspark \
  NEXTAUTH_SECRET="$(openssl rand -base64 32)" \
  NEXTAUTH_URL="https://buildspark.fly.dev" \
  NEXT_PUBLIC_APP_URL="https://buildspark.fly.dev" \
  AUTH_TRUST_HOST="true" \
  NODE_ENV="production" \
  GEMINI_API_KEY="your-gemini-key" \
  PESAPAL_CONSUMER_KEY="your-pesapal-key" \
  PESAPAL_CONSUMER_SECRET="your-pesapal-secret" \
  PESAPAL_BASE_URL="https://pay.pesapal.com/v3" \
  PESAPAL_IPN_URL="https://buildspark.fly.dev/api/pesapal/ipn"

# 6. Deploy!
fly deploy --app buildspark
```

That's it. Your app will be live at **https://buildspark.fly.dev**

---

## Step 2: Update fly.toml with your app name

Open `fly.toml` and change line 1:
```toml
app = "buildspark"   # ← change to your actual app name if different
```

---

## Step 3: Every future deploy

Just push to GitHub and run:
```bash
fly deploy
```

Or set up automatic deploys via GitHub Actions (see below).

---

## Step 4: GitHub Actions auto-deploy (optional)

Create `.github/workflows/fly.yml`:
```yaml
name: Deploy to Fly.io
on:
  push:
    branches: [main]
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: superfly/flyctl-actions/setup-flyctl@master
      - run: fly deploy --remote-only
        env:
          FLY_API_TOKEN: ${{ secrets.FLY_API_TOKEN }}
```

Get your token: `fly auth token` → add as `FLY_API_TOKEN` secret in GitHub repo settings.

---

## Login Credentials (after first deploy)

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@sparkconst.co.ug | Admin@2024! |
| Site Manager | manager@sparkconst.co.ug | Manager@2024! |
| Accountant | accounts@sparkconst.co.ug | Account@2024! |

---

## Google OAuth Setup (for "Continue with Google")

1. Go to https://console.cloud.google.com
2. Create project → **APIs & Services** → **Credentials**
3. Create **OAuth 2.0 Client ID** (Web application)
4. Authorized redirect URIs:
   - `https://buildspark.fly.dev/api/auth/callback/google`
   - `http://localhost:3000/api/auth/callback/google`
5. Add to Fly.io:
```bash
fly secrets set GOOGLE_CLIENT_ID="your-id" GOOGLE_CLIENT_SECRET="your-secret"
```

---

## PesaPal IPN Setup

1. Log in to https://pay.pesapal.com
2. Go to **Developer** → **IPN Settings**
3. Register: `https://buildspark.fly.dev/api/pesapal/ipn`
4. Add the IPN ID:
```bash
fly secrets set PESAPAL_IPN_ID="your-ipn-id"
```

---

## Useful Commands

```bash
fly logs --app buildspark          # View live logs
fly status --app buildspark        # Check app status
fly ssh console --app buildspark   # SSH into the container
fly deploy --app buildspark        # Deploy latest code
fly secrets list --app buildspark  # List environment variables
fly postgres connect --app buildspark-db  # Connect to database
```

---

## What makes Fly.io better than Render free tier

| Feature | Fly.io (~$1-2/month) | Render Free |
|---|---|---|
| Cold starts | ✅ None — always on | ⚠️ 30s spin-down |
| PostgreSQL expiry | ✅ Never expires | ❌ Deleted after 90 days |
| File uploads | ✅ Persistent volume | ❌ /tmp wiped on restart |
| Image uploads persist | ✅ Yes | ❌ Lost on restart |
| Region | ✅ Johannesburg (fast for Uganda) | ⚠️ Oregon (far) |

---

## Local Development

```bash
cp .env.example .env
# Edit .env with your local DATABASE_URL

npm install
npx prisma migrate dev --name init
npm run db:seed
npm run dev
# → http://localhost:3000
```

---

*BuildSpark v1.0.0 — Spark Construction Limited*
