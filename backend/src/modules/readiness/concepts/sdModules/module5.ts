import type { SystemDesignConceptDefinition } from '../concepts.types.js';
import { getSystemDesignDiagramSvg } from '../systemDesignDiagrams.js';

const MODULE_ID = 'sd-mod-5';
const MODULE_TITLE = 'Module 5: Asynchronous Messaging & Distributed Workflows';
const MODULE_ORDER = 5;

export const SD_MODULE_5: SystemDesignConceptDefinition[] = [
  {
    id: 'sd-async-queues',
    domain: 'system-design',
    title: 'Task Queues vs Event Streams, Backpressure & Distributed Message Queues',
    subtitle: 'Kafka vs RabbitMQ/BullMQ, competing consumers, backpressure & DLQ recovery',
    level: 'intermediate',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 17,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 1,
    summary:
      'Asynchronous queues decouple bursty ingress from slow workers; task queues distribute work with per-message ACKs, while Kafka event logs retain ordered streams for multi-consumer replay.',
    studyNotes: {
      coreDeepDive: [
        'Task Queues (RabbitMQ / SQS / BullMQ) dispatch discrete jobs to competing workers, deleting on ACK and moving poison messages to a Dead-Letter Queue (DLQ) after max retries.',
        'Distributed Event Streams (Kafka) append events sequentially per partition with offset cursors: ordering holds strictly within one partition, and independent consumer groups replay history anytime.',
        'At-least-once delivery is the practical standard (network ACKs can drop); consumers must enforce idempotency using unique `event_id` keys.',
      ],
      capacityAndScale: [
        'A partitioned Kafka broker achieves 100k–1M+ msgs/sec using sequential OS page-cache writes and `sendfile()` zero-copy network transfer.',
        'Pull-based backpressure prevents worker OOMs: consumers control prefetch/poll batch size instead of being flooded by push bursts.',
      ],
      failureModes: [
        'A slow external dependency inside a Kafka consumer blocks heartbeat polls if processing exceeds `max.poll.interval.ms`, triggering endless consumer rebalance storms.',
        'One malformed "poison pill" event without retry caps + DLQ isolation stalls an entire queue partition indefinitely.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-async-queues'),
    architectureFlow: [
      'API enqueues durable command or publishes immutable domain event partitioned by entity key (`order_id`) and returns HTTP 202 promptly.',
      'Consumers pull bounded batches from partitions, exercising pull-based backpressure during CPU or DB pressure.',
      'Worker performs idempotent side effect via `processed_events(id)` deduplication before advancing ACK/offset.',
      'Retry transient network errors with exponential backoff; route unrecoverable failures to DLQ with trace metadata.',
    ],
    tradeOffs: [
      {
        topic: 'Task Queue (BullMQ / SQS / RabbitMQ)',
        whenToUse: 'Async background jobs (PDFs, emails, webhooks) needing per-job priority, delays, and per-task ACKs.',
        whenToAvoid: 'Multi-team event sourcing needing long retention replay by analytics + search + ML consumers.',
        alternative: 'Apache Kafka / Pulsar',
      },
      {
        topic: 'Distributed Log (Kafka)',
        whenToUse: 'High-throughput immutable streams, CDC, partitioned ordering, fan-out to independent consumer groups.',
        whenToAvoid: 'Per-item arbitrary cron delays or competing thousands of ephemeral priority queues.',
        alternative: 'Queue + Kafka Hybrid',
      },
    ],
    scaleBenchmarks: [
      { label: 'Kafka Partition Throughput', value: '100k - 1M+ msg/s', note: 'Zero-copy disk-to-NIC sendfile + sequential append' },
      { label: 'Kafka Partition Concurrency', value: 'Max Workers == Partitions', note: 'Extra idle consumers sit unassigned within a group' },
    ],
    youtubeLinks: [
      {
        title: 'Message Queues vs Kafka Event Streams Explained',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/@ByteByteGo/search?query=Kafka%20RabbitMQ%20message%20queue',
        focus: 'Pull vs push, partitions & DLQs',
      },
      {
        title: 'Kafka Architecture, Backpressure & Rebalancing',
        channel: 'Jordan has no life',
        url: 'https://www.youtube.com/@jordanhasnolife5163/search?query=Kafka%20architecture',
        focus: 'Consumer groups, offsets & idempotent producers',
      },
    ],
    rapidQA: [
      {
        id: 'sd-queue-q1',
        question: 'Why does adding more consumers beyond the Kafka partition count fail to increase parallelism?',
        answer:
          'To guarantee per-partition message order, Kafka assigns each partition to at most ONE consumer within a given Consumer Group; spare workers remain completely idle unless you increase partition count or switch to key-less task queues.',
      },
      {
        id: 'sd-queue-q2',
        question: 'How do you preserve causal ordering across async updates for the same entity (e.g., Order Created -> Order Paid)?',
        answer:
          'Hash `order_id` cleanly as the Kafka partition key so every event for that order lands in the exact same append-only partition in causal sequence.',
      },
      {
        id: 'sd-queue-q3',
        question: 'Why is At-Least-Once + Idempotent Consumers preferred over pure Exactly-Once delivery claims?',
        answer:
          'Even if a broker implements internal transactional commits, external side effects (sending SMS, charging Stripe, writing another DB) happen outside broker control; only idempotent deduplication guarantees true end-to-end safety.',
      },
      {
        id: 'sd-queue-q4',
        question: 'What is backpressure and how does a pull consumer apply it cleanly?',
        answer:
          'Instead of pushing unbounded jobs into worker RAM until crash, pull consumers fetch small batches (e.g., prefetch=10) only when spare concurrency slots exist, allowing queue lag to buffer bursts safely.',
      },
      {
        id: 'sd-queue-q5',
        question: 'What belongs in a Dead-Letter Queue alert and replay workflow?',
        answer:
          'Store payload, headers, failure stack, retry count, and original topic; alert ops immediately when DLQ grows, then replay sanitized/fixed messages selectively back to source.',
      },
    ],
    practicePrompt: 'Design an ingestion + async fulfillment queue handling 50k webhook events/sec with strict per-merchant ordering and poison-pill isolation.',
  },
  {
    id: 'sd-unique-id-generators',
    domain: 'system-design',
    title: 'Distributed Unique ID Generators (Snowflake, ULID, Ticket Servers)',
    subtitle: 'Lock-free 64-bit time-sorted keys, clock-drift mitigation, and B-Tree index locality',
    level: 'intermediate',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 14,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 2,
    summary:
      'Sharded distributed systems cannot rely on single-DB auto-increment IDs; time-sortable 64-bit IDs (Snowflake) or ULIDs generate millions of collision-free keys/sec with B-Tree friendly locality.',
    studyNotes: {
      coreDeepDive: [
        'UUID v4 (128-bit random) destroys SQL B-Tree write throughput at scale because completely random keys cause frequent random page splits and cold buffer-pool misses.',
        'Twitter Snowflake packs 64 bits cleanly: 1 sign bit (`0`) | 41 bits millisecond epoch timestamp (~69 years) | 10 bits datacenter/machine ID (1,024 nodes) | 12 bits sequence counter (4,096 IDs/ms per node).',
        'ULID / UUIDv7 pack 48-bit millisecond timestamps ahead of cryptographic randomness—matching Snowflake’s B-Tree locality without assigning unique numeric worker IDs.',
      ],
      capacityAndScale: [
        'One Snowflake worker produces 4,096 unique IDs per millisecond = 4.09M IDs/sec locally with zero database or cross-node coordination.',
        'Flickr Ticket Servers run two simple odd/even MySQL auto-increment instances (increment +2) using `REPLACE INTO`, ideal when single-digit-thousands ID/sec suffices.',
      ],
      failureModes: [
        'NTP backward clock jump causes Snowflake nodes to emit duplicate timestamp+sequence combinations unless clock-regression guards stall or switch worker bits.',
        'Naive UUID strings (`varchar(36)`) waste 2x–4x index memory compared to 64-bit `BIGINT` (`8 bytes`) or packed 128-bit `UUID` binary (`16 bytes`).',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-unique-id-generators'),
    architectureFlow: [
      'Avoid sequential DB-centralized ID contention when writes span multiple shards.',
      'Assign unique 10-bit worker ID at container startup via Etcd / Zookeeper lease or Kubernetes pod ordinal.',
      'Bit-shift timestamp delta, worker bits, and per-millisecond monotonic sequence into 64-bit integer cleanly.',
      'Wait briefly (`timestamp <= lastTs` on same ms -> increment seq or sleep next ms) and fail closed on large NTP clock backward jumps.',
    ],
    tradeOffs: [
      {
        topic: 'Twitter Snowflake (64-bit)',
        whenToUse: 'High-throughput sharded SQL/NoSQL tables requiring compact 8-byte B-Tree-sorted numeric PKs.',
        whenToAvoid: 'Client-side offline ID creation or architectures without worker-ID assignment.',
        alternative: 'UUIDv7 / ULID',
      },
      {
        topic: 'ULID / UUIDv7 (128-bit Time-Prefixed)',
        whenToUse: 'Zero-coordination services wanting sortable creation time embedded cleanly in strings/16B UUID.',
        whenToAvoid: 'Ultra-tight storage rows where saving 8 bytes per secondary index matters.',
        alternative: 'Snowflake ID',
      },
    ],
    scaleBenchmarks: [
      { label: 'Snowflake Single-Node Peak', value: '4.09M IDs / sec', note: '4,096 sequences per ms across zero network hops' },
      { label: 'Index Storage Size', value: '8 B vs 36 B string', note: '64-bit BIGINT vs unbinary UUID v4 string saves ~4x index RAM' },
    ],
    youtubeLinks: [
      {
        title: 'Design a Unique ID Generator in Distributed Systems (Snowflake)',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/@ByteByteGo/search?query=unique%20ID%20generator%20Snowflake',
        focus: 'Bit allocation, NTP clock skew & Ticket servers',
      },
      {
        title: 'UUIDv4 vs UUIDv7 vs Snowflake Database Indexes',
        channel: 'Arpit Bhayani',
        url: 'https://www.youtube.com/@AsliEngineering/search?query=Snowflake%20UUID%20ID%20generator',
        focus: 'B-Tree page fragmentation costs',
      },
    ],
    rapidQA: [
      {
        id: 'sd-id-q1',
        question: 'Why does random UUID v4 degrade PostgreSQL/MySQL insert performance on huge tables?',
        answer:
          'B+ Trees keep leaves sorted; inserting uniform random UUIDs scatters writes randomly across leaf pages on disk, blowing cache locality and triggering heavy page splits (write amplification).',
      },
      {
        id: 'sd-id-q2',
        question: 'Explain the bit layout of a classic 64-bit Snowflake ID and how long it lasts.',
        answer:
          '1 unused sign bit + 41 timestamp bits (~2^41 ms = ~69.7 years from custom epoch) + 10 datacenter/worker bits (1,024 generators) + 12 sequence bits (4,096 IDs/ms per machine).',
      },
      {
        id: 'sd-id-q3',
        question: 'What happens in Snowflake if NTP shifts a host clock backward by 50ms?',
        answer:
          'Generating an ID using a past millisecond risks duplicating an earlier ID; safe implementations record `lastTimestamp`, pause if drift < ~5ms until caught up, or raise alerts / switch backup worker ID.',
      },
      {
        id: 'sd-id-q4',
        question: 'When might sequential predictable IDs like auto-increment or Snowflake leak business intelligence?',
        answer:
          'Exposing raw monotonic IDs externally lets competitors count your daily signup/order volume by sampling two IDs 24h apart; encode/encrypt public IDs or use UUIDv7/hashids externally.',
      },
      {
        id: 'sd-id-q5',
        question: 'When would you still choose a Flickr Ticket Server over Snowflake?',
        answer:
          'If traffic is low enough (<10k ID/s), ops prefers simple auto-increment integers without managing worker ID leases or epoch timestamps, and 2 DB instances (odd/even increments) suffice.',
      },
    ],
    practicePrompt: 'Design an ID generator for a distributed URL shortener + chat timeline supporting 100k writes/sec across 3 regions cleanly.',
  },
  {
    id: 'sd-sagas-outbox',
    domain: 'system-design',
    title: 'Distributed Transactions (Sagas, Transactional Outbox & Idempotent Consumers)',
    subtitle: 'Avoiding fragile 2PC locks, eliminating dual-write bugs, and compensating failures',
    level: 'advanced',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 19,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 3,
    summary:
      'Multi-service workflows avoid blocking Two-Phase Commit (2PC) locks via Saga steps paired with the Transactional Outbox pattern so DB commits and event emissions never diverge.',
    studyNotes: {
      coreDeepDive: [
        'Naive "dual write" (commit Postgres row, then call `kafka.publish()`) breaks atomicity: a process crash after DB commit leaves Kafka dark forever; committing Kafka first and rolling back DB creates phantom ghost events.',
        'Transactional Outbox stores the domain update AND an `outbox_events` row inside ONE atomic local ACID transaction; a Change Data Capture (CDC / Debezium) relay tails the WAL and publishes safely to Kafka.',
        'Sagas sequence local ACID steps (T1 -> T2 -> T3); if step T3 fails, compensating transactions (C2 -> C1) run backward monotonically—paired with semantic states like `PENDING` / `COMPENSATING`.',
      ],
      capacityAndScale: [
        '2PC stalls locks across multiple network RTTs whenever any coordinator crashes; Sagas scale throughput independently per domain service with non-blocking queues.',
        'Retention/cleanup of `outbox_events` keeps table bloat zero when CDC tails Postgres WAL replication slots instead of high-frequency SELECT polling.',
      ],
      failureModes: [
        'Lack of Isolation ("dirty reads" across saga stages): User sees "Order Confirmed" briefly before Payment compensation cancels it—fix via semantic state machines (`PENDING_PAYMENT`) + Reservation holds.',
        'Non-idempotent compensation retrying after worker crash refunds money twice unless every compensating step also checks a unique idempotency ledger.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-sagas-outbox'),
    architectureFlow: [
      'Commit domain change (`orders`) and event payload (`outbox`) together inside one local ACID DB transaction.',
      'Debezium CDC / relay tails DB WAL and publishes outbox rows to Kafka with at-least-once guarantee.',
      'Orchestrator (or Choreography chain) triggers downstream services (Inventory -> Payment -> Shipping) carrying deterministic `saga_id` + `idempotency_key`.',
      'On terminal downstream failure, execute backward compensating steps (Release Inventory -> Mark Order Cancelled) cleanly.',
    ],
    tradeOffs: [
      {
        topic: 'Orchestrated Saga (Temporal / State Machine)',
        whenToUse: 'Complex workflows (>3 services, conditional branching, timeouts, audit visibility).',
        whenToAvoid: 'Simple 2-service publish-react hooks where central orchestrator is overkill.',
        alternative: 'Choreographed Domain Events',
      },
      {
        topic: 'Two-Phase Commit (2PC)',
        whenToUse: 'Tightly coupled homogeneous intra-cluster shards (e.g., Spanner/Cockroach internal Raft).',
        whenToAvoid: 'Polyglot HTTP microservices or third-party external PSP APIs.',
        alternative: 'Outbox + Idempotent Saga',
      },
    ],
    scaleBenchmarks: [
      { label: 'Debezium CDC Relay Lag', value: '5 - 30 ms', note: 'Streaming WAL commits vs heavy DB polling loops' },
      { label: 'Outbox Retry Guarantee', value: '100% Atomic', note: 'Commit succeeds <=> Event guaranteed to publish eventually' },
    ],
    youtubeLinks: [
      {
        title: 'Saga Pattern & Transactional Outbox Explained',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/@ByteByteGo/search?query=Saga%20pattern%20transactional%20outbox',
        focus: 'Dual-write bug & orchestration vs choreography',
      },
      {
        title: 'Distributed Transactions Without 2PC (Temporal / Outbox)',
        channel: 'Jordan has no life',
        url: 'https://www.youtube.com/@jordanhasnolife5163/search?query=distributed%20transactions%20saga%20outbox',
        focus: 'Failure modes & compensation invariants',
      },
    ],
    rapidQA: [
      {
        id: 'sd-saga-q1',
        question: 'Why does the Transactional Outbox fix the "Dual-Write Problem" completely?',
        answer:
          'A single local ACID transaction commits both business table changes and the `outbox` row atomically: either both roll back on crash or both commit and are guaranteed to stream out via CDC.',
      },
      {
        id: 'sd-saga-q2',
        question: 'Orchestration vs Choreography in Sagas: which scales maintainability better?',
        answer:
          'Choreography fits tiny 2-step flows cleanly, but cyclic dependencies turn complex 6-step workflows into opaque spaghetti; a central Orchestrator (e.g., Temporal) centralizes timeouts, retries, and backward compensations.',
      },
      {
        id: 'sd-saga-q3',
        question: 'Why are Sagas said to give ACD without full Isolation (I)?',
        answer:
          'Each service commits immediately locally, meaning other concurrent requests may inspect intermediate uncommitted workflow state (`PENDING_HOLD`) unless mitigated by semantic locks or provisional statuses.',
      },
      {
        id: 'sd-saga-q4',
        question: 'What happens if a Saga crash-retries a compensating step like `refundUser()` twice?',
        answer:
          'Compensating transactions themselves MUST be retriable and idempotent (using `UNIQUE(refund_saga_step_id)`); you cannot roll back cleanly from a non-idempotent refund.',
      },
      {
        id: 'sd-saga-q5',
        question: 'Why is WAL-tailing CDC (Debezium) preferred over `SELECT * FROM outbox WHERE sent = false` polling?',
        answer:
          'Polling queries hammer primary database indexes repeatedly under high load and miss commit-order fidelity, while CDC reads sequential WAL files passively at near-zero query cost.',
      },
    ],
    practicePrompt: 'Design an atomic Travel Booking Saga (Flight + Hotel + Car + Payment) using Transactional Outbox and compensating rollbacks.',
  },
];
