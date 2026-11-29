import type { SystemDesignConceptDefinition } from '../concepts.types.js';
import { getSystemDesignDiagramSvg } from '../systemDesignDiagrams.js';

const MODULE_ID = 'sd-mod-3';
const MODULE_TITLE = 'Module 3: Data Storage, Sharding & Distributed Data';
const MODULE_ORDER = 3;

export const SD_MODULE_3: SystemDesignConceptDefinition[] = [
  {
    id: 'sd-sql-nosql-indexing',
    domain: 'system-design',
    title: 'SQL vs NoSQL, B-Tree / LSM Indexing & Federation / Denormalization',
    subtitle: 'Access-pattern modeling, storage engines, and scaling relational schemas before sharding',
    level: 'beginner',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 18,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 1,
    summary:
      'Relational B-Trees excel at ACID joins and range scans, whereas LSM-Trees convert random mutations into sequential WAL + SSTable appends for high-write stores.',
    studyNotes: {
      coreDeepDive: [
        'B+ Trees keep sorted keys at shallow tree depth (~3–4 levels for 100M+ rows) with leaf linked lists, delivering fast point & range reads via in-place page updates.',
        'LSM-Trees buffer mutations in RAM (MemTable + durable WAL) and flush sorted immutable SSTables to disk sequentially, using Bloom filters to skip non-matching files on reads.',
        'Before heavy horizontal sharding on SQL, scale vertically + add Read Replicas -> add covering/composite indexes -> Denormalize hot joins -> apply Functional Federation (splitting Users DB vs Orders DB).',
      ],
      capacityAndScale: [
        'Adding the right composite B-Tree index often cuts slow query execution from 400 ms table scan down to ~2 ms.',
        'Write amplification is higher in LSM compaction background cycles, while B-Trees pay random 4KB/8KB page I/O amplification on fragmented updates.',
      ],
      failureModes: [
        'Adding too many secondary indexes slows every INSERT/UPDATE drastically because all B-Trees must be mutated synchronously.',
        'Hot composite indexes built in the wrong column order (low-cardinality prefix before high-cardinality filter) render queries unindexed.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-sql-nosql-indexing'),
    architectureFlow: [
      'Audit core query shapes: strict ACID transactions and ad-hoc relational joins select PostgreSQL/MySQL.',
      'Order composite indexes using Equality -> Range -> Sort precedence to maximize B-Tree selectivity.',
      'When single-node write IOPS saturates for time-series/events, adopt LSM engines (RocksDB, Cassandra) + Bloom filters.',
      'Delay cross-shard joins by extracting bounded functional domains into dedicated federated databases or selectively denormalizing read columns.',
    ],
    tradeOffs: [
      {
        topic: 'B+ Tree Storage (Postgres / MySQL InnoDB)',
        whenToUse: 'Read-balanced ACID transactions, secondary range queries, multi-row joins.',
        whenToAvoid: 'Sustained 100k+ random inserts/sec exhausting disk random-write IOPS.',
        alternative: 'LSM-Tree Engine / Partitioned Postgres',
      },
      {
        topic: 'Federation & Controlled Denormalization',
        whenToUse: 'Isolating bloated tables and eliminating expensive 5-table joins on hot feeds.',
        whenToAvoid: 'Financial state where duplicated fields risk drifting out of sync.',
        alternative: 'Materialized Views synced via CDC',
      },
    ],
    scaleBenchmarks: [
      { label: 'B+ Tree Depth (100M Rows)', value: '3 - 4 disk hops', note: 'Top 2–3 levels typically stay hot in RAM buffer pool' },
      { label: 'Covering Index Gain', value: '5 - 50x faster', note: 'Index-Only Scan skips heap page fetch completely' },
    ],
    youtubeLinks: [
      {
        title: 'B-Tree vs B+Tree in Production Database Systems',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=a1Z40OC553Y',
        focus: 'Page layouts & B-Tree range scan efficiency',
      },
      {
        title: 'The Secret Sauce Behind NoSQL: LSM Tree',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/watch?v=I6jB0nM9SKU',
        focus: 'MemTable, WAL, SSTables & compaction',
      },
      {
        title: 'LSM Tree + SSTable Database Indexes',
        channel: 'Jordan has no life',
        url: 'https://www.youtube.com/watch?v=ciGAVER_erw',
        focus: 'Write amplification vs Bloom filters',
      },
    ],
    rapidQA: [
      {
        id: 'sd-db-q1',
        question: 'Why does an LSM-Tree handle write-heavy workloads much faster than a B+ Tree?',
        answer:
          'B+ Trees must locate and overwrite random 4KB–16KB pages in-place on disk, whereas LSM-Trees append sequentially to a WAL + RAM MemTable and flush sorted chunks in batches.',
      },
      {
        id: 'sd-db-q2',
        question: 'How does column order affect a composite index on (tenant_id, created_at)?',
        answer:
          'Leftmost-prefix rule means queries filtering tenant_id or (tenant_id AND created_at > X) use the index efficiently, whereas filtering only created_at skips the index.',
      },
      {
        id: 'sd-db-q3',
        question: 'What is a Bloom Filter’s role in read paths on SSTable storage?',
        answer:
          'It provides a space-efficient probabilistic check per SSTable: "definitely absent" skips disk seeks immediately, eliminating costly scans for missing keys.',
      },
      {
        id: 'sd-db-q4',
        question: 'How does Database Federation differ from Horizontal Sharding?',
        answer:
          'Federation splits distinct schemas/tables by domain (Users DB, Billing DB, Analytics DB), whereas Sharding splits rows of the SAME massive table across multiple nodes.',
      },
      {
        id: 'sd-db-q5',
        question: 'What is a Covering Index and why does it double read throughput?',
        answer:
          'A covering index (INCLUDE columns) stores all queried columns inside the index leaf itself, enabling Postgres/MySQL to answer the query cleanly without hopping to the main table heap.',
      },
    ],
    practicePrompt: 'Choose storage engines, indexes, and federation splits for a multi-tenant project tracker handling 5k req/s writes and rich dashboard filtering.',
  },
  {
    id: 'sd-replication-topologies',
    domain: 'system-design',
    title: 'Replication Topologies (Leader-Follower, Multi-Leader, Leaderless Quorums)',
    subtitle: 'Sync vs async replication, write conflicts, and Dynamo W+R>N quorum guarantees',
    level: 'intermediate',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 17,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 2,
    summary:
      'Replication scales reads and protects against node loss across three core topologies: single-leader consistency, multi-leader geo-writes, and leaderless quorum clusters.',
    studyNotes: {
      coreDeepDive: [
        'Leader-Follower serializes all mutations on one Primary and streams WAL logs to Followers; semi-synchronous setups wait for >=1 healthy replica ack before returning.',
        'Multi-Leader allows independent regional leaders to accept local writes concurrently, trading easy writes for thorny conflict resolution (CRDTs, OT, or domain merge).',
        'Leaderless (Dynamo / Cassandra) coordinates writes & reads directly across N replicas: strong quorum guarantees when W + R > N (e.g., N=3, W=2, R=2).',
      ],
      capacityAndScale: [
        'Leaderless sloppy quorums + Hinted Handoff keep write availability near 100% even if 1 of 3 replicas is temporarily unreachable.',
        'Background anti-entropy (Merkle tree comparison) + Read Repair catch stale replicas automatically without halting client reads.',
      ],
      failureModes: [
        'Pure asynchronous primary-replica failover loses recent committed transactions whose WAL hadn’t shipped yet before the Primary died.',
        'Read replication lag breaks critical workflows like displaying a freshly published comment or checking newly added billing permissions.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-replication-topologies'),
    architectureFlow: [
      'Route all writes in single-region workloads to Primary (Leader); wait for 1 sync standby (semi-sync) for RPO=0 safety.',
      'Scale heavy read dashboards horizontally by fanning SELECT queries across read-only Follower replicas.',
      'For high-availability globally distributed writes, either adopt Home-Pinned Multi-Leader with CRDT conflict resolution or Leaderless Quorum.',
      'Configure N=3, W=2, R=2 when linearizable-like fresh reads are needed, or W=1, R=1 when ultra-low write latency dominates.',
    ],
    tradeOffs: [
      {
        topic: 'Leader-Follower (Semi-Sync)',
        whenToUse: '90% of web backends wanting straightforward consistency and read scalability.',
        whenToAvoid: 'Write throughput exceeds what one single Primary CPU/disk can accept.',
        alternative: 'Sharded Leaders or Leaderless KV',
      },
      {
        topic: 'Leaderless Quorum (Dynamo-style)',
        whenToUse: 'No-single-point-of-failure writes, multi-DC availability, tunable latency per call.',
        whenToAvoid: 'Cross-row relational joins or strict multi-key ACID transactions.',
        alternative: 'Spanner / CockroachDB (Raft groups)',
      },
    ],
    scaleBenchmarks: [
      { label: 'Quorum Invariant', value: 'W + R > N', note: 'Guarantees at least 1 overlapping node holds the newest write' },
      { label: 'Async Replica Lag', value: '5 - 100 ms', note: 'Can spike to seconds under bulk UPDATE or backfill batches' },
    ],
    youtubeLinks: [
      {
        title: 'Database Replication Crash Course (with Postgres)',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=9aFu7APZQmY',
        focus: 'WAL streaming, sync vs async replication',
      },
      {
        title: 'Amazon DynamoDB Architecture & Quorum Consistency',
        channel: 'Gaurav Sen',
        url: 'https://www.youtube.com/watch?v=cU01EnyBwQI',
        focus: 'Leaderless replication, quorums & conflict handling',
      },
    ],
    rapidQA: [
      {
        id: 'sd-rep-q1',
        question: 'Why does the Dynamo formula W + R > N guarantee reading an up-to-date value?',
        answer:
          'By the Pigeonhole Principle, if a write succeeded on W nodes and a read queries R nodes out of N total replicas, their sets overlap by at least 1 replica holding the highest version.',
      },
      {
        id: 'sd-rep-q2',
        question: 'What are Hinted Handoff and Read Repair in leaderless databases?',
        answer:
          'When a replica is temporarily down, a healthy peer holds a temporary "hint" to replay later (Hinted Handoff). During reads, if nodes return differing versions, the coordinator writes the latest version back to stale nodes (Read Repair).',
      },
      {
        id: 'sd-rep-q3',
        question: 'Why are full synchronous commits across 3 replicas rare in production Postgres?',
        answer:
          'Waiting for ALL replicas means a single slow or rebooted follower freezes writes across the entire application; semi-synchronous (wait for 1 of 2 followers) balances durability and uptime.',
      },
      {
        id: 'sd-rep-q4',
        question: 'How do Merkle Trees speed up anti-entropy sync between replicas?',
        answer:
          'Replicas hash key ranges into binary Merkle trees; comparing root and branch hashes pinpoints exact mismatched buckets in O(log N) network traffic instead of scanning billions of rows.',
      },
      {
        id: 'sd-rep-q5',
        question: 'How can a single app query handle replication lag safely without hitting Primary for everything?',
        answer:
          'Pass the client’s monotonic write LSN/timestamp in session tokens; if a replica’s applied LSN is behind the user’s write LSN, hold briefly or route only that user’s read to Primary.',
      },
    ],
    practicePrompt: 'Configure replication topology, quorum factors, and lag handling for an inventory catalog vs global collaborative notes service.',
  },
  {
    id: 'sd-replication-sharding',
    domain: 'system-design',
    title: 'Consistent Hashing, Virtual Nodes & Horizontal Sharding Strategies',
    subtitle: 'Shard key selection, celebrity hotspots, and minimizing K/N rebalancing cost',
    level: 'intermediate',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 18,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 3,
    summary:
      'Horizontal sharding partitions rows across independent databases once writes outgrow one Primary; consistent hashing with virtual nodes limits key movement to K/N during scaling.',
    studyNotes: {
      coreDeepDive: [
        'Naive modulo hashing (`hash(key) % N`) triggers catastrophic data reshuffling whenever node count N changes—nearly all keys change shard ownership.',
        'Consistent hashing maps both nodes and keys onto a 0..2^32 ring; adding Virtual Nodes (100–200 vnodes per physical machine) smooths variance when hardware joins or leaves.',
        'Range sharding supports efficient BETWEEN scans (`timestamp`, `zip_code`) but invites hot shards on monotonic keys; Hash sharding spreads writes evenly but kills cross-shard range efficiency.',
      ],
      capacityAndScale: [
        'With consistent hashing, adding 1 node to a 10-node cluster migrates only ~10% (K/N) of keys instead of ~90% under modulo hashing.',
        'Compound shard keys (`user_id` + salted bucket 0..9) split megacelebrity records cleanly across 10 shards.',
      ],
      failureModes: [
        'Choosing an uneven shard key (country or merchant_id for Walmart) melts one shard while others sit at 5% CPU ("hot key" / "celebrity problem").',
        'Scatter-gather queries lacking a shard key fan out to EVERY shard simultaneously, amplifying tail latency and DB connections.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-replication-sharding'),
    architectureFlow: [
      'Select a high-cardinality shard key aligned with your 95% most frequent API access pattern (e.g., tenant_id or user_id).',
      'Shard router hashes key onto Consistent Hash Ring with virtual nodes to pick target shard cleanly.',
      'Keep secondary lookups via global inverted mapping tables or async Elastic/search indexes rather than cross-shard joins.',
      'Reshard hot tenants proactively via dual-write + background backfill + atomic directory swap.',
    ],
    tradeOffs: [
      {
        topic: 'Hash-Based Sharding + VNodes',
        whenToUse: 'Point lookups, uniform write distribution, caches (Redis Cluster), KV stores.',
        whenToAvoid: 'Range queries over ordered timestamps or lexicographic prefixes.',
        alternative: 'Directory Lookup / Composite Key',
      },
      {
        topic: 'Range-Based Sharding',
        whenToUse: 'Time-series analytics, alphabetic ranges, sequential ledger blocks with split thresholds.',
        whenToAvoid: 'Append-only monotonic timestamps where newest writes hammer the last shard.',
        alternative: 'Hash-salted Time Buckets',
      },
    ],
    scaleBenchmarks: [
      { label: 'Consistent Hash Rebalance', value: 'Only ~K / N keys', note: 'Versus ~90%+ keys under modulo hash(k) % N' },
      { label: 'VNodes per Physical Server', value: '100 - 256 vnodes', note: 'Keeps key distribution skew under ~5–10%' },
    ],
    youtubeLinks: [
      {
        title: 'Consistent Hashing | Algorithms You Should Know #1',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/watch?v=UF9Iqmg94tk',
        focus: 'Hash ring mechanics & virtual nodes',
      },
      {
        title: 'Sharding in System Design Interviews',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/watch?v=L521gizea4s',
        focus: 'Shard key choice & hot-spot defense',
      },
      {
        title: 'How GitHub Sharded Their Databases Without Downtime',
        channel: 'Arpit Bhayani',
        url: 'https://www.youtube.com/watch?v=Tq1fif3rcnQ',
        focus: 'Zero-downtime resharding in production',
      },
    ],
    rapidQA: [
      {
        id: 'sd-shard-q1',
        question: 'Why is modulo sharding (hash(id) % N) unworkable in elastic clusters?',
        answer:
          'Changing N alters the remainder of nearly every key across the fleet, forcing ~90%+ of cached/stored records to migrate and causing massive cache stampedes.',
      },
      {
        id: 'sd-shard-q2',
        question: 'What two problems do Virtual Nodes solve in a Consistent Hash Ring?',
        answer:
          '1) Even with few physical servers, vnodes prevent uneven ring arc sizes (skew). 2) Heterogeneous bigger servers can own more vnodes proportional to RAM/CPU capacity.',
      },
      {
        id: 'sd-shard-q3',
        question: 'How do you handle a celebrity "hot key" overloading a single shard?',
        answer:
          'Salt the key with a small random suffix (e.g., celebrity_id#0..9) for high-frequency writes, scatter reads across the N buckets, or front hot reads with local L1 app caching.',
      },
      {
        id: 'sd-shard-q4',
        question: 'Why are cross-shard joins and auto-increment IDs discouraged after sharding?',
        answer:
          'Auto-increments collide across independent shards (use Snowflake/UUID instead), and cross-shard joins require slow network scatter-gather + in-memory merges.',
      },
      {
        id: 'sd-shard-q5',
        question: 'How do you zero-downtime migrate an overloaded shard into two new shards?',
        answer:
          '1) Enable dual-writes to old and new split shards. 2) Backfill historical snapshot rows. 3) Verify checksums, switch reads to new shards, then stop writes to the old shard.',
      },
    ],
    practicePrompt: 'Pick the shard key, consistent ring layout, and hot-spot defense for a multi-tenant event analytics platform ingesting 200k writes/sec.',
  },
  {
    id: 'sd-nosql-object-storage',
    domain: 'system-design',
    title: 'NoSQL Stores (KV, Document, Wide-Column, Graph) & Object Storage (S3)',
    subtitle: 'Matching data shapes to polyglot persistence and storing 11-nines immutable media blobs',
    level: 'intermediate',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 16,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 4,
    summary:
      'Modern systems combine specialized NoSQL engines for high-QPS structured patterns with S3-style object storage to offload large immutable files outside databases.',
    studyNotes: {
      coreDeepDive: [
        'Key-Value (Redis, DynamoDB) shines at pure O(1) lookup; Document stores (MongoDB) handle polymorphic nested JSON; Wide-Column (Cassandra, Scylla) scales append-heavy time-series using Partition + Clustering Keys.',
        'Graph DBs (Neo4j, Neptune) support constant-time pointer traversal ("friends-of-friends" N-hop queries) without exponential SQL self-joins.',
        'Never store large binaries (images, PDFs, videos) inside SQL BLOBs: keep metadata + URL pointer in DB and store immutable chunks in S3 / GCS erasure-coded across zones.',
      ],
      capacityAndScale: [
        'S3 provides 99.999999999% ("eleven nines") annual durability using cross-AZ erasure coding and checksum scrubbing.',
        'Multipart presigned URLs let browsers upload gigabytes directly to S3, sparing API servers 100% of binary proxy bandwidth.',
      ],
      failureModes: [
        'Unbounded Cassandra partition keys (e.g., partitioning IoT sensor logs by day globally without device bucket) trigger multi-GB hot partitions and OOM stalls.',
        'Storing images inside Postgres bloats WAL backups, vacuum cycles, and memory buffer pools catastrophically.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-nosql-object-storage'),
    architectureFlow: [
      'Map core access paths cleanly: O(1) state -> KV, polymorphic JSON -> Document, append logs -> Wide-Column, hops -> Graph.',
      'Route media/file uploads directly from clients to S3 using short-lived presigned URLs (Valet Key pattern).',
      'Persist clean file metadata (s3_key, contentType, ownerId, checksum) in primary relational or document database.',
      'Serve immutable S3 objects cleanly behind CloudFront / CDN Edge rather than direct S3 public buckets.',
    ],
    tradeOffs: [
      {
        topic: 'Wide-Column (Cassandra / DynamoDB)',
        whenToUse: 'Massive write throughput, time-ordered inbox messages, IoT metrics partitioned cleanly.',
        whenToAvoid: 'Ad-hoc exploratory analytics or unpredictable WHERE filters outside partition keys.',
        alternative: 'Partitioned Postgres + ClickHouse',
      },
      {
        topic: 'Object Storage (S3 / MinIO)',
        whenToUse: 'Images, PDFs, backups, Parquet data lakes, video segments (>10 KB immutable blobs).',
        whenToAvoid: 'Byte-range random updates inside mutable files (object store overwrites whole objects).',
        alternative: 'EBS / Network Block Storage',
      },
    ],
    scaleBenchmarks: [
      { label: 'S3 Object Durability', value: '11 Nines (99.999999999%)', note: 'Reed-Solomon erasure coding across multiple facilities' },
      { label: 'Max Cassandra Partition Size', value: '< 100 MB best practice', note: 'Prevent hotspot compaction and GC stalls' },
    ],
    youtubeLinks: [
      {
        title: 'How To Choose The Right Database?',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/watch?v=kkeFE6iRfMM',
        focus: 'When to choose KV, Document, Wide-Column, Graph',
      },
      {
        title: 'Object Storage in System Design Interviews',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/watch?v=RvaMHMxHjp4',
        focus: 'Presigned uploads & blob metadata separation',
      },
      {
        title: 'Amazon S3 (Object Stores) - In Practice',
        channel: 'Jordan has no life',
        url: 'https://www.youtube.com/watch?v=zplIwqWBhwg',
        focus: 'Durability, partitioning & S3 storage internals',
      },
    ],
    rapidQA: [
      {
        id: 'sd-nosql-q1',
        question: 'Why should images and PDFs live in S3 rather than a PostgreSQL BYTEA column?',
        answer:
          'Binary blobs bloat DB backup sizes, evict hot index pages from RAM buffer pools, and waste precious expensive SSD IOPS; storing metadata + presigned S3 links keeps DBs fast and cheap.',
      },
      {
        id: 'sd-nosql-q2',
        question: 'How do Partition Key and Clustering Key differ in Wide-Column stores like Cassandra?',
        answer:
          'The Partition Key hashes to decide WHICH server node owns the row, while Clustering Keys determine the physical SORT order of rows inside that partition.',
      },
      {
        id: 'sd-nosql-q3',
        question: 'When is a Graph Database genuinely superior to relational SQL?',
        answer:
          'When traversal depth is recursive/variable (3+ hops in social fraud rings or recommendation graphs); relational databases pay massive join penalties at depth 3–5 while Graph DBs chase native pointers.',
      },
      {
        id: 'sd-nosql-q4',
        question: 'How does Multipart Upload improve reliability for 5 GB videos into Object Storage?',
        answer:
          'Splitting into 5–10 MB parallel parts allows retrying only a single dropped chunk on flaky mobile networks instead of restarting the entire 5 GB stream.',
      },
      {
        id: 'sd-nosql-q5',
        question: 'What is Tombstone accumulation in Cassandra and why does it hurt read latency?',
        answer:
          'Because SSTables are immutable, DELETE writes a Tombstone marker; high delete rates force reads to scan thousands of tombstones before finding live records until compaction runs.',
      },
    ],
    practicePrompt: 'Design polyglot storage across user profiles, real-time click streams, friend-of-friend suggestions, and user-uploaded 4K assets.',
  },
];
