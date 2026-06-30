# Deployment — Vercel (frontend) + Render (backend)

Poster Scheduler splits into two deployables:

| Part | Stack | Host | Why |
|------|-------|------|-----|
| **Frontend** | Vite + React SPA | **Vercel** | Static build, global CDN, instant rollbacks. |
| **Backend** | Express + Prisma + BullMQ workers + cron + `sharp` | **Render** | Long-running process with background workers/cron and a native image library — not serverless-compatible. |

Config files in this repo:
- [`render.yaml`](../render.yaml) — backend web service + Redis (Render Blueprint)
- [`vercel.json`](../vercel.json) — frontend build + SPA routing (Vercel)

Recommended domains:
- Frontend → `https://app.evokz.in` (Vercel)
- Backend  → `https://api.evokz.in` (Render)
- **Webhook becomes:** `https://api.evokz.in/api/webhooks/leads`
  _(If you must keep the webhook on `app.evokz.in`, see “Single-domain alternative” at the bottom.)_

---

## A. Backend on Render

### 1. Create from Blueprint
Render Dashboard → **New → Blueprint** → select this repo. It reads `render.yaml`
and provisions the `poster-backend` web service + `poster-redis` Key Value store.

The Blueprint already sets the commands:

```bash
# Build
npm ci --include=dev && npm run build -w shared && npm run db:generate -w backend && npm run build -w backend
# Pre-deploy (DB migrations)
npm run db:deploy -w backend
# Start
npm run start -w backend
```

`REDIS_URL` is auto-wired from the Key Value service. Health check: `/api/health`.

### 2. Fill the secret env vars
Every var marked `sync: false` must be set in the Render dashboard
(service → **Environment**). Copy values from your local `backend/.env`:

```
BASE_URL=https://api.evokz.in
CORS_ORIGINS=https://app.evokz.in            # add your *.vercel.app URL too while testing
DATABASE_URL=postgresql://...pooler...:6543/postgres?pgbouncer=true
DIRECT_URL=postgresql://...:5432/postgres
JWT_SECRET=<generated 32-byte hex>
ENCRYPTION_KEY=<generated 32-byte hex>
ADMIN_EMAIL=you@evokz.in
ADMIN_PASSWORD=<strong password>
WEBHOOK_SECRET=<landing-page bearer token>
DRIVE_ROOT_FOLDER_ID=<drive folder id>
GOOGLE_SHEET_ID=<master sheet id>
EVOLUTION_API_URL=https://message.sirahagents.com
EVOLUTION_API_KEY=<key>
EVOLUTION_INSTANCE_NAME=sam
OPENAI_API_KEY=<key>
```

> The app **refuses to boot in production** with default `JWT_SECRET`,
> `ENCRYPTION_KEY`, or `ADMIN_PASSWORD`. Generate strong values:
> `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

### 3. Google service-account file
Service → **Environment → Secret Files** → add:
- Path: `/etc/secrets/service-account.json`
- Contents: your service-account JSON

`GOOGLE_SERVICE_ACCOUNT_JSON_PATH` is already pointed at that path in `render.yaml`.

### 4. Custom domain
Service → **Settings → Custom Domains** → add `api.evokz.in`, then create the
CNAME it shows at your DNS provider. Update `BASE_URL` to `https://api.evokz.in`.

### 5. Verify
```bash
curl -s https://api.evokz.in/api/health          # {"status":"ok",...}
curl -s -o /dev/null -w "%{http_code}\n" -X POST \
  https://api.evokz.in/api/webhooks/leads \
  -H "Authorization: Bearer <WEBHOOK_SECRET>"     # 400 = auth OK, body empty
```

> **Want only the API/webhook live (no scheduled sends yet)?** Add
> `RUN_WORKERS=false` and you can skip the Redis service entirely.

---

## B. Frontend on Vercel

### 1. Import the project
Vercel → **Add New → Project** → import this repo. Leave **Root Directory** as the
repo root — `vercel.json` defines the build:

```bash
# install
npm install
# build (shared lib, then the SPA)
npm run build -w shared && npm run build -w frontend
# output
frontend/dist
```

SPA deep links are handled by the rewrite to `/index.html`.

### 2. Environment variable
Project → **Settings → Environment Variables** (Production):

```
VITE_API_BASE_URL=https://api.evokz.in/api
```

This is read at **build time**, so redeploy after changing it. The frontend then
calls the Render backend directly; cache thumbnails and downloads resolve to the
same backend origin automatically.

### 3. Custom domain
Project → **Settings → Domains** → add `app.evokz.in` and point DNS as instructed.

### 4. Wire CORS back to the backend
On Render, set `CORS_ORIGINS=https://app.evokz.in` (plus the temporary
`https://<project>.vercel.app` while testing). Redeploy the backend.

---

## Deploy order (first time)
1. Render backend up first → note its URL (`https://api.evokz.in`).
2. Set Vercel `VITE_API_BASE_URL` to that URL → deploy frontend.
3. Set Render `CORS_ORIGINS` to the Vercel/app domain → redeploy backend.
4. Point both custom domains at their hosts.
5. Hand `https://api.evokz.in/api/webhooks/leads` + the bearer token to the
   landing-page developer (see [`WEBHOOK_CLIENT_ONBOARDING.md`](./WEBHOOK_CLIENT_ONBOARDING.md)).

---

## Single-domain alternative (keep the webhook on app.evokz.in)
If you’d rather expose **one** domain (`app.evokz.in`) for both the SPA and the
API, drop `VITE_API_BASE_URL` (so the app uses the relative `/api`) and proxy
through Vercel. Replace the `rewrites` in `vercel.json` with:

```json
"rewrites": [
  { "source": "/api/:path*",   "destination": "https://api.evokz.in/api/:path*" },
  { "source": "/cache/:path*", "destination": "https://api.evokz.in/cache/:path*" },
  { "source": "/(.*)",          "destination": "/index.html" }
]
```

The webhook URL stays `https://app.evokz.in/api/webhooks/leads` and CORS is no
longer needed. **Caveat:** the AI-generation **SSE progress stream** can be
buffered/timed out through Vercel’s proxy; the separate-domain setup (A+B above)
keeps SSE direct to Render and is more reliable. The webhook itself (a plain
POST) works fine either way.
