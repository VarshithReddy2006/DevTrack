import { isInferenceConfigured } from '../../config/inferenceProviders.js';
// src/modules/readiness/roadmapGenerator.service.ts — turns a user's skill gaps for a target
// role into a sequenced roadmap of 2-week milestones, and tracks task completion.
//
// The milestone structure (which skills land in which block) is always computed here. The
// model only writes the content of each block, through LLMGateway, and its reply is checked
// against a strict schema. Without a provider, or when the reply is unusable, a rule-based
// template fills the same structure.
import { z } from 'zod';
import { Types } from 'mongoose';
import { CareerRoadmap, type ICareerRoadmap, type ICareerRoadmapMilestone, type ICareerRoadmapTask, type RoadmapDegradedReason, type RoadmapSource, type RoadmapTargetSource } from '../../db/models/careerRoadmap.model.js';
import { CareerIntent } from '../../db/models/careerIntent.model.js';
import { Project } from '../../db/models/project.model.js';
import { ReadinessInput } from '../../db/models/readinessInput.model.js';
import { ReadinessCore } from '../../db/models/readinessCore.model.js';
import { ResumeProfile } from '../../db/models/resumeProfile.model.js';
import { UserSkillProgress } from '../../db/models/userSkillProgress.model.js';
import { VerifiedProject } from '../../db/models/verifiedProject.model.js';
import { llmGateway } from '../ai/provider/LLMGateway.js';
import { AIQuotaExceededError } from '../ai/quota.service.js';
import { boundedText, parseModelOutput } from '../job-targets/prompts/modelOutput.js';
import { ANTI_HIJACK_RULES, wrapUntrusted } from '../job-targets/prompts/untrustedText.js';
import { logger } from '../../shared/logger.js';
import { getResourceForSkill } from './resources/learningResources.js';
import { getRequiredSkills, ROLE_CURRICULUMS, normalizeSkill } from './role/roleSkills.js';

export const ROADMAP_BLOCK_WEEKS = 2;
export const ROADMAP_MIN_WEEKS = 2;
export const ROADMAP_MAX_WEEKS = 52;
export const MAX_SKILLS_PER_MILESTONE = 3;
export const ROADMAP_LLM_FEATURE = 'roadmap';
export const ROADMAP_LLM_TIMEOUT_MS = 45_000;

export class RoadmapError extends Error {
  constructor(message: string, readonly code: string, readonly status: number) {
    super(message);
    this.name = 'RoadmapError';
  }
}

export const generateRoadmapSchema = z.object({
  targetRoleId: z.string().trim().min(1).max(100),
  targetDeadlineWeeks: z.number().int().min(ROADMAP_MIN_WEEKS).max(ROADMAP_MAX_WEEKS).optional(),
});

export type GenerateRoadmapInput = z.infer<typeof generateRoadmapSchema>;

