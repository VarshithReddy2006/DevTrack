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
      { title: 'web.dev Learn HTML', type: 'course', url: 'https://web.dev/learn/html', provider: 'web.dev' },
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
      { title: 'web.dev Learn CSS', type: 'course', url: 'https://web.dev/learn/css', provider: 'web.dev' },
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
      { title: 'MDN JavaScript Guide', type: 'docs', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide', provider: 'MDN' },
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
      { title: 'Epic React Foundations', type: 'course', url: 'https://epicreact.dev/', provider: 'Kent C. Dodds' },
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
      { title: 'Total TypeScript Tutorials', type: 'course', url: 'https://www.totaltypescript.com/', provider: 'Matt Pocock' },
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
      { title: 'Testing Library Guiding Principles', type: 'docs', url: 'https://testing-library.com/docs/guiding-principles/', provider: 'Testing Library' },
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
      { title: 'Use The Index, Luke', type: 'article', url: 'https://use-the-index-luke.com/', provider: 'Markus Winand' },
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
