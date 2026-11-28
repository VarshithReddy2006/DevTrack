import type { ConceptDefinition } from '../concepts.types.js';
import { getCsDiagramSvg } from '../csDiagrams.js';

const MODULE_ID = 'cs-mod-3';
const MODULE_TITLE = 'Module 3: DBMS & Practical SQL';
const MODULE_ORDER = 3;

export const CS_MODULE_3: ConceptDefinition[] = [
  {
    id: 'cs-dbms-normalization-er',
    domain: 'cs-concepts',
    title: 'ER Modeling, Normalization (1NF–BCNF) vs Denormalization',
    subtitle: 'Eliminating update anomalies via functional dependencies vs read-optimized snapshots',
    level: 'beginner',
    track: 'core-cs',
    subTrack: 'dbms',
    isOptional: false,
    estimatedMinutes: 15,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 1,
    summary:
      'Relational design decomposes functional dependencies cleanly up to 3NF/BCNF to stop insertion, update, and deletion anomalies, then re-introduces targeted denormalization where OLAP aggregations or high-QPS feeds demand zero joins.',
    studyNotes: {
      coreDeepDive: [
        '1NF requires atomic column values with zero nested CSV lists or repeating attribute columns. 2NF eliminates Partial Dependencies (every non-key column depends on the WHOLE composite key, not just half of it).',
        '3NF eliminates Transitive Dependencies (`PK -> DeptId -> DeptName` moves `DeptName` into `Departments`). BCNF tightens 3NF so that for every non-trivial dependency `X -> Y`, `X` MUST be a Super Key.',
        'M:N relationships (Users <-> Courses, Orders <-> Products) MUST normalize through a junction table (`enrollments(user_id, course_id, enrolled_at)`) owning a composite PK and foreign-key constraints.',
      ],
      capacityAndScale: [
        'Intentional denormalization (storing cached `reply_count` or `author_name` directly on Post, or pre-joined OLAP Star/Snowflake fact tables) eliminates expensive multi-way runtime JOINs on 10k+ QPS read feeds.',
        'Never denormalize globally before measuring slow `EXPLAIN` joins—redundant columns introduce dual-write drift bugs if update triggers/events lag.',
      ],
      failureModes: [
        'Unnormalized repeating columns or comma-separated foreign keys (`tag_ids = "1,4,9"`) destroy B+Tree index usage, forcing full table scans with slow `LIKE "%4%"` queries.',
        'Cascading `ON DELETE CASCADE` over unindexed foreign keys silently locks entire child tables when deleting one parent row.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-dbms-normalization-er'),
    architectureFlow: [
      'Translate product nouns & relationships (1:1, 1:N, M:N weak entities) into clean ER schema + Candidate Keys.',
      'Decompose tables systematically through 1NF -> 2NF -> 3NF/BCNF guaranteeing lossless-join preservation.',
      'Index all Foreign Key columns explicitly to speed joins and parent delete/update checks.',
      'Selectively denormalize measured hot read aggregates via materialized views, triggers, or transactional counters.',
    ],
    tradeOffs: [
      {
        topic: '3NF / BCNF Normalized OLTP Schema',
        whenToUse: 'Writes, financial ledgers, strict source-of-truth entities requiring zero update anomalies.',
        whenToAvoid: 'Billion-row analytic scans joining 10 wide dimension tables on every dashboard request.',
        alternative: 'Denormalized OLAP Star Schema / Materialized Views',
      },
      {
        topic: 'Controlled Aggregate Denormalization (e.g., cached like_count)',
        whenToUse: 'Read:Write > 100:1 social counters where `SELECT COUNT(*)` hurts P99.',
        whenToAvoid: 'Low-traffic queries easily served by indexed COUNT or small joins.',
        alternative: 'Indexed SQL / Redis write-behind counter',
      },
    ],
    scaleBenchmarks: [
      { label: 'OLTP Target Form', value: '3NF / BCNF', note: 'Sweet spot preventing anomalies without over-joining queries' },
      { label: 'Unindexed FK Delete', value: 'Full Table Scan', note: 'Postgres requires explicit index on child FK columns!' },
    ],
    youtubeLinks: [
      {
        title: '01 - Course Introduction & Relational Model (CMU Databases)',
        channel: 'CMU Database Group (Andy Pavlo)',
        url: 'https://www.youtube.com/watch?v=oeYBdghaIjc',
        focus: 'First-principles foundations of the Relational Model, keys & physical independence',
      },
      {
        title: 'Lec-9: Candidate Key and Primary Key in DBMS',
        channel: 'Gate Smashers',
        url: 'https://www.youtube.com/watch?v=mMxjKFiIKxs',
        focus: 'Identifying Super, Candidate, Primary & Foreign keys cleanly for normalization',
      },
      {
        title: 'Star Schema vs Snowflake Schema Explained',
        channel: 'techTFQ',
        url: 'https://www.youtube.com/watch?v=usIls9VIirs',
        focus: 'When analytics warehouses deliberately trade 3NF normalization for fast Star scans',
      },
    ],
    rapidQA: [
      {
        id: 'cs-dbms-norm-q1',
        question: 'Name the three data anomalies solved cleanly by 3NF normalization.',
        answer:
          'Insertion Anomaly (cannot add a new department without hiring an employee first), Update Anomaly (changing Dept Name requires patching 500 employee rows cleanly), and Deletion Anomaly (firing the last employee erases department metadata).',
      },
      {
        id: 'cs-dbms-norm-q2',
        question: 'How does BCNF differ strictly from 3NF with a concrete example?',
        answer:
          '3NF allows a dependency `X -> A` if `A` is a prime attribute (part of a candidate key). BCNF rejects even that unless `X` itself is a Super Key—solving hidden overlapping multi-column candidate-key anomalies.',
      },
      {
        id: 'cs-dbms-norm-q3',
        question: 'Why does PostgreSQL NOT automatically create an index on Foreign Key columns (unlike Primary Keys)?',
        answer:
          'Primary Keys must enforce `UNIQUE` via an implicit B+Tree; Foreign Keys reference parent PKs (already indexed). However, forgetting an index on the child FK still slows joins and parent `DELETE` checks to sequential scans.',
      },
      {
        id: 'cs-dbms-norm-q4',
        question: 'Contrast Surrogate Keys (UUID/BIGSERIAL) vs Natural Business Keys (Email/SSN) as Primary Keys.',
        answer:
          'Surrogate BIGINT/UUIDv7 keys never change even when a user updates their email, avoid exposing PII in URLs/FKs, and prevent wide random strings inside every secondary B+Tree index.',
      },
      {
        id: 'cs-dbms-norm-q5',
        question: 'When should a team intentionally denormalize an OLTP column back into a parent table?',
        answer:
          'When read-heavy historical immutability demands point-in-time accuracy (e.g., copying `unit_price_at_purchase` onto `order_items` so catalog edits never rewrite past invoices) or eliminating multi-table joins on hot feeds.',
      },
    ],
    practicePrompt: 'Normalize an unnormalized `OrderSheet(order_id, customer_email, customer_city, items_csv, supplier_phone)` table step by step to BCNF.',
  },
  {
    id: 'cs-dbms-acid-isolation',
    domain: 'cs-concepts',
    title: 'ACID, MVCC, Snapshot Isolation & Transaction Anomalies',
    subtitle: 'Read Committed vs Snapshot vs Serializable, dirty reads, phantoms & write skew',
    level: 'intermediate',
    track: 'core-cs',
    subTrack: 'dbms',
    isOptional: false,
    estimatedMinutes: 19,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 2,
    summary:
      'MVCC stores multi-version tuple chains so readers inspect immutable point-in-time snapshots without blocking concurrent writers—balancing consistency anomalies across Read Committed, Repeatable Read / Snapshot, and Serializable SSI.',
    studyNotes: {
      coreDeepDive: [
        'ACID splits cleanly: Atomicity (all-or-nothing via Undo/WAL rollback), Consistency (schema constraints/foreign keys + app invariants), Isolation (concurrent transaction interleaving rules), Durability (WAL `fsync()` before commit ACK).',
        'MVCC tags row tuples with `(xmin, xmax)` transaction IDs; under Snapshot Isolation (PostgreSQL Repeatable Read), every statement reads only rows committed BEFORE its snapshot start timestamp—readers never block writers, and writers never block readers.',
        'Classic anomalies: Dirty Read (uncommitted read), Non-Repeatable Read (same row read twice changes), Phantom Read (range count changes mid-tx), and Write Skew (two doctors both read `on_call >= 2`, concurrently mark themselves off-call, breaking invariant with zero shared write key conflict!).',
      ],
      capacityAndScale: [
        'Postgres MVCC updates leave dead tuples behind that `VACUUM` cleans asynchronously; MySQL InnoDB stores old versions in an Undo Rollback Segment keeping clustered table pages in-place.',
        'Serializable Snapshot Isolation (SSI) tracks rw-antidependency cycles instead of heavy 2PL range locks, aborting rare conflicting cycles with SQLSTATE `40001` retry.',
      ],
      failureModes: [
        'Assuming default `READ COMMITTED` protects balance checks (`if bal >= 100 then update bal`) leads to classic double-spend lost-update bugs under concurrent clicks unless using `SELECT ... FOR UPDATE` or atomic SQL `UPDATE accounts SET bal = bal - 100 WHERE bal >= 100`.',
        'Snapshot Isolation passes phantom checks on Postgres YET silently suffers Write Skew anomalies unless escalated to `SERIALIZABLE` or explicit row/parent locking.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-dbms-acid-isolation'),
    architectureFlow: [
      'Transaction begins and obtains monotonic `txid` + visibility snapshot (`Read Committed` per-statement vs `Repeatable Read` per-tx).',
      'Writes append uncommitted versions + WAL redo records while guarding written tuples via exclusive row locks.',
      'Concurrent readers traverse MVCC version chain (`xmin`/`xmax`) seeing consistent committed snapshot with zero read locks.',
      'On Commit, DB flushes WAL record to disk via `fsync()` before returning ACK; on Serialization failure `40001`, app retries safely.',
    ],
    tradeOffs: [
      {
        topic: 'Read Committed + Targeted `SELECT FOR UPDATE` / Atomic Update',
        whenToUse: 'High-throughput web OLTP reserving strict locks only on disputed balance/inventory updates.',
        whenToAvoid: 'Multi-query analytical reports needing consistent snapshot across tables.',
        alternative: 'Repeatable Read (Snapshot Isolation)',
      },
      {
        topic: 'Serializable (SSI) + Idempotent Retry Loop',
        whenToUse: 'Complex multi-row invariants susceptible to Write Skew (on-call scheduling, multi-table ledger caps).',
        whenToAvoid: 'Noisy high-contention hotspots lacking exponential retry handling.',
        alternative: 'Explicit parent/range lock (`SELECT ... FOR UPDATE`)',
      },
    ],
    scaleBenchmarks: [
      { label: 'MVCC Read Contention', value: '0 Read Locks', note: 'Analytic queries never freeze OLTP row writers' },
      { label: 'Postgres Default Level', value: 'Read Committed', note: 'InnoDB default is Repeatable Read (with gap locks)' },
    ],
    youtubeLinks: [
      {
        title: 'Relational Database ACID Transactions (Explained by Example)',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=pomxJOFVcQs',
        focus: 'Dirty reads, non-repeatable reads, phantoms & isolation levels demoed on Postgres',
      },
      {
        title: 'Snapshot Isolation | Systems Design 0 to 1',
        channel: 'Jordan Has No Life',
        url: 'https://www.youtube.com/watch?v=Tgpa9TrxsfU',
        focus: 'How MVCC visibility timelines eliminate read-write lock stalls',
      },
      {
        title: 'Write Skew and Phantom Writes',
        channel: 'Jordan Has No Life',
        url: 'https://www.youtube.com/watch?v=eym48yrObhY',
        focus: 'Exact concurrency trace of Write Skew & why Snapshot Isolation alone misses it',
      },
    ],
    rapidQA: [
      {
        id: 'cs-dbms-acid-q1',
        question: 'Explain Write Skew with a real production example and list 2 ways to fix it.',
        answer:
          'Rule: at least 1 doctor must remain on-call. T1 & T2 both read `count=2` under Snapshot Isolation and update DIFFERENT rows (`doc1=false`, `doc2=false`), leaving 0 doctors! Fix with `SERIALIZABLE` isolation or locking a shared parent `shift` row (`FOR UPDATE`).',
      },
      {
        id: 'cs-dbms-acid-q2',
        question: 'How does MVCC prevent readers from blocking writers while maintaining Snapshot Isolation?',
        answer:
          'Each UPDATE inserts a new version tagged with creating `txid` (`xmin`) rather than overwriting in-place. Readers filter row versions strictly `<=` their snapshot horizon without taking shared read locks.',
      },
      {
        id: 'cs-dbms-acid-q3',
        question: 'Why can two concurrent `balance = balance - 100` check-then-act queries still lose updates under Read Committed?',
        answer:
          'If app code runs `SELECT bal` -> check in app RAM -> `UPDATE SET bal = oldBal - 100`, both read 500 and write 400. Either use `SELECT ... FOR UPDATE`, atomic SQL `SET bal = bal - 100 WHERE bal >= 100`, or Optimistic `WHERE version = v`.',
      },
      {
        id: 'cs-dbms-acid-q4',
        question: 'What is the difference between Pessimistic Locking (`FOR UPDATE`) vs Optimistic Concurrency Control (`version = v`)?',
        answer:
          'Pessimistic locks rows early to avoid wasted work under high contention; Optimistic avoids holding DB locks across reads and verifies `WHERE version = expected` on commit (ideal for low conflict rates).',
      },
      {
        id: 'cs-dbms-acid-q5',
        question: 'How does PostgreSQL Repeatable Read differ slightly from MySQL InnoDB Repeatable Read?',
        answer:
          'Postgres implements true Snapshot Isolation (no Phantoms, possible Write Skew); InnoDB prevents phantoms on locking reads using Gap/Next-Key locks yet still exhibits edge anomalies with consistent non-locking snapshot reads.',
      },
    ],
    practicePrompt: 'Write both a Pessimistic (`FOR UPDATE`) and Optimistic (`version`) SQL inventory-decrement flow safely.',
  },
  {
    id: 'cs-dbms-btree-lsm',
    domain: 'cs-concepts',
    title: 'B+Tree vs LSM-Tree Storage Engines & Write-Ahead Logging (WAL)',
    subtitle: 'Page-oriented read optimization vs append-only write throughput & crash recovery',
    level: 'intermediate',
    track: 'core-cs',
    subTrack: 'dbms',
    isOptional: false,
    estimatedMinutes: 18,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 3,
    summary:
      'Storage engines pick a fundamental physical trade-off: B+Trees mutate fixed 4K/16K disk pages in place for fast point & range reads, while LSM-Trees absorb massive write bursts via sequential MemTable + SSTable compaction plus Bloom Filters.',
    studyNotes: {
      coreDeepDive: [
        'B+Trees store ONLY routing separator keys inside high-fanout internal branch nodes (~500 children/page -> 100M keys in 3-4 hops!) while keeping all record payloads/pointers inside sorted doubly-linked leaf pages for rapid range scans (`BETWEEN`).',
        'LSM-Trees append mutations directly into an in-memory sorted skip-list/RB-tree (`MemTable`) + sequential WAL, flushing immutable sorted `SSTables` (L0 -> L1 -> L2) cleanly in background compaction threads.',
        'Both B+Trees and LSM-Trees rely on append-only Write-Ahead Logging (WAL): dirty memory pages flush lazily later, while WAL `fsync()` guarantees crash redo & undo durability immediately.',
      ],
      capacityAndScale: [
        'Per-SSTable Bloom Filters reject absent keys in O(k) RAM bits without touching disk—cutting unnecessary read amplification from 10 files to ~1 disk I/O.',
        'LSM compaction can cause sudden Write/I/O Spikes (`compaction storms`) hurting P99 reads unless write-throttled cleanly.',
      ],
      failureModes: [
        'Using random UUIDv4 keys as InnoDB Clustered Primary Keys splits B+Tree leaf pages randomly (50% page fill, heavy dirty page write amplification); sequential INT/ULID/UUIDv7 keeps hot inserts cleanly appended to the rightmost leaf.',
        'Disabling `fsync` (`synchronous_commit=off` / `fsync=no`) loses last ~100ms-1s of acknowledged commits cleanly upon sudden kernel panic or power cut.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-dbms-btree-lsm'),
    architectureFlow: [
      'B+Tree path: Append change to WAL -> Latch leaf page in RAM Buffer Pool -> Update/split page -> Checkpoint dirty pages asynchronously.',
      'LSM path: Append WAL -> Insert sorted into RAM MemTable -> Immutable flush as sorted L0 SSTable -> Read merges MemTable + SSTables guarded by Bloom Filters.',
      'Background compaction merges overlapping SSTables in L1..Ln, discarding tombstones & overwritten versions.',
    ],
    tradeOffs: [
      {
        topic: 'B+Tree Engine (PostgreSQL, MySQL InnoDB)',
        whenToUse: 'Read-heavy OLTP workloads, predictable low tail latency, complex range/secondary indexes.',
        whenToAvoid: 'Sustained extreme write-heavy ingestion pipelines (100k+ random writes/s per node).',
        alternative: 'LSM-Tree Engine (RocksDB, Cassandra, Pebble)',
      },
      {
        topic: 'Size-Tiered vs Leveled LSM Compaction',
        whenToUse: 'Size-Tiered optimizes raw write throughput; Leveled (RocksDB default) caps space amplification (~10% overhead) & speeds point reads.',
        whenToAvoid: 'Unbounded Size-Tiered under tight SSD disk capacity (needs 50% temp headroom).',
        alternative: 'FIFO compaction for strict time-TTL logs',
      },
    ],
    scaleBenchmarks: [
      { label: 'B+Tree Height (100M rows)', value: '3 - 4 levels', note: 'Top 2-3 branch levels fit completely inside Buffer Pool RAM' },
      { label: 'Write Amplification', value: 'LSM < B+Tree', note: 'LSM writes sequential segments; B+Tree rewrites entire 16KB dirty pages' },
    ],
    youtubeLinks: [
      {
        title: 'B-Tree vs B+Tree in Production Database Systems',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=a1Z40OC553Y',
        focus: 'Why production databases pick B+Trees over B-Trees for fanout & range scan locality',
      },
      {
        title: 'LSM Tree + SSTable Database Indexes',
        channel: 'Jordan Has No Life',
        url: 'https://www.youtube.com/watch?v=ciGAVER_erw',
        focus: 'MemTable flushes, Bloom filters, tombstones & Size-Tiered vs Leveled compaction',
      },
      {
        title: 'Database Engines Crash Course (InnoDB, LevelDB, RocksDB)',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=K9Qd3UMHUQ4',
        focus: 'Production engine comparison covering WAL, MVCC, page splits & write amplification',
      },
    ],
    rapidQA: [
      {
        id: 'cs-dbms-eng-q1',
        question: 'Give TWO concrete reasons production RDBMSs use B+Trees instead of classic B-Trees.',
        answer:
          '1) B+Trees exclude row payloads from internal nodes, squeezing higher branching fanout per 16KB page (shorter tree height & better RAM caching). 2) All leaf nodes connect via doubly-linked pointers, enabling sequential range scans without root-to-leaf backtracking.',
      },
      {
        id: 'cs-dbms-eng-q2',
        question: 'How does an LSM-Tree delete a key cleanly when SSTables are immutable?',
        answer:
          'Deletes append a special `Tombstone` marker into the MemTable/WAL; reads short-circuit upon hitting the newer tombstone, and background compaction physically drops both the key and older values once reaching the bottom level.',
      },
      {
        id: 'cs-dbms-eng-q3',
        question: 'Why can UUIDv4 Primary Keys crush InnoDB write performance compared to UUIDv7 or AUTO_INCREMENT?',
        answer:
          'InnoDB stores full rows inside a Clustered B+Tree ordered by PK. Random UUIDv4 inserts scatter across cold leaf pages everywhere, causing heavy buffer-pool thrashing, page splits at 50% fill, and high disk write amplification.',
      },
      {
        id: 'cs-dbms-eng-q4',
        question: 'How does a Bloom Filter accelerate reads in an LSM storage engine?',
        answer:
          'Each SSTable keeps a compact bit-array Bloom Filter in RAM: if it says "definitely not present" (zero false negatives), the read skips opening/seeking that SSTable on disk completely.',
      },
      {
        id: 'cs-dbms-eng-q5',
        question: 'If MemTables/Buffer Pools live in volatile RAM, why don’t commits vanish if power drops 1ms after COMMIT?',
        answer:
          'Before acknowledging COMMIT, the engine appends and `fsync`s the logical change record sequentially to the on-disk Write-Ahead Log (WAL), enabling deterministic redo recovery upon reboot.',
      },
    ],
    practicePrompt: 'Contrast Clustered Index (InnoDB PK) vs Heap Table + Secondary Index (PostgreSQL TID) on both a PK lookup and a secondary index lookup.',
  },
  {
    id: 'cs-dbms-query-plans-indexing',
    domain: 'cs-concepts',
    title: 'Query Optimization, Execution Plans & Composite Indexing',
    subtitle: 'EXPLAIN ANALYZE diagnostics, leftmost prefix rule, covering & partial indexes',
    level: 'intermediate',
    track: 'core-cs',
    subTrack: 'dbms',
    isOptional: false,
    estimatedMinutes: 18,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 4,
    summary:
      'Knowing how cost-based optimizers select Sequential Scans vs Index-Only Scans transforms 4-second SQL timeouts into sub-2ms queries using composite key ordering (`Equality -> Sort -> Range`), covering `INCLUDE` columns, and sargable predicates.',
    studyNotes: {
      coreDeepDive: [
        'Composite Index Rule (ESR): put Equality columns first (`tenant_id = ?`), then Sort columns (`ORDER BY created_at DESC`), or Range columns (`created_at >= ?`). A composite index `(a, b, c)` accelerates `(a)`, `(a,b)`, and `(a,b,c)`—never standalone `(b)` or `(c)`!',
        'Covering Index (`CREATE INDEX ... ON orders(user_id) INCLUDE (total, status)`): satisfies the entire `SELECT` projection straight from B+Tree leaf pages (`Index Only Scan`) with zero random heap page lookups.',
        'Partial Indexes (`WHERE status = "OPEN"`) shrink index size 10x-100x so hot queues stay entirely pinned inside RAM Buffer Pool.',
      ],
      capacityAndScale: [
        'Reading `EXPLAIN (ANALYZE, BUFFERS)`: check `actual rows` vs `estimated rows` (stale `ANALYZE` statistics cause nested-loop blowups), `Seq Scan` with huge `Filter` row drops, and `Sort Method: external merge Disk` (`work_mem` spill).',
        'Keyset (Cursor) pagination (`WHERE (created_at, id) < (?, ?) ORDER BY created_at DESC, id DESC LIMIT 20`) stays O(log N) forever, whereas `OFFSET 100000` scans & discards 100k rows.',
      ],
      failureModes: [
        'Non-sargable predicates (`WHERE YEAR(created_at) = 2026`, `LOWER(email) = ...`, `id + 1 = 5`, or leading wildcard `LIKE "%abc"`) disable standard B+Tree index usage silently unless indexed via expression/trigram index.',
        'Over-indexing every single column cripples `INSERT`/`UPDATE`/`DELETE` speed because every mutation must update 8-12 separate B+Tree structures cleanly.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-dbms-query-plans-indexing'),
    architectureFlow: [
      'Optimizer inspects column cardinality histograms (`pg_stats`) to estimate selectivity of `WHERE` predicates.',
      'High selectivity (<5-10% rows) chooses `Index Scan` / `Bitmap Heap Scan` / `Index-Only Scan`; low selectivity picks fast sequential read.',
      'Join planner selects Nested Loop (small outer + indexed inner), Hash Join (large unsorted), or Merge Join (pre-sorted streams).',
      '`EXPLAIN (ANALYZE, BUFFERS)` exposes actual execution time, buffer hits/reads, and unexpected disk spills.',
    ],
    tradeOffs: [
      {
        topic: 'Covering Index (`INCLUDE`) vs Narrow Index',
        whenToUse: 'High-QPS dashboards reading 2-3 specific fields (`status`, `total`) avoiding random heap I/O.',
        whenToAvoid: 'Write-heavy tables where updated non-key `INCLUDE` columns block HOT (Heap-Only Tuple) updates.',
        alternative: 'Narrow composite index + fast Buffer Pool hit',
      },
      {
        topic: 'Keyset Cursor Pagination vs `OFFSET / LIMIT`',
        whenToUse: 'Infinite feeds, API pagination, export jobs skipping deep pages cleanly.',
        whenToAvoid: 'Direct arbitrary jump-to-page-47 UI controls on small tables.',
        alternative: 'Subquery deferred join (`JOIN` after fetching IDs)',
      },
    ],
    scaleBenchmarks: [
      { label: 'Index-Only Scan vs Heap', value: '0 Heap I/O', note: 'Visibility map all-visible flag eliminates random table page fetches' },
      { label: 'Cardinality Threshold', value: '~5-15% rows', note: 'Returning >20% table causes optimizer to prefer Seq Scan' },
    ],
    youtubeLinks: [
      {
        title: 'Database Indexing Explained (with PostgreSQL)',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=-qNSXK7s7_w',
        focus: 'Composite keys, Heap fetches, Bitmap Scans & Index-Only Scans live in psql',
      },
      {
        title: 'Postgres Explain Explained - Optimal Query Plans',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=P7EUFtjeAmI',
        focus: 'Reading cost estimates, Seq/Index scans, Hash Joins & buffer metrics',
      },
      {
        title: '14 - Query Planning & Optimization I (CMU Databases)',
        channel: 'CMU Database Group (Andy Pavlo)',
        url: 'https://www.youtube.com/watch?v=28hSVkOs6x8',
        focus: 'How cost-based planners reorder joins and pick physical operators cleanly',
      },
    ],
    rapidQA: [
      {
        id: 'cs-dbms-idx-q1',
        question: 'If you have a composite B+Tree index on `(user_id, status, created_at)`, which queries CANNOT use it efficiently?',
        answer:
          '`WHERE status = "PAID"` or `WHERE created_at > ...` cannot efficiently traverse the root without leading `user_id` (Leftmost Prefix rule). Note ranges on earlier columns (e.g., `user_id > 5 AND status = "PAID"`) also stop index equality matching after `user_id`.',
      },
      {
        id: 'cs-dbms-idx-q2',
        question: 'Why does adding `EXPLAIN` show an `Index Scan` switching suddenly to a `Seq Scan` when removing `LIMIT 10`?',
        answer:
          'When fetching a large fraction of rows (>10-20%), random 4KB/8KB heap page jumps per row cost far more disk seeks than reading sequential blocks linearly with OS prefetch.',
      },
      {
        id: 'cs-dbms-idx-q3',
        question: 'Why does `WHERE DATE(created_at) = "2026-10-01"` skip a B+Tree index on `created_at` and how do you fix it?',
        answer:
          'Wrapping the indexed column inside a scalar function breaks SARGability (optimizer cannot map sorted bounds). Rewrite as `WHERE created_at >= "2026-10-01" AND created_at < "2026-10-02"`.',
      },
      {
        id: 'cs-dbms-idx-q4',
        question: 'What causes a Slow `SELECT *` vs `SELECT id, total` on a covered query?',
        answer:
          '`SELECT *` requests unindexed columns forcing random heap table lookups for every matched row, whereas selecting strictly indexed/included columns unlocks fast `Index Only Scan`.',
      },
      {
        id: 'cs-dbms-idx-q5',
        question: 'When should you create a Partial Index instead of a full-table index?',
        answer:
          'When queries filter an overwhelmingly common rare subset—for instance `CREATE INDEX idx_pending ON jobs(run_at) WHERE status = "PENDING"` ignores millions of completed rows.',
      },
    ],
    practicePrompt: 'Design the optimal composite/covering index for `SELECT total, status FROM orders WHERE merchant_id = ? AND status = "PAID" ORDER BY created_at DESC LIMIT 20`.',
  },
  {
    id: 'cs-dbms-sql-joins-subqueries',
    domain: 'cs-concepts',
    title: 'Practical SQL: Joins, GROUP BY vs HAVING & Correlated Subqueries',
    subtitle: 'Logical evaluation order, NULL traps in LEFT JOIN & EXISTS vs IN short-circuiting',
    level: 'beginner',
    track: 'core-cs',
    subTrack: 'dbms',
    isOptional: false,
    estimatedMinutes: 18,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 5,
    summary:
      'Mastering SQL interview problems starts with internalizing SQL logical evaluation order (`FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY`) alongside NULL-safe LEFT JOIN filters and semi-join `EXISTS` performance.',
    studyNotes: {
      coreDeepDive: [
        'SQL evaluates `FROM -> ON -> JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> DISTINCT -> ORDER BY -> LIMIT`. Thus `WHERE` filters raw rows BEFORE grouping (making aggregates illegal inside `WHERE`), while `HAVING` filters whole buckets AFTER grouping.',
        'LEFT JOIN NULL Trap: putting `WHERE orders.status = "PAID"` converts a `LEFT JOIN` silently into an `INNER JOIN` by dropping unmatched `orders.status IS NULL` users! Filter right-table conditions inside `ON` instead (`LEFT JOIN orders o ON o.user_id = u.id AND o.status = "PAID"`).',
        'NOT IN vs NOT EXISTS NULL Trap: `SELECT * FROM a WHERE a.id NOT IN (SELECT b.a_id FROM b)` returns ZERO rows if even ONE NULL exists inside `b.a_id` (since `id != NULL` evaluates to `UNKNOWN`)! Always use `NOT EXISTS` or explicit `IS NOT NULL`.',
      ],
      capacityAndScale: [
        'Correlated subqueries (`WHERE EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id)`) short-circuit on the very first matching row and optimizers cleanly decorrelate them into fast Hash Semi-Joins.',
        'Understand physical join execution (`Hash Join` builds an in-memory hash table on the smaller filtered input in `O(M+N)`; `Merge Join` streams two already index-sorted inputs with minimal RAM; `Nested Loop + Index` wins for small `LIMIT` outer slices).',
      ],
      failureModes: [
        'One-to-many inadvertent row fan-out before `SUM()` when joining `users -> orders -> order_items` inflates `orders.total` once per item line—always aggregate at the right grain before joining!',
        'Counting nullable columns via `COUNT(col)` excludes NULLs whereas `COUNT(*)` counts every row in the group (`COALESCE(SUM(amt), 0)` avoids unexpected NULL sums on empty joins).',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-dbms-sql-joins-subqueries'),
    architectureFlow: [
      '1) `FROM / JOIN ... ON`: Combine tables cleanly preserving left outer rows before `WHERE`.',
      '2) `WHERE`: Drop non-matching raw rows early using B+Tree indexes (before grouping memory allocates).',
      '3) `GROUP BY` + `HAVING`: Aggregate buckets (e.g., `HAVING COUNT(*) >= 3 AND SUM(total) > 500`).',
      'Example: `SELECT u.id, COALESCE(SUM(o.total), 0) FROM users u LEFT JOIN orders o ON o.user_id = u.id AND o.status = "PAID" GROUP BY u.id HAVING COUNT(o.id) = 0`.',
    ],
    tradeOffs: [
      {
        topic: 'EXISTS / NOT EXISTS vs IN / NOT IN (Subqueries)',
        whenToUse: '`EXISTS` / `NOT EXISTS` almost universally for NULL-safety and semi-join short-circuiting.',
        whenToAvoid: 'Tiny literal static lists (`WHERE status IN ("OPEN", "PENDING")`).',
        alternative: 'LEFT JOIN ... WHERE right.id IS NULL (anti-join)',
      },
      {
        topic: 'Self-Join vs Window `LAG / LEAD`',
        whenToUse: 'Arbitrary unequal pair matching (e.g., manager hierarchy, overlapping date intervals).',
        whenToAvoid: 'Consecutive row comparisons ordered by date/timestamp.',
        alternative: 'Single-pass Window Function `LAG()` / `LEAD()`',
      },
    ],
    scaleBenchmarks: [
      { label: 'Hash Join', value: 'O(M + N)', note: 'Builds hash map on small relation; spills if exceeding work_mem' },
      { label: 'EXISTS Short-Circuit', value: 'Stops at 1st hit', note: 'Never suffers SQL three-valued NULL UNKNOWN trap' },
    ],
    youtubeLinks: [
      {
        title: '11 - Join Algorithms (CMU Databases / Andy Pavlo)',
        channel: 'CMU Database Group (Andy Pavlo)',
        url: 'https://www.youtube.com/watch?v=nUwT7PEQ49o',
        focus: 'Nested Loop, Sort-Merge & Hash Join internals cleanly explained',
      },
      {
        title: 'Lec-69: Group By Clause & SQL Queries',
        channel: 'Gate Smashers',
        url: 'https://www.youtube.com/watch?v=apNmMWgFFRg',
        focus: 'Exact SQL grouping buckets & common aggregate misconceptions',
      },
      {
        title: 'Lec-71: HAVING Clause vs WHERE Clause',
        channel: 'Gate Smashers',
        url: 'https://www.youtube.com/watch?v=iPEmGpI3OGU',
        focus: 'Why HAVING operates post-grouping while WHERE prunes raw tuples upfront',
      },
      {
        title: 'Lec-75: EXISTS and NOT EXISTS Correlated Subqueries',
        channel: 'Gate Smashers',
        url: 'https://www.youtube.com/watch?v=wA9GJZcB618',
        focus: 'Tracing row-by-row correlation and avoiding NOT IN NULL pitfalls',
      },
    ],
    rapidQA: [
      {
        id: 'cs-dbms-sqlj-q1',
        question: 'Why does placing a right-table filter in `WHERE` break a `LEFT JOIN`, and how do you write it properly?',
        answer:
          '`WHERE` runs AFTER the join produces NULL-padded non-matching rows; testing `WHERE o.status = "PAID"` removes all NULL rows, turning it into an INNER JOIN. Move the condition inside `ON ... AND o.status = "PAID"`.',
      },
      {
        id: 'cs-dbms-sqlj-q2',
        question: 'Why does `WHERE id NOT IN (SELECT mgr_id FROM employees)` fail when any `mgr_id` is NULL?',
        answer:
          '`id NOT IN (1, 2, NULL)` expands to `id != 1 AND id != 2 AND id != NULL`; since `!= NULL` evaluates to `UNKNOWN`, the whole conjunction evaluates to `UNKNOWN/FALSE`, yielding 0 rows! Use `NOT EXISTS` instead.',
      },
      {
        id: 'cs-dbms-sqlj-q3',
        question: 'When can you NOT filter rows in `HAVING` instead of `WHERE` even if the column is in `GROUP BY`?',
        answer:
          '`WHERE` prunes rows BEFORE creating hash/sort groups and can hit B+Tree indexes directly, cutting memory/CPU dramatically; `HAVING` should only filter post-aggregate conditions like `COUNT(*) > 5`.',
      },
      {
        id: 'cs-dbms-sqlj-q4',
        question: 'Write a clean SQL query to find Customers who have NEVER placed any order using an Anti-Join and `NOT EXISTS`.',
        answer:
          'Anti-join: `SELECT c.id FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL;`. Semi-anti: `SELECT c.id FROM customers c WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);`.',
      },
      {
        id: 'cs-dbms-sqlj-q5',
        question: 'Compare `COUNT(*)`, `COUNT(1)`, and `COUNT(email)` on a table with NULL emails.',
        answer:
          '`COUNT(*)` and `COUNT(1)` count every matching row identically (optimized cleanly by SQL engines); `COUNT(email)` ignores rows where `email IS NULL`.',
      },
    ],
    practicePrompt: 'Write an aggregate query returning each Department and total spend ONLY for active employees (`status="ACTIVE"`), keeping departments with zero active spend using `LEFT JOIN` + `COALESCE`.',
  },
  {
    id: 'cs-dbms-sql-window-cte',
    domain: 'cs-concepts',
    title: 'SQL Interview Patterns: CTEs, Window Functions & Top-N Per Group',
    subtitle: 'WITH pipelines, ROW_NUMBER vs RANK vs DENSE_RANK, LAG/LEAD & running totals',
    level: 'advanced',
    track: 'core-cs',
    subTrack: 'dbms',
    isOptional: false,
    estimatedMinutes: 20,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 6,
    summary:
      'Common Table Expressions (CTEs) organize multi-step transformations cleanly without nested subqueries, while analytical Window Functions compute per-group rankings, rolling averages, and prior-row deltas while preserving every row.',
    studyNotes: {
      coreDeepDive: [
        'Unlike `GROUP BY` which collapses rows into one summary row per bucket, Window Functions (`OVER (PARTITION BY dept ORDER BY salary DESC)`) keep every input row intact while appending window values cleanly.',
        'Tie-Breaking trio on `[100, 100, 90]`: `ROW_NUMBER()` outputs `[1, 2, 3]` (strict unique pick); `RANK()` outputs `[1, 1, 3]` (leaves gap); `DENSE_RANK()` outputs `[1, 1, 2]` (used for "Find Nth Highest Salary"!).',
        'Top-N Per Group pattern (`WITH ranked AS (SELECT *, ROW_NUMBER() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rn FROM emp) SELECT * FROM ranked WHERE rn <= 3;`) solves 70% of medium/hard LeetCode/StrataScratch SQL interviews cleanly in 1 sorted pass.',
      ],
      capacityAndScale: [
        'Careful with default window frames when using `ORDER BY` inside `SUM(rev) OVER (ORDER BY day)`! SQL defaults the frame to `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` (running cumulative sum, merging peer ties!), whereas `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW` builds an exact 7-row rolling moving average.',
        'Modern Postgres 12+ inlines non-recursive CTEs automatically into outer query plans (`MATERIALIZED` keyword forces caching only when reused multiple times).',
      ],
      failureModes: [
        'Attempting to filter window columns directly in `WHERE` (`WHERE ROW_NUMBER() OVER (...) <= 3`) fails SQL syntax because windows compute AFTER `WHERE` and `HAVING`—always wrap inside a CTE or subquery first.',
        'Forgetting a deterministic tiebreaker inside `ORDER BY` (e.g., `ORDER BY salary DESC, id ASC`) causes flaky non-deterministic paging between runs.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-dbms-sql-window-cte'),
    architectureFlow: [
      'Step 1 (CTE): `WITH daily AS (SELECT user_id, day, SUM(amt) AS rev FROM txns GROUP BY 1, 2)` aggregates raw ledger.',
      'Step 2 (Window Partition & Sort): Partition rows by `dept_id`, sort by `salary DESC, id ASC` without collapsing rows.',
      'Step 3 (Compute Metric): `DENSE_RANK() OVER w` (Nth highest), `LAG(rev, 1) OVER w` (day-over-day delta), or `SUM(rev) OVER (... ROWS 6 PRECEDING)`.',
      'Step 4 (Filter): Outer query selects `WHERE rnk <= N` cleanly.',
    ],
    tradeOffs: [
      {
        topic: 'CTE + Window Functions vs Correlated Subqueries',
        whenToUse: 'Top-N per group, MoM growth (`LAG`), running balances, consecutive-day streaks ("Gaps and Islands": `day - ROW_NUMBER()`).',
        whenToAvoid: 'Tiny existence boolean checks where `EXISTS` short-circuits immediately.',
        alternative: 'LATERAL JOIN `LIMIT N` when an optimal composite B+Tree `(dept_id, salary DESC)` exists!',
      },
      {
        topic: 'Recursive CTE (`WITH RECURSIVE`) vs Application BFS',
        whenToUse: 'Bounded org trees, comment threads, category breadcrumbs inside Postgres cleanly in 1 round-trip.',
        whenToAvoid: 'Deep cyclic dense social graphs lacking cycle guards (`CYCLE` / depth limit).',
        alternative: 'Materialized Path / Closure Table',
      },
    ],
    scaleBenchmarks: [
      { label: 'Window Sort Pass', value: 'O(N log N)', note: 'Single partition+sort scan beats O(N^2) correlated count queries' },
      { label: 'LATERAL + Composite Idx', value: 'O(K * log N)', note: 'For K small groups on huge tables, LATERAL index lookup beats full sort' },
    ],
    youtubeLinks: [
      {
        title: '02 - Advanced SQL (CTEs & Window Functions, CMU)',
        channel: 'CMU Database Group (Andy Pavlo)',
        url: 'https://www.youtube.com/watch?v=6VCHuLqfmV8',
        focus: 'Rigorous semantics of CTEs, Window partitions, frames & recursive SQL',
      },
      {
        title: 'SQL Interview? Start Here (Real Problem Patterns)',
        channel: 'techTFQ',
        url: 'https://www.youtube.com/watch?v=xz9pv7nNwiQ',
        focus: 'Writing clean modular CTE + Window SQL solutions under interview pressure',
      },
      {
        title: '7 SQL Tricks Most People Never Learn',
        channel: 'techTFQ',
        url: 'https://www.youtube.com/watch?v=KbX7mCzLZkA',
        focus: 'Cumulative sums, LAG/LEAD comparisons & clean edge-case SQL patterns',
      },
      {
        title: 'Lec-68: 2nd Highest Salary | Nested Queries in SQL',
        channel: 'Gate Smashers',
        url: 'https://www.youtube.com/watch?v=9lLpe_detTY',
        focus: 'Classic Nth highest salary approaches & comparison with DENSE_RANK()',
      },
    ],
    rapidQA: [
      {
        id: 'cs-dbms-win-q1',
        question: 'Show how ROW_NUMBER(), RANK(), and DENSE_RANK() behave on salaries [100, 100, 90] and which picks Top-2 distinct salaries.',
        answer:
          '`ROW_NUMBER`: 1, 2, 3. `RANK`: 1, 1, 3. `DENSE_RANK`: 1, 1, 2. Use `DENSE_RANK() <= 2` when "2nd highest salary" means including ties at 90; use `ROW_NUMBER() = 1` when picking exactly one winner per group.',
      },
      {
        id: 'cs-dbms-win-q2',
        question: 'Why does `WHERE DENSE_RANK() OVER (...) = 2` raise a SQL syntax error?',
        answer:
          'Logical SQL evaluation computes Window Functions inside the `SELECT` step AFTER `WHERE` and `HAVING`. Wrap the window calculation in a CTE (`WITH cte AS (...)`) and filter in the outer `WHERE` (or use `QUALIFY` in Snowflake/DuckDB/BigQuery).',
      },
      {
        id: 'cs-dbms-win-q3',
        question: 'Explain the "Gaps and Islands" trick for finding 3+ consecutive active login days.',
        answer:
          'Deduplicate `(user_id, login_date)` first, subtract `ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY login_date)` days from `login_date`—all consecutive dates collapse onto the exact same constant `island_anchor_date`, which you then `GROUP BY user_id, island_anchor_date HAVING COUNT(*) >= 3`.',
      },
      {
        id: 'cs-dbms-win-q4',
        question: 'How does `RANGE BETWEEN` differ from `ROWS BETWEEN` in a Window rolling average?',
        answer:
          '`ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` counts strictly 3 physical rows regardless of duplicate timestamps, while `RANGE` groups all peer rows sharing the exact same `ORDER BY` sort value (causing sudden jumps when dates repeat).',
      },
      {
        id: 'cs-dbms-win-q5',
        question: 'Write a query using `LAG()` to compute Day-over-Day percentage revenue change per product.',
        answer:
          '`WITH d AS (SELECT prod_id, dt, SUM(rev) r FROM sales GROUP BY 1,2) SELECT prod_id, dt, r, ROUND(100.0 * (r - LAG(r) OVER (PARTITION BY prod_id ORDER BY dt)) / NULLIF(LAG(r) OVER (PARTITION BY prod_id ORDER BY dt), 0), 2) AS pct_chg FROM d;`',
      },
    ],
    practicePrompt: 'Solve "Top 3 Earners per Department (including ties)" using a CTE + DENSE_RANK(), handling departments with fewer than 3 employees gracefully.',
  },
];
