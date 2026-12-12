# DevTrack — All-in-One Developer Progress, DSA & Career Readiness Tracker

<div align="center">

> **Live App:** [https://dev-track.app](https://dev-track.app) • **Docs:** [https://dev-track.app/docs](https://dev-track.app/docs) • **Journal:** [https://dev-track.app/blog](https://dev-track.app/blog) • **AI Reference (`llms.txt`):** [https://dev-track.app/llms.txt](https://dev-track.app/llms.txt)

[![TypeScript](https://img.shields.io/badge/typescript-v5.9-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/react-v19.2-61dafb?style=for-the-badge&logo=react)](https://react.dev/)
[![Express](https://img.shields.io/badge/express-v5.1-000000?style=for-the-badge&logo=express)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/mongodb-v7-47a248?style=for-the-badge&logo=mongodb)](https://www.mongodb.com/)
[![Redis](https://img.shields.io/badge/redis-v7-dc382d?style=for-the-badge&logo=redis)](https://redis.io/)
[![CI Status](https://img.shields.io/badge/ci-passing-brightgreen?style=for-the-badge&logo=githubactions)](https://github.com/VarshithReddy2006/DevTrack/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

<p align="center">
  <b>All-in-one developer progress tracker for DSA, LeetCode, Codeforces, CodeChef, System Design, Core CS, Projects, Pluto AI, and ATS Resumes.</b><br />
  <a href="https://dev-track.app">DevTrack</a> connects competitive programming telemetry, GitHub project milestones, linear CS study flows, no-spoiler AI mentoring, and ATS resume audits into measurable engineering career readiness.
</p>

[Features](#key-features) • [Growth Loop](#the-growth-loop-workflow) • [Architecture](#system-architecture) • [Frontend Routes](#frontend-routes) • [Quick Start](#quick-start--installation) • [Workers & Migrations](#workers--migrations) • [Testing](#testing--verification) • [API Routes](#canonical-api-routes-apiv1) • [Deployment & SEO](#deployment-seo--geo) • [Contributing](#contributing)

</div>

---

## Why DevTrack?

Developers spend hundreds of hours across disconnected silos: solving algorithm challenges on LeetCode and Codeforces, reading scattered System Design blogs, pushing repositories to GitHub, and drafting resumes in isolation. Raw solve counts rarely show **how ready an engineer actually is for a target role**.

**DevTrack closes this loop.** It maps platform solves onto a structured **24-topic DSA V2 curriculum**, pairs it with linear **System Design & Core CS flows**, grounds **Pluto AI** in your real progress (with a **No-Spoiler Hint Mode**), tracks **milestone project proof**, and audits **ATS resume alignment** in one Studio Daylight workspace.

---

## The Growth Loop Workflow

```mermaid
graph TD
    A["1. Platform Sync & Resume Audit"] -->|Sync LeetCode/Codeforces/CodeChef/GitHub & ATS baseline| B["2. Target Role & Readiness Engine"]
    B -->|Calibrate Backend, Full Stack, Frontend, or DevOps gaps| C["3. DSA V2 & Core CS Concept Flows"]
    C -->|Practice 24 DSA topics + System Design, OS, DBMS, CN, OOPs| D["4. Pluto AI & Milestone Projects"]
    D -->|Get non-spoiler hints & ship verified repo milestones| E["5. 5-Axis Readiness & Public Proof"]
    E -->|Generate ATS-calibrated bullets & /u/:username portfolio| B
```

1. **Sync & Baseline:** Connect LeetCode, Codeforces, CodeChef, and GitHub handles or upload a PDF/DOCX resume for an ATS parser audit.
2. **Target Role Calibration:** Select **Backend Engineer**, **Full Stack Developer**, **Frontend Engineer**, or **DevOps Engineer** to weight readiness dimensions and roadmap gaps.
3. **DSA V2 & Core CS Mastery:** Progress through 24 DSA topics across 4 stages (Foundations, Core Data Structures, Interview Mastery, Advanced DSA) alongside linear System Design, OS, DBMS, Computer Networks, and OOPs flows with downloadable PDF revision handbooks.
4. **Pluto AI Mentoring:** Ask Pluto for conceptual explanations, revision notes, or **No-Spoiler Hints** (or click **Explain in Chat** directly on any DSA problem).
5. **Ship & Prove:** Track project milestones (`Spec` -> `Core Build` -> `Verified`), export ATS-calibrated resume bullets, and share a public engineering portfolio at `/u/:username`.

---

## Key Features

| Domain | Capabilities | Source Module |
|---|---|---|
| **DSA V2 & Contests** | 24-topic progressive curriculum, multi-platform sync (LeetCode, Codeforces, CodeChef, GitHub), rolling 365-day heatmap, topic analytics, and contest hub. | `backend/src/modules/dsa` & `contests` |
| **Pluto AI Copilot** | Grounded engineering AI assistant with No-Spoiler Hint Mode, DSA/Core CS context retrieval, progress-aware recommendations, and SSE streaming. | `backend/src/modules/coaching` & `ai` |
| **Readiness & Core CS** | 5-axis placement radar, adaptive roadmaps, System Design / OS / DBMS / CN / OOPs concept flows, PDF revision vault, and SM-2 spaced repetition (`@devtrack/sm2`). | `backend/src/modules/readiness` & `revision` |
| **Resume Intelligence & ATS** | PDF/DOCX parsing, deterministic ATS scoring (`@devtrack/ats-core`), bullet revision history, job-target JD matching, and evidence verification. | `backend/src/modules/resume` & `job-targets` |
| **Projects & Portfolio** | Milestone-tracked project workspace, GitHub repository verification, and shareable public portfolio (`/u/:username`) with Open Graph metadata. | `backend/src/modules/projects` & `profile` |
| **Gamification & Real-Time** | Transactional XP ledger, consecutive-day streaks, daily missions, leagues, and singleton Redis-backed SSE WebChannels. | `backend/src/modules/xp`, `streak` & `shared/sse` |
| **Operations & Privacy** | BullMQ queue telemetry, DLQ inspection/replay, Prometheus `/metrics`, GDPR data export, and cascading account erasure. | `backend/src/modules/ops` & `privacy` |

---

## System Architecture

```mermaid
graph TD
    subgraph "Client Layer (React 19 + Vite 8)"
        UI[AppShell & Router] --> Dash[Dashboard & Pluto AI]
        UI --> ResView[Resume, ATS & Job Targets]
        UI --> ReadView[DSA V2, Readiness & Core CS]
        UI --> SSEClient[useSse Hook / Singleton Channel]
    end

    subgraph "API & Gateway Layer (Express 5.1)"
        AuthMw[Clerk JWT Cache & Rate Limiters] --> API[Compressed REST API /api/v1]
        SSEClient <-->|Persistent EventSource| SSEH[SSE WebChannel Handler]
    end

    subgraph "Background Engine (BullMQ)"
        WorkerCluster[Worker Runtime] --> PS[Platform Sync & Scrapers]
        WorkerCluster --> PDF[Resume Upload, ATS & Embedding Workers]
        WorkerCluster --> Saga[XP, Streak & Readiness Workers]
    end

    subgraph "Data & Caching"
        DB[(MongoDB 7.0+ Replica Set)]
        Redis[(Redis 7.0+ Cache, Pub/Sub & Queues)]
    end

    API --> DB
    API <--> Redis
    Saga --> DB
    SSEH <--> Redis
    WorkerCluster <--> Redis
```

### Architectural Tenets
* **Performance & Caching:** HTTP `compression` middleware, short-TTL SHA-256 verified-JWT caching (`auth.ts`), Redis `cacheManager` with bounded in-memory fallback (`memoryFallback: true`), `.lean()` MongoDB reads, and parallelized Readiness/DSA queries.
* **Singleton SSE WebChannel:** Browser clients share one persistent `EventSource` connection per tab via `sse-manager`, backed by Redis pub/sub.
* **Transactional XP & Ledger Integrity:** XP awards commit the aggregate balance and immutable `XpTransaction` ledger row atomically in a MongoDB transaction.
* **Non-Blocking Background Queues:** Platform scraping, resume parsing, JD matching, and dossier rendering run on isolated BullMQ workers (`backend/src/worker-entrypoint.ts`, `ENABLE_WORKERS=false` on API containers).
* **Graceful AI Degradation:** When `NVIDIA_API_KEY`, `GROQ_API_KEY`, `OPENAI_API_KEY`, or `GEMINI_API_KEY` are unset, deterministic scoring and template fallbacks keep workflows operational.

---

## Tech Stack

| Domain | Technologies | Details |
|---|---|---|
| **Frontend** | React 19, Vite 8, TypeScript 5.9 | Tailwind CSS 4, Framer Motion 12, Zustand 5, TanStack Query 5, Axios, Clerk React |
| **Backend** | Express 5.1, Node.js 22.13+ / 24+, TypeScript 5.9 | Mongoose 8.14, BullMQ 5.76, ioredis 5.10, Zod 3.24, Helmet 8.1, Compression, Clerk Express |
| **Shared Packages** | npm Workspaces (`packages/*`) | `@devtrack/ats-core`, `@devtrack/contracts` (OpenAPI), `@devtrack/sm2` |
| **Datastores** | MongoDB 7.0+, Redis 7.0+ | MongoDB replica set for transactional persistence; Redis for caching, pub/sub, and BullMQ |
| **AI & Parsing** | NVIDIA / Groq / Ollama / Gemini / OpenAI | `@google/generative-ai`, `openai`, `pdf-parse`, `mammoth`, `tesseract-ocr`, `typst` |
| **Testing & Load** | Vitest 4, Playwright, k6 | Unit, integration, browser E2E, and `infra/k6` load-test budgets |
| **Deployment** | Docker Compose, Render, Vercel | Local MongoDB/Redis via `docker-compose.yml`; Render (API/Workers) & Vercel (Pre-rendered SPA) |

---

## Frontend Routes

### Public & Editorial Routes (Pre-rendered for SEO & GEO)
| Route | View | Description |
|---|---|---|
| `/` | Landing Page | Studio Daylight marketing showcase with FAQ & interactive hero preview |
| `/about` | About | Engineering philosophy and product architecture |
| `/docs` | Documentation | Setup guides for platform sync, DSA V2, Pluto AI, projects, and ATS |
| `/blog`, `/blog/:slug` | Engineering Journal | Technical essays on concept flows, deep work, and verifiable proof |
| `/careers`, `/contact` | Careers & Contact | Open roles and team contact form |
| `/u/:username` | Public Portfolio | Shareable developer proof page with server-rendered OG metadata |

### Authenticated Studio Routes
| Route | View | Description |
|---|---|---|
| `/dashboard` | Dashboard | Unified telemetry, daily missions, and activity overview |
| `/pluto` | Pluto AI | All-in-one grounded engineering AI tutor & No-Spoiler Hint workspace |
| `/projects` | Projects | Milestone-tracked project workspace with GitHub verification |
| `/resume` | Resume Intelligence | Resume upload, ATS score breakdown, audit, and live bullet editor |
| `/resume/targets` | Job Targets | Job description matching and keyword gap analysis |
| `/readiness` | Readiness Intelligence | 5-axis placement radar, DSA V2 (`24` topics), Roadmaps, and Core CS flows |
| `/contests` | Contest Hub | Upcoming competitive programming contests across platforms |
| `/profile` | Profile & Portfolio | Account settings, platform handles, and public portfolio links |

---

## Repository Structure

```text
DevTrack/
├── .github/workflows/            # CI/CD workflows (pr-checks, deploy workflows)
├── backend/                      # Express 5 REST API & BullMQ Background Workers
│   ├── src/
│   │   ├── config/               # Zod environment validation, AI providers, trust proxy
│   │   ├── db/
│   │   │   ├── migrations/       # Standalone schema & index migrations
│   │   │   └── models/           # Mongoose schemas
│   │   ├── middleware/           # Clerk JWT cache, rate limiters, Zod validation, error handling
│   │   ├── modules/              # Domain controllers, services, routes, and workers
│   │   ├── routes/               # Canonical /api/v1 route registry and DLQ routes
│   │   ├── shared/               # Redis singletons, cacheManager, BullMQ queues, SSE, logger
│   │   ├── workers/              # Modular BullMQ worker runtime & role definitions
│   │   ├── server.ts             # Express HTTP server entrypoint
│   │   └── worker-entrypoint.ts  # Standalone BullMQ worker entrypoint
│   └── package.json
├── frontend/                     # React 19 Client SPA (light-theme default)
│   ├── public/                   # robots.txt, sitemap.xml, llms.txt, llms-full.txt, IndexNow key
│   ├── scripts/                  # prerender-public.mjs & ping-indexnow.mjs
│   ├── src/
│   │   ├── components/           # Reusable UI primitives, landing components, AppShell, modals
│   │   ├── features/             # Scoped domain modules (Resume, Readiness, Contests, Leagues)
│   │   ├── hooks/                # usePageSeo, useIsDarkMode, custom hooks
│   │   ├── pages/                # Public & authenticated route views
│   │   ├── router/               # React Router configuration & feature-flag guards
│   │   ├── services/             # Axios API clients
│   │   └── store/                # Zustand client state stores
│   ├── e2e/                      # Playwright end-to-end specs
│   └── package.json
├── infra/k6/                     # k6 load test scripts (read-paths, sse-1000, write-mix)
├── packages/                     # Workspace packages (@devtrack/ats-core, contracts, sm2)
├── docker-compose.yml            # Local MongoDB (replica set rs0) + Redis
├── docker-compose.prod.yml       # Production containerized topology
└── package.json                  # Root workspace scripts
```

---

## Quick Start & Installation

### Prerequisites
* **Node.js:** `22.13.0+` (22.x LTS) or `24.0.0+` (Node 23 is unsupported by locked dependencies).
* **npm:** `>= 9.0.0`
* **Docker Desktop:** For local MongoDB (`rs0` replica set) and Redis.
* **Clerk Account:** Free account at [clerk.com](https://clerk.com) for authentication keys.

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/VarshithReddy2006/DevTrack.git
cd DevTrack
npm run install-all
```

### 2. Configure Environment Variables
```bash
# macOS / Linux
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# Windows PowerShell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Required keys:
* **`backend/.env`**:
  ```env
  PORT=3001
  NODE_ENV=development
  MONGODB_URI=mongodb://localhost:27017/devtrack?replicaSet=rs0
  REDIS_URL=redis://localhost:6379
  CLERK_SECRET_KEY=sk_test_...
  ```
* **`frontend/.env`**:
  ```env
  VITE_API_BASE_URL=http://localhost:3001/api/v1
  VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
  ```

Optional & production keys (`backend/.env`):
* `NVIDIA_API_KEY` / `GROQ_API_KEY` / `OPENAI_API_KEY` / `GEMINI_API_KEY`: Enable LLM-backed Pluto AI, embeddings, semantic matching, and wording suggestions (falls back to deterministic mode if omitted).
* `REQUIRE_AI_KEYS=true`: Enforce AI credentials at startup in production.
* `GITHUB_TOKEN`: Higher rate limits for GitHub repository verification and sync.
* `CORS_ORIGIN` / `PUBLIC_API_URL`: Allowed frontend origin(s) and public API base URL.

### 3. Start Local Infrastructure
```bash
npm run dev:infra
```
Launches MongoDB (initialized as single-member replica set `rs0` for transactional XP/revision writes) on `27017` and Redis on `6379`.

### 4. Launch DevTrack
```bash
# Option A — Frontend SPA + Backend API
npm run dev

# Start background BullMQ workers in a second terminal (optional, for async jobs)
npm run dev:workers

# Option B — Full containerized stack
docker compose up --build
```

| Service | Address | Description |
|---|---|---|
| **Frontend Application** | [http://localhost:5173](http://localhost:5173) | React 19 Client SPA |
| **Backend REST API** | [http://localhost:3001](http://localhost:3001) | Express 5.1 `/api/v1` Gateway |
| **API Health Probe** | [http://localhost:3001/health](http://localhost:3001/health) | System, MongoDB, and Redis health status |

If either default port is occupied, `npm run dev` selects free ports and prints the frontend URL to open. Vite proxies local API requests to the selected backend port.

---

## Workers & Migrations

### BullMQ Worker Roles
[worker-entrypoint.ts](./backend/src/worker-entrypoint.ts) supports running all queues or isolated worker roles via `WORKER_TYPE` or CLI argument:
* `sync`, `xp`, `maintenance`, `readiness`, `resume-intelligence`, `dataset`, `render`, `ai`, `all`

```bash
# Run all workers
npm run dev:workers

# Run a specific worker role
npm run worker:sync --prefix backend
npm run worker:resume-intelligence --prefix backend
```

### Database Migrations
Standalone migrations live in `backend/src/db/migrations/` and run against `MONGODB_URI`:
```bash
npm run migrate:up --prefix backend
npm run migrate:status --prefix backend
```

---

## Testing & Verification

```bash
# Backend unit & module tests
npm test --prefix backend

# Backend TypeScript check & database integration tests
npm run build --prefix backend
npm run test:integration --prefix backend

# Frontend unit & component tests
npm run test:unit --prefix frontend

# Frontend production build + bundle check + static SEO prerendering
npm run build --prefix frontend

# Playwright E2E tests (requires running stack)
npm run test:e2e --prefix frontend

# k6 load tests (requires k6)
npm run test:load:reads
npm run test:load:writes
```

---

## Canonical API Routes (`/api/v1`)

All primary endpoints are mounted in [routes/index.ts](./backend/src/routes/index.ts) under `/api/v1` (with `/api/system/dlq` for DLQ administration and `/api/v1/events` for SSE):

| Module | Path Prefix | Auth | Description |
|---|---|---|---|
| **Auth** | `/auth` | Clerk JWT | Identity synchronization, SSE handshake, and session checks |
| **Dashboard** | `/dashboard` | Required | Cached aggregated metrics, active missions, and activity summaries |
| **Projects** | `/projects` | Required | Project milestones, task CRUD, priority sorting, and GitHub links |
| **DSA & Contests** | `/dsa`, `/contests`, `/daily-challenge` | Required | DSA V2 problem tracking, heatmaps, topic analytics, contests, and daily challenges |
| **Platforms** | `/platforms` | Required | LeetCode, Codeforces, CodeChef, and GitHub sync |
| **Resume & ATS** | `/resume`, `/resume-intelligence`, `/job-targets`, `/evidence` | Required | Upload, ATS scoring, bullet revisions, JD matching, and evidence ledger |
| **Pluto AI & Recommendations** | `/coaching`, `/recommendations`, `/ai` | Required | Pluto AI chat, no-spoiler hints, coaching guidance, and AI quota status |
| **Readiness & Revision** | `/readiness`, `/revision` | Required | 5-axis placement radar, roadmaps, CS/System Design flows, and SM-2 cards |
| **Gamification** | `/xp`, `/streak`, `/missions`, `/leagues` | Required | Transactional XP, streaks, daily missions, and leagues |
| **Profile & Portfolio** | `/profile`, `/portfolio`, `/settings`, `/onboarding` | Required | User profile, public portfolio/custom domain, settings, and onboarding |
| **Search, Ops & Privacy** | `/search`, `/ops`, `/flags`, `/privacy` | Required / Admin | Global search, ops telemetry, feature flags, GDPR export, and account erasure |

---

## Deployment, SEO & GEO

* **Frontend (Vercel):** Configured via [frontend/vercel.json](./frontend/vercel.json) (or containerized with [frontend/Dockerfile](./frontend/Dockerfile) + [nginx.conf](./frontend/nginx.conf)). `npm run build --prefix frontend` pre-renders 10 public routes via [prerender-public.mjs](./frontend/scripts/prerender-public.mjs).
* **SEO & GEO Discovery:** Serves [robots.txt](./frontend/public/robots.txt), [sitemap.xml](./frontend/public/sitemap.xml), [llms.txt](./frontend/public/llms.txt), [llms-full.txt](./frontend/public/llms-full.txt), `JSON-LD` (`Organization`, `WebSite`, `SoftwareApplication`, `FAQPage`), and IndexNow (`npm run seo:indexnow --prefix frontend` after deploy).
* **Backend & Workers (Render / Docker):** Built via [backend/Dockerfile](./backend/Dockerfile) and orchestrated in production with [docker-compose.prod.yml](./docker-compose.prod.yml).
* See [DEPLOYMENT.md](./DEPLOYMENT.md) for full environment variable matrices, Render/Vercel setup, and production checklists.

---

## Security & Performance Hardening

* **Tiered Rate Limiting:** Auth, sync, resume polling, and AI endpoints enforce scoped rate limits ([rateLimitAdvanced.ts](./backend/src/middleware/rateLimitAdvanced.ts)).
* **Input Sanitization & Validation:** Request payloads are validated with Zod schemas and sanitized against NoSQL operator injection ([validation.ts](./backend/src/middleware/validation.ts)).
* **CORS & Security Headers:** Strict origin allowlisting combined with Helmet CSP/HSTS headers ([server.ts](./backend/src/server.ts)).
* **Abuse Mitigation:** XP and streak progression validate solve/session invariants inside transactional sagas ([xp.service.ts](./backend/src/modules/xp/xp.service.ts)).

---

## Contributing

1. Read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening issues or pull requests (commits require DCO sign-off via `git commit -s`).
2. Verify builds and tests locally before pushing:
   ```bash
   npm run build
   npm test --prefix backend
   npm run test:unit --prefix frontend
   ```

---

## License

DevTrack is licensed under the [MIT License](LICENSE).