/** URL-safe id for a catalogue role, e.g. "Backend Developer" -> "backend-developer". */
export function roleSlug(role: string): string {
  return role.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

interface ResolvedTarget {
  /** Canonical id: the job target id, or the catalogue role's slug. */
  targetRoleId: string;
  targetRole: string;
  targetSource: RoadmapTargetSource;
  requiredSkills: string[];
}

/**
 * A target is either the user's latest parsed job target (by job target id) or a role from
 * the role catalogue (by slug or name). Only the latest parse keeps its required skills.
 */
async function resolveTarget(userId: string, targetRoleId: string): Promise<ResolvedTarget> {
  if (!Types.ObjectId.isValid(userId)) {
    throw new RoadmapError('Invalid user id', 'INVALID_USER_ID', 400);
  }
  const [input, intent] = await Promise.all([
    ReadinessInput.findOne({ userId: new Types.ObjectId(userId) }, { 'jobTargets.latest': 1 }).lean(),
    CareerIntent.findOne({ userId: String(userId) }).select('preferredDomain').lean(),
  ]);
  const latest = input?.jobTargets?.latest;
  if (latest && latest.jobTargetId === targetRoleId && latest.requiredSkills.length > 0) {
    return {
      targetRoleId, targetRole: latest.targetRole || 'Job target', targetSource: 'job_target', requiredSkills: latest.requiredSkills,
    };
  }
  const slug = roleSlug(targetRoleId);
  const curriculum = slug
    ? Object.values(ROLE_CURRICULUMS).find((entry) => entry.slug === slug || roleSlug(entry.role) === slug)
    : undefined;
  if (curriculum) {
    return {
      targetRoleId: slug,
      targetRole: curriculum.role,
      targetSource: 'role_catalog',
      requiredSkills: getRequiredSkills(curriculum.role, intent?.preferredDomain),
    };
  }
  throw new RoadmapError('Target role not found', 'TARGET_ROLE_NOT_FOUND', 404);
}

/** Required skills the user has on resume, verified projects, or marked complete, in priority order. */
async function findMissingSkills(userId: string, requiredSkills: string[]): Promise<string[]> {
  const [profile, progress, verifiedProjects, projects] = await Promise.all([
    ResumeProfile.findOne({ userId }, { selectedSkills: 1 }).lean(),
    UserSkillProgress.find({ userId, completed: true }, { skill: 1 }).lean(),
    VerifiedProject.find({ userId, 'verification.status': 'verified' }, { techStack: 1, 'metrics.primaryLanguage': 1, 'metrics.languages': 1 }).lean(),
    Project.find({ userId }, { techStack: 1 }).lean(),
  ]);
  const projectTechs = [
    ...verifiedProjects.flatMap(vp => [
      ...(vp.techStack ?? []),
      ...(vp.metrics?.primaryLanguage ? [vp.metrics.primaryLanguage] : []),
      ...Object.keys(vp.metrics?.languages ?? {}),
    ]),
    ...projects.flatMap(p => p.techStack ?? []),
  ];
  const owned = new Set([
    ...(profile?.selectedSkills ?? []),
    ...progress.map(p => p.skill),
    ...projectTechs,
  ].map(normalizeSkill));
  const seen = new Set<string>();
  return requiredSkills.filter(skill => {
    const key = normalizeSkill(skill);
    if (!key || owned.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

interface MilestonePlan {
  sequence: number;
  startWeek: number;
  endWeek: number;
  skills: string[];
}

/** Splits skills evenly into 2-week blocks, keeping their order. Skills past the deadline are deferred. */
export function planMilestones(missingSkills: string[], deadlineWeeks: number): { plans: MilestonePlan[]; deferredSkills: string[] } {
  const blocks = Math.ceil(deadlineWeeks / ROADMAP_BLOCK_WEEKS);
  const planned = missingSkills.slice(0, blocks * MAX_SKILLS_PER_MILESTONE);
  const count = Math.min(blocks, planned.length);
  const plans: MilestonePlan[] = [];
  let offset = 0;
  for (let index = 0; index < count; index++) {
    const size = Math.floor(planned.length / count) + (index < planned.length % count ? 1 : 0);
    plans.push({
      sequence: index + 1,
      startWeek: index * ROADMAP_BLOCK_WEEKS + 1,
      endWeek: Math.min((index + 1) * ROADMAP_BLOCK_WEEKS, deadlineWeeks),
      skills: planned.slice(offset, offset + size),
    });
    offset += size;
  }
  return { plans, deferredSkills: missingSkills.slice(planned.length) };
}

type MilestoneContent = Pick<ICareerRoadmapMilestone, 'objective' | 'projectArchitecture' | 'keyConcepts' | 'dsaPatterns' | 'verificationCriteria'>;

interface SkillTemplate {
  architecture: string;
  concepts: string[];
  dsa: string[];
  verification: string;
}

const SKILL_TEMPLATES: Record<string, SkillTemplate> = {
  redis: {
    architecture: 'REST API with a Redis cache-aside layer backed by a primary and one replica',
    concepts: ['Cache-aside and write-through caching', 'TTLs and eviction policies', 'Replication and failover'],
    dsa: ['Hash maps', 'LRU cache design'],
    verification: 'Deploy Redis with replication, stop the primary, and measure failover time and cache hit ratio',
  },
  caching: {
    architecture: 'Read-heavy API with HTTP caching headers and an in-process LRU cache in front of the database',
    concepts: ['Cache invalidation strategies', 'Cache stampede protection', 'HTTP cache headers'],
    dsa: ['LRU cache design', 'Hash maps'],
    verification: 'Load test the API before and after caching and report the p95 latency change',
  },
  docker: {
    architecture: 'Multi-container app (API, database, cache) defined with Docker Compose and multi-stage images',
    concepts: ['Image layers and multi-stage builds', 'Container networking and volumes', 'Health checks'],
    dsa: ['Graphs (dependency ordering)'],
    verification: 'Start the full stack with one command on a clean machine and keep the API image under 200 MB',
  },
  kubernetes: {
    architecture: 'Service deployed to a local Kubernetes cluster with a Deployment, Service, ConfigMap and HPA',
    concepts: ['Pods, Deployments and Services', 'Readiness and liveness probes', 'Horizontal pod autoscaling'],
    dsa: ['Heaps / priority queue (scheduling)'],
    verification: 'Roll out a new version with zero failed requests and show the HPA scaling under load',
  },
  sql: {
    architecture: 'Relational schema for an orders service with migrations, indexes and transactional writes',
    concepts: ['Normalisation and indexing', 'Transactions and isolation levels', 'Query plans'],
    dsa: ['Binary search (B-tree intuition)', 'Sorting and merging'],
    verification: 'Show EXPLAIN plans before and after indexing for the three slowest queries',
  },
  mongodb: {
    architecture: 'Document-model API with compound indexes, an aggregation pipeline and a transaction',
    concepts: ['Document modelling and embedding vs referencing', 'Compound indexes', 'Aggregation pipelines'],
    dsa: ['Hash maps', 'Sorting'],
    verification: 'Seed 100k documents and keep every listed query on an index scan (no COLLSCAN)',
  },
  'node.js': {
    architecture: 'Node.js service with a worker queue for background jobs and graceful shutdown',
    concepts: ['Event loop and async I/O', 'Streams and backpressure', 'Error handling in async code'],
    dsa: ['Queues', 'Heaps / priority queue'],
    verification: 'Process 10k background jobs without memory growth and shut down without losing a job',
  },
  express: {
    architecture: 'Express REST API with validation, centralised error handling and pagination',
    concepts: ['Middleware ordering', 'Input validation', 'Pagination and error contracts'],
    dsa: ['Two pointers', 'Arrays and hashing'],
    verification: 'Publish an OpenAPI spec and pass contract tests for every endpoint, including error cases',
  },
  authentication: {
    architecture: 'Auth service with password hashing, short-lived access tokens, refresh token rotation and RBAC',
    concepts: ['Password hashing', 'Token expiry and rotation', 'Role-based access control'],
    dsa: ['Hash maps', 'Tries (permission paths)'],
    verification: 'Demonstrate refresh-token reuse detection and an automated test for every role boundary',
  },
  testing: {
    architecture: 'Existing project extended with unit, integration and end-to-end test suites in CI',
    concepts: ['Test pyramid', 'Test doubles and fixtures', 'Coverage of failure paths'],
    dsa: ['Recursion', 'Backtracking (input generation)'],
    verification: 'Reach 80% line coverage with at least one integration test per external dependency',
  },
  'ci/cd': {
    architecture: 'Pipeline that lints, tests, builds an image and deploys to a staging environment on merge',
    concepts: ['Pipeline stages and caching', 'Environment promotion', 'Rollback strategies'],
    dsa: ['Graphs (topological sort)'],
    verification: 'Merge a change that deploys automatically and roll it back in under five minutes',
  },
  'system design': {
    architecture: 'URL shortener or rate limiter designed for 10k requests per second, with a written design document',
    concepts: ['Horizontal scaling and load balancing', 'Consistency vs availability trade-offs', 'Back-of-the-envelope estimates'],
    dsa: ['Consistent hashing', 'Sliding window'],
    verification: 'Load test the design to its target throughput and document the bottleneck you hit first',
  },
  react: {
    architecture: 'React app with routed pages, server-state caching and an accessible form flow',
    concepts: ['Component state vs server state', 'Rendering performance', 'Accessible forms'],
    dsa: ['Trees (DOM / component trees)', 'Memoisation'],
    verification: 'Ship the app with a Lighthouse accessibility score of at least 90 and component tests for each page',
  },
  typescript: {
    architecture: 'Typed API client and shared domain types used by both a server and a client package',
    concepts: ['Generics and narrowing', 'Discriminated unions', 'Strict compiler settings'],
    dsa: ['Trees (type recursion)'],
    verification: 'Compile with strict mode and no any in the shared package',
  },
  'internet & http': {
    architecture: 'HTTP diagnostic proxy logging headers, status codes, CORS preflights, and cache-control validation',
    concepts: ['DNS and TLS handshake lifecycle', 'HTTP methods, idempotency & status semantics', 'CORS and HTTP cache headers'],
    dsa: ['Hash maps', 'Strings'],
    verification: 'Verify ETag revalidation returns HTTP 304 and CORS preflight passes cleanly',
  },
  html: {
    architecture: 'Multi-section semantic web layout using accessible landmarks, native validation controls, and clean heading hierarchy',
    concepts: ['Semantic landmarks (main, nav, article)', 'Accessible form labeling', 'Document outline and metadata'],
    dsa: ['Trees (DOM hierarchy)'],
    verification: 'Pass HTML validator and keyboard tab-order walkthrough with zero warnings',
  },
  css: {
    architecture: 'Responsive multi-breakpoint interface built with CSS Grid, Flexbox, and fluid custom property tokens',
    concepts: ['Box model & specificity', 'Flexbox vs Grid layout composition', 'Responsive media queries & fluid typography'],
    dsa: ['Trees (CSSOM matching)'],
    verification: 'Render cleanly without horizontal overflow from 375px mobile up to 1440px desktop',
  },
  javascript: {
    architecture: 'Interactive client state tracker handling async fetch flows, debounced search filtering, and event delegation',
    concepts: ['Closures, scope & prototypes', 'Event loop, promises & async/await', 'DOM manipulation and delegation'],
    dsa: ['Arrays and hashing', 'Queues (event loop)'],
    verification: 'Handle aborted fetches and asynchronous error retries without memory leaks or stale state',
  },
  'git & github': {
    architecture: 'Clean multi-branch collaborative repository workflow using feature branches, rebase hygiene, and CI status checks',
    concepts: ['Branching, interactive rebase & merge conflict resolution', 'Commit hygiene and PR review flow', 'Git bisect & history recovery'],
    dsa: ['Graphs (DAG commit history)'],
    verification: 'Merge two parallel feature branches after resolving a conflict cleanly with passing CI',
  },
  'package managers': {
    architecture: 'Workspace monorepo sharing a compiled contracts package cleanly via deterministic lockfiles',
    concepts: ['Semantic versioning (SemVer)', 'Lockfile integrity (npm ci / pnpm)', 'Monorepo workspaces & scripts'],
    dsa: ['Graphs (dependency resolution)'],
    verification: 'Install reproducibly from lockfile on a clean environment and build linked workspace packages',
  },
  'tailwind css': {
    architecture: 'Reusable accessible UI component library styled strictly via utility design tokens and dark/light themes',
    concepts: ['Design token scales (spacing, typography, contrast)', 'Responsive prefixes & state variants', 'Purge / content scanning'],
    dsa: [],
    verification: 'Verify small purged CSS bundle size and consistent responsive grid spacing',
  },
  'state management': {
    architecture: 'React client separating server query caching from local optimistic store mutations and URL state',
    concepts: ['Server cache vs client state separation', 'Optimistic updates and rollbacks', 'Derived selectors & re-render control'],
    dsa: ['Hash maps', 'Trees'],
    verification: 'Recover cleanly from failed mutations with automatic rollback and zero duplicate requests',
  },
  'build tools (vite)': {
    architecture: 'Code-split React build configuration enforcing lazy-loaded feature chunks and bundle budgets',
    concepts: ['ESM dev server vs Rollup bundling', 'Tree shaking & dynamic imports', 'Content-hashed cache busting'],
    dsa: ['Graphs (module dependency bundling)'],
    verification: 'Keep entry chunk lean while lazy-loading heavy secondary routes into separate chunks',
  },
  'next.js / ssr': {
    architecture: 'Full-stack SSR/SSG content application with dynamic SEO metadata, API routes, and streaming Suspense boundaries',
    concepts: ['Server Components vs Client Components', 'SSR, SSG, ISR caching semantics', 'Streaming Suspense & route handlers'],
    dsa: ['Trees'],
    verification: 'Verify hydrated server-rendered HTML with dynamic meta tags and fast TTFB',
  },
  'web security & performance': {
    architecture: 'Hardened web frontend enforcing Content Security Policy headers, safe sanitization, and tuned Core Web Vitals',
    concepts: ['XSS & CSRF mitigation', 'CSP headers & SameSite cookies', 'Core Web Vitals (LCP, CLS, INP)'],
    dsa: ['Sliding window (rate/perf buckets)'],
    verification: 'Achieve Lighthouse Performance >= 90 and confirm CSP blocks inline script injection',
  },
  accessibility: {
    architecture: 'Keyboard-first application featuring trapped-focus dialogs, ARIA live announcements, and WCAG AA contrast',
    concepts: ['WAI-ARIA roles & states', 'Focus management & Escape restore', 'Screen-reader live regions'],
    dsa: ['Trees (focus order)'],
    verification: 'Complete core workflows using keyboard only and score >= 95 in Lighthouse Accessibility',
  },
  'message brokers': {
    architecture: 'Producer API enqueueing asynchronous webhook and email tasks into partitioned queues with retries and a Dead-Letter Queue',
    concepts: ['At-least-once delivery & idempotency keys', 'Exponential backoff retries & DLQ', 'Backpressure & consumer concurrency'],
    dsa: ['Queues', 'Heaps / priority queue'],
    verification: 'Simulate a crashing downstream dependency and confirm retries move poison jobs to DLQ without losing valid work',
  },
  linux: {
    architecture: 'Hardened Linux service VM running containerized workloads under systemd with resource limits and log rotation',
    concepts: ['Process management, signals & systemd', 'File permissions, ownership & SSH keys', 'ss/lsof/df/free troubleshooting'],
    dsa: ['Trees (file system)'],
    verification: 'Inspect live open ports, confirm service auto-restarts on failure, and verify log disk bounds',
  },
  'networking & protocols': {
    architecture: 'Dual-subnet cloud network routing external HTTPS through an edge firewall to private backend services',
    concepts: ['CIDR blocks & subnetting', 'DNS record types & TLS handshake', 'TCP vs UDP, NAT & VPC security groups'],
    dsa: ['Graphs (routing paths)', 'Tries (CIDR matching)'],
    verification: 'Confirm database ports reject public WAN access while internal VPC health probes succeed',
  },
  'scripting (python/bash)': {
    architecture: 'Automated operational script performing rotated log archival, DB backup checks, and endpoint smoke alerts',
    concepts: ['Exit codes & strict bash error handling', 'Text stream parsing (grep/awk/jq)', 'Idempotent cron/CLI flags'],
    dsa: ['Strings', 'Hash maps'],
    verification: 'Run the script twice consecutively with safe zero-error idempotent exit',
  },
  nginx: {
    architecture: 'Nginx reverse proxy terminating TLS, gating abusive bursts, and balancing requests across upstream app servers',
    concepts: ['Upstream server pools & health checks', 'TLS termination & HTTP/2 proxying', 'Compression & header forwarding'],
    dsa: [],
    verification: 'Reload config with nginx -t and zero dropped requests while simulating an upstream restart',
  },
  'aws / gcp': {
    architecture: 'Multi-tier cloud deployment combining managed database, object storage, VPC isolation, and least-privilege IAM roles',
    concepts: ['IAM roles & least privilege', 'Compute, storage & managed DB primitives', 'Secrets manager & KMS encryption'],
    dsa: [],
    verification: 'Verify compute runtime accesses storage with scoped IAM role and zero static long-lived keys',
  },
  terraform: {
    architecture: 'Modular Infrastructure-as-Code stack provisioning networking, compute, and managed state with remote locking',
    concepts: ['Declarative state & drift detection', 'Modules, variables & state locking', 'Plan -> review -> apply workflow'],
    dsa: ['Graphs (resource dependency DAG)'],
    verification: 'Run terraform plan returning zero drift after provisioning and verify clean destroy',
  },
  ansible: {
    architecture: 'Idempotent Ansible playbook hardening SSH access, installing Docker, and applying OS security updates',
    concepts: ['Inventories & agentless SSH execution', 'Idempotent modules & handlers', 'Vault secrets encryption'],
    dsa: [],
    verification: 'Execute playbook twice across hosts confirming zero changed tasks on the second run',
  },
  'prometheus & grafana': {
    architecture: 'Observability stack scraping service Prometheus /metrics and alerting via Grafana SLO dashboards',
    concepts: ['Counters, gauges & histograms (P95/P99)', 'PromQL rate & error-budget queries', 'Alert fatigue prevention'],
    dsa: ['Sliding window'],
    verification: 'Trigger synthetic HTTP 5xx latency spike and verify alert fires cleanly within threshold',
  },
  python: {
    architecture: 'Typed async Python service and data utility using Pydantic validation, httpx clients, and pytest suites',
    concepts: ['Type hints & dataclasses/Pydantic', 'Asyncio vs multiprocessing & GIL', 'Generators & virtual environments'],
    dsa: ['Hash maps', 'Arrays'],
    verification: 'Run pytest + mypy/ruff with clean type checks and async integration mocks',
  },
  'ai & llm fundamentals': {
    architecture: 'Model evaluation bench comparing tokenization cost, context utilization, latency, and temperature variance',
    concepts: ['Tokens, context window & attention cost', 'Sampling parameters (temperature, top-p)', 'Grounding vs parametric hallucinations'],
    dsa: ['Arrays', 'Dynamic programming (beam/decoding intuition)'],
    verification: 'Benchmark prompt token cost and P95 latency across short vs grounded prompts',
  },
  'prompt engineering': {
    architecture: 'Structured prompting pipeline enforcing JSON schema responses, system instructions, and few-shot grounding',
    concepts: ['System vs user instruction boundaries', 'Structured JSON schema extraction', 'Injection defense & output validation'],
    dsa: ['Strings'],
    verification: 'Validate 100% schema conformance across 20 adversarial test inputs with graceful fallback',
  },
  'llm apis & sdks': {
    architecture: 'Production AI proxy handling streaming SSE chunks, timeouts, exponential retries, and per-user token budgets',
    concepts: ['Streaming SSE/chunks handling', 'Structured outputs & schema parsing', 'Quota accounting, timeouts & fallbacks'],
    dsa: ['Queues', 'Sliding window (rate/quota)'],
    verification: 'Simulate provider 429/timeout and verify clean fallback or retry without orphaned client streams',
  },
  'embeddings & semantic search': {
    architecture: 'Document search engine combining normalized dense vector similarity with lexical BM25 keyword matching',
    concepts: ['Text chunking strategies & overlap', 'Cosine similarity & dot product', 'Hybrid dense + lexical ranking'],
    dsa: ['Binary search / vector math', 'Heaps (top-K retrieval)'],
    verification: 'Measure Recall@5 improvement after switching from pure keyword match to hybrid retrieval',
  },
  'vector databases': {
    architecture: 'Scoped vector retrieval store indexing chunk embeddings with HNSW ANN indexes and tenant metadata filters',
    concepts: ['HNSW vs IVF approximate nearest neighbors', 'Metadata pre-filtering vs post-filtering', 'Chunk upsert & deletion sync'],
    dsa: ['Graphs (HNSW hierarchical layers)', 'Heaps (beam search)'],
    verification: 'Confirm sub-30ms Top-K search with strict tenant isolation filter on 50k vectors',
  },
  'rag pipelines': {
    architecture: 'End-to-end Retrieval-Augmented Generation copilot citing source chunk IDs and refusing unsupported questions',
    concepts: ['Document ingestion & semantic chunking', 'Hybrid retrieval + cross-encoder reranking', 'Citation grounding & refusal handling'],
    dsa: ['Hash maps', 'Heaps'],
    verification: 'Evaluate grounded faithfulness on a 25-question golden dataset with zero uncited claims',
  },
  'machine learning': {
    architecture: 'Scikit-learn classification & regression training pipeline with strict train/test split and cross-validation',
    concepts: ['Bias-variance tradeoff & regularization', 'Feature encoding & leakage prevention', 'Precision, recall, ROC-AUC metrics'],
    dsa: ['Trees (decision trees / ensembles)'],
    verification: 'Report stratified K-fold validation metrics and compare baseline vs gradient boosting',
  },
  'pytorch / tensorflow': {
    architecture: 'PyTorch training and inference module with batched DataLoaders, optimizer scheduling, and saved ONNX/weights',
    concepts: ['Autograd computational graphs', 'DataLoader batching & GPU transfer', 'Validation loss & early stopping'],
    dsa: ['Graphs (DAG backprop)', 'Dynamic programming'],
    verification: 'Run deterministic evaluation pass verifying saved model checkpoint reproduces target accuracy',
  },
  'ai agents & tool calling': {
    architecture: 'Bounded autonomous agent executing validated read/write tool calls with iteration caps and audit tracing',
    concepts: ['Tool schemas & argument validation', 'ReAct / planning loops with max steps', 'Error recovery & safety approvals'],
    dsa: ['Graphs (state transitions)', 'Recursion'],
    verification: 'Confirm invalid tool arguments trigger clean recovery and agent terminates cleanly within step limits',
  },
  'ai safety & evaluation': {
    architecture: 'Automated LLM eval runner gating prompt and model deployments against accuracy, groundedness, and injection checks',
    concepts: ['Golden eval datasets & LLM-as-judge', 'Prompt injection & PII leak defenses', 'Regression tracking across releases'],
    dsa: [],
    verification: 'Block a deliberately weakened prompt variant automatically inside the CI eval gate',
  },
  'excel & spreadsheets': {
    architecture: 'Multi-tab cohort financial and operational workbook driven by PivotTables, XLOOKUP, and data validation rules',
    concepts: ['PivotTables & structured aggregations', 'XLOOKUP / INDEX-MATCH modeling', 'Auditability & clean raw/summary separation'],
    dsa: [],
    verification: 'Reconcile summary totals against raw CSV rows with zero #N/A or broken formula links',
  },
  'data cleaning': {
    architecture: 'Deterministic Python ETL scrubber standardizing dates, deduplicating keys, and logging anomaly counts',
    concepts: ['Missing value imputation strategies', 'Duplicate detection & key canonicalization', 'Timezone normalization & schema assertions'],
    dsa: ['Hash maps (deduplication)', 'Sorting'],
    verification: 'Process a malformed dataset producing zero null PKs and a clean validation audit summary',
  },
  'pandas & numpy': {
    architecture: 'Vectorized Pandas & NumPy cohort analysis notebook computing retention, LTV, and funnel conversion',
    concepts: ['Vectorized broadcasting vs Python loops', 'GroupBy, window rolling & multi-table merges', 'Memory optimization (categoricals/dtypes)'],
    dsa: ['Arrays', 'Hash maps'],
    verification: 'Execute cohort transformations in < 2s across 1M sample rows with verified assertions',
  },
  'statistics & probability': {
    architecture: 'A/B experiment evaluation toolkit calculating sample power, confidence intervals, and p-value significance',
    concepts: ['Mean vs median, variance & distributions', 'Hypothesis testing, Type I/II errors & p-values', 'Correlation vs causation'],
    dsa: [],
    verification: 'Demonstrate sample-size estimation and interpret interval bounds on synthetic conversion data',
  },
  'data visualization': {
    architecture: 'Interactive Tableau/Power BI or Python dashboard featuring drill-down filters and clear metric comparisons',
    concepts: ['Choosing chart encodings honestly', 'Visual hierarchy & zero-baseline rules', 'Interactive slicing & annotations'],
    dsa: [],
    verification: 'Deliver dashboard answering 3 core business questions clearly with documented caveats',
  },
  'reporting & bi projects': {
    architecture: 'End-to-end SQL + BI executive briefing pairing warehouse queries with clear product recommendations',
    concepts: ['KPI metric definitions & semantic consistency', 'Executive storytelling & caveat framing', 'Automated scheduled refresh'],
    dsa: [],
    verification: 'Trace every headline dashboard KPI cleanly back to a reproducible SQL query',
  },
  'mobile ui & design basics': {
    architecture: 'Accessible mobile screen system using adaptive flex constraints, safe-area insets, and 44pt+ tap targets',
    concepts: ['Safe areas, notches & keyboard avoidance', 'Responsive spacing & platform conventions', 'Dark mode & dynamic font scaling'],
    dsa: [],
    verification: 'Inspect screens across compact and tablet viewports cleanly with zero clipped labels',
  },
  'javascript / typescript': {
    architecture: 'Shared mobile async API client with strict TypeScript DTO validation and offline retry backoff',
    concepts: ['Async/await cancellation & retries', 'Discriminated UI loading states', 'Type-safe storage adapters'],
    dsa: ['Arrays and hashing'],
    verification: 'Pass strict TypeScript compilation and unit tests covering flaky network state transitions',
  },
  kotlin: {
    architecture: 'Asynchronous Kotlin repository powered by Coroutines, StateFlow, and sealed result classes',
    concepts: ['Null safety & sealed hierarchies', 'Coroutines, structured concurrency & Flow', 'Extension functions & immutability'],
    dsa: ['Arrays and hashing'],
    verification: 'Run coroutine tests covering cancellation and state emission ordering',
  },
  swift: {
    architecture: 'Actor-isolated Swift service managing decoded Codable entities safely under Swift Concurrency',
    concepts: ['Value semantics & Optionals', 'Protocols & Codable models', 'async/await & Actors'],
    dsa: ['Arrays and hashing'],
    verification: 'Verify thread-safe concurrent cache reads/writes cleanly without data races',
  },
  'react native / flutter': {
    architecture: 'Smooth multi-screen mobile app featuring virtualized lists, gesture transitions, and native bridges',
    concepts: ['Virtualized FlatList / ListView performance', 'UI vs JS/Dart thread framing at 60fps', 'Native module & permission handling'],
    dsa: ['Trees (widget/component trees)'],
    verification: 'Profile scrolling over 1,000 list items maintaining steady frame pacing',
  },
  'android core ui': {
    architecture: 'Jetpack Compose Android application pairing unidirectional ViewModel state hoisting with Material 3 themes',
    concepts: ['Composable lifecycle & recomposition', 'ViewModel + StateFlow hoisting', 'LazyColumn & config change safety'],
    dsa: ['Trees'],
    verification: 'Survive screen rotation and process death cleanly preserving user input state',
  },
  'ios core ui': {
    architecture: 'SwiftUI native iOS application using @Observable state, NavigationStack, and Dynamic Type ergonomics',
    concepts: ['Declarative view identity & diffing', '@State / @Observable data flow', 'NavigationStack & Adaptivity'],
    dsa: ['Trees'],
    verification: 'Verify largest Accessibility Dynamic Type sizes reflow cleanly without text truncation',
  },
  'navigation & state': {
    architecture: 'Deep-linked tab + stack router coordinating protected auth flows and persistent screen state',
    concepts: ['Stack, tab & modal presentation lifecycles', 'Deep linking & universal links', 'Unidirectional state normalization'],
    dsa: ['Stacks (navigation history)'],
    verification: 'Open a cold-start deep link directly to a nested item and press Back cleanly to home',
  },
  'local storage': {
    architecture: 'Offline-first local persistence store combining SQLite tables with encrypted token keychain storage',
    concepts: ['SQLite / Room / CoreData migrations', 'Keychain / EncryptedSharedPreferences for secrets', 'Offline queue & conflict resolution'],
    dsa: ['Queues (sync outbox)'],
    verification: 'Create items offline, kill app, relaunch, and sync changes reliably on reconnect',
  },
  'api integration': {
    architecture: 'Authenticated mobile network layer supporting pagination, pull-to-refresh, and silent JWT refresh rotation',
    concepts: ['Interceptor token refresh queues', 'Cursor pagination & stale-while-revalidate', 'Graceful offline banners & retries'],
    dsa: ['Queues'],
    verification: 'Handle 401 refresh cleanly across parallel requests with a single refresh call',
  },
  'app store deployment': {
    architecture: 'Automated release pipeline handling code signing certificates, build versioning, crash telemetry, and beta tracks',
    concepts: ['Provisioning profiles, keystores & CI signing', 'TestFlight & Play Closed Testing rollouts', 'Crashlytics/Sentry source map symbolication'],
    dsa: [],
    verification: 'Produce a signed release artifact with symbolicated stack traces and passing smoke checks',
  },
};

const ROTATING_DSA_PATTERNS = [
  'Arrays and hashing', 'Two pointers', 'Sliding window', 'Binary search', 'Trees (DFS/BFS)',
  'Graphs', 'Heaps / priority queue', 'Intervals', 'Backtracking', 'Dynamic programming',
];

function genericTemplate(skill: string): SkillTemplate {
  return {
    architecture: `Small service that uses ${skill} for one real feature, with tests and a README`,
    concepts: [`${skill} fundamentals`, `${skill} failure modes and debugging`],
    dsa: [],
    verification: `Ship a working ${skill} feature with automated tests and publish the repository`,
  };
}

function scopeFor(score: number | null): string {
  if (score === null || score < 40) return 'Focused single-service prototype';
  if (score < 70) return 'End-to-end feature module';
  return 'Production-grade component';
}

const unique = (values: string[], max: number) => [...new Set(values)].slice(0, max);

/** Rule-based content for one milestone. Used whenever the model is unavailable or rejected. */
export function templateMilestone(plan: MilestonePlan, targetRole: string, readinessScore: number | null): MilestoneContent {
  const templates = plan.skills.map(skill => SKILL_TEMPLATES[normalizeSkill(skill)] ?? genericTemplate(skill));
  const rotating = ROTATING_DSA_PATTERNS[(plan.sequence - 1) % ROTATING_DSA_PATTERNS.length];
  return {
    objective: `Close the ${plan.skills.join(', ')} gap for ${targetRole} with a project you can demonstrate`,
    projectArchitecture: `${scopeFor(readinessScore)}: ${templates.map(t => t.architecture).join('; ')}`,
    keyConcepts: unique(templates.flatMap(t => t.concepts), 8),
    dsaPatterns: unique([...templates.flatMap(t => t.dsa), rotating], 4),
    verificationCriteria: unique(templates.map(t => t.verification), 5),
  };
}

const aiMilestoneSchema = z.object({
  objective: boundedText(240),
  projectArchitecture: boundedText(500),
  keyConcepts: z.array(boundedText(120)).min(1).max(8),
  dsaPatterns: z.array(boundedText(80)).min(1).max(4),
  verificationCriteria: z.array(boundedText(240)).min(1).max(5),
}).strict();

const aiRoadmapSchema = z.object({ milestones: z.array(aiMilestoneSchema).min(1).max(26) }).strict();

const SYSTEM_PROMPT = `You write learning roadmaps for software engineers preparing for a target role.
You receive the target role and a fixed list of 2-week milestones, each with the skills it must cover.
For every milestone, in the same order, write:
- objective: one sentence naming what the engineer will be able to do.
- projectArchitecture: the concrete project to build and its main components.
- keyConcepts: the concepts to master for those skills.
- dsaPatterns: data structure and algorithm patterns to practise that relate to the work.
- verificationCriteria: measurable checks that prove the skill, e.g. "Deploy a Redis cluster with replication and measure failover".
Rules:
${ANTI_HIJACK_RULES}
Schema:
{"milestones": [{"objective": string, "projectArchitecture": string, "keyConcepts": string[1-8], "dsaPatterns": string[1-4], "verificationCriteria": string[1-5]}]}
Return exactly one entry per milestone you were given.`;

function buildPrompt(targetRole: string, plans: MilestonePlan[], readinessScore: number | null): string {
  const data = JSON.stringify({
    targetRole,
    milestones: plans.map(p => ({ milestone: p.sequence, weeks: `${p.startWeek}-${p.endWeek}`, skills: p.skills })),
  });
  return [
    `Current readiness score (0-100): ${readinessScore ?? 'unknown'}.`,
    `Write content for exactly ${plans.length} milestone(s).`,
    wrapUntrusted('roadmap_untrusted_text', data, 8000),
  ].join('\n');
}

const isAiConfigured = isInferenceConfigured;

async function aiMilestones(
  userId: string, targetRole: string, plans: MilestonePlan[], readinessScore: number | null,
): Promise<{ content: MilestoneContent[] } | { degradedReason: RoadmapDegradedReason }> {
  if (!isAiConfigured()) return { degradedReason: 'ai_unconfigured' };
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const response = await Promise.race([
      llmGateway.generateCompletion({
        userId,
        systemPrompt: SYSTEM_PROMPT,
        prompt: buildPrompt(targetRole, plans, readinessScore),
        feature: ROADMAP_LLM_FEATURE,
        temperature: 0.2,
        maxTokens: 4000,
        // The gateway's default heuristic reply is prose; an empty reply can never pass for JSON.
        heuristicFallback: () => '',
      }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Roadmap model call timed out after ${ROADMAP_LLM_TIMEOUT_MS}ms`)), ROADMAP_LLM_TIMEOUT_MS);
      }),
    ]);
    if (response.provider === 'heuristic' || !response.content) return { degradedReason: 'llm_failed' };
    const parsed = parseModelOutput(aiRoadmapSchema, response.content);
    if (!parsed.ok || parsed.data.milestones.length !== plans.length) {
      logger.warn('[roadmap] Rejected model roadmap output', { userId, issues: parsed.ok ? ['milestone count mismatch'] : parsed.issues });
      return { degradedReason: 'invalid_output' };
    }
    return { content: parsed.data.milestones };
  } catch (err) {
    if (err instanceof AIQuotaExceededError) return { degradedReason: 'quota_exceeded' };
    logger.warn('[roadmap] Model roadmap generation failed', { userId, error: err instanceof Error ? err.message : String(err) });
    return { degradedReason: 'llm_failed' };
  } finally {
    clearTimeout(timer);
  }
}

function tasksFor(milestoneId: string, content: MilestoneContent): ICareerRoadmapTask[] {
  const buildTitle = /^\s*build(?::|\s+)/i.test(content.projectArchitecture)
    ? `Build: ${content.projectArchitecture.replace(/^\s*build(?::|\s)+/i, '')}`
    : `Build: ${content.projectArchitecture}`;
  const drafts: Array<Pick<ICareerRoadmapTask, 'kind' | 'title'>> = [
    ...content.keyConcepts.map(concept => ({ kind: 'learn' as const, title: `Learn: ${concept}` })),
    { kind: 'build', title: buildTitle },
    { kind: 'practice', title: `Practise DSA: ${content.dsaPatterns.join(', ')}` },
    ...content.verificationCriteria.map(criterion => ({ kind: 'verify' as const, title: `Verify: ${criterion}` })),
  ];
  return drafts.map((draft, index) => ({ ...draft, taskId: `${milestoneId}-t${index + 1}`, completed: false, completedAt: null }));
}

export interface RoadmapView {
  id: string;
  targetRoleId: string;
  targetRole: string;
  targetSource: RoadmapTargetSource;
  targetDeadlineWeeks: number;
  weeklyHours: number;
  baselineReadinessScore: number | null;
  missingSkills: string[];
  deferredSkills: string[];
  source: RoadmapSource;
  degradedReason: RoadmapDegradedReason | null;
  generatedAt: Date;
  progress: number;
  milestones: Array<ICareerRoadmapMilestone & { completed: boolean; completedAt: Date | null; progress: number; estimatedHours: number }>;
}

type RoadmapRecord = Pick<ICareerRoadmap, 'targetRoleId' | 'targetRole' | 'targetSource' | 'targetDeadlineWeeks'
  | 'baselineReadinessScore' | 'missingSkills' | 'deferredSkills' | 'source' | 'degradedReason' | 'milestones' | 'generatedAt'>
  & { _id: unknown };

const percent = (done: number, total: number) => (total > 0 ? Math.round((done / total) * 100) : 0);

/** API shape. Milestone completion is derived from its tasks so it can never disagree with them. */
export function toRoadmapView(doc: RoadmapRecord, weeklyHours = 10): RoadmapView {
  const effectiveWeeklyHours = Number.isFinite(weeklyHours) && weeklyHours > 0 ? weeklyHours : 10;
  let done = 0;
  let total = 0;
  const milestones = doc.milestones.map(milestone => {
    const tasks = milestone.tasks.map(task => ({
      taskId: task.taskId, kind: task.kind, title: task.title, completed: task.completed, completedAt: task.completedAt ?? null,
    }));
    const finished = tasks.filter(task => task.completed);
    done += finished.length;
    total += tasks.length;
    const completed = tasks.length > 0 && finished.length === tasks.length;
    const completedAt = completed
      ? new Date(Math.max(...finished.map(task => task.completedAt?.getTime() ?? 0)))
      : null;
    const weekSpan = Math.max(1, milestone.endWeek - milestone.startWeek + 1);
    return {
      milestoneId: milestone.milestoneId,
      sequence: milestone.sequence,
      startWeek: milestone.startWeek,
      endWeek: milestone.endWeek,
      estimatedHours: weekSpan * effectiveWeeklyHours,
      skills: milestone.skills,
      objective: milestone.objective,
      projectArchitecture: milestone.projectArchitecture,
      keyConcepts: milestone.keyConcepts,
      dsaPatterns: milestone.dsaPatterns,
      verificationCriteria: milestone.verificationCriteria,
      tasks,
      completed,
      completedAt,
      progress: percent(finished.length, tasks.length),
    };
  });
  return {
    id: String(doc._id),
    targetRoleId: doc.targetRoleId,
    targetRole: doc.targetRole,
    targetSource: doc.targetSource,
    targetDeadlineWeeks: doc.targetDeadlineWeeks,
    weeklyHours: effectiveWeeklyHours,
    baselineReadinessScore: doc.baselineReadinessScore ?? null,
    missingSkills: doc.missingSkills,
    deferredSkills: doc.deferredSkills,
    source: doc.source,
    degradedReason: doc.degradedReason ?? null,
    generatedAt: doc.generatedAt,
    progress: percent(done, total),
    milestones,
  };
}

async function resolveWeeklyHours(userId: string): Promise<number> {
  const intent = await CareerIntent.findOne({ userId: String(userId) }).select('weeklyHours').lean();
  const hours = Number(intent?.weeklyHours ?? 10);
  return Number.isFinite(hours) && hours > 0 ? hours : 10;
}

/** Generates a roadmap for the target and replaces the user's previous one. */
export async function generateRoadmap(userId: string, input: GenerateRoadmapInput): Promise<RoadmapView> {
  const target = await resolveTarget(userId, input.targetRoleId);
  const [missingSkills, core] = await Promise.all([
    findMissingSkills(userId, target.requiredSkills),
    ReadinessCore.findOne({ userId }, { overallScore: 1 }).lean(),
  ]);
  if (missingSkills.length === 0) {
    throw new RoadmapError('You already cover every required skill for this target role', 'NO_SKILL_GAPS', 409);
  }

  const readinessScore = typeof core?.overallScore === 'number' ? core.overallScore : null;
  const deadlineWeeks = input.targetDeadlineWeeks
    ?? Math.min(ROADMAP_MAX_WEEKS, Math.max(ROADMAP_MIN_WEEKS, missingSkills.length * ROADMAP_BLOCK_WEEKS));
  const { plans, deferredSkills } = planMilestones(missingSkills, deadlineWeeks);

  const ai = await aiMilestones(userId, target.targetRole, plans, readinessScore);
  const source: RoadmapSource = 'content' in ai ? 'ai' : 'template';
  const milestones: ICareerRoadmapMilestone[] = plans.map((plan, index) => {
    const milestoneId = `m${plan.sequence}`;
    const content = 'content' in ai ? ai.content[index] : templateMilestone(plan, target.targetRole, readinessScore);
    return { milestoneId, ...plan, ...content, tasks: tasksFor(milestoneId, content) };
  });

  const [saved, weeklyHours] = await Promise.all([
    CareerRoadmap.findOneAndUpdate(
      { userId },
      {
        $set: {
          targetRoleId: target.targetRoleId,
          targetRole: target.targetRole,
          targetSource: target.targetSource,
          targetDeadlineWeeks: deadlineWeeks,
          baselineReadinessScore: readinessScore,
          missingSkills,
          deferredSkills,
          source,
          degradedReason: 'degradedReason' in ai ? ai.degradedReason : null,
          milestones,
          generatedAt: new Date(),
        },
      },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean(),
    resolveWeeklyHours(userId),
  ]);
  return toRoadmapView(saved!, weeklyHours);
}

export async function getRoadmap(userId: string): Promise<RoadmapView> {
  const [roadmap, weeklyHours] = await Promise.all([
    CareerRoadmap.findOne({ userId }).lean(),
    resolveWeeklyHours(userId),
  ]);
  if (!roadmap) throw new RoadmapError('No roadmap generated yet', 'ROADMAP_NOT_FOUND', 404);
  return toRoadmapView(roadmap, weeklyHours);
}

/**
 * Marks one task complete or incomplete. Only a task in the opposite state is written, so
 * repeating a request is a no-op and keeps the original completion time.
 * When all tasks in a milestone reach completed, its skills are credited in UserSkillProgress.
 */
export async function setTaskCompletion(userId: string, milestoneId: string, taskId: string, completed: boolean): Promise<RoadmapView> {
  const updated = await CareerRoadmap.findOneAndUpdate(
    { userId, milestones: { $elemMatch: { milestoneId, tasks: { $elemMatch: { taskId, completed: !completed } } } } },
    {
      $set: {
        'milestones.$[m].tasks.$[t].completed': completed,
        'milestones.$[m].tasks.$[t].completedAt': completed ? new Date() : null,
      },
    },
    { arrayFilters: [{ 'm.milestoneId': milestoneId }, { 't.taskId': taskId }], new: true },
  ).lean();
  if (updated) {
    if (completed) {
      const targetMilestone = updated.milestones.find(m => m.milestoneId === milestoneId);
      if (targetMilestone && targetMilestone.tasks.length > 0 && targetMilestone.tasks.every(t => t.completed)) {
        await Promise.all(
          (targetMilestone.skills ?? [])
            .map(s => normalizeSkill(s))
            .filter(Boolean)
            .map(skill =>
              UserSkillProgress.findOneAndUpdate(
                { userId: String(userId), skill },
                { userId: String(userId), skill, completed: true, completedAt: new Date(), source: 'roadmap' },
                { upsert: true, new: true }
              )
            )
        );
      }
    }
    return toRoadmapView(updated, await resolveWeeklyHours(userId));
  }

  const current = await CareerRoadmap.findOne({
    userId,
    milestones: { $elemMatch: { milestoneId, 'tasks.taskId': taskId } },
  }).lean();
  if (!current) throw new RoadmapError('Roadmap task not found', 'ROADMAP_TASK_NOT_FOUND', 404);
  return toRoadmapView(current, await resolveWeeklyHours(userId));
}
