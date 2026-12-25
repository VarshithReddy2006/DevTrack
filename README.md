# DevTrack — All-in-One Developer Progress, DSA & Career Readiness Tracker

<div align="center">

> **Live App:** [https://dev-track.app](https://dev-track.app) • **Docs:** [https://dev-track.app/docs](https://dev-track.app/docs) • **Journal:** [https://dev-track.app/blog](https://dev-track.app/blog) • **AI Reference (`llms.txt`):** [https://dev-track.app/llms.txt](https://dev-track.app/llms.txt)

[![TypeScript](https://img.shields.io/badge/typescript-v5.9-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/react-v19.2-61dafb?style=for-the-badge&logo=react)](https://react.dev/)
[![Express](https://img.shields.io/badge/express-v5.1-000000?style=for-the-badge&logo=express)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/mongodb-v7-47a248?style=for-the-badge&logo=mongodb)](https://www.mongodb.com/)
[![CI Status](https://img.shields.io/badge/ci-passing-brightgreen?style=for-the-badge&logo=githubactions)](https://github.com/VarshithReddy2006/DevTrack/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

<p align="center">
  <b>All-in-one developer progress tracker for DSA, LeetCode, Codeforces, CodeChef, System Design, Core CS, Projects, Pluto AI, and ATS Resumes.</b><br />
  <a href="https://dev-track.app">DevTrack</a> connects coding telemetry, GitHub project milestones, linear CS study flows, no-spoiler AI mentoring, and ATS resume audits into measurable engineering career readiness.
</p>

</div>

---

## Why DevTrack?

Developers spend hundreds of hours across disconnected tools: solving problems on LeetCode and Codeforces, reading scattered System Design blogs, pushing code to GitHub, and editing resumes in isolation. Raw solve counts rarely show how ready you actually are for a target engineering role.

**DevTrack closes this loop.** It maps platform solves onto a structured **24-topic Striver-based DSA V2 curriculum** alongside the rating-based **CP-31 Practice Sheet (800–1900)**, pairs them with linear **System Design & Core CS flows**, grounds **Pluto AI** in your real progress (with a **No-Spoiler Hint Mode**), tracks **milestone project proof**, and audits **ATS resume alignment** in one Studio Daylight workspace.

---

## Key Features

| Domain | Capabilities |
|---|---|
| **DSA V2, CP-31 & Contests** | 24-topic Striver-based curriculum across 4 stages, rating-based **CP-31 Practice Sheet (800–1900)** crediting Priyansh Agarwal & TLE Eliminators with spoiler-free default views, 24-hour Codeforces auto-sync + full-history backfill (`Solved` vs. `To do`) and row-level Codeforces checks, LeetCode/CodeChef/GitHub sync, rolling 365-day heatmap, and contest hub. |
| **Pluto AI Copilot** | Grounded engineering AI assistant with No-Spoiler Hint Mode, DSA/Core CS context retrieval, progress-aware recommendations, and streaming responses. |
| **Readiness & Core CS** | 5-axis placement radar, target-role roadmaps (Backend, Full Stack, Frontend, DevOps), System Design / OS / DBMS / CN / OOPs concept flows, PDF revision handbooks, and SM-2 spaced repetition. |
| **Resume Intelligence & ATS** | PDF/DOCX parsing, deterministic ATS scoring (`@devtrack/ats-core`), bullet revision history, job-target JD matching, and evidence verification. |
| **Projects & Portfolio** | Milestone-tracked project workspace synced with GitHub repositories, plus a shareable public portfolio (`/u/:username`). |
| **Gamification & Real-Time** | Transactional XP ledger, streaks, daily missions, leagues, and MongoDB-backed SSE live updates. |

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite 8, TypeScript 5.9, Tailwind CSS 4, Framer Motion 12, Zustand 5, TanStack Query 5, Clerk React |
| **Backend** | Express 5.1, Node.js 22.13+ / 24+, TypeScript 5.9, Mongoose 8.14, Zod 3.24, Helmet, Compression |
| **Shared Packages** | `@devtrack/ats-core`, `@devtrack/contracts` (OpenAPI), `@devtrack/sm2` |
| **Datastore** | MongoDB 7.0+ (Replica Set recommended; backs data, durable queues, locks, quotas, rate limits, and SSE events) |
| **Testing & Deploy** | Vitest 4, Playwright, k6, Docker Compose, Render (API/Workers), Vercel (Frontend) |

---

## Quick Start

### Prerequisites
- **Node.js:** `22.13.0+` or `24.0.0+` (`npm >= 9.0.0`)
- **Docker Desktop:** Optional, for local MongoDB (`rs0` replica set). Redis and BullMQ are not required.
- **Clerk Account:** For authentication keys ([clerk.com](https://clerk.com))

### Setup & Run
```bash
# 1. Clone & install
git clone https://github.com/VarshithReddy2006/DevTrack.git
cd DevTrack
npm run install-all

# 2. Configure environment
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
# Add MONGODB_URI, CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY in backend/.env
# Add VITE_API_BASE_URL, VITE_CLERK_PUBLISHABLE_KEY in frontend/.env

# 3. Verify local setup (optional)
npm run doctor

# 4. Start MongoDB (skip if using an existing local MongoDB instance)
npm run dev:infra

# 5. Run frontend + backend
npm run dev
```

| Service | Local URL |
|---|---|
| **Frontend** | [http://localhost:5173](http://localhost:5173) |
| **Backend API** | [http://localhost:3001](http://localhost:3001) |
| **Health Probe** | [http://localhost:3001/health](http://localhost:3001/health) |

---

## Testing & Verification

```bash
npm run build                    # Build backend & frontend
npm test --prefix backend        # Backend unit tests
npm run test:unit --prefix frontend  # Frontend unit tests
```

---

## Contributing & License

See [CONTRIBUTING.md](./CONTRIBUTING.md) (commits require DCO sign-off via `git commit -s`) and [DEPLOYMENT.md](./DEPLOYMENT.md) for deployment details.  
DevTrack is licensed under the [MIT License](LICENSE).
