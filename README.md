# Poster Scheduler

Multi-tenant web app that manages multiple clients, generates **adaptive
social-media posters** from a Google Sheet, stores them on Google Drive, lets
users download them in-app, and dispatches them over the Evolution API
(WhatsApp) on flexible cadences.

The frontend is a faithful build of the **Poster Studio** design (the "Generate"
flow plus every workspace view). The backend implements the full pipeline:
sheet sync + diffing, the percentage-based adaptive image engine, Drive upload +
local cache, BullMQ generation/dispatch workers, a node-cron scheduler, and
Evolution dispatch with retries + throttling.

```
/shared    → TypeScript types shared by backend + frontend
/backend   → Express API, Prisma, services, BullMQ workers, node-cron scheduler
/frontend  → React + Vite + Tailwind + React Router admin dashboard
/storage   → gitignored local cache (storage/cache/clients/<id>/<posterId>.png)
```

## Tech stack

| Layer        | Choice |
|--------------|--------|
| Backend      | Node.js · Express · TypeScript |
| Frontend     | React · Tailwind · Vite · React Router · TypeScript |
| Database     | PostgreSQL via Prisma ORM |
| File storage | Google Drive (per-client folders) via `googleapis` |
| Local cache  | `storage/cache/<clientId>/` (LRU, 7-day TTL) |
| Scheduler    | node-cron + BullMQ + Redis (retries, throttling, parallel sends) |
| Images       | `sharp` (rasterises an SVG layout — composite/resize/rich text; prebuilt, no native toolchain) |
| HTTP / upload| `axios` · `multer` |
| Auth         | JWT (scrypt password hashing) |

## Quick start

```bash
# 1. infra
cp .env.example .env            # fill in secrets (see below)
docker compose up -d postgres redis

# 2. install (npm workspaces)
npm install

# 3. database
npm run build -w shared
npm run db:migrate -w backend   # creates tables
npm run db:seed -w backend      # admin user, 2 clients, templates, all formats

# 4. run both apps
npm run dev                     # api :3000  +  web :5173
```

The frontend ships with mock data, so the UI is fully clickable even before the
backend or Google/Evolution credentials are wired up. Log in with
`ADMIN_EMAIL` / `ADMIN_PASSWORD` (or use the demo bypass on the login screen).

### Run with Docker

```bash
docker compose up --build       # app + Postgres + Redis
```

The `app` container runs `prisma migrate deploy` then starts the API + in-process
workers + cron. For horizontal scale, run workers separately with
`npm run worker -w backend` and set `RUN_WORKERS=false` on the API.

## Environment

Every variable lives in [.env.example](.env.example). Highlights:

- `DATABASE_URL`, `REDIS_URL`
- `GOOGLE_SERVICE_ACCOUNT_JSON_PATH` — default Sheets + Drive auth
- `GOOGLE_OAUTH_CLIENT_ID/SECRET/REDIRECT_URI` — per-client OAuth
- `DRIVE_ROOT_FOLDER_ID` — parent folder for per-client folders
- `EVOLUTION_API_URL/KEY/INSTANCE_NAME` — global default, overridable per client
- `JWT_SECRET`, `ENCRYPTION_KEY` (32-byte hex; encrypts OAuth refresh tokens at rest)

### Google service account setup

1. Create a Google Cloud project; enable the **Sheets** and **Drive** APIs.
2. Create a **service account**; download its JSON key to `credentials/service-account.json`.
3. Share the source Sheet and the `DRIVE_ROOT_FOLDER_ID` folder with the service
   account's email (`...@...iam.gserviceaccount.com`).

### Per-client OAuth (alternative)

For clients who keep posters in their own Drive: create an OAuth client
(type *Web*), set `GOOGLE_OAUTH_*`, then hit
`GET /api/clients/:id/oauth/google/start` and complete consent. The refresh
token is encrypted (AES-256-GCM) before storage.

### Evolution / WhatsApp + ngrok

Evolution fetches media over HTTP from the cache URL
(`BASE_URL/cache/<posterId>.png`), never from a Drive link. In local dev expose
your API with **ngrok** and set `BASE_URL` to the public URL so Evolution can
reach the cache.

## Drive folder structure

```
<CLIENT_NAME>/
  Templates/
  Generated/<YYYY>/<MM>/<poster-set-slug>/
    instagram-square.png
    instagram-story.png
    linkedin-post.png
    ...
```

## Adaptive engine

A template stores layers as **percentages** plus a safe zone, so one template
renders correctly across every ratio. For each `(sheet row × selected format)`
the engine recomputes the canvas, re-anchors the lockup by orientation,
auto-fits the headline, and respects the safe zone. Files are named
`<slug>-<date>-<platform>.png`. All formats of one row are grouped under a
**PosterSet**. Layout math lives in
[`backend/src/services/layout.service.ts`](backend/src/services/layout.service.ts)
and is unit-tested across ratios.

## Sheet contract

Header row, case-insensitive: `date` (required), `time`, `frequency`,
`template`, `caption`, `recipient_group`, `variables` (JSON), `formats`
(comma-separated slugs). Cells are sanitised (leading `= + - @` stripped) to
prevent formula injection. Unchanged rows are skipped via `source_row_hash`.

## API

See the Postman collection at [`postman_collection.json`](postman_collection.json).
Key routes: `/api/auth/login`, `/api/clients` (CRUD), `/api/clients/:id/sync`,
`/api/clients/:id/generate` (+ `/preview`, `/progress` SSE),
`/api/clients/:id/posters` (+ download / ZIP / bulk / send-now),
`/api/clients/:id/{templates,recipients,schedule,logs}`, `/api/social-formats`,
`/api/health`, `/api/stats`.

## Tests

```bash
npm run test -w backend
```

Covers scheduler next-fire logic, sheet diffing + sanitisation,
percentage-layer rendering across ratios, the Evolution payload builder, and the
ZIP builder.

## Architecture

Clean layering — `routes → controllers → services → repositories → db`. Workers
in `backend/src/workers` share the same services as the API. No business logic
lives in routes or React components.

> The frontend recreates the **Poster Studio** prototype pixel-for-pixel
> (magenta accent + citron pop, Bricolage Grotesque display / Hanken Grotesk UI /
> Space Mono machine details), light + dark themes, and the live "redraw across
> every format" hero moment.
