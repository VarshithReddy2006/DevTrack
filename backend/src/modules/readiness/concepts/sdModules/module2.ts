import type { SystemDesignConceptDefinition } from '../concepts.types.js';
import { getSystemDesignDiagramSvg } from '../systemDesignDiagrams.js';

const MODULE_ID = 'sd-mod-2';
const MODULE_TITLE = 'Module 2: Networking, DNS, CDNs & Traffic Control';
const MODULE_ORDER = 2;

export const SD_MODULE_2: SystemDesignConceptDefinition[] = [
  {
    id: 'sd-dns-cdn',
    domain: 'system-design',
    title: 'DNS Resolution, Anycast & Push vs Pull CDNs',
    subtitle: 'Geographical edge routing, cache invalidation strategies, and origin shielding',
    level: 'beginner',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 15,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 1,
    summary:
      'Recursive DNS resolves domains using GeoDNS or BGP Anycast to steer clients to the nearest CDN Point of Presence (PoP), slashing origin bandwidth and user RTT.',
    studyNotes: {
      coreDeepDive: [
        'DNS resolution traverses Browser cache -> OS resolver -> ISP Recursive Resolver -> Root NS -> TLD NS (.com) -> Authoritative NS.',
        'CDNs come in two distribution flavors: Pull CDNs fetch assets lazily on first cache miss and respect TTL headers; Push CDNs receive pre-uploaded content proactively for massive bursts.',
        'Adding an Origin Shield tier consolidates cache misses from hundreds of edge PoPs into a single intermediate POP before touching origin storage.',
      ],
      capacityAndScale: [
        'Serving assets from a nearby edge PoP drops RTT from ~180 ms (cross-ocean origin) down to ~10–30 ms while offloading 85–98% of static traffic.',
        'Anycast IP announcements let multiple global PoPs share one IPv4/IPv6 block so BGP naturally steers packets along shortest network paths.',
      ],
      failureModes: [
        'Deploying unhashed filenames (bundle.js) alongside long Cache-Control max-age traps users on broken stale frontend versions after releases.',
        'Zero-TTL DNS records overwhelm authoritative nameservers and add TLS + TCP resolution jitter to every single cold visit.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-dns-cdn'),
    architectureFlow: [
      'Client resolves domain through recursive DNS; authoritative DNS returns Anycast IP or GeoDNS edge endpoint.',
      'Client terminates TLS directly at the nearest CDN Edge PoP (saving slow cross-continent SYN/ACK handshakes).',
      'Edge Cache Hit returns asset immediately using Cache-Control immutable / stale-while-revalidate directives.',
      'Edge Cache Miss requests through Origin Shield -> S3 / Origin Server, caches result by surrogate key, and streams back.',
    ],
    tradeOffs: [
      {
        topic: 'Pull CDN',
        whenToUse: 'Most web apps, long-tail user media, hashed JS/CSS builds, and dynamic API edge caching.',
        whenToAvoid: 'Predictable global live drops where simultaneous first-miss storms would flatten origin.',
        alternative: 'Origin Shield + Pre-warmed Pull CDN',
      },
      {
        topic: 'Push CDN',
        whenToUse: 'Fixed software installers, game patches, or high-volume launches changing infrequently.',
        whenToAvoid: 'Frequently mutated assets where edge storage bloat and sync lag dominate.',
        alternative: 'Signed S3 URLs + Pull CDN',
      },
    ],
    scaleBenchmarks: [
      { label: 'CDN Edge Hit Latency', value: '10 - 30 ms', note: 'Versus 120–300 ms cross-continent origin trip' },
      { label: 'Origin Offload Ratio', value: '85 - 98%', note: 'For static media, fonts, images, and cacheable JSON' },
    ],
    youtubeLinks: [
      {
        title: 'Everything You Need to Know About DNS',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/watch?v=27r4Bzuj5NQ',
        focus: 'Recursive DNS, GeoDNS & resolution path',
      },
      {
        title: 'What Is A CDN? How Does It Work?',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/watch?v=RI9np1LWzqw',
        focus: 'Edge PoPs, Anycast & origin shielding',
      },
      {
        title: 'What is a CDN (Content Delivery Network)?',
        channel: 'Gaurav Sen',
        url: 'https://www.youtube.com/watch?v=b4_6thkYZXs',
        focus: 'Push vs pull distribution trade-offs',
      },
    ],
    rapidQA: [
      {
        id: 'sd-cdn-q1',
        question: 'How do you invalidate updated static assets on a CDN instantly without manual cache purges?',
        answer:
          'Use content-addressed hashed filenames (app.9c42f1.js) with Cache-Control: public, max-age=31536000, immutable so new releases fetch fresh URLs cleanly without purging old versions mid-session.',
      },
      {
        id: 'sd-cdn-q2',
        question: 'What role does Anycast play in modern DNS nameservers and CDN edges?',
        answer:
          'Multiple global PoPs announce the exact same IP prefix via BGP; internet routers steer each user packet to the topologically closest healthy PoP automatically.',
      },
      {
        id: 'sd-cdn-q3',
        question: 'Why put an Origin Shield between regional CDN PoPs and S3?',
        answer:
          'If 200 global edge nodes simultaneously suffer a cold cache miss for a trending viral video, Origin Shield coalesces those 200 misses into one origin fetch.',
      },
      {
        id: 'sd-cdn-q4',
        question: 'How does Vary: Accept-Encoding / Origin avoid broken CDN responses?',
        answer:
          'Without proper Vary headers, a gzip response requested by a modern browser could accidentally be cached and served raw to a client expecting Brotli or uncompressed payloads.',
      },
      {
        id: 'sd-cdn-q5',
        question: 'When should dynamic API endpoints use stale-while-revalidate instead of no-store?',
        answer:
          'When slight staleness (e.g., 30s) is acceptable for public catalog/feed reads: the CDN returns cached data in ~15ms while silently refreshing in the background.',
      },
    ],
    practicePrompt: 'Design asset & API edge delivery for a global SaaS dashboard serving 10 TB/day of hashed bundles, avatars, and localized config JSON.',
  },
  {
    id: 'sd-load-balancing',
    domain: 'system-design',
    title: 'Load Balancers (L4 vs L7, Algorithms) & Reverse Proxies',
    subtitle: 'Packet vs application routing, active health checks, and avoiding single-LB ceilings',
    level: 'beginner',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 15,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 2,
    summary:
      'Layer-4 load balancers forward raw TCP/UDP packets at ultra-high throughput, while Layer-7 reverse proxies terminate TLS and inspect HTTP paths, headers, and cookies.',
    studyNotes: {
      coreDeepDive: [
        'Two-tier ingress stacks pair L4 Network Load Balancers (Maglev / NLB) at the edge for millions of PPS with L7 proxies (Envoy / NGINX / ALB) behind them for flexible HTTP routing.',
        'Balancing algorithms matter by workload: Round-Robin assumes homogeneous requests; Least-Connections adapts to uneven query costs; Consistent IP/Header Hash improves local cache hit ratios.',
        'Reverse proxies also offload TLS termination, HTTP/2 multiplexing, request compression, and connection keep-alive pooling toward origin servers.',
      ],
      capacityAndScale: [
        'An L4 kernel/DPDK balancer handles millions of packets per second cleanly because it avoids parsing TLS or HTTP payloads.',
        'Direct Server Return (DSR) lets outbound media traffic bypass the balancer back to the client directly, avoiding asymmetric ingress bottlenecks.',
      ],
      failureModes: [
        'A shallow /health endpoint returning 200 OK even when the DB pool is dead routes traffic into broken nodes ("blackholing").',
        'Round-robin routing breaks in-memory rate limits or WebSocket upgrades if handshake affinity is missing.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-load-balancing'),
    architectureFlow: [
      'Clients connect to Virtual IP announced by redundant L4 Network Load Balancer pair (active-active / VRRP).',
      'L4 NLB hashes TCP 5-tuple to distribute encrypted streams horizontally across an L7 Envoy/NGINX proxy tier.',
      'L7 proxies terminate TLS, parse URL paths/cookies, and maintain warm persistent HTTP connection pools to app servers.',
      'Periodic active health probes + passive outlier detection eject slow/5xx backend pods immediately.',
    ],
    tradeOffs: [
      {
        topic: 'L4 Load Balancer (TCP/UDP)',
        whenToUse: 'Extreme throughput, non-HTTP binary protocols, WebSocket/gRPC raw pass-through, outer edge tier.',
        whenToAvoid: 'Path-based microservice routing, JWT inspection, header canary splits.',
        alternative: 'L7 Reverse Proxy behind L4',
      },
      {
        topic: 'Least-Connections vs Round-Robin',
        whenToUse: 'Endpoints with wildly varying response times (e.g., light JSON vs heavy PDF export).',
        whenToAvoid: 'Ultra-high-QPS uniform static handlers where atomic tracking overhead isn’t justified.',
        alternative: 'Power-of-Two-Choices (P2C) sampling',
      },
    ],
    scaleBenchmarks: [
      { label: 'Single NLB / Maglev Edge', value: '1M+ PPS / node', note: 'Stateless ECMP packet forwarding scales horizontally' },
      { label: 'L7 Proxy Overhead', value: '0.3 - 1.5 ms', note: 'Paid for TLS termination, WAF rules & HTTP/2 parsing' },
    ],
    youtubeLinks: [
      {
        title: 'What is LOAD BALANCING?',
        channel: 'Gaurav Sen',
        url: 'https://www.youtube.com/watch?v=K0Ta65OqQkY',
        focus: 'Request distribution & server pools',
      },
      {
        title: 'Load Balancers: Algorithms and Design',
        channel: 'Gaurav Sen',
        url: 'https://www.youtube.com/watch?v=YM_dEeXmnuY',
        focus: 'Round-robin, least-connections & health checks',
      },
      {
        title: 'Google TCP Protective Load Balancing in Linux',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=75XEK-P-yGI',
        focus: 'L4/L7 transport & kernel load balancing',
      },
    ],
    rapidQA: [
      {
        id: 'sd-lb-q1',
        question: 'Why do large cloud architectures put L4 load balancers in front of L7 proxies?',
        answer:
          'L4 handles massive TCP/SYN floods and distributes raw packets cheaply across many stateless L7 Envoy/NGINX instances, which otherwise become TLS CPU bottlenecks.',
      },
      {
        id: 'sd-lb-q2',
        question: 'Why is a Load Balancer itself rarely a single point of failure in production?',
        answer:
          'Production setups run active-active LB pairs using Anycast/ECMP or VRRP floating IPs with automatic heartbeat failover.',
      },
      {
        id: 'sd-lb-q3',
        question: 'How does Power-of-Two-Choices (P2C) outperform strict Least-Connections?',
        answer:
          'Scanning all 500 backends per request causes lock/stale-count herding; picking 2 random nodes and choosing the one with fewer in-flight connections achieves near-optimal balance in O(1).',
      },
      {
        id: 'sd-lb-q4',
        question: 'What is the difference between a Reverse Proxy and a Forward Proxy?',
        answer:
          'A Forward Proxy sits in front of clients (hiding client IPs / filtering outbound web traffic), whereas a Reverse Proxy sits in front of servers (hiding origin topology, caching, SSL termination).',
      },
      {
        id: 'sd-lb-q5',
        question: 'How do zero-downtime deployments work cleanly behind a load balancer?',
        answer:
          'The orchestrator removes the pod from LB target groups (fails readiness probe), waits through a drain window for in-flight requests to finish, then sends SIGTERM.',
      },
    ],
    practicePrompt: 'Design the ingress load-balancing tier for 200k RPS mixed HTTPS REST and persistent WebSocket connections.',
  },
  {
    id: 'sd-api-protocols',
    domain: 'system-design',
    title: 'API Protocols (REST vs GraphQL vs gRPC) & API Gateway / BFF',
    subtitle: 'Contract schemas, transport multiplexing, Backend-for-Frontend aggregation',
    level: 'beginner',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 15,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 3,
    summary:
      'REST excels at public cacheable resource endpoints, GraphQL solves mobile over-fetching across rich graphs, and gRPC drives fast strongly typed service meshes via HTTP/2 Protobuf.',
    studyNotes: {
      coreDeepDive: [
        'API Gateways centralize cross-cutting concerns: TLS termination, JWT/API-key auth, rate limiting, request transformation, and distributed trace header injection.',
        'Backend-for-Frontend (BFF) splits gateway aggregation by client form-factor (e.g., slim payloads for iOS vs dense analytics payloads for desktop web).',
        'Internal microservice traffic prefers gRPC (HTTP/2 binary streams, compact Protobuf contracts, backward-compatible field numbering) over verbose JSON.',
      ],
      capacityAndScale: [
        'Protobuf payloads are typically 3–5x smaller than JSON and avoid costly UTF-8 key parsing on hot internal RPC meshes.',
        'REST GET responses leverage HTTP ETag + 304 Not Modified and shared CDN caches out of the box.',
      ],
      failureModes: [
        'Exposed GraphQL schemas without depth/complexity limits or DataLoader batching invite trivial DoS queries via nested N+1 loops.',
        'Building a bloated "God API Gateway" with heavy business domain logic turns deployments into a fragile distributed monolith.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-api-protocols'),
    architectureFlow: [
      'Clients talk to edge API Gateway or client-tailored BFF over HTTPS/HTTP2.',
      'Gateway authenticates token, checks quota, and selects protocol boundary: public REST/GraphQL externally vs gRPC internally.',
      'GraphQL BFF runs DataLoader request-scoped batching to eliminate N+1 microservice fan-outs.',
      'Internal microservices communicate over persistent multiplexed HTTP/2 gRPC channels enforced by Protobuf schemas.',
    ],
    tradeOffs: [
      {
        topic: 'REST (HTTP + JSON)',
        whenToUse: 'Public APIs, resource CRUD, CDN GET cacheability via URLs and ETags.',
        whenToAvoid: 'Complex mobile views requiring 6+ waterfall round-trips.',
        alternative: 'BFF endpoint / GraphQL',
      },
      {
        topic: 'GraphQL',
        whenToUse: 'Rapidly evolving multi-client UIs fetching selective relational graphs in one call.',
        whenToAvoid: 'Binary uploads, high-QPS public edge-cached endpoints, unbounded recursion.',
        alternative: 'REST + field masks / Persisted Queries',
      },
      {
        topic: 'gRPC (Protobuf + HTTP/2)',
        whenToUse: 'Internal RPC meshes, streaming, strict polyglot contracts.',
        whenToAvoid: 'Direct browser calls without gRPC-Web proxy.',
        alternative: 'HTTP/2 JSON + OpenAPI',
      },
    ],
    scaleBenchmarks: [
      { label: 'Protobuf vs JSON Size', value: '3 - 5x smaller', note: 'Reduces egress bandwidth and GC CPU on internal services' },
      { label: 'gRPC Internal P99', value: '1 - 5 ms', note: 'Reused HTTP/2 streams eliminate repeated TCP/TLS handshakes' },
    ],
    youtubeLinks: [
      {
        title: 'What Is REST API? Examples And How To Use It',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/watch?v=-mN3VyJuCjM',
        focus: 'REST contracts & HTTP status semantics',
      },
      {
        title: 'API Design in System Design Interviews',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/watch?v=DQ57zYedMdQ',
        focus: 'REST vs GraphQL vs gRPC & pagination',
      },
    ],
    rapidQA: [
      {
        id: 'sd-api-q1',
        question: 'Why does GraphQL break standard HTTP CDN caching by default?',
        answer:
          'Standard GraphQL clients send HTTP POST requests with arbitrary JSON query bodies to a single /graphql URL, bypassing URL-keyed GET caches unless Persisted Queries + GET are used.',
      },
      {
        id: 'sd-api-q2',
        question: 'How does gRPC maintain backward compatibility across independently deployed services?',
        answer:
          'Protobuf assigns stable numeric field tags rather than field names; new optional fields are safely ignored by older consumers without breaking deserialization.',
      },
      {
        id: 'sd-api-q3',
        question: 'What problem does the Backend-for-Frontend (BFF) pattern solve?',
        answer:
          'Mobile and web clients need different data shapes and payload sizes; separate lightweight BFFs tailor orchestration per device without polluting core microservices.',
      },
      {
        id: 'sd-api-q4',
        question: 'How do you prevent N+1 query bombs in a GraphQL server?',
        answer:
          'Enforce query depth/cost budgets, limit pagination sizes, and pair resolvers with DataLoader batching so N child lookups coalesce into 1 IN(...) batch query.',
      },
      {
        id: 'sd-api-q5',
        question: 'Why should an API Gateway avoid embedding complex domain state machines?',
        answer:
          'Putting business orchestration in the gateway couples every product team to shared gateway deploys; keep gateways thin for auth, routing, TLS, and quotas.',
      },
    ],
    practicePrompt: 'Design API contracts and gateway topology for an e-commerce platform serving mobile apps, storefront web, and internal payment/inventory meshes.',
  },
  {
    id: 'sd-rate-limiting-gateways',
    domain: 'system-design',
    title: 'Rate Limiting & Throttling (Token Bucket, Sliding Window, Redis Lua)',
    subtitle: 'Preventing cascading overload, burst shaping, and atomic distributed counters',
    level: 'intermediate',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 16,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 4,
    summary:
      'Distributed rate limiters shed abusive or burst traffic at the edge using Token Bucket or Sliding Window algorithms backed by atomic Redis Lua scripts.',
    studyNotes: {
      coreDeepDive: [
        'Five core algorithms: Token Bucket (allows bounded bursts + steady refill), Leaky Bucket (smooths egress rate), Fixed Window (memory-cheap but edge-spike vulnerable), Sliding Window Log (exact, higher RAM), and Sliding Window Counter (weighted hybrid, ~0.003% error).',
        'Atomic Redis Lua scripts bundle read-refill-decrement-write inside one single-threaded Redis execution step, eliminating check-then-act race conditions.',
        'Clients must receive standard headers (X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset) and Retry-After on HTTP 429 Too Many Requests.',
      ],
      capacityAndScale: [
        'A Redis cluster keeps rate-limit checks around ~0.5–1 ms RTT; storing only a 2-field counter per active user requires ~64 bytes (~64 MB for 1M concurrent active users).',
        'Synchronize gateway rules dynamically via Pub/Sub so tiered quota updates propagate without proxy restarts.',
      ],
      failureModes: [
        'If Redis suffers a brief timeout, strict fail-closed config takes down the whole site; non-billing endpoints should fail-open with local in-memory fallback.',
        'Fixed-window boundaries allow double burst traffic: 100 reqs at 00:59 + 100 reqs at 01:01 sends 200 reqs in 2 seconds.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-rate-limiting-gateways'),
    architectureFlow: [
      'Incoming request hits API Gateway, which constructs composite key (e.g., rl:user:{id}:route or IP for unauthenticated).',
      'Gateway runs cached Redis EVALSHA Lua script implementing Token Bucket or Sliding Window Counter.',
      'If tokens remain, decrement counter and attach X-RateLimit-Remaining header before proxying upstream.',
      'If exhausted, immediately shed request with HTTP 429 and Retry-After backoff guidance (plus optional soft-shadow mode metrics).',
    ],
    tradeOffs: [
      {
        topic: 'Token Bucket',
        whenToUse: 'General user APIs that want to allow short legitimate bursts cleanly.',
        whenToAvoid: 'Downstream payment gateways requiring strictly smoothed steady ingress.',
        alternative: 'Leaky Bucket Queue',
      },
      {
        topic: 'Sliding Window Counter',
        whenToUse: 'Enforcing strict hourly/minute API quotas at huge scale with tiny Redis memory.',
        whenToAvoid: 'Regulatory audit endpoints needing exact per-timestamp request logs.',
        alternative: 'Redis ZSET Sliding Log',
      },
    ],
    scaleBenchmarks: [
      { label: 'Redis Lua Check Latency', value: '0.4 - 1.2 ms', note: 'Single atomic round-trip via EVALSHA hash' },
      { label: '1M Active Keys RAM', value: '~64 - 90 MB', note: 'Simple string/hash counters vs GBs for ZSET logs' },
    ],
    youtubeLinks: [
      {
        title: 'Design a Rate Limiter | Systems Design Interview',
        channel: 'Jordan has no life',
        url: 'https://www.youtube.com/watch?v=VzW41m4USGs',
        focus: 'Token Bucket, Sliding Window & Redis race conditions',
      },
      {
        title: 'Inside Stripe’s Rate Limiter Architecture',
        channel: 'Arpit Bhayani',
        url: 'https://www.youtube.com/watch?v=Oxy-6MAiYPw',
        focus: 'Production API gateway quotas & load shedding',
      },
    ],
    rapidQA: [
      {
        id: 'sd-rl-q1',
        question: 'Why must distributed Token Bucket checks use a Redis Lua script instead of GET + SET?',
        answer:
          'Separate GET and SET commands create a race condition where concurrent gateway nodes read the same remaining token count and over-admit traffic; Lua executes atomically on Redis.',
      },
      {
        id: 'sd-rl-q2',
        question: 'How does Sliding Window Counter avoid the Fixed Window boundary burst flaw?',
        answer:
          'It combines weighted counts from the previous window and current window (e.g., 70% into current minute -> weight 0.3 x prev + curr), smoothing boundary jumps using just two integer counters.',
      },
      {
        id: 'sd-rl-q3',
        question: 'When should a rate limiter fail-open vs fail-closed if the Redis store becomes unreachable?',
        answer:
          'Fail-open (allowing traffic with local in-memory backup limits) for normal product traffic so Redis outages don’t halt revenue; fail-closed only for sensitive login/OTP or metered LLM endpoints.',
      },
      {
        id: 'sd-rl-q4',
        question: 'Why is rate limiting by client IP alone insufficient for mobile or corporate users?',
        answer:
          'Carrier-grade NAT and office proxies funnel thousands of innocent users behind one shared IP; rate limit by authenticated userId/tenantId first, reserving IP checks for unauthenticated bot defense.',
      },
      {
        id: 'sd-rl-q5',
        question: 'What is the distinction between Rate Limiting (Gateway) and Load Shedding (Backend)?',
        answer:
          'Rate limiting enforces per-tenant fairness quotas regardless of server health; load shedding drops low-priority traffic dynamically when backend CPU, queue depth, or P99 crosses overload thresholds.',
      },
    ],
    practicePrompt: 'Design a multi-tier distributed rate limiter (free vs pro tenants + login brute-force protection) capable of 250k checks/sec.',
  },
];
