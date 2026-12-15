import type { SystemDesignConceptDefinition } from '../concepts.types.js';
import { getSystemDesignDiagramSvg } from '../systemDesignDiagrams.js';

const MODULE_ID = 'sd-mod-4';
const MODULE_TITLE = 'Module 4: Caching & Performance Optimization';
const MODULE_ORDER = 4;

export const SD_MODULE_4: SystemDesignConceptDefinition[] = [
  {
    id: 'sd-cache-layers',
    domain: 'system-design',
    title: 'Multi-Tier Caching Layers (Browser -> CDN -> Gateway -> App -> DB)',
    subtitle: 'Request shedding funnel, HTTP cache headers, and L1/L2 memory tradeoffs',
    level: 'intermediate',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 15,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 1,
    summary:
      'High-scale reads shed load cumulatively across five hierarchical cache layers—turning milliseconds into microseconds while keeping downstream databases protected.',
    studyNotes: {
      coreDeepDive: [
        'Tier 1 (Browser) avoids the network completely via `Cache-Control: max-age` and conditional `ETag` / `If-None-Match` 304 checks; Tier 2 (CDN Edge) terminates static/public reads close to users.',
        'Tier 3 (Gateway / App Local L1 Heap Cache) serves immutable hot config or top-100 celebrity profiles inside process RAM (<100 us) before crossing the VPC network.',
        'Tier 4 (Distributed L2 Redis Cluster) gives consistent shared caching across pods, while Tier 5 (DB Buffer Pool / OS Page Cache) caches hot index & table pages in RAM.',
      ],
      capacityAndScale: [
        'Each upstream cache achieving a 90% hit rate slashes downstream load 10x: two 90% tiers reduce DB hits to 1% of incoming traffic.',
        'Near-cache invalidation pairs tiny L1 heap caches (5–15s TTL or Redis Pub/Sub invalidation) with Redis L2 to solve celebrity hotkey saturation without saturating Redis NICs.',
      ],
      failureModes: [
        'Storing personalized user PII in shared CDN or Gateway caches without proper `Cache-Control: private` or Auth-token keys leaks private data across users.',
        'Unbounded in-process L1 caches cause Node/JVM OOM crashes when key cardinality explodes.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-cache-layers'),
    architectureFlow: [
      'Attach explicit `Cache-Control` and `ETag` policies per route (public immutable vs private user data).',
      'Intercept anonymous & static GET reads at CDN Edge before packets ever reach origin VPCs.',
      'Hold tiny bounded L1 LRU caches (e.g., 10k hottest public keys for 10s) inside app memory to absorb extreme hotkey spikes.',
      'Route remaining shared cacheable reads to partitioned Redis L2 Cluster -> Database Buffer Pool.',
    ],
    tradeOffs: [
      {
        topic: 'In-Process L1 Cache (LRU)',
        whenToUse: 'Sub-millisecond hot config, feature flags, celebrity profiles with small memory footprint.',
        whenToAvoid: 'Rapidly mutating balances requiring global invalidation across 50 servers instantly.',
        alternative: 'Redis L2 + short L1 TTL (5s)',
      },
      {
        topic: 'ETag Conditional Caching',
        whenToUse: 'Dynamic JSON responses too mutable for long max-age, cutting bandwidth via 304 checks.',
        whenToAvoid: 'Tiny 200-byte payloads where DB compute cost exceeds network transfer cost.',
        alternative: 'Short Redis TTL cache',
      },
    ],
    scaleBenchmarks: [
      { label: 'Tier Latency Cascade', value: '0ms -> 15ms -> 0.1ms -> 1ms', note: 'Browser -> CDN -> App L1 -> Redis L2 vs ~20ms DB' },
      { label: 'Two-Tier 90% Hit Funnel', value: '99% DB Offload', note: '10% miss at Tier A x 10% miss at Tier B = 1% DB load' },
    ],
    youtubeLinks: [
      {
        title: 'Cache Systems Every Developer Should Know',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/watch?v=dGAgxozNWFE',
        focus: 'Browser, CDN, Redis & DB buffer pool hierarchy',
      },
      {
        title: 'How Reddit Delivers Content Through Varnish Reverse Proxy',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=eCenv_MkYOU',
        focus: 'Edge reverse proxy & HTTP cache control headers',
      },
    ],
    rapidQA: [
      {
        id: 'sd-cl-q1',
        question: 'When does adding a tiny in-process L1 cache in front of Redis prevent outages?',
        answer:
          'When a single viral hotkey (e.g., celebrity tweet) hits 500k RPS, even a single Redis shard’s NIC saturates; a 5-second bounded in-process L1 cache drops Redis calls by ~99%.',
      },
      {
        id: 'sd-cl-q2',
        question: 'What is the critical danger of mixing `Cache-Control: public` with authenticated responses?',
        answer:
          'Shared CDN/proxy nodes key only by URL by default and could cache User A’s private response and return it to User B; authenticated endpoints must use `private` or `no-store`.',
      },
      {
        id: 'sd-cl-q3',
        question: 'How does `Cache-Control: stale-while-revalidate=60` improve P99 UX?',
        answer:
          'Clients/edges return the slightly expired asset immediately with zero blocking wait while fetching fresh data asynchronously for the next request.',
      },
      {
        id: 'sd-cl-q4',
        question: 'What happens if Redis cluster experiences a cold restart in front of a heavily loaded database?',
        answer:
          'Hit rate drops to 0% simultaneously ("cold start"), sending 100% traffic to the DB; mitigate with Redis RDB/AOF snapshots, gradual traffic warmup, and singleflight locks.',
      },
      {
        id: 'sd-cl-q5',
        question: 'Why must all in-process L1 caches enforce strict maxEntries or byte bounds with LRU/LFU eviction?',
        answer:
          'Unbounded maps accumulate unique keys indefinitely under long-tail traffic until heap limits crash the container with OutOfMemory.',
      },
    ],
    practicePrompt: 'Design the 5-tier caching headers and L1/L2 invalidation strategy for a global e-commerce storefront with flash sales.',
  },
  {
    id: 'sd-caching-patterns',
    domain: 'system-design',
    title: 'Caching Patterns (Cache-Aside, Write-Through, Write-Behind) & Stampede Prevention',
    subtitle: 'Eviction policies, cache consistency hazards, and singleflight request coalescing',
    level: 'intermediate',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 18,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 2,
    summary:
      'Picking between Cache-Aside, Write-Through, and Write-Behind balances read/write speed against data freshness, while singleflight locks and jittered TTLs defend against stampedes.',
    studyNotes: {
      coreDeepDive: [
        'Cache-Aside (Lazy Loading) loads cache on miss and deletes/updates key on DB mutation—only requested data populates RAM; Write-Through updates cache + DB synchronously so cache stays hot.',
        'Write-Behind (Write-Back) acknowledges writes in RAM and flushes batched inserts to DB asynchronously—blazing write speed at the cost of data-loss risk on crash.',
        'Cache Stampede / Thundering Herd hits when a popular hot key expires and 10k threads hit DB at once; Singleflight coalescing, probabilistic early refresh, and +/-15% TTL jitter stop it.',
      ],
      capacityAndScale: [
        'Redis serves ~100k–150k ops/sec per core at <1 ms P99; partitioning across Redis Cluster spreads millions of QPS.',
        'Caching negative lookups ("key = NULL_SENTINEL" with 30s TTL) or Bloom filters neutralizes Cache Penetration attacks hammering non-existent IDs.',
      ],
      failureModes: [
        'Simultaneous mass TTL expiration (e.g., midnight bulk warm job expiring all keys at exact +24h) flattens origin databases ("Cache Avalanche").',
        'Concurrent Read-Miss overwriting newer DB writes races unless mutations delete the cache key AFTER DB commit (plus delayed double-delete).',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-caching-patterns'),
    architectureFlow: [
      'App queries Redis L2 first; return fast (<1ms) on cache hit.',
      'On Cache Miss, acquire an in-process Singleflight lock or distributed lease so only 1 caller queries Primary DB.',
      'Write result into Redis with randomized TTL jitter (`baseTTL + rand(0..15%)`) or NULL sentinel for missing IDs.',
      'On data mutation, commit DB transaction first, then invalidate/delete cache key cleanly (or use Write-Through when zero lag is vital).',
    ],
    tradeOffs: [
      {
        topic: 'Cache-Aside (Lazy + Delete on Write)',
        whenToUse: 'Default general pattern for read-heavy endpoints storing arbitrary DB queries.',
        whenToAvoid: 'Workloads needing strictly zero cold-miss spikes immediately after write.',
        alternative: 'Write-Through / CDC Cache Updater',
      },
      {
        topic: 'Write-Behind (Async Batch Flush)',
        whenToUse: 'High-volume view counters, telemetry aggregates, game leaderboards.',
        whenToAvoid: 'Financial balances or billing state where crashed RAM data cannot be lost.',
        alternative: 'Buffered Kafka Log + DB Writer',
      },
    ],
    scaleBenchmarks: [
      { label: 'Redis Cluster Single Core', value: '100k+ ops / sec', note: '< 1 ms P99 over persistent pipelined sockets' },
      { label: 'Singleflight Stampede Drop', value: '10,000x -> 1 query', note: 'Collapses concurrent identical misses cleanly' },
    ],
    youtubeLinks: [
      {
        title: 'Caching in System Design Interviews',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/watch?v=1NngTUYPdpI',
        focus: 'Write-through, write-behind & stampede locks',
      },
      {
        title: 'How PayPal Beat the Thundering Herd Problem',
        channel: 'Arpit Bhayani',
        url: 'https://www.youtube.com/watch?v=pFBCgFzS2W8',
        focus: 'Request coalescing, leases & eviction resilience',
      },
      {
        title: 'What Is Redis Really About? Why Is It So Popular?',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/watch?v=z_NbVtbgBJw',
        focus: 'In-memory data structures & high throughput',
      },
    ],
    rapidQA: [
      {
        id: 'sd-cache-q1',
        question: 'Distinguish Cache Penetration, Cache Breakdown (Stampede), and Cache Avalanche.',
        answer:
          'Penetration = repeated queries for non-existent keys bypassing cache (fix: Bloom filter / negative null cache). Breakdown = one hot key expires triggering concurrent DB slam (fix: singleflight mutex / never-expire logical TTL). Avalanche = thousands of keys expire at once or Redis crashes (fix: TTL jitter + circuit breaker).',
      },
      {
        id: 'sd-cache-q2',
        question: 'Why should write paths commit the DB and DELETE the cache key rather than SETting a stale race value?',
        answer:
          'Updating cache values concurrently from two racing requests can leave Request A’s old value stuck in Redis after Request B committed newer DB data; deleting after DB commit shrinks the race window.',
      },
      {
        id: 'sd-cache-q3',
        question: 'When does LFU (Least Frequently Used) outperform LRU (Least Recently Used)?',
        answer:
          'If a midnight batch scan reads millions of cold archive keys once, LRU flushes all genuinely popular daytime items out of RAM, whereas LFU preserves high-frequency keys.',
      },
      {
        id: 'sd-cache-q4',
        question: 'How does Singleflight request coalescing protect databases without distributed Redis locks?',
        answer:
          'Within each app instance, multiple concurrent requests for key K await the same single Promise / goroutine call, cutting origin misses per instance to at most 1 even if Redis locks fail.',
      },
      {
        id: 'sd-cache-q5',
        question: 'Why are distributed counters and rate limits often better as Write-Behind or native Redis atomic INCR?',
        answer:
          'Doing synchronous DB row-locks for every like/view stalls connection pools; Redis atomic increments handle >100k/s in RAM and flush periodically to SQL.',
      },
    ],
    practicePrompt: 'Eliminate cache stampedes, DB write races, and non-existent-ID DoS attacks on a 100k QPS product pricing service.',
  },
];
