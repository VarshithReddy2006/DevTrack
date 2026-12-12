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

[Features](#key-features) • [Growth Loop](#the-growth-loop-workflow) • [Architecture](#system-architecture) • [Frontend Routes](#frontend-routes) • [Quick Start](#quick-start--installation) • [Workers & Migrations](#workers--migrations) • [Testing](#testing--verification) • [API Routes](#canonical-api-routes-apiv1) • [Deployment](#deployment) • [Contributing](#contributing)

</div>

---

## Why DevTrack?

Developers spend hundreds of hours across disconnected silos: solving algorithm challenges on LeetCode and Codeforces, pushing repositories to GitHub, and drafting resumes in isolation. These activities rarely provide unified feedback on **how close a developer is to their target engineering role**.

**DevTrack closes this loop.** It ingests coding telemetry, evaluates competencies against role benchmarks, identifies high-priority gaps, and feeds them directly into daily focus blocks so every hour invested translates into measurable career readiness.

---

## The Growth Loop Workflow

```mermaid
graph TD
    A["1. Profile & Resume Diagnostics"] -->|Extract verified proficiencies & ATS gaps| B["2. Career Intent & Job Targets"]
    B -->|Set target roles, competencies & job descriptions| C["3. Roadmap Intelligence OS"]
    C -->|Generate prioritized, dependency-aware pathway| D["4. Focus Mode & Daily Missions"]
    D -->|Solve problems, log hours & ship project tasks| E["5. XP, Streaks & Activity Telemetry"]
    E -->|Update mastery benchmarks & resolve blockers| F["6. Dynamic Roadmap Recalculation"]
    F -->|Adaptive skill realignment & next mission dispatch| C
```

1. **Intake & Diagnostics:** Upload a PDF/DOCX resume or sync coding platforms to establish an audited baseline.
2. **Gap Analysis:** Compare verified proficiencies against target role requirements and job descriptions.
3. **Personalized Roadmaps:** Sequence skill gaps into a dependency-aware milestone pathway with CS & System Design revision packs.
4. **Active Focus Execution:** Tackle daily missions with persistent Pomodoro/stopwatch timers, sprint checklists, and Zen mode.
5. **Telemetry & Rewards:** Activity triggers transactional progression sagas that award XP, maintain streaks, and update readiness scores.
6. **Adaptive Realignment:** Roadmaps and recommendations recalculate as skills are mastered.

---

## Key Features

| Domain | Capabilities | Source Module |
|---|---|---|
| **DSA Intelligence & Contests** | Multi-platform sync (LeetCode, Codeforces, CodeChef, GitHub), daily challenge indexing, topic mastery, and contest tracking. | `backend/src/modules/dsa` & `contests` |
| **Resume Intelligence & ATS** | PDF/DOCX parsing, deterministic ATS scoring (`@devtrack/ats-core`), bullet revision history, job-target JD matching, and evidence verification. | `backend/src/modules/resume` & `job-targets` |
| **Career Readiness & Revision** | Diagnostic benchmarks, adaptive roadmap sequencing, CS/System Design concept flows, and spaced-repetition revision (`@devtrack/sm2`). | `backend/src/modules/readiness` & `revision` |
| **Focus Mode & Mission Control** | Daily missions, persistent Pomodoro/stopwatch timers, sprint checklists, and automated streak upkeep. | `backend/src/modules/focus` & `missions` |
| **Gamification & Progression** | Transactional XP ledger, non-linear leveling, and consecutive day streaks with freeze protection. | `backend/src/modules/xp` & `streak` |
| **Project Workspace** | Project and task Kanban boards, priority tracking, and GitHub repository linkages. | `backend/src/modules/projects` |
| **Real-Time WebChannels** | Singleton Server-Sent Events (SSE) backed by Redis pub/sub for live job progress and workspace updates. | `backend/src/shared/sse` |
| **Operations & Privacy** | BullMQ queue metrics, DLQ inspection/replay, GDPR data export, and cascading account erasure. | `backend/src/modules/ops` & `privacy` |

---

## System Architecture

```mermaid
graph TD
    subgraph "Client Layer (React 19 + Vite 8)"
        UI[AppShell & Router] --> Dash[Dashboard & Focus Studio]
        UI --> ResView[Resume, ATS & Job Targets]
        UI --> ReadView[Readiness, Revision & Contests]
        UI --> SSEClient[useSse Hook / Singleton Channel]
    end

    subgraph "API & Gateway Layer (Express 5.1)"
        AuthMw[Clerk JWT Auth & Rate Limiters] --> API[Versioned REST API /api/v1]
        SSEClient <-->|Persistent EventSource| SSEH[SSE WebChannel Handler]
    end

    subgraph "Background Engine (BullMQ)"
        WorkerCluster[Worker Runtime] --> PS[Platform Sync & Scrapers]
        WorkerCluster --> PDF[Resume Upload, ATS & Embedding Workers]
        WorkerCluster --> Saga[XP, Streak & Readiness Workers]
    end

    subgraph "Data & Messaging"
        DB[(MongoDB 7.0+ Replica Set)]
        Redis[(Redis 7.0+ Pub/Sub & Queues)]
    end

    API --> DB
    Saga --> DB
    SSEH <--> Redis
    WorkerCluster <--> Redis
```

### Architectural Tenets
* **Lean Database Reads:** High-frequency dashboard and readiness endpoints use Mongoose `.lean()` to minimize hydration overhead.
* **Singleton SSE WebChannel:** Browser clients share one persistent `EventSource` connection per tab via `sse-manager`.
* **Transactional XP & Ledger Integrity:** XP awards commit the aggregate balance and immutable `XpTransaction` ledger row atomically in a MongoDB transaction.
* **Non-Blocking Background Queues:** Platform scraping, resume parsing, JD matching, and dossier rendering run on BullMQ workers (`backend/src/worker-entrypoint.ts`).
* **Graceful AI Degradation:** When `OPENAI_API_KEY` or `GEMINI_API_KEY` are unset, deterministic scoring and template fallbacks keep workflows functional.

---

## Tech Stack

| Domain | Technologies | Details |
|---|---|---|
| **Frontend** | React 19, Vite 8, TypeScript 5.9 | Tailwind CSS 4, Framer Motion 12, Zustand 5, TanStack Query 5, Axios, Clerk React |
| **Backend** | Express 5.1, Node.js 22.13+ / 24+, TypeScript 5.9 | Mongoose 8.14, BullMQ 5.76, ioredis 5.10, Zod 3.24, Helmet 8.1, Clerk Express |
| **Shared Packages** | npm Workspaces (`packages/*`) | `@devtrack/ats-core`, `@devtrack/contracts` (OpenAPI), `@devtrack/sm2` |
| **Datastores** | MongoDB 7.0+, Redis 7.0+ | MongoDB replica set for transactional persistence; Redis for caching, pub/sub, and BullMQ |
| **AI & Parsing** | Google Gemini, OpenAI, PDF/DOCX Parsers | `@google/generative-ai`, `openai`, `pdf-parse`, `mammoth` |
| **Testing** | Vitest 4, Playwright 1.48 | Unit, integration, and browser E2E suites |
| **Deployment** | Docker Compose, Render, Vercel | Local MongoDB/Redis via `docker-compose.yml`; Render (API/Workers) & Vercel (SPA) |

---

## Frontend Routes

| Route | View | Description |
|---|---|---|
| `/dashboard` | Dashboard | Unified telemetry, daily missions, and activity overview |
| `/focus` | Focus Studio | Pomodoro/stopwatch timer, sprint checklist, and Zen mode |
| `/projects` | Projects | Project and task Kanban board with GitHub integration |
| `/resume` | Resume Intelligence | Resume upload, ATS score breakdown, audit, and bullet editor |
| `/resume/targets` | Job Targets | Job description matching and keyword gap analysis |
| `/readiness` | Readiness & Roadmaps | Skill benchmarks, adaptive roadmaps, and CS/System Design flows |
| `/contests` | Contest Hub | Upcoming competitive programming contests across platforms |
| `/profile` | Profile & Portfolio | Account settings, platform handles, and public portfolio links |

---

## Repository Structure

```text
DevTrack/
├── .github/workflows/            # CI/CD workflows (pr-checks, deploy workflows)
├── backend/                      # Express 5 REST API & BullMQ Background Workers
│   ├── src/
│   │   ├── config/               # Zod environment validation and constants
│   │   ├── db/
│   │   │   ├── migrations/       # Standalone schema & index migrations
│   │   │   └── models/           # 103 Mongoose models
│   │   ├── middleware/           # Clerk JWT auth, rate limiters, validation, error handling
│   │   ├── modules/              # Domain controllers, services, routes, and workers
│   │   ├── routes/               # Canonical /api/v1 route registry and DLQ routes
│   │   ├── shared/               # Redis singletons, BullMQ queues, SSE, AI cache, logger
│   │   ├── workers/              # Modular BullMQ worker runtime & role definitions
│   │   ├── server.ts             # Express HTTP server entrypoint
│   │   └── worker-entrypoint.ts  # Standalone BullMQ worker entrypoint
│   └── package.json
├── frontend/                     # React 19 Client SPA
│   ├── src/
│   │   ├── components/           # Reusable UI primitives, AppShell, modals
│   │   ├── features/             # Scoped domain modules (Resume, Readiness, Focus, Contests)
│   │   ├── pages/                # Route views
│   │   ├── router/               # React Router configuration & feature-flag guards
│   │   ├── services/             # Axios API clients
│   │   └── store/                # Zustand client state stores
│   ├── e2e/                      # Playwright end-to-end specs
│   └── package.json
├── packages/                     # Workspace packages
│   ├── ats-core/                 # Deterministic ATS scoring & bullet analysis engine
│   ├── contracts/                # Shared API contracts & OpenAPI specification
│   └── sm2/                      # SM-2 spaced repetition algorithm
├── docs/                         # Architecture, conventions, and workflow guides
├── ARCHITECTURE.md               # System architecture overview
├── CONTRIBUTING.md               # Contribution & DCO sign-off guide
├── DEPLOYMENT.md                 # Deployment & environment guide
├── docker-compose.yml            # Local MongoDB (replica set rs0) + Redis
├── docker-compose.prod.yml       # Production containerized setup
├── package.json                  # Root workspace scripts
└── README.md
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
* `OPENAI_API_KEY` / `GEMINI_API_KEY`: Enable LLM-backed embeddings, semantic matching, and wording suggestions (falls back to deterministic mode if omitted).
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
[worker-entrypoint.ts](file:///c:/VARSHITHREDDY/projects/DevTrack/backend/src/worker-entrypoint.ts) supports running all queues or isolated worker roles via `WORKER_TYPE` or CLI argument:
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
npm run migrate:evidence-ledger --prefix backend -- up
npm run migrate:embedding-user-hash --prefix backend -- up
```

---

## Testing & Verification

```bash
# Backend unit & module tests (280+ suites, 3,680+ tests)
npm test --prefix backend

# Backend TypeScript check & database integration tests
npm run build --prefix backend
npm run test:integration --prefix backend

# Frontend unit & component tests (105 suites, 743 tests)
npm run test:unit --prefix frontend

# Frontend production build + bundle check
npm run build --prefix frontend

# Playwright E2E tests (requires running stack)
npm run test:e2e --prefix frontend
```

---

## Canonical API Routes (`/api/v1`)

All primary endpoints are mounted in [routes/index.ts](file:///c:/VARSHITHREDDY/projects/DevTrack/backend/src/routes/index.ts) under `/api/v1` (with `/api/system/dlq` for DLQ administration and `/api/v1/events` for SSE):

| Module | Path Prefix | Auth | Description |
|---|---|---|---|
| **Auth** | `/auth` | Clerk JWT | Identity synchronization, handshake, and session checks |
| **Dashboard** | `/dashboard` | Required | Aggregated metrics, active missions, and activity summaries |
| **Focus** | `/focus/sessions` | Required | Pomodoro/stopwatch sessions, pause/resume state, and checklists |
| **Projects** | `/projects` | Required | Project and task CRUD, priority sorting, and GitHub links |
| **DSA & Contests** | `/dsa`, `/contests`, `/daily-challenge` | Required | Solved problem tracking, platform contests, and daily challenges |
| **Platforms** | `/platforms` | Required | LeetCode, Codeforces, CodeChef, and GitHub sync |
| **Resume & ATS** | `/resume`, `/resume-intelligence`, `/job-targets`, `/evidence` | Required | Upload, ATS scoring, bullet revisions, JD matching, and evidence ledger |
| **Recommendations & AI** | `/recommendations`, `/coaching`, `/ai` | Required | Intelligence recommendations, coaching guidance, and AI quota status |
| **Readiness & Revision** | `/readiness`, `/revision` | Required | Role benchmarks, roadmaps, CS/System Design flows, and SM-2 cards |
| **Gamification** | `/xp`, `/streak`, `/missions` | Required | Transactional XP, streaks, and daily missions |
| **Profile & Portfolio** | `/profile`, `/portfolio`, `/settings`, `/onboarding` | Required | User profile, public portfolio/custom domain, settings, and onboarding |
| **Search, Ops & Privacy** | `/search`, `/ops`, `/flags`, `/privacy` | Required / Admin | Global search, ops telemetry, feature flags, GDPR export, and account erasure |

---

## Deployment

* **Frontend (Vercel):** Configured via [frontend/vercel.json](file:///c:/VARSHITHREDDY/projects/DevTrack/frontend/vercel.json) (or containerized with [frontend/Dockerfile](file:///c:/VARSHITHREDDY/projects/DevTrack/frontend/Dockerfile) + `nginx.conf`).
* **Backend & Workers (Render / Docker):** Built via [backend/Dockerfile](file:///c:/VARSHITHREDDY/projects/DevTrack/backend/Dockerfile) and orchestrated in production with [docker-compose.prod.yml](file:///c:/VARSHITHREDDY/projects/DevTrack/docker-compose.prod.yml).
* See [DEPLOYMENT.md](./DEPLOYMENT.md) for full environment variable matrices, Render/Vercel setup, and production checklists.

---

## Security & Performance Hardening

* **Tiered Rate Limiting:** Auth, sync, resume polling, and AI endpoints enforce scoped rate limits ([rateLimitAdvanced.ts](file:///c:/VARSHITHREDDY/projects/DevTrack/backend/src/middleware/rateLimitAdvanced.ts)).
* **Input Sanitization & Validation:** All request payloads are validated with Zod schemas before reaching controllers ([validation.ts](file:///c:/VARSHITHREDDY/projects/DevTrack/backend/src/middleware/validation.ts)).
* **CORS & Security Headers:** Strict origin allowlisting combined with Helmet CSP/HSTS headers ([server.ts](file:///c:/VARSHITHREDDY/projects/DevTrack/backend/src/server.ts)).
* **Abuse Mitigation:** XP and streak progression validate solve/session invariants inside transactional sagas ([xp.service.ts](file:///c:/VARSHITHREDDY/projects/DevTrack/backend/src/modules/xp/xp.service.ts)).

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
