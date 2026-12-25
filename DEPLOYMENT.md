# Production Deployment Guide

Instructions for deploying DevTrack in staging and production environments.

---

## Deployment Targets

| Component | Recommended Host | Notes |
|-----------|-----------------|-------|
| Frontend | Vercel | Static SPA + env injection at build time |
| Backend API | Render | Express + SSE; set `ENABLE_WORKERS=false` |
| Workers | Render (separate services) | One service per `WORKER_TYPE` |
| MongoDB | MongoDB Atlas | Required (backs data, durable queues, schedulers, locks, quotas, rate limits, and SSE events) |
| Redis | Decommissioning pending | No longer required by the application (see [Redis Retirement & Migration Notes](#redis-retirement--migration-notes)) |

GitHub Actions runs a manual staging backend deploy, creates Vercel staging previews for same-repository pull requests, and triggers the production backend deploy on pushes to `main`.


---

## Scaling Modes

### Mode 1: Unified (development / small staging)

Single process runs API and all workers.

```bash
cd backend
npm run build && npm start
# Workers in a second terminal:
npm run worker
```


Or use `docker compose up --build` from the repo root.


### Mode 2: Split production (recommended)


Separate the HTTP server from background workers so each scales independently.

| Service | Command | Environment |
|---------|---------|-------------|
| API | `node dist/index.js` | `ENABLE_WORKERS=false` |
| Sync worker | `node dist/worker-entrypoint.js` | `WORKER_TYPE=sync` |
| Readiness intelligence | `node dist/worker-entrypoint.js` | `WORKER_TYPE=readiness` |
| XP worker | `node dist/worker-entrypoint.js` | `WORKER_TYPE=xp` |
| Maintenance worker | `node dist/worker-entrypoint.js` | `WORKER_TYPE=maintenance` |
| Resume intelligence | `node dist/worker-entrypoint.js` | `WORKER_TYPE=resume-intelligence` |
| Dataset ingestion | `node dist/worker-entrypoint.js` | `WORKER_TYPE=dataset` |
| Render pool | `node dist/worker-entrypoint.js` | `WORKER_TYPE=render` |
| AI pool | `node dist/worker-entrypoint.js` | `WORKER_TYPE=ai` |

Supported selectors are `sync`, `xp`, `maintenance`, `resume-intelligence`,
`dataset`, `render`, `ai` and `all`. An unset or empty selector defaults to `all`, preserving the
local development fallback; typos fail before service imports/connections.
Use explicit roles in production.
`all` starts the union once and is intended for local development. There is no
separate orchestration-compensation consumer; `orch` and `orchestration` are
unsupported. The resume role runs the existing resume consumers and profile rebuild.
The `readiness` role runs all six Readiness consumers. The `xp` role also runs
streak recalculation and notifications. The Resume role includes both legacy
feature queues and session-based upload, ATS, embedding, semantic and recommendation
queues. Start all eight roles in production with API `ENABLE_WORKERS=false`.
Recurring work (mission generation, platform sync sweeps, cleanups) runs as durable
MongoDB-backed repeatable jobs (`job_schedulers`) registered by the maintenance role, not as timers
inside the API, so any number of API replicas produce each scheduled job once. Keep at least one
`maintenance` worker (or an `all` process) running, otherwise nothing triggers the schedules.
Shutdown allows nine seconds for startup/drain/disconnect, then exits nonzero on a
deadline failure; unfinished work is recovered through expiring lease recovery.

The render role (`domain-og-render` and `dossier-render` queues) draws the 1200x630 share cards served at
`GET /api/v1/profile/public/:username/og.png` with satori and resvg. The API only queues a job and
waits up to eight seconds for the stored card; if no render worker is running it answers `503` with
`Retry-After`, so deploy at least one `render` service wherever the API serves public profiles. Set
`PUBLIC_API_URL` on the API to its public origin so the `/u/:username` share page can emit an absolute
`og:image`; without it (production default) the static preview image stays in place. The Docker image
ships the bundled Inter font under `assets/fonts` (SIL OFL 1.1).

The same role renders the Verified Developer Dossier PDF (`POST /api/v1/profile/dossier`) in headless
Chromium with JavaScript off and every network request aborted. The PDF is written to the local-disk
object store under `$UPLOAD_DIR/render`, so the API and the render service must mount the same volume
(as with resume uploads). `GET /api/v1/profile/dossier` returns a signed download link that expires after
15 minutes; the links are HMAC-SHA256 signed with `OBJECT_STORAGE_SIGNING_SECRET`, which both services
must share and which is required in production. The render image needs a working Chromium for
Puppeteer, the same requirement the resume PDF export already has.

The ai role runs the `jd-parse` and `jd-score` queues (concurrency 4) for job target analysis, so model
calls never run in the `xp` or `sync` pools. It needs `GEMINI_API_KEY` or `OPENAI_API_KEY` for the model
steps; when neither is set, or the model call fails or returns something that does not pass validation,
the job still completes from the deterministic taxonomy analysis and the result carries
`analysisMode: taxonomy_only`. The job target storage adapter registers itself with `setJobTargetPort()`
(`backend/src/modules/job-targets/jobTarget.port.ts`); until it exists the workers fail jobs loudly instead
of storing anything.

The dataset role runs dataset ingestion independently. Backend `npm run worker:*`
commands use the same dispatcher; their positional role overrides `WORKER_TYPE`.
On SIGINT/SIGTERM, registered workers drain before MongoDB disconnects.
Startup failures clean up already registered workers and exit nonzero.

Use `docker-compose.prod.yml` for a local production simulation:

```bash
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f
```

> **Port note:** `docker-compose.prod.yml` publishes the API on host port **4000** by default and routes it to container port **3001**. Override only the host port with `API_PORT`. Development publishes container port 3001 directly.

### Distributed traces

Set `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` to the collector's full HTTP/JSON trace ingest URL, such as `http://otel-collector:4318/v1/traces`. You can also set `OTEL_EXPORTER_OTLP_ENDPOINT` to the base collector URL. Set `OTEL_SERVICE_NAME` per deployment role to distinguish API and worker spans. Without an endpoint, the API and workers propagate trace IDs locally and skip exporting spans. Set `OTEL_SDK_DISABLED=true` to disable the SDK.

For custom process entry points, preload the built SDK with `node --import ./dist/instrumentation.js ...` before loading instrumented libraries. Exported spans keep trace IDs, timings, operation names, and status codes. The exporter drops request URLs, database arguments, and exception bodies.

The transactional outbox stores the active W3C `traceparent` when writing an event. The relay restores that parent around each enqueue so the MongoDB job queue carries the trace into the consumer job. Existing events without a valid parent start their own queue trace.

### Dead-lettered outbox events

After 10 failed publishes the relay marks an outbox event `dead`. Admins can recover them through `/api/v1/ops/outbox/dlq` (also served on `/api/v2`):

| Endpoint | Purpose |
|----------|---------|
| `GET /ops/outbox/dlq?type=&status=dead\|archived&page=&pageSize=` | Dead events, oldest first, with failure reason, last attempt time and a payload snippet |
| `GET /ops/outbox/dlq/:eventId` | Full payload and the change history |
| `POST /ops/outbox/dlq/:eventId/retry` | Back to `pending` with `attempts: 0`; the relay publishes it on its next poll |
| `POST /ops/outbox/dlq/retry` | Batch retry: `{ "eventIds": [...] }`, `{ "type": "..." }` or `{ "all": true }`, up to 500 per call |
| `PATCH /ops/outbox/dlq/:eventId` | Replace the payload of a dead event (`{ "payload": {...} }`). Types with a known schema are validated against it |
| `DELETE /ops/outbox/dlq/:eventId` | Archive an event that cannot be recovered. Archived events are never published |

Every change only applies while the event is still in the expected state (a second concurrent retry gets `409`) and writes an `OutboxAuditLog` row in the same transaction. All write bodies accept an optional `note`.

From `backend/` with `MONGODB_URI` exported:

```bash
npm run outbox:dlq -- list [--type <type>] [--archived] [--limit <n>]
npm run outbox:dlq -- retry <eventId>
npm run outbox:dlq -- retry-all [--type <type>]
npm run outbox:dlq -- archive <eventId>
npm run outbox:dlq -- purge [--older-than <days>]   # deletes archived events, default 30 days after archiving
```

The CLI uses the same service, so its changes are audited too (actor `via: cli` with the OS user name). A purged event's last state is kept in its `purged` audit row.


---

## Database Migrations

Build the backend and explicitly export the target database's `MONGODB_URI`
before running these commands from `backend/`:

```bash
npm run build
pnpm migrate:status
pnpm migrate:up
pnpm migrate:down --step=1
```

The npm equivalents are `npm run migrate:status`, `npm run migrate:up`, and
`npm run migrate:down -- --step=1`. Run `up` as a release step before starting
the new API or rolling out workers. The production API checks the ledger before
listening and exits if migrations are pending, changed, or locked. Rollback
reverses the latest applied batch by default. Roll back the application with the
schema, since the newer API requires its migrations to be applied.

Replica sets and sharded clusters commit each migration's writes and ledger entry
together. Rollback uses one transaction per batch. On standalone MongoDB,
take a backup first. A failed or interrupted operation can leave partial writes
and a `recovery` marker in `schema_migrations`. Resolve the partial writes using the
migration's `up` and `down` definitions and your backup, then reconcile the ledger
with the verified database state before retrying. If the runner crashed or a
transaction's commit outcome is unknown, confirm it has stopped and verify the
database and ledger before clearing the `runner` record in
`schema_migration_locks`. The lock has no automatic expiry.

---

## Environment Variables

### Backend (required in production)


| Variable | Required | Default (dev) | Description |
|----------|----------|---------------|-------------|
| `NODE_ENV` | Yes | `development` | `production` in prod |
| `PORT` | No | `3001` | HTTP listen port |
| `MONGODB_URI` | Yes | `mongodb://localhost:27017/devtrack` | MongoDB connection string |
| `CORS_ORIGIN` | Yes | `http://localhost:5173` | Frontend origin - **must be HTTPS in production** |
| `OBJECT_STORAGE_SIGNING_SECRET` | Yes in prod | dev-only default | HMAC key (16+ characters) for signed dossier download links; share it between the API and the render service |
| `AUDIT_CHECKPOINT_SECRET` | Yes in prod (maintenance worker) | dev-only default | HMAC key that signs the daily `AuditCheckpoint` roots of the `ProfileAuditLog` hash chain. Keep it stable: rotating it makes existing checkpoints fail verification |
| `PUBLIC_API_URL` | No | `http://localhost:<PORT>` in dev, unset in prod | Public origin of the API, used for the absolute `og:image` link in `/u/:username` previews |
| `CLERK_SECRET_KEY` | Yes | - | Clerk backend secret |
| `REDIS_URL` | Legacy (unused) | - | Safe to remove only after confirming production Redis decommissioning checklist below |
| `OPENAI_API_KEY` | One of two | - | OpenAI for embeddings and intelligence |
| `GEMINI_API_KEY` | One of two | - | Google Gemini fallback |
| `GITHUB_TOKEN` | No | - | Raises GitHub API rate limits |
| `ENABLE_WORKERS` | No | - | Set `false` on API-only containers |
| `WORKER_TYPE` | No | `all` | Worker process selector |
| `SYNC_ENABLED` | No | `true` | Platform sync sweep (repeatable job on the maintenance worker; `false` removes it) |
| `SYNC_INTERVAL_MINUTES` | No | `15` (prod) | Sync sweep interval in minutes, applied by the maintenance worker at startup |
| `CLOSED_BETA` | No | `false` | Restrict access to beta users |
| `TRUST_PROXY` | No | unset | Number of reverse proxies in front of the API (`1` on Render and behind the compose nginx). See [Behind a reverse proxy](#behind-a-reverse-proxy) |
| `RATE_LIMIT_WINDOW_MS` | No | `900000` | Global rate limit window |
| `RATE_LIMIT_MAX_REQUESTS` | No | `100` | Max requests per window |

Copy `.env.example` (root) as a starting template for production.

#### Behind a reverse proxy

The rate limiters key requests by `req.ip`. Behind a proxy that is the proxy's own address unless Express is told to trust the `X-Forwarded-For` header, which means every user shares one bucket (for example 100 requests per 15 minutes for the whole app). Set `TRUST_PROXY` to the number of proxies between the internet and the API:

- Render web service: `TRUST_PROXY=1`
- `docker-compose.prod.yml` (nginx in front of `api`): `TRUST_PROXY=1`
- API exposed directly, no proxy: leave it unset

Only set it when a proxy really is in front. If the API is also reachable directly, clients can send their own `X-Forwarded-For` and pick any rate-limit bucket they like. Values must be a plain integer; anything else (including `true`) fails at startup.

> **Auth note:** DevTrack uses **Clerk** for authentication. The root `.env.example` templates all required environment variables for both Render and Vercel deployments.


### Frontend (build-time)

| Variable | Required | Default (dev) | Description |
|----------|----------|---------------|-------------|
| `VITE_API_BASE_URL` | Yes | `http://localhost:3001/api` | Backend API base URL |
| `VITE_CLERK_PUBLISHABLE_KEY` | Yes | - | Clerk frontend key |

Copy `frontend/.env.example` as a starting template.

> **Docker build note:** The frontend image accepts `VITE_API_BASE_URL` and `VITE_CLERK_PUBLISHABLE_KEY` build arguments, matching the variables read by the application. Both values are public client configuration embedded by Vite. Never pass `CLERK_SECRET_KEY` or another server-only secret as a frontend build argument.

---

## Docker Deployment

### Development full-stack

```bash
export VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_key
docker compose config
docker compose build
docker compose up --build
```


Services: `mongo` (7), `backend`, `frontend` (Nginx).

- Frontend: port 80, proxies `/api` to backend
- Backend: port 3001
- Requires `VITE_CLERK_PUBLISHABLE_KEY` in the shell or root `.env` for the frontend build. `backend/.env` is optional for Compose parsing but runtime features require the documented backend credentials.

### Production split topology

`docker-compose.prod.yml` defines:

- `api` - Express only, `ENABLE_WORKERS=false`
- `frontend` - Nginx serving the built app on host port 80 (`FRONTEND_PORT`); `/api` is proxied to the `api` service
- `worker-sync` (2 replicas), `worker-xp`, `worker-readiness`, `worker-resume`, `worker-dataset`, `worker-maint`
- `mongo` with health check

Focus completion requires a MongoDB replica set and an active `xp` worker. Set
`MONGODB_URI` to a replica-set connection for production Compose deployments,
whose bundled MongoDB service is standalone. Deploy the updated API and `xp`
worker together so the worker can drain both existing XP jobs and newly
committed focus events. A completed session returns its saved XP decision
immediately. XP, streaks, missions, activity and readiness update asynchronously.

Use `docker compose --env-file .env.production -f docker-compose.prod.yml ...`
when `.env.production` supplies values used in Compose interpolation (for example
`MONGODB_URI`, `MONGO_USER`, `MONGO_PASS`, or `API_PORT`). The file is also loaded
into backend containers when present; it is optional for configuration parsing.

`VITE_CLERK_PUBLISHABLE_KEY` is required to build the `frontend` image.

### Shell deploy script

```bash
./deploy.sh
```


Builds images from `docker-compose.prod.yml`, starts the containers, and checks the `api` health endpoint. It reads `.env.production` from the repo root.

---

## Frontend (Vercel)

1. Import the GitHub repo at https://vercel.com/new
2. Leave the root directory at the repository root so the build can access `packages/contracts`.
3. Framework preset: **Vite**
4. Install command: `npm ci --prefix frontend --include=dev`
5. Build command: `npm run build --prefix frontend`
6. Output directory: `frontend/dist`
7. Inject environment variables:
   - `VITE_API_BASE_URL=https://your-api.render.com/api`
   - `VITE_CLERK_PUBLISHABLE_KEY=pk_live_...`

Rollback: Vercel Dashboard - Deployments - select last working build - Promote to Production.

---

## Backend (Render)

### 1. Create project and services

1. Create a new Web Service at https://dashboard.render.com
2. Connect your GitHub repository
3. Create a separate service for each worker type

### 2. Backend API Service

1. Name: `devtrack-api`
2. Root directory: leave blank to use the repository root. The backend requires both `packages/ats-core` and `packages/contracts`.
3. Build command: `npm ci --prefix backend --include=dev && npm run build --prefix backend`
4. Start command: `cd backend && node dist/index.js`
5. Environment: `Node`
6. Set `ENABLE_WORKERS=false`

### 3. Worker Services

Create one Render service per worker type. Use the same repository root and build command as the API.


| Service Name | `WORKER_TYPE` | Start Command |
|---------------|---------------|---------------|
| `devtrack-sync` | `sync` | `cd backend && node dist/worker-entrypoint.js` |
| `devtrack-readiness` | `readiness` | `cd backend && node dist/worker-entrypoint.js` |
| `devtrack-xp` | `xp` | `cd backend && node dist/worker-entrypoint.js` |
| `devtrack-resume` | `resume-intelligence` | `cd backend && node dist/worker-entrypoint.js` |
| `devtrack-dataset` | `dataset` | `cd backend && node dist/worker-entrypoint.js` |
| `devtrack-render` | `render` | `cd backend && node dist/worker-entrypoint.js` |
| `devtrack-ai` | `ai` | `cd backend && node dist/worker-entrypoint.js` |
| `devtrack-maint` | `maintenance` | `cd backend && node dist/worker-entrypoint.js` |

### 4. Required Environment Variables (Render Dashboard)

| Variable | Value |
|----------|-------|
| `NODE_ENV` | `production` |
| `PORT` | `3001` |
| `MONGODB_URI` | From MongoDB Atlas |
| `CORS_ORIGIN` | `https://your-app.vercel.app` |
| `CLERK_SECRET_KEY` | From Clerk dashboard |
| `OPENAI_API_KEY` or `GEMINI_API_KEY` | Optional (runs in degraded AI mode if unset; set `REQUIRE_AI_KEYS=true` to require) |
| `ENABLE_WORKERS` | `false` (API only) |

### 5. Deployment Hook (GitHub Actions)

The `.github/workflows/deploy-production.yml` workflow triggers a redeploy of `devtrack-backend` on Render on every push to `main`.

Only **one** GitHub secret is required:

| Secret | Source |
|--------|--------|
| `RENDER_BACKEND_DEPLOY_HOOK` | Render Dashboard → `devtrack-backend` → Settings → Deploy Hook → Copy URL |

Health check: `GET /health`

### Staging backend

Create a separate Git-backed Render service and configure it with staging MongoDB, Clerk and frontend settings. Add the following settings to the GitHub `staging` environment.

| Setting | Type | Value |
|---|---|---|
| `RENDER_STAGING_SERVICE_ID` | Variable | ID of the staging Render service |
| `RENDER_STAGING_DEPLOY_HOOK` | Secret | Deploy hook for that service |
| `STAGING_API_ORIGIN` | Variable | HTTPS origin of the staging API, without an `/api` suffix |
| `VERCEL_STAGING_ORG_ID` | Variable | Organization ID for the staging Vercel project |
| `VERCEL_STAGING_PROJECT_ID` | Variable | Separate Vercel project with `frontend` as its Root Directory and staging Clerk configuration |
| `VERCEL_STAGING_TOKEN` | Secret | Token authorized for the staging Vercel project |

In GitHub Actions, run **Deploy to Staging** from a branch containing the updated workflow. Enter the branch, tag, or SHA to deploy, or leave `ref` empty to deploy the commit selected when dispatching. The workflow checks that the hook targets the configured staging service and sends the resolved commit SHA to Render. A started or queued deploy still needs confirmation in the Render dashboard. Check the deployed SHA and `GET /health` before running the signed-in smoke test.

The preview workflow deploys same-repository PRs to the staging Vercel project. The browser uses the preview's same-origin `/api` path, which Vercel proxies to the configured staging API. Fork PRs can run CI without deployment secrets. Confirm separately that the production Vercel project does not create branch previews against production services.

### DevTrack v2 release checks

1. Wait for PR checks, including **Resume browser flow**.
2. Verify the staging API and frontend are serving the same commit. With `ats-live-editor` enabled for a staging account, save work sourced from a completed task and a public merged PR. Reopen the variant and check both source links, the interview prompts, and any selected Job Target. With the flag off for another account, check that the editor remains gated.
3. Merge only after the staging checks pass. A push to `main` triggers production deployment. Verify API readiness and the same signed-in flow for a production pilot account before expanding the existing flag rollout. Disable the flag to pause the editor rollout if a regression appears.

---

## CI/CD

Workflows in `.github/workflows/`:

| Workflow | Trigger | Actions |
|----------|---------|---------|
| `pr-checks.yml` | PR to `main`/`develop` | Typecheck, lint, unit + integration tests, Docker build |
| `deploy-production.yml` | Push to `main` | Pings Render deploy hook → redeploys `devtrack-backend` |
| `deploy-staging.yml` | Manual (`workflow_dispatch`) | Deploys the selected Git commit to the separate Render staging service |
| `deploy-render.yml` | Disabled (legacy) | Superseded by `deploy-production.yml` |

> **Vercel (Frontend):** Vercel redeploys automatically via its native GitHub integration — no token or workflow step is needed. Verify at [vercel.com](https://vercel.com) → your project → **Settings → Git** → confirm your GitHub repo is connected and the production branch is set to `main`.

---

## Pre-deploy Checklist

- [ ] `CLERK_SECRET_KEY` and `VITE_CLERK_PUBLISHABLE_KEY` configured |
- [ ] `MONGODB_URI` points to production cluster |
- [ ] `CORS_ORIGIN` is HTTPS and matches the frontend URL |
- [ ] AI keys (`OPENAI_API_KEY` or `GEMINI_API_KEY`): Optional. Runs in degraded AI mode with deterministic fallbacks when omitted; set `REQUIRE_AI_KEYS=true` to enforce. |
- [ ] `ENABLE_WORKERS=false` on API containers |
- [ ] Worker services running with correct `WORKER_TYPE` |
- [ ] `VITE_API_BASE_URL` matches the deployed API URL (Render) |

---

## Monitoring

| Endpoint | Access | Purpose |
|----------|---------|---------|
| `GET /health` | Public | Liveness probe |
| `GET /health/detailed` | Admin | Dependency status |
| `GET /metrics` | Admin | Prometheus metrics |
| `GET /api/v1/ops/health` | Public | Ops module health |
| `GET /api/v1/ops/queues` | Ops auditor | Queue depths |
| `GET /api/v1/ops/metrics` | Ops auditor | Runtime metrics |

---

## Post-Deploy Verification

### Manual checklist

| Test | Expected |
|------|----------|
| Landing page loads | No console errors |
| Clerk sign-in | Redirect to dashboard |
| Dashboard | Stats, streak, missions render |
| DSA page | Platform stats and heatmap |
| Platform sync | Manual sync returns per-platform status |
| SSE events | Real-time updates after sync |
| Logout | Redirect to landing |

### Health endpoints

```bash
curl https://your-api.render.com/health
curl https://your-api.render.com/health/detailed  # requires admin auth
```

Kubernetes can use `/healthz` for lightweight process liveness and `/readyz`
for dependency and runtime readiness. Transient overload sheds traffic through
readiness rather than requesting a restart; an unresponsive process is still
subject to the orchestrator's liveness timeout.

Readiness returns 503 when event-loop p99 exceeds 500 ms or
`heapUsed / heapTotal` exceeds 0.90. Equality is healthy. Memory uses one
`process.memoryUsage()` snapshot of the allocated V8 heap, not RSS or the
configured maximum heap limit. The event-loop histogram uses 20 ms resolution
and independent one-second windows. The larger p99 of the previous and current
windows is used conservatively, so recovery can take up to two windows. The native
monitor starts with the module; the reset timer starts lazily on the first runtime
probe so import-only workers and tools do not inherit a new timer. Later probe
traffic never resets the histogram, and the sampler does not keep a process alive.

The response keeps dependency statuses and adds `eventLoop` and `heap` checks
plus `diagnostics` containing `eventLoopP99Ms`, `heapUsedBytes`, `heapTotalBytes`
and `heapRatio`. Invalid or not-yet-available telemetry is null and makes the
worker unready, including the short initial histogram warmup.


### Common issues


| Issue | Fix |
|-------|-----|
| CORS errors | Set `CORS_ORIGIN` to exact Vercel URL (HTTPS) |
| 401 on API calls | Verify `CLERK_SECRET_KEY` and frontend Clerk key match the same Clerk app |
| MongoDB connection failed | Check `MONGODB_URI` in Render variables |
| Blank frontend page | Verify `VITE_API_BASE_URL` in Vercel build env |
| Workers not processing | Confirm `MONGODB_URI` is reachable and worker services are running (or `ENABLE_WORKERS` is not `false`) |
| AI features unavailable | Set `OPENAI_API_KEY` or `GEMINI_API_KEY` |

---

## Related Docs

- [ARCHITECTURE.md](./ARCHITECTURE.md) - Worker topology and queue names
- [README.md](./README.md) - Local development setup

## Daily challenge tiers

Before deploying issue #96 to an existing database:

1. Stop API and sync workers that read or write daily challenges. Keep old
   versions stopped until the new version is deployed.
2. From `backend/`, explicitly set `MONGODB_URI` to the intended database and run
   `npm run migrate:daily-challenge-tiers`.
3. Deploy the new code and restart writers.

The migration first creates the unique `{ date: 1, difficulty: 1 }` index,
then removes the old unique date-only index. It is safe to rerun. No challenge
documents, completion counts, IDs, or XP transactions are rewritten. Existing
challenges remain the challenge for their date and tier; missing tiers are
created lazily. Fresh databases get the compound index from the model.

Difficulty is selected once per user per local day, using the existing streak
rules, the streak computed from the activity logs, and the user's local weekday.
The first read or completion check of the day stores it in
`dailychallengeassignments`, and later streak changes do not move it. The unique
`{ userId: 1, dayKey: 1 }` index comes from the versioned migration
`20261128105000-dailyChallengeAssignments`; apply it with the other migrations
(`npm run migrate:up`) before the new code serves traffic, including the sync
workers. Users have no stored assignment on the day of the deploy, so their tier
is picked again on the first request after it. Completion and rewards are tracked
per tier through the existing user/challenge XP ledger key. New tier completion
counts start at zero.

Do not roll back to date-only uniqueness after multiple tiers exist without a
separate data migration. This command does not perform that rollback.

## Public snapshot rebuild coordination

Public profile reads and portfolio-cache fills share one in-flight snapshot rebuild
per owner in each process and coordinate across instances via the MongoDB-backed
`devtrack:profile:compute:<userId>` distributed lock. A contending process polls
for the new MongoDB snapshot with a three-second budget, then returns a retryable
503 rather than computing unlocked. Publication/privacy checks and individual view
accounting remain per request.

## Redis Retirement & Migration Notes

> **Status: Production Redis decommissioning is NOT yet complete.** Do not flush or delete production Redis until all verification steps below are confirmed.

### Pre-Decommissioning Checklist
1. Snapshot legacy Redis keys/counts read-only (`waiting`, `active`, `delayed`, `failed`, repeatable entries, `*-dlq`, `devtrack:ai:quota:*`, `league:*`) and back up MongoDB Atlas.
2. Confirm all production API and worker services are running the MongoDB-only release (`03103418` or newer) and verify zero active Redis traffic.
3. Verify required MongoDB collections and indexes exist in production (`background_jobs`, `job_schedulers`, `distributed_locks`, `rate_limit_buckets`, `idempotency_records`, `ai_daily_quotas`, `sse_events`, `sse_counters`, `ephemeral_kv`).
4. If any unprocessed legacy `delayed` / `failed` / `*-dlq` jobs remain in Redis, export them for manual triage before retirement (do not auto-replay without idempotency review).
5. Observe MongoDB CPU, IOPS, lock contention, queue depth, and lease recovery for 48–72 hours.
6. Only after zero Redis traffic and a clean soak period, remove obsolete `REDIS_*` env vars from Render and decommission Redis.

### Rollback Plan
1. Keep the prior `ioredis`/`bullmq` commit/image pinned and existing Redis env vars untouched during the 48–72h soak window.
2. If critical regressions occur, roll back API and worker deployments to that prior image.
3. Inspect any in-flight documents in `background_jobs` (`status: { $in: ['pending', 'delayed', 'running'] }`) and replay as needed before resuming.
4. No destructive MongoDB schema drops are required; the new collections are purely additive.

## Contest reminder email scheduling

Set `RESEND_API_KEY` and `CONTEST_REMINDER_EMAIL_FROM` on Render. Use the maintenance worker when it runs continuously. For an API-only deployment, deploy `infra/contest-reminder-cron` on Cloudflare and set `DEVTRACK_API_ORIGIN` to the HTTPS origin of the Render backend. Store the same random `CONTEST_REMINDER_CRON_TOKEN` (at least 32 characters) as a secret in Render and Cloudflare. The Cloudflare Worker has no public URL and invokes the reminder sweep every minute.
