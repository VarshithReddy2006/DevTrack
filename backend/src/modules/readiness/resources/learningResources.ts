import { normalizeSkill } from '../role/roleSkills.js';

export interface LearningResource {
  skill: string;
  whyLearn: string;
  estimatedTime: string;
  practiceProject: {
    title: string;
    description: string;
  };
  resources: Array<{
    title: string;
    type: 'docs' | 'course' | 'video' | 'article';
    url: string;
    provider: string;
  }>;
  isFallback?: boolean;
}

const r = (
  skill: string,
  whyLearn: string,
  estimatedTime: string,
  projectTitle: string,
  projectDescription: string,
  resources: LearningResource['resources']
): LearningResource => ({
  skill,
  whyLearn,
  estimatedTime,
  practiceProject: { title: projectTitle, description: projectDescription },
  resources,
});

export const STATIC_RESOURCES: Record<string, LearningResource> = {
  'internet & http': r(
    'Internet & HTTP',
    'Understand DNS resolution, TCP/TLS handshakes, HTTP methods, status codes, CORS, and caching headers before writing web services.',
    '1 Week',
    'HTTP Inspector CLI',
    'Build a CLI tool that traces DNS, TLS certificates, response headers, and HTTP caching directives for any URL.',
    [
      { title: 'MDN: How the Web Works & HTTP Overview', type: 'docs', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview', provider: 'MDN' },
      { title: 'HTTP Crash Course & Exploration (Traversy Media)', type: 'video', url: 'https://www.youtube.com/results?search_query=Traversy+Media+HTTP+Crash+Course+Exploration', provider: 'YouTube · Traversy Media' },
      { title: 'How HTTPS, DNS & HTTP/2 Work (ByteByteGo)', type: 'video', url: 'https://www.youtube.com/results?search_query=ByteByteGo+How+HTTPS+Works+DNS+HTTP', provider: 'YouTube · ByteByteGo' },
      { title: 'roadmap.sh: Internet Fundamentals', type: 'article', url: 'https://roadmap.sh/guides/what-is-internet', provider: 'roadmap.sh' },
    ]
  ),
  'html': r(
    'HTML',
    'Semantic HTML forms the foundation for browser rendering, SEO, keyboard navigation, and screen-reader accessibility.',
    '1 Week',
    'Semantic Accessible Profile Page',
    'Author a multi-section semantic page using landmarks, accessible forms, validation attributes, and zero div-soup.',
    [
      { title: 'MDN HTML Elements Reference', type: 'docs', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML', provider: 'MDN' },
      { title: 'HTML Crash Course for Beginners (Traversy Media)', type: 'video', url: 'https://www.youtube.com/results?search_query=Traversy+Media+HTML+Crash+Course+For+Absolute+Beginners', provider: 'YouTube · Traversy Media' },
      { title: 'Build a Semantic Portfolio Website from Scratch', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+HTML+CSS+Portfolio+Website+project+build', provider: 'YouTube · freeCodeCamp' },
    ]
  ),
  'css': r(
    'CSS',
    'Master box model, Flexbox, Grid, responsive breakpoints, and custom properties to craft resilient layouts across screen sizes.',
    '1-2 Weeks',
    'Responsive Portfolio Grid',
    'Build a responsive dashboard and landing page layout using Flexbox, CSS Grid, and fluid clamp() typography without UI frameworks.',
    [
      { title: 'MDN CSS Layout Guide', type: 'docs', url: 'https://developer.mozilla.org/en-US/docs/Learn/CSS/CSS_layout', provider: 'MDN' },
      { title: 'CSS Flexbox & Grid Masterclass (Kevin Powell)', type: 'video', url: 'https://www.youtube.com/@KevinPowell', provider: 'YouTube · Kevin Powell' },
      { title: 'Build a Responsive Dashboard Layout with CSS Grid', type: 'video', url: 'https://www.youtube.com/results?search_query=Traversy+Media+CSS+Grid+Responsive+Website+Project', provider: 'YouTube · Traversy Media' },
    ]
  ),
  'javascript': r(
    'JavaScript',
    'Core language of the web browser and Node.js: closures, prototypes, promises, async/await, and DOM event delegation.',
    '2-3 Weeks',
    'Async Kanban Task Tracker',
    'Create a vanilla JS app with fetch persistence, debounced search, custom event listeners, and optimistic state updates.',
    [
      { title: 'javascript.info Modern Tutorial', type: 'docs', url: 'https://javascript.info/', provider: 'javascript.info' },
      { title: 'JavaScript Full Course & Async Deep Dive (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+JavaScript+Full+Course+Async+DOM+Projects', provider: 'YouTube · freeCodeCamp' },
      { title: 'Build a Vanilla JS Kanban & Task App', type: 'video', url: 'https://www.youtube.com/results?search_query=Web+Dev+Simplified+JavaScript+Project+Build+Kanban+Todo', provider: 'YouTube · Web Dev Simplified' },
    ]
  ),
  'git & github': r(
    'Git & GitHub',
    'Branching, rebasing, resolving merge conflicts, and clean Pull Requests are daily workflows in every engineering team.',
    '3-5 Days',
    'Open-Source PR Workflow Simulation',
    'Practice interactive rebase, cherry-pick, semantic commits, and resolving three-way merge conflicts across feature branches.',
    [
      { title: 'Pro Git Book', type: 'docs', url: 'https://git-scm.com/book/en/v2', provider: 'Git Official' },
      { title: 'Git & GitHub Crash Course (Traversy Media)', type: 'video', url: 'https://www.youtube.com/results?search_query=Traversy+Media+Git+GitHub+Crash+Course', provider: 'YouTube · Traversy Media' },
      { title: 'Learn Git Branching Interactive', type: 'course', url: 'https://learngitbranching.js.org/', provider: 'Interactive' },
    ]
  ),
  'package managers': r(
    'Package Managers',
    'Manage dependency resolution, lockfiles (package-lock / pnpm-lock), workspace monorepos, and build scripts cleanly.',
    '2-3 Days',
    'Monorepo Workspace Setup',
    'Configure a multi-package repo sharing TypeScript contracts between frontend and backend via npm or pnpm workspaces.',
    [
      { title: 'npm Docs & Workspaces', type: 'docs', url: 'https://docs.npmjs.com/cli/v10/using-npm/workspaces', provider: 'npm' },
      { title: 'NPM & pnpm Monorepo Workspaces Crash Course', type: 'video', url: 'https://www.youtube.com/results?search_query=pnpm+workspaces+monorepo+tutorial+TypeScript', provider: 'YouTube · TypeScript Tooling' },
      { title: 'pnpm Motivation & Workspaces', type: 'docs', url: 'https://pnpm.io/workspaces', provider: 'pnpm' },
    ]
  ),
  'tailwind css': r(
    'Tailwind CSS',
    'Utility-first design system tooling that enforces spacing scales, dark mode consistency, and zero unused CSS in production.',
    '1 Week',
    'Component Design System Kit',
    'Build reusable accessible card, badge, dialog, and navigation primitives styled consistently with Tailwind tokens.',
    [
      { title: 'Tailwind CSS Documentation', type: 'docs', url: 'https://tailwindcss.com/docs', provider: 'Official' },
      { title: 'Tailwind CSS Full Course & UI Build (Traversy Media)', type: 'video', url: 'https://www.youtube.com/results?search_query=Traversy+Media+Tailwind+CSS+Crash+Course+Project', provider: 'YouTube · Traversy Media' },
    ]
  ),
  'react': r(
    'React',
    'React is the industry standard for building dynamic, component-driven user interfaces with predictable state.',
    '3-4 Weeks',
    'E-commerce Dashboard',
    'Build an interactive dashboard with component composition, routed views, server state caching, and accessible form validation.',
    [
      { title: 'React Official Documentation', type: 'docs', url: 'https://react.dev/', provider: 'Official' },
      { title: 'React Crash Course (Traversy Media)', type: 'video', url: 'https://www.youtube.com/results?search_query=Traversy+Media+React+Crash+Course+Jobs+Project', provider: 'YouTube · Traversy Media' },
      { title: 'Build a Full-Stack React App (JavaScript Mastery)', type: 'video', url: 'https://www.youtube.com/@javascriptmastery', provider: 'YouTube · JS Mastery' },
    ]
  ),
  'state management': r(
    'State Management',
    'Separate server cache (TanStack Query) from shared client store state (Zustand/Redux Toolkit) to eliminate stale data bugs.',
    '1 Week',
    'Collaborative Filter & Cart Store',
    'Combine React Query server synchronization with Zustand optimistic cart mutations and URL-persisted filters.',
    [
      { title: 'TanStack Query Docs', type: 'docs', url: 'https://tanstack.com/query/latest/docs/framework/react/overview', provider: 'TanStack' },
      { title: 'Zustand Complete Tutorial & React State (Cosden Solutions)', type: 'video', url: 'https://www.youtube.com/results?search_query=Cosden+Solutions+Zustand+Complete+Tutorial+React', provider: 'YouTube · Cosden Solutions' },
      { title: 'Build a Kanban Board with Zustand & Persistence (Web Dev Simplified)', type: 'video', url: 'https://www.youtube.com/results?search_query=Web+Dev+Simplified+Zustand+React+Project', provider: 'YouTube · Web Dev Simplified' },
      { title: 'Zustand & Redux Toolkit Guide', type: 'docs', url: 'https://redux-toolkit.js.org/', provider: 'Redux' },
    ]
  ),
  'typescript': r(
    'TypeScript',
    'Provides compile-time static guarantees, discriminated unions, and safer refactoring across full-stack codebases.',
    '2 Weeks',
    'Type-Safe API Client & Validation Layer',
    'Write shared strict domain interfaces paired with Zod runtime validation schemas across API requests and React components.',
    [
      { title: 'TypeScript Handbook', type: 'docs', url: 'https://www.typescriptlang.org/docs/handbook/intro.html', provider: 'Official' },
      { title: 'TypeScript Full Course (Total TypeScript / Matt Pocock)', type: 'video', url: 'https://www.youtube.com/@mattpocockuk', provider: 'YouTube · Matt Pocock' },
      { title: 'Build a Type-Safe React + Node App with TypeScript', type: 'video', url: 'https://www.youtube.com/results?search_query=Web+Dev+Simplified+TypeScript+React+Project+Build', provider: 'YouTube · Web Dev Simplified' },
    ]
  ),
  'build tools (vite)': r(
    'Build Tools (Vite)',
    'Understand ESM dev servers, Rollup production code-splitting, tree shaking, asset hashing, and chunk budgets.',
    '4-5 Days',
    'Code-Split Production Bundle Audit',
    'Configure route-based lazy loading and manual vendor chunking in Vite to cut initial JS bundle size below 200KB gzipped.',
    [
      { title: 'Vite Guide & Build Optimizations', type: 'docs', url: 'https://vite.dev/guide/', provider: 'Vite' },
      { title: 'Vite Crash Course & Bundle Optimization (PedroTech / Net Ninja)', type: 'video', url: 'https://www.youtube.com/results?search_query=Vite+React+Crash+Course+Build+Optimization', provider: 'YouTube · PedroTech' },
    ]
  ),
  'testing': r(
    'Testing',
    'Automated unit, integration, and end-to-end suites prevent regressions and verify critical user & API contracts.',
    '2-3 Weeks',
    'TDD Feature Suite',
    'Add Vitest unit tests, API integration tests, and Playwright critical-path specs achieving 80%+ behavior coverage.',
    [
      { title: 'Vitest Documentation', type: 'docs', url: 'https://vitest.dev/guide/', provider: 'Official' },
      { title: 'React Testing with Vitest & Testing Library (RoadsideCoder)', type: 'video', url: 'https://www.youtube.com/results?search_query=RoadsideCoder+React+Testing+Vitest+Testing+Library', provider: 'YouTube · RoadsideCoder' },
      { title: 'Testing TypeScript Node.js APIs with Jest & Supertest', type: 'video', url: 'https://www.youtube.com/results?search_query=Node+TypeScript+Jest+Supertest+Integration+Testing', provider: 'YouTube · Backend Testing' },
    ]
  ),
  'next.js / ssr': r(
    'Next.js / SSR',
    'Server-side rendering, streaming Suspense, SEO metadata, and edge middleware for production React applications.',
    '2 Weeks',
    'Full-Stack SSR Blog & Docs Platform',
    'Build an SEO-friendly Next.js App Router application mixing Server Components, cached static routes, and dynamic API routes.',
    [
      { title: 'Next.js Official Documentation', type: 'docs', url: 'https://nextjs.org/docs', provider: 'Vercel' },
      { title: 'Next.js App Router Full Course (Traversy Media)', type: 'video', url: 'https://www.youtube.com/results?search_query=Traversy+Media+Next+js+From+Scratch+App+Router', provider: 'YouTube · Traversy Media' },
      { title: 'Build a Full-Stack Next.js App with TypeScript (JavaScript Mastery)', type: 'video', url: 'https://www.youtube.com/results?search_query=JavaScript+Mastery+Next+js+Full+Stack+Project+App+Router', provider: 'YouTube · JS Mastery' },
    ]
  ),
  'web security & performance': r(
    'Web Security & Performance',
    'Defend against XSS, CSRF, and broken CORS while tuning Core Web Vitals (LCP, CLS, INP).',
    '1 Week',
    'Core Web Vitals & CSP Hardening',
    'Audit a web app with Lighthouse, configure strict CSP/HttpOnly cookies, and bring LCP under 2.0s.',
    [
      { title: 'web.dev Core Web Vitals', type: 'article', url: 'https://web.dev/explore/learn-core-web-vitals', provider: 'web.dev' },
      { title: 'Web Security (XSS, CSRF, CORS) Explained (Web Dev Simplified)', type: 'video', url: 'https://www.youtube.com/results?search_query=Web+Dev+Simplified+XSS+CSRF+CORS+Security', provider: 'YouTube · Web Dev Simplified' },
      { title: 'Core Web Vitals & Performance Optimization (Google Chrome Developers)', type: 'video', url: 'https://www.youtube.com/results?search_query=Chrome+for+Developers+Core+Web+Vitals+LCP+INP', provider: 'YouTube · Chrome Devs' },
      { title: 'OWASP Cross-Site Scripting Prevention', type: 'docs', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html', provider: 'OWASP' },
    ]
  ),
  'accessibility': r(
    'Accessibility',
    'Ensure WCAG contrast, semantic landmarks, screen-reader announcements, and full keyboard navigation.',
    '1 Week',
    'Accessible Dialog & Combobox Widget',
    'Build a WAI-ARIA compliant modal drawer with focus trapping, Escape restoration, and keyboard arrow navigation.',
    [
      { title: 'WAI-ARIA Authoring Practices Guide', type: 'docs', url: 'https://www.w3.org/WAI/ARIA/apg/', provider: 'W3C' },
      { title: 'Web Accessibility & ARIA Tutorial (Web Dev Simplified / Kevin Powell)', type: 'video', url: 'https://www.youtube.com/results?search_query=Web+Accessibility+ARIA+Screen+Reader+Kevin+Powell', provider: 'YouTube · Kevin Powell' },
      { title: 'web.dev Learn Accessibility', type: 'course', url: 'https://web.dev/learn/accessibility', provider: 'web.dev' },
    ]
  ),
  'node.js': r(
    'Node.js',
    'Event-driven JavaScript runtime powering scalable REST APIs, background workers, and real-time services.',
    '2-3 Weeks',
    'Streaming Log Ingestion Service',
    'Build a backpressure-safe Node.js stream processor with graceful SIGTERM shutdown and worker_threads CPU offloading.',
    [
      { title: 'Node.js Official Documentation', type: 'docs', url: 'https://nodejs.org/en/docs/', provider: 'Official' },
      { title: 'Node.js & Express Full Course (Traversy Media)', type: 'video', url: 'https://www.youtube.com/results?search_query=Traversy+Media+Node+JS+Crash+Course', provider: 'YouTube · Traversy Media' },
      { title: 'Build a Production Node.js Microservice with Redis & Docker', type: 'video', url: 'https://www.youtube.com/results?search_query=Sangam+Mukherjee+Node+JS+Full+Course+Microservices+Redis+Docker', provider: 'YouTube · Sangam Mukherjee' },
    ]
  ),
  'sql': r(
    'SQL',
    'Relational databases enforce ACID transactions, relational integrity, and fast B-tree indexed queries.',
    '2 Weeks',
    'Indexed Orders & Ledger Schema',
    'Design normalized Postgres tables with foreign keys, composite B-tree indexes, and transactional isolation verified via EXPLAIN.',
    [
      { title: 'PostgreSQL Official Documentation', type: 'docs', url: 'https://www.postgresql.org/docs/', provider: 'PostgreSQL' },
      { title: 'SQL & PostgreSQL Full Course (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+PostgreSQL+SQL+Full+Course', provider: 'YouTube · freeCodeCamp' },
      { title: 'Database Indexing & Query Internals (Hussein Nasser)', type: 'video', url: 'https://www.youtube.com/@hnasr', provider: 'YouTube · Hussein Nasser' },
    ]
  ),
  'mongodb': r(
    'NoSQL (MongoDB)',
    'Document databases model hierarchical JSON records cleanly with horizontal sharding and aggregation pipelines.',
    '1-2 Weeks',
    'Catalog & Analytics Document Store',
    'Model embedded vs referenced documents, apply ESR compound indexes, and verify IXSCAN coverage on hot queries.',
    [
      { title: 'MongoDB Manual', type: 'docs', url: 'https://www.mongodb.com/docs/manual/', provider: 'MongoDB' },
      { title: 'MongoDB Full Course & Schema Design (Net Ninja)', type: 'video', url: 'https://www.youtube.com/results?search_query=Net+Ninja+Complete+MongoDB+Tutorial', provider: 'YouTube · Net Ninja' },
      { title: 'MongoDB University', type: 'course', url: 'https://learn.mongodb.com/', provider: 'MongoDB' },
    ]
  ),
  'express': r(
    'Express / REST APIs',
    'Design clean REST resources, input validation middleware, pagination, rate limiting, and consistent error envelopes.',
    '1-2 Weeks',
    'Hardened REST API Starter',
    'Build an Express router with Zod input validation, cursor pagination, OpenAPI specs, and centralized error handling.',
    [
      { title: 'Express Official Routing Guide', type: 'docs', url: 'https://expressjs.com/en/guide/routing.html', provider: 'Official' },
      { title: 'Express.js Crash Course & REST API Build (Traversy Media)', type: 'video', url: 'https://www.youtube.com/results?search_query=Traversy+Media+Express+JS+Crash+Course', provider: 'YouTube · Traversy Media' },
    ]
  ),
  'authentication': r(
    'Authentication',
    'Protect user identities and resources with Argon2/bcrypt hashing, short-lived JWTs, refresh rotation, and RBAC ownership guards.',
    '1-2 Weeks',
    'JWT + Refresh Rotation Auth Service',
    'Implement signup/login, HttpOnly cookie refresh rotation with reuse detection, and strict role-based guards.',
    [
      { title: 'OWASP Authentication Cheat Sheet', type: 'docs', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html', provider: 'OWASP' },
      { title: 'JWT & Refresh Token Auth in Node.js (Web Dev Simplified)', type: 'video', url: 'https://www.youtube.com/results?search_query=Web+Dev+Simplified+JWT+Authentication+Tutorial+Node+js', provider: 'YouTube · Web Dev Simplified' },
    ]
  ),
  'redis': r(
    'Redis',
    'Sub-millisecond in-memory data store powering distributed caches, rate-limit counters, sessions, and pub/sub.',
    '1 Week',
    'Cache-Aside & Distributed Rate Limiter',
    'Integrate Redis with jittered TTL caching and an atomic Lua sliding-window rate limiter on hot API routes.',
    [
      { title: 'Redis Official Documentation', type: 'docs', url: 'https://redis.io/docs/', provider: 'Redis' },
      { title: 'Redis Crash Course & Node.js Caching Build (Web Dev Simplified)', type: 'video', url: 'https://www.youtube.com/results?search_query=Web+Dev+Simplified+Redis+Crash+Course+Node+js', provider: 'YouTube · Web Dev Simplified' },
    ]
  ),
  'caching': r(
    'Caching',
    'Combine HTTP Cache-Control headers, CDN edge caching, and application LRU/Redis tiers while defending against stampedes.',
    '1 Week',
    'Stampede-Safe Caching Layer',
    'Implement cache-aside with singleflight request coalescing and benchmark P95 read latency before vs after caching.',
    [
      { title: 'AWS Caching Best Practices', type: 'article', url: 'https://aws.amazon.com/caching/best-practices/', provider: 'AWS' },
      { title: 'Caching Strategies & Stampede Prevention (ByteByteGo)', type: 'video', url: 'https://www.youtube.com/results?search_query=ByteByteGo+Caching+Strategies+System+Design', provider: 'YouTube · ByteByteGo' },
    ]
  ),
  'message brokers': r(
    'Message Brokers',
    'Decouple slow work and traffic bursts reliably using Kafka, RabbitMQ, or BullMQ queues with idempotency and Dead-Letter Queues.',
    '1-2 Weeks',
    'Resilient Webhook Worker Pipeline',
    'Build a job producer and worker pool with exponential backoff retries, idempotency keys, and Dead-Letter Queue inspection.',
    [
      { title: 'BullMQ Documentation', type: 'docs', url: 'https://docs.bullmq.io/', provider: 'BullMQ' },
      { title: 'Kafka vs RabbitMQ Architecture (ByteByteGo)', type: 'video', url: 'https://www.youtube.com/results?search_query=ByteByteGo+Kafka+vs+RabbitMQ+Message+Queue', provider: 'YouTube · ByteByteGo' },
      { title: 'Build an Event-Driven Node.js Queue with BullMQ / RabbitMQ', type: 'video', url: 'https://www.youtube.com/results?search_query=Node+js+RabbitMQ+BullMQ+Message+Queue+Project', provider: 'YouTube · Backend Systems' },
      { title: 'Apache Kafka Introduction', type: 'docs', url: 'https://kafka.apache.org/documentation/', provider: 'Apache Kafka' },
    ]
  ),
  'docker': r(
    'Docker',
    'Package reproducible runtime environments using multi-stage Dockerfiles, Compose networks, volumes, and healthchecks.',
    '1-2 Weeks',
    'Containerize a Full Backend Stack',
    'Create a multi-stage Dockerfile (< 200MB non-root) and docker-compose setup orchestrating API, DB, and Redis.',
    [
      { title: 'Docker Official Docs', type: 'docs', url: 'https://docs.docker.com/', provider: 'Docker' },
      { title: 'Docker Tutorial for Beginners (TechWorld with Nana)', type: 'video', url: 'https://www.youtube.com/results?search_query=TechWorld+with+Nana+Docker+Tutorial+for+Beginners', provider: 'YouTube · TechWorld with Nana' },
      { title: 'DevOps with Docker, Node.js, MongoDB & Redis (Sanjeev Thiyagarajan)', type: 'video', url: 'https://www.youtube.com/results?search_query=Sanjeev+Thiyagarajan+DevOps+Docker+Node+js+MongoDB+Redis', provider: 'YouTube · Sanjeev Thiyagarajan' },
    ]
  ),
  'ci/cd': r(
    'CI/CD',
    'Automate linting, unit/integration tests, image builds, and zero-downtime staging/production deployments on merge.',
    '1-2 Weeks',
    'Automated GitHub Actions Pipeline',
    'Build a CI workflow that runs typechecks, Vitest tests, Docker image caching, and automated health-gated deploy.',
    [
      { title: 'GitHub Actions Documentation', type: 'docs', url: 'https://docs.github.com/en/actions', provider: 'GitHub' },
      { title: 'GitHub Actions CI/CD Full Course (TechWorld with Nana)', type: 'video', url: 'https://www.youtube.com/results?search_query=TechWorld+with+Nana+GitHub+Actions+CI+CD+Tutorial', provider: 'YouTube · TechWorld with Nana' },
    ]
  ),
  'system design': r(
    'System Design',
    'Architect scalable, fault-tolerant services balancing latency, replication, sharding, queues, and back-of-the-envelope capacity.',
    '4-6 Weeks',
    'URL Shortener & Notification Blueprint',
    'Produce a complete architecture design doc and working load-tested prototype handling 10k+ read QPS.',
    [
      { title: 'System Design Primer', type: 'article', url: 'https://github.com/donnemartin/system-design-primer', provider: 'GitHub' },
      { title: 'ByteByteGo System Design Deep Dives', type: 'video', url: 'https://www.youtube.com/@ByteByteGo', provider: 'YouTube · ByteByteGo' },
    ]
  ),
  'linux': r(
    'Linux',
    'Command-line proficiency, systemd services, process/disk monitoring, permissions, and shell tooling underpin all cloud operations.',
    '1-2 Weeks',
    'Linux Process & Service Audit Lab',
    'Manage a systemd service, configure firewall rules (ufw), inspect open sockets with ss/lsof, and diagnose disk/CPU bottlenecks.',
    [
      { title: 'Linux Journey', type: 'course', url: 'https://linuxjourney.com/', provider: 'Linux Journey' },
      { title: 'Linux Command Line & SysAdmin Full Course (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+Linux+for+Beginners+Full+Course', provider: 'YouTube · freeCodeCamp' },
      { title: 'Linux Essentials for DevOps (TechWorld with Nana)', type: 'video', url: 'https://www.youtube.com/results?search_query=TechWorld+with+Nana+Linux+Tutorial+DevOps', provider: 'YouTube · TechWorld with Nana' },
    ]
  ),
  'networking & protocols': r(
    'Networking & Protocols',
    'Understand subnets, CIDR, DNS records, TCP/UDP ports, TLS termination, and load-balancing routing across cloud VPCs.',
    '1-2 Weeks',
    'VPC & Firewall Topology Lab',
    'Trace packet hops with dig/curl/traceroute and map public vs private subnet routing rules cleanly.',
    [
      { title: 'Cloudflare Learning Center: Networking', type: 'article', url: 'https://www.cloudflare.com/learning/network-layer/what-is-a-computer-network/', provider: 'Cloudflare' },
      { title: 'Computer Networking Full Course (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+Computer+Networking+Course', provider: 'YouTube · freeCodeCamp' },
    ]
  ),
  'scripting (python/bash)': r(
    'Scripting (Python/Bash)',
    'Automate log parsing, backups, deployment sanity checks, and API polling using safe Bash scripts and Python utilities.',
    '1 Week',
    'Automated Backup & Health Alert Script',
    'Write a strict set -euo pipefail Bash or Python script that verifies service endpoints and archives rotated logs.',
    [
      { title: 'Bash Reference Manual', type: 'docs', url: 'https://www.gnu.org/software/bash/manual/', provider: 'GNU' },
      { title: 'Bash Scripting Full Course & Automation Projects (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+Bash+Scripting+Tutorial+Course', provider: 'YouTube · freeCodeCamp' },
    ]
  ),
  'nginx': r(
    'Web Servers & Reverse Proxies (Nginx)',
    'Terminate TLS, gzip compress assets, enforce security headers, and proxy traffic cleanly across upstream app containers.',
    '1 Week',
    'Nginx TLS Reverse Proxy Config',
    'Configure Nginx as an upstream load balancer with rate limiting, WebSocket pass-through, and HTTP->HTTPS redirects.',
    [
      { title: 'Nginx Beginner’s Guide', type: 'docs', url: 'https://nginx.org/en/docs/beginners_guide.html', provider: 'Nginx' },
      { title: 'Nginx Crash Course: Reverse Proxy & Load Balancer (Hussein Nasser)', type: 'video', url: 'https://www.youtube.com/results?search_query=Hussein+Nasser+Nginx+Crash+Course+Reverse+Proxy+Load+Balancer', provider: 'YouTube · Hussein Nasser' },
    ]
  ),
  'aws / gcp': r(
    'AWS / GCP',
    'Navigate core cloud primitives: IAM least privilege, VPCs, compute instances/containers, object storage, and managed DBs.',
    '2-3 Weeks',
    'Cloud Least-Privilege Deploy',
    'Deploy a containerized API on cloud compute with private RDS/storage access governed strictly by IAM roles.',
    [
      { title: 'AWS Cloud Practitioner Essentials', type: 'docs', url: 'https://docs.aws.amazon.com/', provider: 'AWS' },
      { title: 'AWS Certified Cloud Practitioner Full Course (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+AWS+Certified+Cloud+Practitioner+Full+Course', provider: 'YouTube · freeCodeCamp' },
      { title: 'Deploy Production Web Apps on AWS VPC + EC2 + RDS', type: 'video', url: 'https://www.youtube.com/results?search_query=AWS+VPC+EC2+RDS+Production+Deployment+Project', provider: 'YouTube · Cloud Projects' },
    ]
  ),
  'terraform': r(
    'Terraform',
    'Declarative Infrastructure as Code keeps VPCs, databases, and clusters version-controlled and reproducible.',
    '1-2 Weeks',
    'Reproducible VPC + App IaC Module',
    'Provision an isolated VPC, subnet, security group, and compute module using remote Terraform state locking.',
    [
      { title: 'HashiCorp Terraform Tutorials', type: 'docs', url: 'https://developer.hashicorp.com/terraform/tutorials', provider: 'HashiCorp' },
      { title: 'Terraform Tutorial for Beginners (TechWorld with Nana)', type: 'video', url: 'https://www.youtube.com/results?search_query=TechWorld+with+Nana+Terraform+Tutorial+for+Beginners', provider: 'YouTube · TechWorld with Nana' },
      { title: 'Terraform AWS Infrastructure Project Build (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+Terraform+Course+Automate+AWS+Cloud+Infrastructure', provider: 'YouTube · freeCodeCamp' },
    ]
  ),
  'ansible': r(
    'Ansible',
    'Automate idempotent VM provisioning, SSH hardening, runtime setup, and fleet configuration without manual scripts.',
    '1 Week',
    'Idempotent Server Provisioning Playbook',
    'Write an Ansible playbook configuring Docker, firewall rules, and log rotation across clean Ubuntu instances.',
    [
      { title: 'Ansible Documentation', type: 'docs', url: 'https://docs.ansible.com/', provider: 'Red Hat' },
      { title: 'Ansible Full Course for Beginners (TechWorld with Nana)', type: 'video', url: 'https://www.youtube.com/results?search_query=TechWorld+with+Nana+Ansible+Tutorial+for+Beginners', provider: 'YouTube · TechWorld with Nana' },
    ]
  ),
  'kubernetes': r(
    'Kubernetes',
    'Orchestrate self-healing container workloads using Pods, Deployments, Services, Ingress, ConfigMaps, and HPA autoscaling.',
    '2-3 Weeks',
    'Kubernetes Auto-Scaling Cluster Lab',
    'Deploy a multi-service app to kind/minikube with readiness probes, ConfigMaps, and HorizontalPodAutoscaler.',
    [
      { title: 'Kubernetes Official Tutorials', type: 'docs', url: 'https://kubernetes.io/docs/tutorials/', provider: 'Kubernetes' },
      { title: 'Kubernetes Tutorial for Beginners (TechWorld with Nana)', type: 'video', url: 'https://www.youtube.com/results?search_query=TechWorld+with+Nana+Kubernetes+Tutorial+for+Beginners+Full+Course', provider: 'YouTube · TechWorld with Nana' },
      { title: 'Deploy Microservices to Kubernetes Cluster Project (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+Kubernetes+Course+Microservices+Deployment', provider: 'YouTube · freeCodeCamp' },
    ]
  ),
  'prometheus & grafana': r(
    'Prometheus & Grafana',
    'Monitor golden signals (latency, errors, traffic, saturation) with time-series scraping and SLO alert rules.',
    '1 Week',
    'Golden-Signals Metrics Dashboard',
    'Expose /metrics from an API service, scrape via Prometheus, and build Grafana latency P99 & error-rate alerts.',
    [
      { title: 'Prometheus Overview & Docs', type: 'docs', url: 'https://prometheus.io/docs/introduction/overview/', provider: 'Prometheus' },
      { title: 'Prometheus & Grafana Monitoring Full Tutorial (TechWorld with Nana)', type: 'video', url: 'https://www.youtube.com/results?search_query=TechWorld+with+Nana+Prometheus+Monitoring+Grafana+Tutorial', provider: 'YouTube · TechWorld with Nana' },
    ]
  ),
  'python': r(
    'Python',
    'Primary language across AI engineering, data analysis, scripting, and backend ML tooling.',
    '2-3 Weeks',
    'Typed Async Python CLI & ETL Tool',
    'Build a clean Python package with type hints, pytest tests, pandas data transforms, and httpx async requests.',
    [
      { title: 'Python Official Tutorial', type: 'docs', url: 'https://docs.python.org/3/tutorial/index.html', provider: 'Python.org' },
      { title: 'Python Full Course for Beginners (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+Python+Full+Course+for+Beginners', provider: 'YouTube · freeCodeCamp' },
      { title: 'Intermediate Python & Async Programming (Tech With Tim)', type: 'video', url: 'https://www.youtube.com/results?search_query=Tech+With+Tim+Python+Async+OOP+Project', provider: 'YouTube · Tech With Tim' },
    ]
  ),
  'ai & llm fundamentals': r(
    'AI & LLM Fundamentals',
    'Master transformers, tokenization, context windows, temperature/top-p sampling, latency vs cost trade-offs, and hallucinations.',
    '1 Week',
    'Token & Latency Benchmark Harness',
    'Compare response latency, token usage, and structured output reliability across compact vs frontier models.',
    [
      { title: 'roadmap.sh AI Engineer Guide', type: 'article', url: 'https://roadmap.sh/ai-engineer', provider: 'roadmap.sh' },
      { title: 'Intro to Large Language Models (Andrej Karpathy)', type: 'video', url: 'https://www.youtube.com/results?search_query=Andrej+Karpathy+Intro+to+Large+Language+Models', provider: 'YouTube · Andrej Karpathy' },
      { title: 'Let’s Build GPT From Scratch in Code (Andrej Karpathy)', type: 'video', url: 'https://www.youtube.com/results?search_query=Andrej+Karpathy+Lets+build+GPT+from+scratch', provider: 'YouTube · Andrej Karpathy' },
    ]
  ),
  'prompt engineering': r(
    'Prompt Engineering',
    'Structure system prompts, few-shot examples, chain-of-thought reasoning, and strict JSON schemas reliably.',
    '1 Week',
    'Deterministic JSON Extraction Suite',
    'Design prompt templates with JSON Schema enforcement and adversarial prompt-injection test cases.',
    [
      { title: 'Google Gemini Prompt Design Strategies', type: 'docs', url: 'https://ai.google.dev/gemini-api/docs/prompting-strategies', provider: 'Google AI' },
      { title: 'Prompt Engineering Course for Developers (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+Prompt+Engineering+Tutorial+for+Developers', provider: 'YouTube · freeCodeCamp' },
    ]
  ),
  'llm apis & sdks': r(
    'LLM APIs & SDKs (OpenAI / Gemini)',
    'Integrate streaming responses, structured outputs, retries, timeouts, and cost/quota tracking safely in apps.',
    '1-2 Weeks',
    'Streaming Structured AI Assistant API',
    'Build a streaming SSE endpoint wrapping Gemini/OpenAI SDKs with schema validation, fallback providers, and quota tracking.',
    [
      { title: 'Gemini API Quickstart', type: 'docs', url: 'https://ai.google.dev/gemini-api/docs', provider: 'Google AI' },
      { title: 'Build AI Apps with Gemini & OpenAI APIs (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+Gemini+API+OpenAI+Python+Full+Course', provider: 'YouTube · freeCodeCamp' },
      { title: 'OpenAI API Documentation', type: 'docs', url: 'https://platform.openai.com/docs/overview', provider: 'OpenAI' },
    ]
  ),
  'embeddings & semantic search': r(
    'Embeddings & Semantic Search',
    'Convert documents into dense vectors to retrieve semantically similar context via cosine similarity and hybrid BM25.',
    '1 Week',
    'Hybrid Semantic Search Index',
    'Generate chunk embeddings, normalize vectors, and blend lexical + cosine similarity ranking on documentation.',
    [
      { title: 'Embeddings & Cosine Similarity Guide', type: 'article', url: 'https://platform.openai.com/docs/guides/embeddings', provider: 'OpenAI' },
      { title: 'Embeddings & Semantic Search Explained Visually (StatQuest / 3Blue1Brown)', type: 'video', url: 'https://www.youtube.com/results?search_query=3Blue1Brown+Word+Embeddings+Transformers+Attention', provider: 'YouTube · 3Blue1Brown' },
    ]
  ),
  'vector databases': r(
    'Vector Databases',
    'Store and index millions of embedding vectors using HNSW / IVF approximate nearest-neighbor graphs with metadata filtering.',
    '1 Week',
    'Metadata-Filtered Vector Store',
    'Index chunked engineering docs in pgvector or Qdrant with HNSW indexes and tenant metadata filters.',
    [
      { title: 'pgvector Documentation', type: 'docs', url: 'https://github.com/pgvector/pgvector', provider: 'pgvector' },
      { title: 'Vector Databases & HNSW Indexing Explained (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+Vector+Databases+Embeddings+Course', provider: 'YouTube · freeCodeCamp' },
    ]
  ),
  'rag pipelines': r(
    'RAG Pipelines',
    'Ground LLM answers on verified private documents with chunking, hybrid retrieval, reranking, and inline source citations.',
    '2 Weeks',
    'Cited Document Q&A Copilot',
    'Implement ingestion chunking, vector + keyword retrieval, reranking, and citation-backed answers tested against golden Q&A.',
    [
      { title: 'Building Production RAG Systems', type: 'article', url: 'https://www.pinecone.io/learn/retrieval-augmented-generation/', provider: 'Pinecone' },
      { title: 'Learn RAG From Scratch (freeCodeCamp & LangChain)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+Learn+RAG+From+Scratch+Python+AI+Tutorial', provider: 'YouTube · freeCodeCamp' },
      { title: 'Build a Local Private RAG App with Ollama & Vector DB', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+Ollama+Course+Build+AI+Apps+Locally', provider: 'YouTube · freeCodeCamp' },
    ]
  ),
  'machine learning': r(
    'Machine Learning',
    'Supervised/unsupervised algorithms, train/val/test leakage prevention, gradient boosting, and evaluation metrics.',
    '2-3 Weeks',
    'Tabluar Churn Classification Pipeline',
    'Train logistic regression and gradient-boosted models in scikit-learn with cross-validation and precision/recall analysis.',
    [
      { title: 'scikit-learn User Guide', type: 'docs', url: 'https://scikit-learn.org/stable/user_guide.html', provider: 'scikit-learn' },
      { title: 'Machine Learning for Everybody (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+Machine+Learning+for+Everybody+Full+Course', provider: 'YouTube · freeCodeCamp' },
      { title: 'StatQuest: Machine Learning & Gradient Boosting', type: 'video', url: 'https://www.youtube.com/@statquest', provider: 'YouTube · StatQuest' },
    ]
  ),
  'pytorch / tensorflow': r(
    'PyTorch / TensorFlow',
    'Tensors, autograd backpropagation, custom neural architectures, fine-tuning, and GPU inference batching.',
    '2-3 Weeks',
    'Fine-Tuned Text Classifier in PyTorch',
    'Write a clean PyTorch training & evaluation loop with DataLoaders, checkpointing, and confusion matrix evaluation.',
    [
      { title: 'PyTorch Official Tutorials', type: 'docs', url: 'https://pytorch.org/tutorials/', provider: 'PyTorch' },
      { title: 'PyTorch for Deep Learning & Machine Learning (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+PyTorch+for+Deep+Learning+Full+Course', provider: 'YouTube · freeCodeCamp' },
      { title: 'Neural Networks: Zero to Hero (Andrej Karpathy)', type: 'video', url: 'https://www.youtube.com/results?search_query=Andrej+Karpathy+Neural+Networks+Zero+to+Hero+micrograd', provider: 'YouTube · Andrej Karpathy' },
    ]
  ),
  'ai agents & tool calling': r(
    'AI Agents & Tool Calling',
    'Orchestrate multi-step tool invocations cleanly with typed schemas, bounded retries, memory, and human-in-the-loop safety checks.',
    '2 Weeks',
    'Tool-Calling Coding Workflow Agent',
    'Build an agent loop invoking search/DB tools safely with max-iteration guards, validation, and trace logging.',
    [
      { title: 'Google ADK Agent Patterns', type: 'docs', url: 'https://google.github.io/adk-docs/', provider: 'Google' },
      { title: 'Guide to Agentic AI: Build a Python Coding Agent (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+Guide+to+Agentic+AI+Build+Python+Coding+Agent', provider: 'YouTube · freeCodeCamp' },
      { title: 'Agentic AI & LangGraph Multi-Agent Course (Krish Naik)', type: 'video', url: 'https://www.youtube.com/results?search_query=Krish+Naik+Complete+Agentic+AI+LangGraph+Course', provider: 'YouTube · Krish Naik' },
    ]
  ),
  'ai safety & evaluation': r(
    'AI Safety & Evaluation',
    'Measure groundedness, hallucination rate, prompt-injection resilience, and regression metrics continuously using golden datasets.',
    '1-2 Weeks',
    'LLM Automated Eval Harness',
    'Build a repeatable eval dataset scoring accuracy, latency, and injection resistance across prompt revisions.',
    [
      { title: 'roadmap.sh AI & Data Evals', type: 'article', url: 'https://roadmap.sh/ai-engineer', provider: 'roadmap.sh' },
      { title: 'LLM Evaluation, Red-Teaming & Guardrails (DeepLearning.AI / Hamel Husain)', type: 'video', url: 'https://www.youtube.com/results?search_query=LLM+Evaluation+Guardrails+Prompt+Injection+Tutorial', provider: 'YouTube · AI Evals' },
    ]
  ),
  'excel & spreadsheets': r(
    'Excel & Spreadsheets',
    'Pivot tables, XLOOKUP/INDEX-MATCH, conditional aggregation, and quick exploratory slicing before moving to SQL/Python.',
    '1 Week',
    'Cohort Retention Workbook',
    'Build a dynamic cohort retention & revenue summary workbook using pivot tables, XLOOKUP, and clean formatting.',
    [
      { title: 'roadmap.sh Data Analyst Path', type: 'article', url: 'https://roadmap.sh/data-analyst', provider: 'roadmap.sh' },
      { title: 'Excel Full Course & Pivot Tables (Alex The Analyst)', type: 'video', url: 'https://www.youtube.com/results?search_query=Alex+The+Analyst+Excel+Tutorial+Pivot+Tables+XLOOKUP', provider: 'YouTube · Alex The Analyst' },
      { title: 'Build an Interactive Excel Sales Dashboard Project', type: 'video', url: 'https://www.youtube.com/results?search_query=Alex+The+Analyst+Excel+Project+Dashboard', provider: 'YouTube · Alex The Analyst' },
    ]
  ),
  'data cleaning': r(
    'Data Cleaning',
    'Handle missing nulls, duplicate records, timezone mismatches, type coercion, and outlier rules cleanly.',
    '1 Week',
    'Messy E-Commerce Dataset Scrubber',
    'Clean a dirty multi-CSV sales export into a reproducible schema with explicit data-quality assertion logs.',
    [
      { title: 'Pandas Missing Data & Cleaning Guide', type: 'docs', url: 'https://pandas.pydata.org/docs/user_guide/missing_data.html', provider: 'Pandas' },
      { title: 'Data Cleaning in SQL & Pandas Portfolio Project (Alex The Analyst)', type: 'video', url: 'https://www.youtube.com/results?search_query=Alex+The+Analyst+Data+Cleaning+Portfolio+Project', provider: 'YouTube · Alex The Analyst' },
    ]
  ),
  'pandas & numpy': r(
    'Pandas & NumPy',
    'Vectorized array math and DataFrame joins/groupbys form the core of Python exploratory data analysis.',
    '2 Weeks',
    'Retail Funnel Metric Notebook',
    'Analyze multi-million-row event logs using vectorized NumPy/Pandas aggregations and cohort funnels.',
    [
      { title: 'Pandas User Guide (10 Minutes + Merge)', type: 'docs', url: 'https://pandas.pydata.org/docs/user_guide/10min.html', provider: 'Pandas' },
      { title: 'Data Analysis with Python, Pandas & NumPy (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+Data+Analysis+with+Python+Pandas+NumPy', provider: 'YouTube · freeCodeCamp' },
      { title: 'Real-World Sales Analysis Project in Pandas (Keith Galli)', type: 'video', url: 'https://www.youtube.com/results?search_query=Keith+Galli+Pandas+Full+Tutorial+Data+Science+Project', provider: 'YouTube · Keith Galli' },
    ]
  ),
  'statistics & probability': r(
    'Statistics & Probability',
    'Distributions, confidence intervals, p-values, A/B hypothesis testing, and correlation vs causation keep insights honest.',
    '2 Weeks',
    'A/B Experiment Calculator & Report',
    'Run a statistical power calculation and two-proportion hypothesis test for an onboarding experiment.',
    [
      { title: 'Seeing Theory: Visual Probability & Stats', type: 'course', url: 'https://seeing-theory.brown.edu/', provider: 'Brown Univ' },
      { title: 'Statistics Fundamentals: P-Values, A/B Testing & Distributions (StatQuest)', type: 'video', url: 'https://www.youtube.com/results?search_query=StatQuest+Statistics+Fundamentals+Hypothesis+Testing+p-values', provider: 'YouTube · StatQuest' },
    ]
  ),
  'data visualization': r(
    'Data Visualization',
    'Choose effective charts, clear hierarchy, and honest axis scales using Tableau, Power BI, Matplotlib, or Seaborn.',
    '1-2 Weeks',
    'Executive KPI Dashboard',
    'Design an interactive Tableau or Power BI executive view highlighting weekly retention, conversion, and anomalies.',
    [
      { title: 'Financial Times Visual Vocabulary', type: 'article', url: 'https://ft-interactive.github.io/visual-vocabulary/', provider: 'FT' },
      { title: 'Power BI & Tableau Full Course (Alex The Analyst)', type: 'video', url: 'https://www.youtube.com/results?search_query=Alex+The+Analyst+Power+BI+Tableau+Full+Course', provider: 'YouTube · Alex The Analyst' },
      { title: 'Matplotlib & Seaborn Visualization Course (freeCodeCamp)', type: 'video', url: 'https://www.youtube.com/results?search_query=freeCodeCamp+Matplotlib+Seaborn+Data+Visualization', provider: 'YouTube · freeCodeCamp' },
    ]
  ),
  'reporting & bi projects': r(
    'Reporting & BI Projects',
    'Translate open-ended business questions into end-to-end SQL + BI dashboards with clear written recommendations.',
    '2 Weeks',
    'End-to-End Business Case Study',
    'Combine SQL warehouse queries, cleaned datasets, and a published dashboard into an executive case-study portfolio.',
    [
      { title: 'roadmap.sh Data Analyst Capstone Guide', type: 'article', url: 'https://roadmap.sh/data-analyst', provider: 'roadmap.sh' },
      { title: 'End-to-End Data Analyst Portfolio Project (Alex The Analyst)', type: 'video', url: 'https://www.youtube.com/results?search_query=Alex+The+Analyst+Data+Analyst+Portfolio+Project+Series', provider: 'YouTube · Alex The Analyst' },
    ]
  ),
  'mobile ui & design basics': r(
    'Mobile UI & Design Basics',
    'Master safe areas, responsive touch targets (>= 44pt), platform conventions, and flex layout fundamentals before picking SDKs.',
    '1 Week',
    'Accessible Mobile Component Screens',
    'Design responsive Feed, Detail, and Settings mobile wireframes adhering to iOS HIG and Material 3 touch guidelines.',
    [
      { title: 'Apple Human Interface Guidelines', type: 'docs', url: 'https://developer.apple.com/design/human-interface-guidelines/', provider: 'Apple' },
      { title: 'Material 3 & Mobile UI Design Fundamentals (DesignCourse / Figma)', type: 'video', url: 'https://www.youtube.com/results?search_query=Mobile+App+UI+Design+Material+3+iOS+HIG+Tutorial', provider: 'YouTube · Mobile Design' },
      { title: 'Material Design 3 Guidelines', type: 'docs', url: 'https://m3.material.io/', provider: 'Google' },
    ]
  ),
  'javascript / typescript': r(
    'JavaScript / TypeScript',
    'Solid JS/TS async programming, state typing, and functional patterns prepare you cleanly for React Native.',
    '2 Weeks',
    'Typed Async Mobile Data Client',
    'Write a strictly typed fetch/caching SDK with retry/offline queuing ready to drop into a mobile app.',
    [
      { title: 'TypeScript Handbook', type: 'docs', url: 'https://www.typescriptlang.org/docs/handbook/intro.html', provider: 'Official' },
      { title: 'TypeScript & Async Patterns for React Native (Matt Pocock)', type: 'video', url: 'https://www.youtube.com/@mattpocockuk', provider: 'YouTube · Matt Pocock' },
    ]
  ),
  'kotlin': r(
    'Kotlin',
    'Null safety, coroutines/Flows, sealed classes, and extension functions drive modern native Android engineering.',
    '2 Weeks',
    'Coroutines & Flow Repository Layer',
    'Build an async repository using Kotlin Flow, sealed UI state classes, and unit tests cleanly.',
    [
      { title: 'Kotlin Official Documentation', type: 'docs', url: 'https://kotlinlang.org/docs/home.html', provider: 'JetBrains' },
      { title: 'Kotlin & Coroutines Full Course for Android (Philipp Lackner)', type: 'video', url: 'https://www.youtube.com/results?search_query=Philipp+Lackner+Kotlin+Coroutines+Flows+Tutorial', provider: 'YouTube · Philipp Lackner' },
    ]
  ),
  'swift': r(
    'Swift',
    'Value types, Optionals, protocols, and Swift Concurrency (async/await + Actors) underpin native iOS apps.',
    '2 Weeks',
    'Swift Concurrency Model Layer',
    'Implement Codable models and an async actor cache with Swift Testing unit suites.',
    [
      { title: 'The Swift Programming Language', type: 'docs', url: 'https://docs.swift.org/swift-book/', provider: 'Apple' },
      { title: 'Swift Essentials & Concurrency (Paul Hudson / Hacking with Swift)', type: 'video', url: 'https://www.youtube.com/results?search_query=Hacking+with+Swift+Paul+Hudson+Swift+Essentials+Async+Await', provider: 'YouTube · Hacking with Swift' },
    ]
  ),
  'react native / flutter': r(
    'React Native / Flutter',
    'Ship high-framerate cross-platform iOS & Android apps from one codebase using Expo/React Native or Flutter widgets.',
    '3 Weeks',
    'Cross-Platform Habit Companion App',
    'Build a multi-screen React Native (Expo) or Flutter app with smooth 60fps lists and native gestures.',
    [
      { title: 'React Native Official Docs', type: 'docs', url: 'https://reactnative.dev/docs/getting-started', provider: 'Meta' },
      { title: 'Build a Full-Stack React Native Expo App (notJust.dev)', type: 'video', url: 'https://www.youtube.com/results?search_query=notJust+dev+React+Native+Expo+Full+Course+Project', provider: 'YouTube · notJust.dev' },
      { title: 'Flutter Full Course & App Build (Rivaan Ranawat / Net Ninja)', type: 'video', url: 'https://www.youtube.com/results?search_query=Rivaan+Ranawat+Flutter+Full+Course+Project', provider: 'YouTube · Rivaan Ranawat' },
      { title: 'Flutter Documentation', type: 'docs', url: 'https://docs.flutter.dev/', provider: 'Google' },
    ]
  ),
  'android core ui': r(
    'Android Core UI',
    'Master Jetpack Compose declarative layouts, Activity/Lifecycle state preservation, and Recycler/Lazy lists.',
    '3 Weeks',
    'Jetpack Compose Task & Notes App',
    'Build a Material 3 Android app with Compose lazy lists, ViewModel state hoisting, and lifecycle safety.',
    [
      { title: 'Android Jetpack Compose Pathway', type: 'docs', url: 'https://developer.android.com/compose', provider: 'Google' },
      { title: 'Jetpack Compose Crash Course & Clean Architecture Note App (Philipp Lackner)', type: 'video', url: 'https://www.youtube.com/results?search_query=Philipp+Lackner+Jetpack+Compose+Clean+Architecture+Note+App', provider: 'YouTube · Philipp Lackner' },
    ]
  ),
  'ios core ui': r(
    'iOS Core UI',
    'Build responsive native Apple interfaces using SwiftUI declarative views, @Observable state, and adaptive layouts.',
    '3 Weeks',
    'SwiftUI Habit & Progress Tracker',
    'Create a native iOS app using SwiftUI NavigationStack, @Observable view models, and Dynamic Type support.',
    [
      { title: 'Apple SwiftUI Tutorials', type: 'docs', url: 'https://developer.apple.com/tutorials/swiftui', provider: 'Apple' },
      { title: 'SwiftUI Full Course & Complete App Build (Paul Hudson / Swiftful Thinking)', type: 'video', url: 'https://www.youtube.com/results?search_query=Swiftful+Thinking+Paul+Hudson+SwiftUI+Complete+App+Project', provider: 'YouTube · SwiftUI' },
    ]
  ),
  'navigation & state': r(
    'Navigation & State',
    'Coordinate stack/tab routing, deep links, unidirectional data flow, and smooth back-navigation preservation.',
    '1-2 Weeks',
    'Deep-Linked Multi-Tab Flow',
    'Implement deep link URLs opening directly into detail screens paired with centralized screen state management.',
    [
      { title: 'Expo Router / React Navigation Docs', type: 'docs', url: 'https://reactnavigation.org/docs/getting-started/', provider: 'React Navigation' },
      { title: 'Expo Router Deep Linking & Mobile Navigation (Simon Grimm)', type: 'video', url: 'https://www.youtube.com/results?search_query=Simon+Grimm+Expo+Router+Navigation+Deep+Linking', provider: 'YouTube · Simon Grimm' },
    ]
  ),
  'local storage': r(
    'Local Storage',
    'Deliver snappy offline-first UX using SQLite/Room/CoreData/AsyncStorage and secure Keychain/EncryptedPrefs.',
    '1 Week',
    'Offline Queue & Encrypted Session Store',
    'Persist offline edits locally in SQLite and sync automatically cleanly when connectivity resumes.',
    [
      { title: 'Android Room / Offline Architecture Guide', type: 'docs', url: 'https://developer.android.com/topic/architecture/data-layer/offline-first', provider: 'Google' },
      { title: 'Offline-First SQLite, Room & SwiftData Persistence (Philipp Lackner / Paul Hudson)', type: 'video', url: 'https://www.youtube.com/results?search_query=Philipp+Lackner+Room+Database+Offline+First+Android', provider: 'YouTube · Mobile Persistence' },
    ]
  ),
  'api integration': r(
    'API Integration',
    'Connect mobile views reliably to REST APIs with token refresh interceptors, optimistic UI, and pull-to-refresh.',
    '1-2 Weeks',
    'Resilient API Sync Module',
    'Build authenticated mobile API queries handling slow networks, retries, pagination, and offline fallback.',
    [
      { title: 'TanStack Query for Mobile', type: 'docs', url: 'https://tanstack.com/query/latest/docs/framework/react/react-native', provider: 'TanStack' },
      { title: 'Mobile REST API Networking, Caching & Auth Refresh (notJust.dev)', type: 'video', url: 'https://www.youtube.com/results?search_query=notJust+dev+React+Native+TanStack+Query+API+Integration', provider: 'YouTube · notJust.dev' },
    ]
  ),
  'app store deployment': r(
    'App Store Deployment',
    'Handle code signing, store screenshots, OTA updates, TestFlight/Play Console internal tracks, and crash reporting.',
    '1 Week',
    'Automated Store Release Checklist',
    'Configure EAS/Fastlane build signing, Sentry crash capture, and an automated internal TestFlight/Play track build.',
    [
      { title: 'Expo EAS Build & Submit Docs', type: 'docs', url: 'https://docs.expo.dev/submit/introduction/', provider: 'Expo' },
      { title: 'Publish App to App Store & Google Play with EAS (Simon Grimm)', type: 'video', url: 'https://www.youtube.com/results?search_query=Simon+Grimm+Expo+EAS+Build+App+Store+Google+Play', provider: 'YouTube · Simon Grimm' },
    ]
  ),
};

export function getResourceForSkill(skill: string): LearningResource {
  if (!skill) {
    return {
      skill: '',
      whyLearn: '',
      estimatedTime: '',
      practiceProject: { title: '', description: '' },
      resources: [],
      isFallback: true,
    };
  }

  const lower = skill.toLowerCase().trim();
  const canonical = normalizeSkill(skill);
  const direct = STATIC_RESOURCES[lower] || STATIC_RESOURCES[canonical];
  if (direct) {
    return {
      ...direct,
      skill: skill.trim() || direct.skill,
    };
  }

  return {
    skill: skill.trim(),
    whyLearn: 'This skill is a sequential building block in your target role roadmap.',
    estimatedTime: '1-2 Weeks',
    practiceProject: {
      title: `${skill.trim()} Applied Project`,
      description: `Build a focused, testable project applying ${skill.trim()} fundamentals and document trade-offs in a README.`,
    },
    resources: [
      {
        title: `${skill.trim()} Roadmap & Docs Search`,
        type: 'docs',
        url: `https://www.google.com/search?q=${encodeURIComponent(skill.trim() + ' official documentation')}`,
        provider: 'Official Docs',
      },
      {
        title: `${skill.trim()} Hands-On Tutorial`,
        type: 'video',
        url: `https://www.youtube.com/results?search_query=${encodeURIComponent(skill.trim() + ' tutorial')}`,
        provider: 'YouTube',
      },
    ],
    isFallback: true,
  };
}
