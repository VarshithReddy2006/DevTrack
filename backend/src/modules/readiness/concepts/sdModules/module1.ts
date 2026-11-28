import type { SystemDesignConceptDefinition } from '../concepts.types.js';
import { getSystemDesignDiagramSvg } from '../systemDesignDiagrams.js';

const MODULE_ID = 'sd-mod-1';
const MODULE_TITLE = 'Module 1: Foundations & Scale Metrics';
const MODULE_ORDER = 1;

export const SD_MODULE_1: SystemDesignConceptDefinition[] = [
  {
    id: 'sd-estimation-framework',
    domain: 'system-design',
    title: 'Approach Framework & Back-of-the-Envelope Estimation',
    subtitle: 'Structured 4-step interview execution, latency constants & QPS/storage math',
    level: 'beginner',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 16,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 1,
    summary:
      'Strong designs begin by bounding functional/non-functional requirements and translating DAU, read:write ratios, and payload sizes into concrete QPS, storage, and RAM budgets.',
    studyNotes: {
      coreDeepDive: [
        'Divide any 45-minute architecture session into four disciplined windows: Requirements & Scope (5m), API + Data Model (10m), High-Level Architecture (15m), and Deep Dive / Bottlenecks (15m).',
        'Powers of two simplify capacity math rapidly: 10^3 = 1 KB, 10^6 = 1 MB, 10^9 = 1 GB, 10^12 = 1 TB, and 86,400 seconds/day rounds cleanly to ~10^5 seconds for quick mental QPS.',
        'Always estimate peak QPS separately from average QPS (typically 2x–5x average, or 10x for flash events) before sizing databases or caches.',
      ],
      capacityAndScale: [
        '1M daily users x 10 requests/day = 10M req/day ~ 115 avg QPS (and ~350–600 peak QPS).',
        '20% Pareto rule for RAM sizing: caching the hot 20% of daily read objects (e.g., 20% of 500 GB/day read set = 100 GB Redis cluster) absorbs ~80% of origin database reads.',
      ],
      failureModes: [
        'Sizing solely on average QPS guarantees cascading timeouts during traffic spikes, holiday sales, or cron storms.',
        'Forgetting storage growth over 5 years (1,825 days) or replication factor (3x) leads to sudden disk exhaustion and expensive emergency resharding.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-estimation-framework'),
    architectureFlow: [
      'Clarify functional features (MVP scope vs out-of-scope) and non-functional targets (P99 latency, availability nines, consistency).',
      'Estimate average and peak QPS for reads and writes separately using DAU, average actions per user, and peak multiplier.',
      'Calculate daily storage + 5-year retention footprint (multiplying by replication factor 3x and index overhead ~1.3x).',
      'Compute ingress/egress network bandwidth (QPS x payload bytes) to spot CDN, compression, or streaming requirements early.',
    ],
    tradeOffs: [
      {
        topic: 'Rough Power-of-10 Rounding',
        whenToUse: 'During early design framing to test feasibility within 2–3 minutes.',
        whenToAvoid: 'Final billing or strict financial compliance provisioning.',
        alternative: 'Load-test derived sizing curves',
      },
      {
        topic: '20% Working-Set RAM Cache',
        whenToUse: 'Zipfian user access patterns (URLs, feeds, hot product pages).',
        whenToAvoid: 'Uniform random scans over cold archival analytics data.',
        alternative: 'Columnar cold storage + NVMe page cache',
      },
    ],
    scaleBenchmarks: [
      { label: 'L1 / RAM Access', value: '1 ns / 100 ns', note: 'Orders of magnitude faster than network or disk hops' },
      { label: 'NVMe SSD Random Read', value: '~100 us - 1 ms', note: 'Rule of thumb: 4KB random I/O is ~1ms vs RAM 100ns' },
      { label: 'Cross-Region WAN RTT', value: '80 - 150 ms', note: 'Dictates CDN placement and async multi-region writes' },
    ],
    youtubeLinks: [
      {
        title: 'Back-Of-The-Envelope Estimation / Capacity Planning',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/watch?v=UC5xf8FbdJc',
        focus: 'QPS, bandwidth & storage estimation',
      },
      {
        title: 'Latency Numbers Programmer Should Know',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/watch?v=FqR5vESuKe0',
        focus: 'RAM vs SSD vs cross-DC constants',
      },
      {
        title: 'How to Answer Any System Design Interview (Delivery Framework)',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/watch?v=FkLAEAcQXcc',
        focus: 'Structured 45-minute execution',
      },
    ],
    rapidQA: [
      {
        id: 'sd-est-q1',
        question: 'How do you quickly convert 100 million requests per day into QPS without a calculator?',
        answer:
          'Round 86,400 seconds/day to 100,000 (10^5). Divide 100M by 10^5 to get ~1,000 average QPS (exact ~1,157 QPS), then multiply by 2x–3x (~3,000 QPS) for peak capacity.',
      },
      {
        id: 'sd-est-q2',
        question: 'Which latency numbers should every engineer memorize for design comparisons?',
        answer:
          'RAM read ~100ns, Redis over same-DC network ~0.5ms, SSD random seek ~150us–1ms, sequential 1MB read from SSD ~1ms, and US-to-Europe round-trip ~150ms.',
      },
      {
        id: 'sd-est-q3',
        question: 'Why does the read-to-write ratio change database and cache architecture decisions?',
        answer:
          'A 100:1 read-heavy workload (URL shortener, news feed) prioritizes CDN edge caching, Redis read-through layers, and read replicas; a 1:1 write-heavy workload (IoT telemetry, chat) prioritizes LSM-tree storage and partitioned log ingestion.',
      },
      {
        id: 'sd-est-q4',
        question: 'How much RAM is needed to cache the hot 20% of 10M daily queries if each object is 2 KB?',
        answer:
          '10M objects x 2 KB = 20 GB total daily read volume; 20% hot working set = 4 GB RAM, which easily fits inside a single mid-size Redis node with replication.',
      },
      {
        id: 'sd-est-q5',
        question: 'Why do interviewers penalize jumping straight into databases before scope estimation?',
        answer:
          'Without knowing whether write traffic is 50 QPS (single Postgres handles easily) or 500,000 QPS (requires sharding/Kafka), picking complex distributed components wastes time and reveals poor engineering judgment.',
      },
    ],
    practicePrompt: 'Estimate peak QPS, 5-year storage, and cache RAM for a URL shortener receiving 100M new URLs/month at a 100:1 read:write ratio.',
  },
  {
    id: 'sd-scaling',
    domain: 'system-design',
    title: 'Performance vs Scalability & Latency vs Throughput',
    subtitle: 'Stateless horizontal scale-out, Little’s Law, and tail latency elimination',
    level: 'beginner',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 14,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 2,
    summary:
      'Performance measures how fast a single request completes for one user (latency), whereas scalability measures how efficiently throughput grows as resources are added.',
    studyNotes: {
      coreDeepDive: [
        'A service is fast if a single user experiences low latency (e.g., 15ms P99); it is scalable if adding 10x more concurrent users requires roughly ~10x hardware with stable latency.',
        'Vertical scaling (bigger machine) boosts single-node performance without distributed coordination, while horizontal scaling demands stateless application servers sharing externalized session/file state.',
        'Tail latency (P99 / P99.9) matters far more than averages in fan-out services: if one page triggers 20 parallel RPCs and each has a 1% slow tail, nearly 18% of full page loads hit the slow tail.',
      ],
      capacityAndScale: [
        'Little’s Law (L = lambda x W): at 5,000 req/s and 100ms average processing time (0.1s), the fleet holds 500 concurrent in-flight requests.',
        'If slow downstream locks push latency to 2s, concurrency explodes to 10,000 in-flight requests—exhausting thread/connection pools instantly.',
      ],
      failureModes: [
        'Storing user sessions or uploaded media on local container disks breaks horizontal autoscaling and wipes user state during rolling deploys.',
        'Optimizing mean latency while ignoring P99 garbage-collection pauses or lock contention creates unpredictable user timeouts.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-scaling'),
    architectureFlow: [
      'Externalize ephemeral HTTP sessions into Redis and static uploads into object storage (S3) so app nodes hold zero durable state.',
      'Front stateless replicas with an autoscaling group scaled on request queue depth, CPU, and P99 latency thresholds.',
      'Use hedged requests or strict timeouts on internal fan-out RPCs to prevent a single straggler node from inflating P99.',
      'Scale read-heavy database queries via async read replicas while profiling slow queries before scaling out prematurely.',
    ],
    tradeOffs: [
      {
        topic: 'Vertical Scaling (Scale Up)',
        whenToUse: 'Early-stage monoliths, transactional primary databases, or single-writer coordination.',
        whenToAvoid: 'Mission-critical HA services where one machine outage causes full downtime.',
        alternative: 'Stateless horizontal fleet + Multi-AZ DB',
      },
      {
        topic: 'Horizontal Scaling (Scale Out)',
        whenToUse: 'Web/API tiers, background worker fleets, partitioned caches, and elastic traffic bursts.',
        whenToAvoid: 'Tiny internal tools where operational simplicity of one server dominates.',
        alternative: 'Serverless / Managed Containers',
      },
    ],
    scaleBenchmarks: [
      { label: 'Node Warmup Time', value: '5 - 45 s', note: 'Must trigger autoscaling on 60–70% CPU headroom, not 95%' },
      { label: '20-Fanout P99 Probability', value: '~18% slow', note: 'Probability at least 1 of 20 independent 99th-pct calls is slow' },
    ],
    youtubeLinks: [
      {
        title: 'System Design BASICS: Horizontal vs. Vertical Scaling',
        channel: 'Gaurav Sen',
        url: 'https://www.youtube.com/watch?v=xpDnVSmNFX0',
        focus: 'Stateless horizontal architecture fundamentals',
      },
      {
        title: 'The Core of Backend System Design',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=1nUnRgawAC8',
        focus: 'Latency, connections & backend concurrency',
      },
    ],
    rapidQA: [
      {
        id: 'sd-scale-q1',
        question: 'What is the precise difference between performance and scalability?',
        answer:
          'Performance is how fast a system completes work for a single caller (latency). Scalability is whether adding proportional resources keeps that performance intact as load increases 10x or 100x.',
      },
      {
        id: 'sd-scale-q2',
        question: 'Why does sticky-session load balancing hinder horizontal elasticity?',
        answer:
          'Binding users to specific nodes traps traffic on older instances during scale-out, creates hot spots for power users, and logs users out whenever an instance is terminated.',
      },
      {
        id: 'sd-scale-q3',
        question: 'Why should autoscalers react to latency/queue depth rather than CPU alone?',
        answer:
          'I/O-bound Node/Python APIs can saturate connection pools or await slow DB locks at 35% CPU, leaving CPU-only autoscalers blind while requests time out.',
      },
      {
        id: 'sd-scale-q4',
        question: 'How does Little’s Law explain thread-pool exhaustion under slow downstream latency?',
        answer:
          'In-flight concurrency equals arrival rate times average service time (L = lambda * W). If a database slows 10x under load, concurrency climbs 10x, saturating fixed worker pools.',
      },
      {
        id: 'sd-scale-q5',
        question: 'Why is P99 tail latency strictly more actionable than average latency for consumer SLAs?',
        answer:
          'In fan-out architectures or large websites, averages hide slow outliers that routinely break SLAs for the heaviest, most engaged users making multiple sequential requests.',
      },
    ],
    practicePrompt: 'Refactor a stateful Express server using local memory sessions and local disk uploads so it autoscales cleanly across 50 ECS containers.',
  },
  {
    id: 'sd-cap-pacelc',
    domain: 'system-design',
    title: 'CAP Theorem, Consistency Patterns & PACELC',
    subtitle: 'Strong vs eventual consistency, read-your-writes, and normal-mode latency vs accuracy',
    level: 'beginner',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 16,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 3,
    summary:
      'During network partitions (P), distributed stores choose between Consistency (CP) and Availability (AP). PACELC adds that even without partitions (Else), stores trade Latency (L) against Consistency (C).',
    studyNotes: {
      coreDeepDive: [
        'CAP only constrains behavior during a network partition: partitions are inevitable across commodity networks, so "CA" across distributed nodes is impossible.',
        'Consistency spectrum spans Linearizable (strongest, single real-time global order), Sequential, Read-Your-Own-Writes, Monotonic Reads, and Eventual Consistency.',
        'PACELC captures normal operation: DynamoDB and Cassandra choose PA/EL (low latency + high availability), while Spanner and MongoDB (w:majority, readPreference:linearizable) lean PC/EC.',
      ],
      capacityAndScale: [
        'Synchronous quorum commits across three Availability Zones add ~1–3 ms; across continents they add ~80–150 ms write latency.',
        'Session-pinned Read-Your-Own-Writes (routing recent writer reads to Primary for 5s) gives UX consistency without paying cluster-wide linearizability.',
      ],
      failureModes: [
        'Serving stale read-replica data immediately after a profile edit makes users think their save vanished (violating Read-Your-Writes).',
        'Relying solely on wall-clock timestamps (Last-Write-Wins) without vector clocks or Lamport counters silently drops concurrent updates under NTP skew.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-cap-pacelc'),
    architectureFlow: [
      'When inter-node heartbeats fail (Network Partition), decide per data domain whether stale data or failed writes are safer.',
      'For financial balances and seat inventory, pick CP (quorum commit or reject minority partition writes).',
      'For social likes, views, and carts, pick AP with eventual reconciliation (CRDTs, read repair, or idempotent counters).',
      'In steady state (Else clause of PACELC), tune write concerns (w:majority vs w:1) explicitly against P99 latency budgets.',
    ],
    tradeOffs: [
      {
        topic: 'Strong Consistency (Linearizable / CP)',
        whenToUse: 'Ledger balances, double-booking prevention, unique username locks, leader leases.',
        whenToAvoid: 'Multi-continent feeds where cross-region quorum RTT destroys interactive responsiveness.',
        alternative: 'Scoped CP per home shard + Eventual edge caches',
      },
      {
        topic: 'Eventual Consistency (AP / PA-EL)',
        whenToUse: 'Metrics aggregation, view counters, social posts, catalog metadata, shopping carts.',
        whenToAvoid: 'Immutable invariants requiring zero temporary divergence (stock < 0).',
        alternative: 'Read-Your-Writes session pinning',
      },
    ],
    scaleBenchmarks: [
      { label: 'Single-AZ vs Multi-AZ Quorum Commit', value: '0.5 ms vs 2–4 ms', note: 'Raft / Paxos consensus RTT within one region' },
      { label: 'Cross-Continent Sync Write RTT', value: '80 - 150 ms', note: 'Hard physics floor from speed of light in fiber' },
    ],
    youtubeLinks: [
      {
        title: 'CAP Theorem Simplified',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/watch?v=BHqjEjzAicA',
        focus: 'Partition vs consistency vs availability',
      },
      {
        title: 'Can You Get Eventual Consistency in Relational Databases?',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=ryD9IA9i-c8',
        focus: 'Consistency models & replication lag',
      },
    ],
    rapidQA: [
      {
        id: 'sd-cap-q1',
        question: 'Why does PACELC improve upon the classic CAP theorem?',
        answer:
          'CAP says nothing about latency when networks are healthy (99.9% of the time). PACELC adds Else: even without partitions, replicated stores must trade Latency vs Consistency.',
      },
      {
        id: 'sd-cap-q2',
        question: 'What does "Consistency" mean differently in ACID vs CAP?',
        answer:
          'In ACID, Consistency means schema/relational invariants hold after a transaction (e.g., debits equal credits). In CAP, Consistency means linearizability: every read sees the latest completed write or an error.',
      },
      {
        id: 'sd-cap-q3',
        question: 'How do you give users Read-Your-Own-Writes consistency while still using async read replicas?',
        answer:
          'Route reads for a user’s own mutated resources directly to the Primary for a short replication window (e.g., 5s sticky cookie/Redis timestamp) or compare replica LSN >= write LSN.',
      },
      {
        id: 'sd-cap-q4',
        question: 'Why is Last-Write-Wins (LWW) dangerous in multi-leader setups?',
        answer:
          'Physical servers experience NTP clock drift; an earlier write from a fast-clock server can overwrite a strictly newer write silently without reporting a conflict.',
      },
      {
        id: 'sd-cap-q5',
        question: 'Can different endpoints in the same app choose different CAP guarantees?',
        answer:
          'Yes — e-commerce checkouts require CP transactional inventory locking, while product view counters and review lists happily operate AP for ultra-low latency.',
      },
    ],
    practicePrompt: 'Classify 6 e-commerce data paths (inventory lock, price cache, order payment, wishlist, analytics clicks, auth tokens) along the consistency spectrum.',
  },
  {
    id: 'sd-multi-region',
    domain: 'system-design',
    title: 'Availability Patterns (SLAs, Active-Passive & Active-Active Failover)',
    subtitle: 'Calculating "Nines" budgets, elimination of SPoFs, and geo-routed disaster recovery',
    level: 'advanced',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 18,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 4,
    summary:
      'High availability eliminates single points of failure via Multi-AZ redundancy, automated health checks, and multi-region failover topologies tailored to RTO and RPO targets.',
    studyNotes: {
      coreDeepDive: [
        'Serial dependencies multiply availability: two independent 99.9% components in sequence yield 99.8%; parallel redundant failovers improve effective availability to 1 - (1 - A)^2.',
        'Active-Passive keeps standby replicas synced asynchronously and promotes one during outage (simple writes, non-zero failover RTO/RPO); Active-Active serves live reads & writes across regions.',
        'Home-region pinning in Active-Active architectures keeps each user’s primary writes serialized in one region while replicating read views globally.',
      ],
      capacityAndScale: [
        '99.9% availability permits ~8.76 hours downtime/year (~43 min/month); 99.99% ("four nines") shrinks the annual budget to 52.6 minutes.',
        'Active-Active cuts cross-continent latency from ~150 ms to ~25 ms for global users at ~2x base compute/storage overhead.',
      ],
      failureModes: [
        'Split-brain failover: two partitioned regions both promote themselves to Primary, causing divergent writes and painful reconciliation.',
        'Untested passive DR clusters fail silently when failover occurs due to schema drift, stale secrets, or cold connection caches.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-multi-region'),
    architectureFlow: [
      'Route global traffic via GeoDNS / Anycast BGP health probes toward the closest healthy regional ingress.',
      'Replicate writes synchronously across >=3 Availability Zones within each region for zero-RPO local durability.',
      'Use async WAL/CDC streaming cross-region; apply fencing tokens or home-region pinning to prevent split-brain writes.',
      'Automate controlled chaos failover drills to verify cold standbys can handle 100% shifted regional load.',
    ],
    tradeOffs: [
      {
        topic: 'Active-Passive Warm Standby',
        whenToUse: 'Strong ACID consistency guarantees where brief seconds-to-minutes failover RTO is acceptable.',
        whenToAvoid: 'Latency-sensitive global consumer apps serving North America, Europe, and Asia simultaneously.',
        alternative: 'Active-Active Read Replicas + Single Home Write Region',
      },
      {
        topic: 'Multi-Region Active-Active',
        whenToUse: 'Sub-50ms global writes + seamless regional resilience (chat presence, collaborative docs, edge telemetry).',
        whenToAvoid: 'Heavy cross-entity foreign key constraints where CRDT/LWW conflict merges break business logic.',
        alternative: 'Data-partitioned Multi-Home Regions (EU accounts home in EU)',
      },
    ],
    scaleBenchmarks: [
      { label: '99.9% ("Three Nines")', value: '8.76 hrs / yr', note: '~43.8 minutes maximum downtime per month' },
      { label: '99.99% ("Four Nines")', value: '52.6 mins / yr', note: 'Requires automated Multi-AZ failover without humans' },
      { label: '99.999% ("Five Nines")', value: '5.26 mins / yr', note: 'Active-active zero-downtime upgrades + strict blast isolation' },
    ],
    youtubeLinks: [
      {
        title: 'How to Avoid a Single Point of Failure in Distributed Systems',
        channel: 'Gaurav Sen',
        url: 'https://www.youtube.com/watch?v=-BOysyYErLY',
        focus: 'Redundancy, active-passive & failover',
      },
      {
        title: 'Zero-Downtime Restarts and Failover Engineering',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=iQU39VQfy3s',
        focus: 'High availability & connection draining',
      },
    ],
    rapidQA: [
      {
        id: 'sd-mr-q1',
        question: 'If Auth (99.9%), Checkout API (99.9%), and Payment DB (99.9%) all lie on the critical path, what is the end-to-end SLA?',
        answer:
          'Serial availability multiplies: 0.999 * 0.999 * 0.999 = 0.9970 (~99.7%), tripling allowed downtime unless dependencies are decoupled or cached.',
      },
      {
        id: 'sd-mr-q2',
        question: 'What is the difference between RPO and RTO during regional failover?',
        answer:
          'RPO (Recovery Point Objective) defines max acceptable data loss measured in time (e.g., 5 seconds of async WAL lag); RTO (Recovery Time Objective) defines how long restoration takes.',
      },
      {
        id: 'sd-mr-q3',
        question: 'Why does naive DNS failover fail to shift 100% of traffic immediately?',
        answer:
          'Clients, mobile carriers, and corporate ISPs often ignore short DNS TTLs and cache stale IP records; BGP Anycast withdraws unhealthy edge IPs much faster.',
      },
      {
        id: 'sd-mr-q4',
        question: 'How does home-region pinning simplify Active-Active consistency?',
        answer:
          'Each user/tenant owns an immutable home region (e.g., EU user lives in Frankfurt) where all mutations execute strongly, while read-only replicas travel globally.',
      },
      {
        id: 'sd-mr-q5',
        question: 'Why are synchronous cross-continent commits rarely used for consumer user writes?',
        answer:
          'Speed-of-light RTT across oceans is 80–150ms, causing consensus locks across continents to stall local user interactions and risk global availability outages.',
      },
      {
        id: 'sd-mr-q6',
        question: 'What prevents split-brain writes when an isolated primary recovers after failover?',
        answer:
          'Fencing tokens (monotonically increasing epoch numbers checked by storage nodes) and STONITH/lease expiration guarantee stale primaries cannot commit post-failover.',
      },
    ],
    practicePrompt: 'Design a 99.99% available multi-region architecture across US-East and EU-West for an authenticated user workspace.',
  },
];
