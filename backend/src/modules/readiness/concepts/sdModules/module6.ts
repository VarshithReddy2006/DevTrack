import type { SystemDesignConceptDefinition } from '../concepts.types.js';
import { getSystemDesignDiagramSvg } from '../systemDesignDiagrams.js';

const MODULE_ID = 'sd-mod-6';
const MODULE_TITLE = 'Module 6: Reliability, Resiliency & Security Architecture';
const MODULE_ORDER = 6;

export const SD_MODULE_6: SystemDesignConceptDefinition[] = [
  {
    id: 'sd-resiliency-patterns',
    domain: 'system-design',
    title: 'Circuit Breaker, Bulkhead, Retries with Jitter & Health Monitoring',
    subtitle: 'Preventing cascading failures, retry storms, and dependency starvation across meshes',
    level: 'advanced',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 17,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 1,
    summary:
      'Resilient distributed systems isolate failing dependencies cleanly using strict deadlines, exponential backoff + full jitter, Bulkhead pools, and Circuit Breakers.',
    studyNotes: {
      coreDeepDive: [
        'Circuit Breakers transition across `Closed` -> `Open` (fail fast + return graceful cache/default without hitting degraded dependency) -> `Half-Open` (probe slowly before closing cleanly).',
        'Bulkhead Isolation partitions thread pools / connection semaphores per downstream vendor so a hung Recommendations API never starves Checkout DB connections.',
        'Plain exponential backoff synchronizes crashed clients into synchronized retry waves; adding Full Jitter (`random(0, min(cap, base * 2^attempt))`) smears retries evenly.',
      ],
      capacityAndScale: [
        'Always propagate global Request Deadlines (`deadline_ms` remaining across microservices) so callers never work on already-timed-out parent RPCs.',
        'Deep health probes distinguish `/livez` (process alive, restart if wedged) from `/readyz` (load-balancer readiness, eject pod if downstream pools degrade without crashing active work).',
      ],
      failureModes: [
        'Unbounded retries across a 4-tier microservice call graph amplify 1x outage traffic into 3^4 = 81x retry amplification ("Metastable Retry Storm").',
        'Missing `maxRetries` on client SDKs combined with greedy load-balancer retries keeps a recovering database permanently pinned at 100% CPU.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-resiliency-patterns'),
    architectureFlow: [
      'Attach strict bounded socket + RPC timeout deadlines and isolated Bulkhead connection pools per dependency.',
      'Retry strictly idempotent safe operations (GET/idempotent POST) up to 2–3 attempts with Exponential Backoff + Full Jitter.',
      'Trip Circuit Breaker to `OPEN` when error rate or slow-call ratio exceeds threshold, serving stale cached fallback immediately.',
      'After cooldown window, probe via `HALF-OPEN` canary calls before smoothly reopening full traffic.',
    ],
    tradeOffs: [
      {
        topic: 'Circuit Breaker + Graceful Fallback',
        whenToUse: 'Non-critical enrichments (recommendations, avatars, reviews) and flaky external third-party APIs.',
        whenToAvoid: 'Hard blocking dependencies with zero meaningful fallback (prefer fast load shedding + 503).',
        alternative: 'Adaptive Concurrency Limits (Little’s Law)',
      },
      {
        topic: 'Client + Mesh Retries',
        whenToUse: 'Only at ONE outermost layer (avoid stacking gateway retries x SDK retries x DB retries).',
        whenToAvoid: 'Blindly retrying overloaded CPU-bound databases without a retry budget (<10%).',
        alternative: 'Hedged Requests (capped <=5% traffic)',
      },
    ],
    scaleBenchmarks: [
      { label: 'Retry Storm Amplification', value: '3^N fan-out surge', note: 'Mitigate cleanly with <10% retry budget & full jitter' },
      { label: 'Fail-Fast Open Cost', value: '< 0.1 ms local reject', note: 'Replaces 5,000 ms hanging socket exhaustion' },
    ],
    youtubeLinks: [
      {
        title: 'Scaling Writes 3: Queues & Load Shedding',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/watch?v=K5AdUe5Eu-Y',
        focus: 'Protecting bottlenecks with backpressure & shedding',
      },
      {
        title: 'Cloudflare Outage Incident Analysis',
        channel: 'Gaurav Sen',
        url: 'https://www.youtube.com/watch?v=uEcZiaQqaBs',
        focus: 'Cascading failure blast-radius engineering',
      },
      {
        title: 'HTTP Graceful Shutdown',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=abUaM6iuElU',
        focus: 'Connection draining & zero-drop deploys',
      },
    ],
    rapidQA: [
      {
        id: 'sd-res-q1',
        question: 'Why does naive exponential backoff without jitter still crush recovering services?',
        answer:
          'When an outage hits 10,000 clients at once, deterministic exponential backoff (1s, 2s, 4s) wakes all 10,000 clients at the exact same millisecond in thundering waves; full jitter randomizes wake-ups cleanly across time.',
      },
      {
        id: 'sd-res-q2',
        question: 'What is the Bulkhead pattern and why does it prevent process-wide outages?',
        answer:
          'Named after watertight ship compartments, assigning separate bounded worker/connection pools per downstream dependency prevents a stalled analytics service from exhausting all sockets needed by auth/checkout.',
      },
      {
        id: 'sd-res-q3',
        question: 'Why distinguish Liveness (`/livez`) from Readiness (`/readyz`) health probes in Kubernetes?',
        answer:
          'If a temporary Redis hiccup marks `/livez` unhealthy, Kubernetes needlessly kills and reboot-loops every pod; failing only `/readyz` quietly removes degraded pods from Load Balancer rotation while recovering.',
      },
      {
        id: 'sd-res-q4',
        question: 'What is Retry Amplification across chained microservices and how do you stop it?',
        answer:
          'If Service A -> B -> C each retries 3x, 1 upstream spike turns into 27x requests on C; fix by enforcing a single outer retry policy + Retry Budgets (cap retries at ~10% of normal traffic) + deadline propagation.',
      },
      {
        id: 'sd-res-q5',
        question: 'Walk through the Circuit Breaker state transitions.',
        answer:
          'Starts `CLOSED` counting sliding-window failures -> trips `OPEN` when threshold breaches, rejecting calls in sub-ms -> after cooldown shifts `HALF-OPEN`, letting a few probe calls test recovery before returning `CLOSED` or re-tripping.',
      },
    ],
    practicePrompt: 'Eliminate cascading outages on an e-commerce product page calling Pricing, Reviews, Inventory, and Promo APIs sequentially/parallel.',
  },
  {
    id: 'sd-monolith-vs-microservices',
    domain: 'system-design',
    title: 'Microservices Patterns (CQRS, Sidecar, Strangler Fig, Leader Election)',
    subtitle: 'Safe monolith decomposition, service mesh sidecars, and consensus fencing tokens',
    level: 'advanced',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 18,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 2,
    summary:
      'Start with a well-bounded Modular Monolith and extract microservices iteratively via Strangler Fig—using CQRS, Sidecars (Envoy), and fenced Leader Election when independent scaling demands it.',
    studyNotes: {
      coreDeepDive: [
        'Strangler Fig incrementally peels legacy endpoints off a monolith through an edge routing proxy (feature flags / shadow traffic verification) rather than risky big-bang rewrites.',
        'CQRS (Command Query Responsibility Segregation) splits write models (normalized ACID validation) from read models (denormalized Elasticsearch / Redis materialized projections) fed via async events.',
        'Sidecar Proxies (Envoy / Linkerd) handle mTLS rotation, distributed OpenTelemetry tracing, and retries out-of-process so language polyglot teams keep thin app code.',
      ],
      capacityAndScale: [
        'Leader Election (via Raft-backed Etcd / Zookeeper / Consul) picks a single active scheduler/coordinator; pair leases cleanly with monotonic Fencing Tokens checked by storage servers.',
        'Microservices require automated CI/CD, distributed tracing, contract testing, and schema registries to avoid turning into an unmaintainable distributed monolith.',
      ],
      failureModes: [
        'Splitting teams prematurely into tiny microservices sharing one database table guarantees tight schema coupling + network latency with zero agility gain.',
        'StaleGC pauses on an old leader holding an expired lease cause dual-leader corruptions unless storage nodes enforce monotonic Fencing Tokens.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-monolith-vs-microservices'),
    architectureFlow: [
      'Enforce strict module boundaries first inside a Modular Monolith; extract only hotspots requiring independent team deploys or asymmetric GPU/RAM scaling.',
      'Put a Strangler Fig routing proxy in front of legacy modules, mirroring reads silently before switching production writes.',
      'Deploy Envoy Sidecars beside service pods for uniform zero-trust mTLS, telemetry, and adaptive timeouts.',
      'Adopt CQRS where heavy multi-filter reads lag write invariants, and use fenced Raft leases for singleton background coordinators.',
    ],
    tradeOffs: [
      {
        topic: 'Modular Monolith',
        whenToUse: 'Small-to-medium teams (<40 devs), tightly iterating domain boundaries, lowest P99 in-process latency.',
        whenToAvoid: 'Wildly asymmetric compute profiles (e.g., ML inference + Node REST) or >100 engineers tripping on releases.',
        alternative: 'Gradual Strangler Fig extraction',
      },
      {
        topic: 'CQRS + Eventual Read Views',
        whenToUse: 'Complex dashboards joining 8 aggregates or full-text search alongside high-speed ACID commands.',
        whenToAvoid: 'Simple CRUD apps where Postgres read replicas suffice cleanly without event projection lag.',
        alternative: 'Primary DB + Materialized View / Read Replica',
      },
    ],
    scaleBenchmarks: [
      { label: 'In-Process vs Microservice Hop', value: '~1 us vs ~2 - 5 ms', note: 'Serialization + network + sidecar overhead per hop' },
      { label: 'Sidecar Proxy Memory', value: '~30 - 80 MB / pod', note: 'Payable trade-off for uniform mTLS, retries & tracing' },
    ],
    youtubeLinks: [
      {
        title: 'What is a MICROSERVICE ARCHITECTURE?',
        channel: 'Gaurav Sen',
        url: 'https://www.youtube.com/watch?v=qYhRvH9tJKw',
        focus: 'Service boundaries vs monolith trade-offs',
      },
      {
        title: 'How Atlassian Reduced Latency by 70% Using Sidecar Pattern',
        channel: 'Arpit Bhayani',
        url: 'https://www.youtube.com/watch?v=IsM4bnJ-8Gw',
        focus: 'Service mesh sidecar proxies in production',
      },
      {
        title: 'Top 5 Most Used Architecture Patterns',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/watch?v=f6zXyq4VPP8',
        focus: 'Event-driven, CQRS & microservices patterns',
      },
    ],
    rapidQA: [
      {
        id: 'sd-ms-q1',
        question: 'How does the Strangler Fig pattern de-risk migrating off a 10-year legacy monolith?',
        answer:
          'Instead of freezing features for a 2-year rewrite, an edge proxy routes traffic by route/tenant to newly carved services gradually—running dark shadow compares before flipping live cutovers per capability.',
      },
      {
        id: 'sd-ms-q2',
        question: 'Why does Leader Election with simple Redis SET NX PX still allow split-brain without Fencing Tokens?',
        answer:
          'A paused Node/JVM garbage collection freeze on Leader A might expire its lease while Leader A still thinks it holds the lock upon waking; a monotonically increasing fencing token checked by storage rejects stale Leader A writes.',
      },
      {
        id: 'sd-ms-q3',
        question: 'When is CQRS actually worth its operational complexity?',
        answer:
          'When read query shapes diverge wildly from normalized write models (e.g., complex search/aggregations needing Elasticsearch/Redis projections) or when read-to-write ratio exceeds 50:1.',
      },
      {
        id: 'sd-ms-q4',
        question: 'What is the Ambassador / Sidecar pattern in service meshes?',
        answer:
          'A companion container (like Envoy) runs in the same localhost pod network namespace, transparently handling TLS termination, service discovery, tracing headers, and circuit breakers without touching app business logic.',
      },
      {
        id: 'sd-ms-q5',
        question: 'What defines an accidental "Distributed Monolith"?',
        answer:
          'Deploying separate services that must still deploy in lockstep due to shared mutable databases, synchronous brittle RPC chains, and unversioned breaking payload schemas.',
      },
    ],
    practicePrompt: 'Carve out an Invoice Billing engine and Search Dashboard from a legacy monolith using Strangler Fig, CQRS, and Outbox sync.',
  },
  {
    id: 'sd-security-patterns',
    domain: 'system-design',
    title: 'Security Patterns (Federated Identity / OAuth2, Gatekeeper, Valet Key)',
    subtitle: 'Zero-trust edge gateways, short-lived JWTs, PKCE, and direct-to-cloud presigned keys',
    level: 'advanced',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 16,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 3,
    summary:
      'Production security combines Federated Identity (OAuth2 + OIDC), a strict edge Gatekeeper enforcing policy/JWKS validation, and short-lived Valet Keys for scalable asset transfers.',
    studyNotes: {
      coreDeepDive: [
        'Federated Identity (OAuth 2.0 + OIDC / Clerk / Auth0) decouples password/MFA verification from domain APIs, issuing asymmetric RS256/EdDSA JWTs verified via cached JWKS public keys.',
        'Gatekeeper Pattern places a hardened, minimal-privilege edge proxy in front of internal VPC services to validate tokens, sanitize payloads, enforce WAF/CORS, and inject internal trusted headers.',
        'Valet Key Pattern mints short-lived (60s–300s), size- and MIME-restricted S3 presigned URLs so browsers read/upload huge files directly to cloud object storage without routing bytes through API pods.',
      ],
      capacityAndScale: [
        'Short-lived stateless access tokens (5–15 min) scale verification to >100k RPS locally with zero DB hits via cached JWKS, paired with revocable opaque Refresh Tokens in HttpOnly cookies.',
        'Direct Valet Key uploads offload 100% of multi-GB media bandwidth from compute containers.',
      ],
      failureModes: [
        'Signing multi-day stateless JWTs without a revocation check or refresh rotation leaves compromised tokens usable for days after user logout or password reset.',
        'Exposing overly broad S3 presigned keys without `content-length-range` or virus-scanning quarantine allows attackers to fill storage buckets cleanly.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-security-patterns'),
    architectureFlow: [
      'Client authenticates via OAuth 2.0 Authorization Code + PKCE against Identity Provider, obtaining short-lived Access JWT + Refresh token.',
      'Edge Gatekeeper inspects signature via cached JWKS, validates issuer/audience/exp claims, strips untrusted spoofing headers, and applies WAF.',
      'Internal services verify narrow least-privilege scopes and exchange zero-trust mTLS identities.',
      'For file transfers, API checks ownership permissions and returns a 60s scoped Valet Key URL pointed directly at private quarantine S3 prefix.',
    ],
    tradeOffs: [
      {
        topic: 'Short-Lived JWT + Rotating Refresh Token',
        whenToUse: 'Stateless edge validation across microservices alongside instant revocation capability via refresh store.',
        whenToAvoid: 'Strict banking portals demanding sub-second kick-out on every individual endpoint call.',
        alternative: 'Edge Redis Session / Token Introspection',
      },
      {
        topic: 'Valet Key (Presigned URLs)',
        whenToUse: 'User file uploads, PDF exports, videos, dataset imports over CDN/Object Storage.',
        whenToAvoid: 'Tiny JSON payloads requiring immediate inline DB schema validation.',
        alternative: 'API Multipart Endpoint (<5 MB)',
      },
    ],
    scaleBenchmarks: [
      { label: 'JWKS Signature Verification', value: '< 0.2 ms CPU', note: 'Cached public keys eliminate Auth DB calls per API hit' },
      { label: 'Access Token Lifetime', value: '5 - 15 minutes', note: 'Bounds blast radius while HttpOnly Refresh handles UX' },
    ],
    youtubeLinks: [
      {
        title: 'What Is Single Sign-on (SSO)? How It Works',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/watch?v=O1cRJWYF-g4',
        focus: 'OAuth 2.0, OIDC & federated identity tokens',
      },
      {
        title: 'SSL, TLS, HTTPS Explained',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/watch?v=j9QmMEWmcfo',
        focus: 'Transport encryption & public key handshake',
      },
      {
        title: 'Zanzibar: Google’s Consistent Global Authorization System',
        channel: 'Gaurav Sen',
        url: 'https://www.youtube.com/watch?v=9gvJHf9FqmM',
        focus: 'Distributed fine-grained ACL enforcement',
      },
    ],
    rapidQA: [
      {
        id: 'sd-sec-q1',
        question: 'Explain the Valet Key pattern and why it saves backend infrastructure cost.',
        answer:
          'Like handing a car valet a key that only opens the door (not the trunk), the API authenticates the user and returns a short-lived, scope-restricted presigned S3 URL. Large binaries flow straight between browser and S3 without burning API CPU/bandwidth.',
      },
      {
        id: 'sd-sec-q2',
        question: 'How do you combine stateless JWT performance with immediate logout/compromise revocation?',
        answer:
          'Keep Access JWT TTL very short (5–15 min) with asymmetric JWKS verification at the Gateway, and store rotating opaque Refresh Tokens server-side (revoked instantly on logout/password reset or suspicious replay).',
      },
      {
        id: 'sd-sec-q3',
        question: 'Why must public SPAs and mobile apps use OAuth 2.0 Authorization Code + PKCE instead of Implicit flow?',
        answer:
          'Implicit flow exposes tokens directly inside URL fragments/browser history; PKCE binds the authorization exchange to a per-flow cryptographically hashed code verifier so intercepted auth codes are useless.',
      },
      {
        id: 'sd-sec-q4',
        question: 'What risks occur if the Gatekeeper forgets to strip `x-user-id` incoming client headers?',
        answer:
          'Internal services trusting `x-user-id` from the gateway become completely spoofable unless the edge Gatekeeper unconditionally deletes/overwrites internal identity headers before forwarding.',
      },
      {
        id: 'sd-sec-q5',
        question: 'How do you securely scan user-uploaded files accepted via Valet Key S3 presigned PUT?',
        answer:
          'Issue Valet Keys only for an unindexed `quarantine/` bucket with strict MIME & byte-range policy; S3 EventBridge invokes an isolated AV/magic-byte scanner lambda before moving verified files into public storage.',
      },
    ],
    practicePrompt: 'Architect end-to-end authentication, RBAC scope enforcement, and virus-safe resume PDF upload pipeline using Gatekeeper + Valet Key.',
  },
];
