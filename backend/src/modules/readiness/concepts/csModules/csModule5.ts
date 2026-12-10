import type { ConceptDefinition } from '../concepts.types.js';
import { getCsDiagramSvg } from '../csDiagrams.js';

const MODULE_ID = 'cs-mod-5';
const MODULE_TITLE = 'Module 5: Distributed Systems (Optional · Bonus Track)';
const MODULE_ORDER = 5;

export const CS_MODULE_5: ConceptDefinition[] = [
  {
    id: 'cs-ds-cap-pacelc',
    domain: 'cs-concepts',
    title: 'CAP Theorem, PACELC & Consistency Models',
    subtitle: 'Partition CP vs AP trade-offs & latency-vs-consistency guarantees when healthy',
    level: 'intermediate',
    track: 'distributed-systems',
    subTrack: 'distributed-systems',
    isOptional: true,
    estimatedMinutes: 17,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 1,
    summary:
      'Because network partitions inevitably drop or delay cross-node messages, distributed data stores must choose between rejecting writes cleanly (CP) or accepting potential divergence (AP)—while PACELC exposes the ongoing latency-vs-consistency price even during normal operation.',
    studyNotes: {
      coreDeepDive: [
        'Eric Brewer’s CAP Theorem applies ONLY when a network Partition (`P`) splits nodes cleanly: a system either preserves Linearizability (`CP`: minority side rejects requests, e.g., etcd, ZooKeeper, Spanner) or preserves Availability (`AP`: isolated nodes keep serving potentially stale reads/writes, e.g., Cassandra, DNS).',
        'Abadi’s PACELC completes the story: IF Partition -> choose `A` or `C`; ELSE when network is completely healthy -> choose lower Latency (`EL`, serving local cache/leaderless node immediately) vs stricter Consistency (`EC`, waiting for synchronous cross-AZ quorum RTT!).',
        'Consistency hierarchy (strong -> weak): Linearizability (real-time global single-copy order) > Sequential Consistency (total global order respecting per-process sequence) > Causal Consistency > Eventual Consistency.',
      ],
      capacityAndScale: [
        'Read-Your-Own-Writes & Monotonic Reads satisfy user-facing UX expectations without paying global Linearizability RTTs across continents (simply route user sticky reads to Primary for ~5s post-write or compare monotonic replica commit LSN!).',
        'Per-request tunability (`DynamoDB Strong vs Eventually Consistent Read`) lets checkout flows opt into `CP` while homepage previews run blazing `EL` local reads.',
      ],
      failureModes: [
        'Treating Eventual Consistency naively in financial balances or unique username claims permits silent double-spending or duplicate identity registration under concurrent partitions.',
        'Claiming a cluster is "CA (no Partition needed)" is unrealistic across any distributed network where switches, cables, or GC pauses mimic partitions cleanly.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-ds-cap-pacelc'),
    architectureFlow: [
      'Split cluster operation explicitly into Partitioned (`P`) vs Healthy (`E`) regimes before choosing storage primitives.',
      'For invariants (inventory locks, leader election, balances): pick `CP / PC-EC` backed by Raft/Paxos quorums.',
      'For high-throughput feeds, metrics & caches: pick `AP / PA-EL` keeping latency sub-10ms with asynchronous reconciliation.',
      'Bridge UX gaps cleanly using Read-Your-Writes routing (sticky primary reads for recent writer) without global locking.',
    ],
    tradeOffs: [
      {
        topic: 'CP / Linearizable Store (etcd, Spanner, CockroachDB)',
        whenToUse: 'Consensus locks, money transfers, schema metadata requiring strict single truth.',
        whenToAvoid: 'Multi-region social activity counters or offline-capable mobile note sync.',
        alternative: 'PA/EL Eventual Store + CRDTs / Conflict resolution',
      },
      {
        topic: 'AP / Eventual + Causal Reads (Dynamo, Cassandra)',
        whenToUse: 'Ultra-high write availability across disconnected availability zones.',
        whenToAvoid: 'Unconditional uniqueness or non-negative debit checks.',
        alternative: 'Paxos Lightweight Transactions (`IF NOT EXISTS`) per hot row',
      },
    ],
    scaleBenchmarks: [
      { label: 'Cross-AZ Sync Quorum', value: '+1 - 3 ms RTT', note: 'Fast local cloud zone consensus cost under healthy PC/EC' },
      { label: 'Cross-Continent EC Quorum', value: '+80 - 150 ms', note: 'Speed-of-light latency floor motivating PA/EL edge reads' },
    ],
    youtubeLinks: [
      {
        title: 'Distributed Systems 1.1: Introduction',
        channel: 'Martin Kleppmann',
        url: 'https://www.youtube.com/watch?v=UEAMfLPZZhE',
        focus: 'Why distributed state differs fundamentally from single-machine concurrency',
      },
      {
        title: 'CAP Theorem in 2 Minutes',
        channel: 'Engineering Digest',
        url: 'https://www.youtube.com/watch?v=OT2vA0rQUfI',
        focus: 'Crisp intuition of why you cannot have strict Consistency + 100% Availability under partition',
      },
      {
        title: 'What is DATABASE SHARDING?',
        channel: 'Gaurav Sen',
        url: 'https://www.youtube.com/watch?v=5faMjKuB9bc',
        focus: 'How sharding & cross-shard writes interact with CAP consistency guarantees',
      },
    ],
    rapidQA: [
      {
        id: 'cs-ds-cap-q1',
        question: 'Why does the PACELC theorem fix the biggest misconception left by classic CAP?',
        answer:
          'CAP only describes behavior during rare network partitions. PACELC proves latency vs consistency is an EVERYDAY trade-off: even with zero network failures, synchronous replication adds quorum RTT latency compared to returning from a local node immediately.',
      },
      {
        id: 'cs-ds-cap-q2',
        question: 'Distinguish Linearizability vs Sequential Consistency vs Eventual Consistency cleanly.',
        answer:
          'Linearizable means once ANY read observes value `v` at wall-time `t`, ALL subsequent reads globally see `v` (single atomic copy illusion). Sequential orders all ops consistently per-node without real-time clocks. Eventual guarantees replicas merely converge once writes stop.',
      },
      {
        id: 'cs-ds-cap-q3',
        question: 'How do you deliver "Read-Your-Own-Writes" UX on an Eventually Consistent read-replica cluster without slowing all reads globally?',
        answer:
          'Track each user’s last write timestamp/LSN in session metadata (or route reads for the user’s own profile strictly to Primary for ~5s while letting strangers read fast lag-tolerant replicas).',
      },
      {
        id: 'cs-ds-cap-q4',
        question: 'Why does a 5-node ZooKeeper / Raft cluster reject writes if 3 nodes go unreachable?',
        answer:
          'As a CP system requiring majority quorum `(N/2 + 1 = 3)` ACKs to commit, keeping only 2 live nodes leaves no way to prove the isolated 3 nodes aren’t already serving a partition leader.',
      },
      {
        id: 'cs-ds-cap-q5',
        question: 'Why are `GC Stop-The-World` pauses effectively identical to network partitions in distributed systems?',
        answer:
          'If a node pauses for 10 seconds mid-lease, other nodes treat it as dead/partitioned—when it resumes unaware of elapsed wall time, its stale writes can corrupt cluster state unless guarded by fencing tokens.',
      },
    ],
    practicePrompt: 'Classify DynamoDB, PostgreSQL Primary-Standby Async, CockroachDB, and Cassandra using exact PACELC notation (`PA/EL`, `PC/EC`, etc.).',
  },
  {
    id: 'cs-ds-logical-vector-clocks',
    domain: 'cs-concepts',
    title: 'Physical Clock Drift (NTP), Lamport Timestamps & Vector Clocks',
    subtitle: 'Happens-before partial ordering, causality bugs & concurrent sibling detection',
    level: 'advanced',
    track: 'distributed-systems',
    subTrack: 'distributed-systems',
    isOptional: true,
    estimatedMinutes: 19,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 2,
    summary:
      'Independent quartz crystal clocks drift apart and jump backward under NTP sync—making wall timestamps unreliable for causality, so distributed protocols rely on Lamport logical clocks (`happens-before`) and Vector Clocks to detect concurrent conflicts accurately.',
    studyNotes: {
      coreDeepDive: [
        'Physical Wall Clocks (`Date.now()`): NTP jumps forward/backward on step corrections (`last-write-wins` using node timestamps silently deletes real updates on clocks skewed +200ms!). Monotonic Clocks (`CLOCK_MONOTONIC`) safely measure local elapsed durations but never compare across servers.',
        'Lamport Clocks track a single integer `L`: increment locally before events and set `L = max(L, msg.L) + 1` on receive. Property: `If A -> B then L(A) < L(B)`, NOT the converse (`L(A) < L(B)` never proves whether `A` caused `B` or they happened concurrently!).',
        'Vector Clocks store an `N`-element vector `V[node]` per object (`Riak` / Dynamo). Comparing `Va` vs `Vb`: `Va <= Vb` if every slot satisfies `Va[i] <= Vb[i]`; otherwise neither dominates (`concurrency conflict!`), preserving conflicting siblings for client/CRDT merge.',
      ],
      capacityAndScale: [
        'Vector Clocks scale linearly O(Clients/Writers) in metadata size if keyed carelessly by ephemeral client IDs—real systems (Dotted Version Vectors / server-side node IDs + pruning) cap vector growth neatly.',
        'Google Spanner solves physical uncertainty differently via GPS + Atomic Clocks (`TrueTime`) exposing tight `[earliest, latest]` error bounds `e < 7 ms`, explicitly sleeping out uncertainty windows (`commit wait`) to guarantee External Consistency.',
      ],
      failureModes: [
        'Last-Write-Wins (LWW) using client or node NTP timestamps drops genuine sequential writes whenever NTP skew exceeds round-trip latency.',
        'Confusing `Monotonic` timers with `Wall` clocks leads to broken lease/TTL calculations during leap-second or NTP backward step events.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-ds-logical-vector-clocks'),
    architectureFlow: [
      'Reject physical NTP `Date.now()` as conflict winner across independent distributed hosts.',
      'For total scalar ordering without concurrency distinction: piggyback Lamport `(counter, nodeId)` tiebreakers.',
      'For exact causal ancestry vs conflict detection: advance Vector Clock `V[self]++` on writes and compare coordinate dominance.',
      'When neither `Va <= Vb` nor `Vb <= Va`: flag sibling conflict and merge semantically (e.g., union shopping-cart CRDTs!).',
    ],
    tradeOffs: [
      {
        topic: 'Lamport Timestamps vs Vector Clocks',
        whenToUse: 'Lamport for lightweight total tie-breaking order (`(L, nodeId)`); Vector Clocks when detecting true concurrent conflicts matters.',
        whenToAvoid: 'Naive Vector Clocks keyed by millions of transient client device IDs.',
        alternative: 'Hybrid Logical Clocks (HLC: CockroachDB/Yugabyte) combining bounded wall time + logical counter',
      },
      {
        topic: 'Spanner TrueTime Commit-Wait vs Eventual Vector Siblings',
        whenToUse: 'Global ACID SQL needing real-time linearizable snapshot ordering.',
        whenToAvoid: 'Commoditized clouds lacking synchronized atomic/PTP hardware bounds.',
        alternative: 'HLC + Bounded Clock Offset (`max_offset = 250ms`)',
      },
    ],
    scaleBenchmarks: [
      { label: 'Commodity NTP Skew', value: '10 - 200 ms', note: 'Too coarse for sub-ms distributed event causality' },
      { label: 'Spanner TrueTime Bound', value: 'e ~ 1 - 7 ms', note: 'Atomic + GPS ensembles keep commit-wait tiny' },
    ],
    youtubeLinks: [
      {
        title: 'Distributed Systems 3.2: Clock Synchronisation',
        channel: 'Martin Kleppmann',
        url: 'https://www.youtube.com/watch?v=mAyW-4LeXZo',
        focus: 'Quartz drift, NTP slew vs step & why Last-Write-Wins loses writes safely proven',
      },
      {
        title: 'Distributed Systems 3.3: Causality and Happens-Before',
        channel: 'Martin Kleppmann',
        url: 'https://www.youtube.com/watch?v=OKHIdpOAxto',
        focus: 'Formal Lamport happens-before partial order across concurrent nodes',
      },
      {
        title: 'Distributed Systems 4.1: Logical Time (Lamport & Vector Clocks)',
        channel: 'Martin Kleppmann',
        url: 'https://www.youtube.com/watch?v=x-D8iFU1d-o',
        focus: 'Step-by-step trace contrasting Lamport scalar clocks vs Vector Clocks cleanly',
      },
    ],
    rapidQA: [
      {
        id: 'cs-ds-clk-q1',
        question: 'Why does Last-Write-Wins (LWW) based on wall timestamps lose data even when clients write sequentially?',
        answer:
          'If Node B’s clock lags 50ms behind Node A, Node B’s logically LATER sequential write receives a smaller wall timestamp than Node A’s earlier write—so LWW silently discards Node B’s newer edit.',
      },
      {
        id: 'cs-ds-clk-q2',
        question: 'If Lamport timestamp `L(A) = 4` and `L(B) = 7`, does that guarantee event A causally happened before B?',
        answer:
          'NO! Lamport implication is strictly one-way (`A -> B => L(A) < L(B)`). Two completely unrelated concurrent events can still get `4` and `7`; only Vector Clocks establish iff (`Va < Vb` iff `A -> B`).',
      },
      {
        id: 'cs-ds-clk-q3',
        question: 'Compare Vector Clocks `V1 = [2, 1, 0]` and `V2 = [1, 2, 0]`: which happened first?',
        answer:
          'Neither! Since `V1[0] > V2[0]` (`2 > 1`) while `V1[1] < V2[1]` (`1 < 2`), neither dominates—proving they are concurrent conflicting writes.',
      },
      {
        id: 'cs-ds-clk-q4',
        question: 'What is a Hybrid Logical Clock (HLC) used in CockroachDB / MongoDB?',
        answer:
          'HLC pairs `(physical_pt, logical_c)`: tracking close to real UTC wall time while bumping `logical_c` whenever causal events arrive inside the same clock tick or slightly ahead—avoiding commit-wait hardware dependencies while respecting causality.',
      },
      {
        id: 'cs-ds-clk-q5',
        question: 'How do CRDTs (Conflict-Free Replicated Data Types) pair cleanly with AP stores to avoid manual conflict prompts?',
        answer:
          'CRDTs (G-Counter, PN-Counter, OR-Set, LWW-Element-Set) define mathematically commutative, associative, idempotent merge functions so concurrent replicas converge identically regardless of message arrival order.',
      },
    ],
    practicePrompt: 'Draw 3 nodes (`A, B, C`) sending 2 messages and step through exact `[A, B, C]` Vector Clock arrays showing causality vs conflict.',
  },
  {
    id: 'cs-ds-dynamo-quorums',
    domain: 'cs-concepts',
    title: 'Dynamo Quorums (N, W, R), Sloppy Quorums & Read Repair',
    subtitle: 'Configurable quorum overlap, hinted handoff availability & self-healing anti-entropy',
    level: 'advanced',
    track: 'distributed-systems',
    subTrack: 'distributed-systems',
    isOptional: true,
    estimatedMinutes: 18,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 3,
    summary:
      'Leaderless Dynamo-style clusters eliminate primary-node bottlenecks by letting any coordinator scatter reads/writes across `N` preference replicas—tuning consistency vs latency directly via `W + R > N` while healing stale nodes lazily with Read Repair and Hinted Handoff.',
    studyNotes: {
      coreDeepDive: [
        'Given Replication Factor `N`, Write ACK requirement `W`, and Read response requirement `R`: choosing `W + R > N` (canonically `N=3, W=2, R=2`) guarantees read and write sets MUST intersect on at least 1 replica holding the latest causal version.',
        'Beware subtle edge cases: even with `W + R > N`, leaderless Dynamo is NOT strongly linearizable under concurrent conflicting writes or sloppy quorums unless paired with Read-Repair-Before-Return and consensus/Paxos!',
        'Sloppy Quorums + Hinted Handoff keep writes succeeding when designated `N` nodes go offline temporarily: Coordinator writes onto healthy fallback ring peers tagged with `Hint(targetNode)` metadata to stream back once home nodes recover.',
      ],
      capacityAndScale: [
        'Read-Heavy optimization: set `W=3, R=1` (fast local reads, intolerant of 1 node failure on writes); Write-Heavy logging: `W=1, R=3`; Balanced fault tolerance: `N=3, W=2, R=2` survives 1 dead node for both reads & writes.',
        'Latency tracks the slowest required quorum quantile (`tail Latency` of fastest `W` out of `N` rather than slowest `N`).',
      ],
      failureModes: [
        'With Sloppy Quorum enabled during a partition, writes land on temporary fallback nodes NOT queried by strict `R` readers on the other side, returning stale reads until Hinted Handoff completes.',
        'Partial Write Failure: if Coordinator reaches only `1` out of `W=2` replicas and fails the client write, that `1` updated copy is NOT rolled back—future quorum reads with Read Repair will surface the new value unless tracked atomically!',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-ds-dynamo-quorums'),
    architectureFlow: [
      'Coordinator hashes key onto `N` designated Preference List nodes around consistent hashing ring.',
      'Write dispatches concurrently; returns success once `W` healthy replicas commit (or fallback peers via Hinted Handoff).',
      'Read fans out to `R` replicas, returns newest version/siblings, and pushes stale nodes forward asynchronously (Read Repair).',
      'Background Merkle Tree exchange heals cold key ranges missed by active Read Repair.',
    ],
    tradeOffs: [
      {
        topic: 'Strict Quorum (`W + R > N`) vs Fast Local (`W=1, R=1`)',
        whenToUse: 'Strict Quorum when tolerating 1 node outage while mostly observing latest writes; `W=1/R=1` for replaceable high-throughput cache/metrics.',
        whenToAvoid: 'Financial balances assuming `W+R>N` equals full Serializable ACID (use Raft/Spanner instead!).',
        alternative: 'Cassandra LWT (Paxos) per key when atomic CAS needed',
      },
      {
        topic: 'Sloppy Quorum + Hinted Handoff vs Strict Quorum Rejection',
        whenToUse: 'Shopping carts / ingestion services prioritizing 100% write availability above strict fresh reads.',
        whenToAvoid: 'Workflows requiring `W+R>N` intersection guarantees strictly.',
        alternative: 'Fail writes cleanly when `< W` designated preference nodes are reachable',
      },
    ],
    scaleBenchmarks: [
      { label: 'Balanced Quorum', value: 'N=3, W=2, R=2', note: 'Withstands 1 offline/slow replica seamlessly on both R & W' },
      { label: 'Intersection Count', value: '>= W + R - N', note: 'Guaranteed overlapping witness nodes holding newest write version' },
    ],
    youtubeLinks: [
      {
        title: 'Distributed Systems 5.1: Replication Strategies',
        channel: 'Martin Kleppmann',
        url: 'https://www.youtube.com/watch?v=mBUCF1WGI_I',
        focus: 'Leader-based vs multi-leader vs leaderless Dynamo replication trade-offs',
      },
      {
        title: 'Distributed Systems 5.2: Quorums',
        channel: 'Martin Kleppmann',
        url: 'https://www.youtube.com/watch?v=uNxl3BFcKSA',
        focus: 'Mathematical proof of W+R>N overlap plus why sloppy quorums & partial writes still subtly diverge',
      },
      {
        title: 'System Design Question 001: Bloom Filter (SSTable & Repair Context)',
        channel: 'Engineering Digest',
        url: 'https://www.youtube.com/watch?v=amYLUBD7kWQ',
        focus: 'How storage nodes avoid unnecessary disk seeks inside replicated LSM engines',
      },
    ],
    rapidQA: [
      {
        id: 'cs-ds-dyn-q1',
        question: 'In a 5-node cluster (`N=5`), if `W=2`, what minimum `R` guarantees quorum overlap, and how many dead nodes can writes vs reads survive?',
        answer:
          '`W + R > 5 => R >= 4`. Writes tolerate up to `5 - 2 = 3` node failures; strict quorum reads tolerate only `5 - 4 = 1` node failure.',
      },
      {
        id: 'cs-ds-dyn-q2',
        question: 'Even when `N=3, W=2, R=2`, why can a Dynamo cluster still temporarily return stale data (violating Linearizability)?',
        answer:
          'Suppose a write succeeds on Node 1 and lags arriving at Node 2. Reader A reads Node 1 & 2 (sees new value), while concurrent Reader B reads Node 2 & 3 (still sees old value!)—breaking Linearizability without atomic read-repair-before-return.',
      },
      {
        id: 'cs-ds-dyn-q3',
        question: 'Contrast Read Repair vs Hinted Handoff vs Merkle Tree Anti-Entropy cleanly.',
        answer:
          'Read Repair fixes stale replicas synchronously/lazily when a key is queried; Hinted Handoff buffers missed writes on temporary neighbor nodes during outages; Merkle Trees periodically detect & repair cold keys nobody has read in weeks.',
      },
      {
        id: 'cs-ds-dyn-q4',
        question: 'Why does Hinted Handoff carry a risk if an unreachable node stays dead permanently for 3 days?',
        answer:
          'Holding unbounded hint queues saturates neighbor node disk/RAM and threatens cluster cascade failures—production systems cap hint TTL windows (e.g., 3 hours) cleanly before dropping hints to Merkle repair.',
      },
      {
        id: 'cs-ds-dyn-q5',
        question: 'What happens if a client writes `W=2`, gets 1 replica ACK + 2 timeouts, and returns an error to the user?',
        answer:
          'Dynamo DOES NOT run 2PC rollback on the 1 updated replica—later quorum reads can accidentally pull up the "failed" write via Read Repair unless operations are atomic or idempotent.',
      },
    ],
    practicePrompt: 'Trace `N=3, W=2, R=2` step-by-step when Node 2 misses a write, and show how Read Repair heals Node 2 during the next client GET.',
  },
  {
    id: 'cs-ds-consistent-hashing',
    domain: 'cs-concepts',
    title: 'Consistent Hashing Rings, Virtual Nodes & Hot-Key Splitting',
    subtitle: 'Minimal ~(K/N) key remapping, smooth skew balancing & celebrity key salting',
    level: 'intermediate',
    track: 'distributed-systems',
    subTrack: 'distributed-systems',
    isOptional: true,
    estimatedMinutes: 16,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 4,
    summary:
      'Consistent Hashing maps both servers and keys onto a cyclic hash space `[0 .. 2^32 - 1]`, slashing node-resize data movement from `~90%` under naive `hash(k)%N` down to minimal `~(K/N)` while Virtual Nodes smooth uneven ring arcs.',
    studyNotes: {
      coreDeepDive: [
        'Naive modulo `hash(key) % N` shatters almost every existing key assignment whenever `N` grows from `10 -> 11` (causing massive cache miss storms slamming origin DBs simultaneously!).',
        'A Consistent Hashing ring places physical nodes onto `[0 .. 2^32 - 1]` and routes keys clockwise to the first node >= `hash(key)`. Adding or dropping 1 node reassigns ONLY its immediate counter-clockwise neighbor segment (`~1/N` keys).',
        'Because placing 3-5 bare nodes randomly produces huge lopsided arc gaps (non-uniform load & 2x cascading meltdown if 1 fails), production rings map every physical machine onto `100-200 Virtual Nodes (vnodes)` interleaved evenly across the ring—AND weight vnode counts cleanly by server RAM capacity!',
      ],
      capacityAndScale: [
        'Even perfect vnode uniformity collapses on Viral Celebrity Keys (`hash("taylor_swift")` still lands 100% of QPS onto ONE shard!). Mitigate with Bounded-Load Consistent Hashing (Google Maglev/Vimeo) OR Key Salting (`key#0 .. key#9`) combined across shards.',
        'Rendezvous (Highest Random Weight / HRW) Hashing computes `score(key, node)` per live node in small clusters (`N <= 50`) without ring pointer state at all.',
      ],
      failureModes: [
        'Using Zero/Few vnodes in heterogenous hardware clusters overloads weak servers or triggers cascading domino crashes when node A dies and doubles neighbor B traffic overnight.',
        'Changing the vnode count or hash seed during a live deploy shuffles keys unexpectedly unless dual-read migration or versioned rings isolate transitions.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-ds-consistent-hashing'),
    architectureFlow: [
      'Hash each physical node `K` times (`hash(nodeId + "#" + vIdx)`) creating ~150 evenly interleaved vnodes on sorted ring array.',
      'For incoming request `key`, binary-search `O(log(N*V))` for first vnode clockwise >= `hash(key)`.',
      'Replication places backup copies on the next `N-1` DISTINCT physical machines clockwise (skipping duplicate vnodes on the same host!).',
      'On scale-out or outage, stream ONLY moved slice `(prevVnode, newVnode]` while hot keys dynamically scatter across `#0..#9` suffixes.',
    ],
    tradeOffs: [
      {
        topic: 'Consistent Hashing + Vnodes vs Hash Slots (Redis Cluster 16,384)',
        whenToUse: 'Dynamic auto-scaling cache pools, Dynamo/Cassandra peer rings without central slot coordinator; Hash Slots when deterministic fixed routing tables & explicit manual resharding control win.',
        whenToAvoid: 'Range queries (`ORDER BY created_at` scans) — use Range Partitioning instead!',
        alternative: '16,384 fixed Hash Slots or Rendezvous Hashing (tiny clusters)',
      },
      {
        topic: 'Bounded-Load Hashing vs Key-Salting for Hot Keys',
        whenToUse: 'Bounded-Load for read-only CDN/caches spilling gently to next node; Key-Salting (`#0..#9`) for write/read counters.',
        whenToAvoid: 'Unsalted single-shard celebrity queues.',
        alternative: 'Local L1 in-memory process cache in front of shard',
      },
    ],
    scaleBenchmarks: [
      { label: 'Key Remap (1 node added)', value: '~K / N keys', note: 'Compare ~10% moved vs ~91% invalidated under modulo %N' },
      { label: 'Vnodes per Node', value: '100 - 200', note: 'Drops standard deviation of shard load below ~5-10%' },
    ],
    youtubeLinks: [
      {
        title: 'What is CONSISTENT HASHING and Where is it used?',
        channel: 'Gaurav Sen',
        url: 'https://www.youtube.com/watch?v=zaRkONvyGr8',
        focus: 'Clear geometric walk of hash rings, cascading skew bugs & virtual nodes',
      },
      {
        title: 'Database Partitioning Crash Course (Hash vs Range)',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=sitUYx2EfhY',
        focus: 'When consistent/hash partitioning beats vs loses to sorted range sharding',
      },
    ],
    rapidQA: [
      {
        id: 'cs-ds-hash-q1',
        question: 'Why does skipping Virtual Nodes (mapping each server to 1 point) cause both skewed load AND cascading failures?',
        answer:
          'Random hash points cluster unevenly leaving one server holding 40% of the ring while another holds 5%. Worse, if a busy server dies, 100% of its traffic dumps abruptly onto ONE single clockwise neighbor instead of spreading evenly across the whole cluster.',
      },
      {
        id: 'cs-ds-hash-q2',
        question: 'How do Dynamo/Cassandra rings safely place `RF=3` replicas when one physical host owns 150 vnodes?',
        answer:
          'Walking clockwise from the primary token skips any subsequent vnodes belonging to a physical host/rack already chosen, guaranteeing 3 distinct physical machines (or Availability Zones) hold copies.',
      },
      {
        id: 'cs-ds-hash-q3',
        question: 'Consistent Hashing evenly splits keys across shards—why can Shard 4 STILL melt down at 100% CPU during a concert ticket drop?',
        answer:
          'All requests for `"concert_99"` still map consistently onto ONE point on the ring! Fix read hotspots via local L1 micro-caches or bounded-load spilling, and write hotspots via key salting (`key_0..key_9`).',
      },
      {
        id: 'cs-ds-hash-q4',
        question: 'Contrast Consistent Hashing vs Redis Cluster’s `CRC16(key) % 16384` Fixed Hash Slots.',
        answer:
          'Consistent hashing lets decentralized peers add/leave locally around ring neighborhoods; Redis assigns fixed integer buckets `[0..16383]` explicitly across primaries so resharding only streams discrete named slots cleanly without rebuilding ring math everywhere.',
      },
      {
        id: 'cs-ds-hash-q5',
        question: 'What lookup time complexity does routing a key on a ring of `N` nodes with `V` vnodes take?',
        answer:
          'Storing sorted ring tokens in a balanced array allows binary search (`lower_bound`) in `O(log(N * V))` (~14 comparisons for 100 servers * 150 vnodes) with tiny cache-friendly RAM.',
      },
    ],
    practicePrompt: 'Explain how a CDN proxy ring handles heterogenous servers (64 GB vs 16 GB RAM) cleanly using weighted Virtual Nodes and Bounded-Load caps.',
  },
  {
    id: 'cs-ds-raft-consensus',
    domain: 'cs-concepts',
    title: 'Consensus Protocols: Raft Leader Election, Log Replication & Split-Brain',
    subtitle: 'Randomized election timeouts, majority commit quorums & monotonic fencing tokens',
    level: 'advanced',
    track: 'distributed-systems',
    subTrack: 'distributed-systems',
    isOptional: true,
    estimatedMinutes: 20,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 5,
    summary:
      'Raft breaks distributed consensus into understandable primitives—Leader Election with randomized timers, Log Replication via strict majority quorums, and Log Completeness Safety—guaranteeing strong CP state across Kubernetes (`etcd`), CockroachDB, and Kafka (`KRaft`).',
    studyNotes: {
      coreDeepDive: [
        'Every Raft node sits in `Follower`, `Candidate`, or `Leader` role tied to a monotonically increasing logical `Term` integer. Randomized election timeouts (`150-300 ms`) break symmetric split-vote ties fast so one Candidate wins majority `N/2 + 1` votes cleanly.',
        'Leader Safety Rule: a Voter grants `RequestVote` ONLY if the Candidate’s log is AT LEAST as up-to-date (`higher lastLogTerm`, or equal term with `>= lastLogIndex`) as the voter’s own log—guaranteeing any elected Leader MUST already contain EVERY previously committed entry!',
        'Write Commit Path: Client -> Leader appends uncommitted entry -> Leader broadcasts `AppendEntries` RPCs in parallel -> once Majority (`N/2 + 1`) persist entry to WAL, Leader advances `commitIndex`, applies to local state machine, ACKs client, and notifies followers cleanly.',
      ],
      capacityAndScale: [
        '3 nodes survive 1 failure (`quorum=2`); 5 nodes survive 2 failures (`quorum=3`). Avoid even cluster sizes (4 nodes still survive only 1 failure (`quorum=3`) while raising write latency and split-vote risk!).',
        'Linearizable Reads without going stale during silent leader partitions require `ReadIndex` lightweight majority heartbeat confirmation (or Lease Reads assuming bounded local clock drift).',
      ],
      failureModes: [
        'Split-Brain Stale Leader: an isolated old Leader sitting behind an asymmetric partition (or long JVM GC pause) can still send stale writes unless storage checks a monotonically increasing Raft `Term / Fencing Token` (`reject token < highestSeen`).',
        'Non-quorum blind failover switches without consensus can promote an un-synced follower, permanently discarding already-committed customer transactions!',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-ds-raft-consensus'),
    architectureFlow: [
      'Heartbeat missing beyond randomized `150-300ms` timeout -> Follower increments `Term`, votes self, broadcasts `RequestVote`.',
      'Followers grant vote once per term ONLY if Candidate log is at least as up-to-date; Winner becomes Term Leader.',
      'Client write appends to Leader WAL, streams `AppendEntries`, commits once Majority `N/2 + 1` followers flush WAL.',
      'Minority partitions stay blocked cleanly while storage enforces monotonic Term Fencing Tokens against zombie leaders.',
    ],
    tradeOffs: [
      {
        topic: 'Raft Consensus (etcd, TiKV, Kafka KRaft, CockroachDB Multi-Raft)',
        whenToUse: 'Strong CP metadata control planes, distributed lock services, replicated ACID shards.',
        whenToAvoid: 'Latency-critical multi-continent single-group writes paying 150ms quorum RTT (shard regionally via Multi-Raft!).',
        alternative: 'Multi-Paxos or Epaxos (leaderless consensus)',
      },
      {
        topic: 'Raft `ReadIndex` Quorum Check vs Follower Stale Reads',
        whenToUse: '`ReadIndex` for linearizable lock/config reads; Follower reads for non-critical UI metadata scaling reads.',
        whenToAvoid: 'Trusting local Leader memory blindly without Lease/ReadIndex during partitions.',
        alternative: 'Hardware-bounded Leader Leases (with TrueTime/monotonic safety margin)',
      },
    ],
    scaleBenchmarks: [
      { label: 'Fault Tolerance Formula', value: 'N = 2f + 1', note: 'Survives f crash/partitioned nodes cleanly (e.g., 5 survives 2)' },
      { label: 'Heartbeat / Election Scale', value: '50ms / 150-300ms', note: 'Sub-second automatic failover inside cloud AZs' },
    ],
    youtubeLinks: [
      {
        title: 'Distributed Systems 2.1: The Two Generals Problem',
        channel: 'Martin Kleppmann',
        url: 'https://www.youtube.com/watch?v=MDuWnzVnfpI',
        focus: 'Why 100% certain consensus over unreliable links needs quorum fault assumptions',
      },
      {
        title: 'Distributed Systems 2.2: The Byzantine Generals Problem',
        channel: 'Martin Kleppmann',
        url: 'https://www.youtube.com/watch?v=LoGx_ldRBU0',
        focus: 'Contrasting crash-fault Raft/Paxos (`2f+1`) vs Byzantine adversary consensus (`3f+1`)',
      },
      {
        title: 'Distributed Systems 2.4: Fault Tolerance & Consensus Safety',
        channel: 'Martin Kleppmann',
        url: 'https://www.youtube.com/watch?v=43TDfUNsM3E',
        focus: 'How majority quorums, terms & failure detectors prevent silent data corruption',
      },
    ],
    rapidQA: [
      {
        id: 'cs-ds-raft-q1',
        question: 'Why does Raft randomize election timeouts (e.g., `150-300 ms`) across nodes instead of using fixed timers?',
        answer:
          'If 5 followers all used identical 150ms timeouts when the leader crashed, all 5 would become Candidates simultaneously, vote for themselves, split votes cleanly into `1-1-1-1-1`, and repeat indefinitely (Livelock). Randomized jitter lets one Candidate claim majority before others wake.',
      },
      {
        id: 'cs-ds-raft-q2',
        question: 'Why do production Raft clusters always use odd node counts (3 or 5) rather than 4?',
        answer:
          'Majority for 3 nodes is 2 (tolerates 1 failure); majority for 4 nodes is 3 (STILL tolerates only 1 failure, while increasing consensus quorum network fanout cost and 2-vs-2 split votes!).',
      },
      {
        id: 'cs-ds-raft-q3',
        question: 'How does Raft guarantee an elected Leader NEVER overwrites already-committed entries?',
        answer:
          'To win an election, a Candidate needs majority votes—guaranteeing its voter quorum intersects the majority that persisted any prior committed entry—and Voters explicitly deny votes to any Candidate holding an older `lastLogTerm/Index`.',
      },
      {
        id: 'cs-ds-raft-q4',
        question: 'If Node 1 was Raft Leader, froze in a 20s GC pause, and Node 2 took over, how do you stop Node 1 from corrupting S3/SQL storage upon waking?',
        answer:
          'Fencing Tokens: storage engines attach a strictly monotonic `term/epoch` integer to every lease/write and reject any request arriving with an epoch lower than the highest epoch already processed.',
      },
      {
        id: 'cs-ds-raft-q5',
        question: 'Why does a Raft Follower serving client reads directly without contacting the Leader violate Linearizability?',
        answer:
          'The isolated Follower might lag behind recent commits confirmed on a different majority quorum—either route reads via Leader `ReadIndex` or accept Explicit Stale Snapshot Reads.',
      },
    ],
    practicePrompt: 'Explain how a 5-node Raft cluster behaves under a `[2, 3]` network partition when writes hit both sides simultaneously.',
  },
  {
    id: 'cs-ds-2pc-vs-saga',
    domain: 'cs-concepts',
    title: 'Distributed Transactions (2PC vs Saga) & Gossip / Merkle Anti-Entropy',
    subtitle: 'Blocking atomic commit vs compensating workflows, Outbox pattern & O(log N) state dissemination',
    level: 'advanced',
    track: 'distributed-systems',
    subTrack: 'distributed-systems',
    isOptional: true,
    estimatedMinutes: 20,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 6,
    summary:
      'Spanning mutations across independent services trades blocking Two-Phase Commit (2PC) lock stalls for asynchronous Saga compensating rollbacks paired with Transactional Outbox publishing, while decentralized rings share cluster membership via Gossip and reconcile storage via Merkle Trees.',
    studyNotes: {
      coreDeepDive: [
        'Two-Phase Commit (2PC) guarantees strict cross-shard Atomicity (`Prepare` locks rows on all participants & fsyncs `Yes`; Coordinator writes commit log and broadcasts `Commit`). Weakness: if Coordinator crashes AFTER participants vote `Yes` and BEFORE sending Phase 2, participants remain BLOCKED holding exclusive DB locks until coordinator recovers!',
        'Sagas decompose multi-service workflows into local ACID transactions `[T1 -> T2 -> T3]` paired with reverse idempotent Compensating actions `[C2 -> C1]` (e.g., Refund Payment, Release Inventory) triggered on failure—using Choreographed Kafka events OR a centralized Orchestrator state machine (`Temporal`).',
        'Gossip Protocols (Cassandra / Dynamo / Consul) spread failure heartbeats across N nodes in `O(log N)` rounds by periodically chatting with random peers, while Merkle Trees (hierarchical hash trees over sorted key ranges) detect divergent replicas in `O(log K)` tree exchanges.',
      ],
      capacityAndScale: [
        'Never run `db.commit()` + `kafka.produce()` directly inside an API handler ("Dual Write Bug"): crash between them creates phantom paid orders without downstream events! Always persist an Outbox table row INSIDE the exact same SQL transaction cleanly.',
        'Saga isolation lacks built-in Read-Uncommitted Isolation between steps (Dirty Reads across intermediate Saga states!)—mitigate via Semantic Locks (`status = PENDING_SETTLEMENT`), Commutative counter adjustments, and Idempotent retries.',
      ],
      failureModes: [
        'Assuming Compensating action `C1` can fail cleanly without retries: Compensations MUST be idempotent, retryable indefinitely (`backward recovery`), or alert dead-letter ops after `Pivot Transaction`.',
        '3PC tries avoiding 2PC blocking with an extra Prepare-To-Commit timeout phase yet still fails silently under asymmetric network partitions—modern systems replace blocking 2PC with replicated Raft Coordinator or Saga + Outbox.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-ds-2pc-vs-saga'),
    architectureFlow: [
      '2PC: Coordinator logs Prepare -> acquires remote locks -> logs Commit; blocks participants if coordinator vanishes mid-commit.',
      'Saga + Outbox: Service 1 commits Order + Outbox row in 1 ACID tx -> Relay publishes -> Service 2 debits Wallet -> On fail, runs idempotent Refund C1.',
      'Gossip: Every 1s node exchanges generation/heartbeat vectors with 3 random peers (epidemic `O(log N)` propagation).',
      'Merkle Anti-Entropy: Compare root tree hashes; descend ONLY differing sub-branches to stream exact missing keys.',
    ],
    tradeOffs: [
      {
        topic: 'Two-Phase Commit (2PC / XA) vs Saga Pattern',
        whenToUse: '2PC across co-located homogeneous database shards needing strict cross-shard ACID isolation (backed by replicated Raft coordinator); Saga across independent microservices & third-party APIs (Stripe/Email/Inventory).',
        whenToAvoid: 'Long-running cross-company microservice workflows over 2PC HTTP calls.',
        alternative: 'Saga Orchestrator (Temporal) + Outbox Pattern',
      },
      {
        topic: 'Choreography (Pub/Sub Events) vs Orchestration (Workflow Engine)',
        whenToUse: 'Choreography for 2-3 simple reactive steps; Orchestration for >= 4 complex steps, timeouts, retries & Saga compensation tracking.',
        whenToAvoid: '20-service event spaghetti where nobody knows global order state.',
        alternative: 'Explicit State Machine Orchestrator',
      },
    ],
    scaleBenchmarks: [
      { label: 'Gossip Convergence', value: 'O(log N) rounds', note: '1,000 nodes learn cluster changes in ~10 gossip ticks' },
      { label: 'Merkle Diff Cost', value: '1 Root Hash Check', note: 'Identical replicas sync zero records across millions of keys' },
    ],
    youtubeLinks: [
      {
        title: 'Distributed Systems 4.3: Broadcast & Epidemic Gossip Algorithms',
        channel: 'Martin Kleppmann',
        url: 'https://www.youtube.com/watch?v=77qpCahU3fo',
        focus: 'Epidemic gossip dissemination, reliable broadcast & eventual cluster convergence',
      },
      {
        title: 'Distributed Systems 4.2: Broadcast Ordering Guarantees',
        channel: 'Martin Kleppmann',
        url: 'https://www.youtube.com/watch?v=A8oamrHf_cQ',
        focus: 'FIFO, Causal & Total Order Broadcast foundations behind replication logs',
      },
      {
        title: 'What is an Event Driven System?',
        channel: 'Gaurav Sen',
        url: 'https://www.youtube.com/watch?v=rJHTK2TfZ1I',
        focus: 'Choreographed microservice events, retries & eventual saga workflows',
      },
    ],
    rapidQA: [
      {
        id: 'cs-ds-saga-q1',
        question: 'Describe the exact scenario where Two-Phase Commit (2PC) blocks indefinitely while holding DB locks.',
        answer:
          'Participants log `Prepared/Yes` (locking records so they can neither commit nor abort unilaterally), and the Coordinator crashes permanently BEFORE writing/broadcasting the `Commit/Abort` decision—trapping participants indefinitely until manual intervention or coordinator disk recovery.',
      },
      {
        id: 'cs-ds-saga-q2',
        question: 'How does the Transactional Outbox Pattern solve the Dual-Write bug between Postgres and Kafka?',
        answer:
          'Write both the domain mutation (`orders` row) and the outgoing event payload (`outbox` table) atomically inside ONE single database ACID transaction, then let a Debezium CDC / polling relay publish from `outbox` at-least-once cleanly.',
      },
      {
        id: 'cs-ds-saga-q3',
        question: 'Why does a Saga lack full ACID Isolation (`I` in ACD) and how do teams prevent Dirty Read UX bugs?',
        answer:
          'Each microservice commits immediately before later steps run, exposing intermediate uncommitted workflow states (e.g., ticket deducted before payment confirms). Mask intermediate states using semantic flags (`status = PENDING`), reservations/holds, and idempotent compensations.',
      },
      {
        id: 'cs-ds-saga-q4',
        question: 'Why do Cassandra/Dynamo use Merkle Trees instead of naive full-table scans for anti-entropy repair?',
        answer:
          'Comparing two 10-million-key shards over the WAN burns massive bandwidth. Comparing just two 32-byte Merkle root hashes takes 1 packet if identical; if mismatched, descending the binary hash tree pinpoints the few altered keys in `O(log K)` hops.',
      },
      {
        id: 'cs-ds-saga-q5',
        question: 'How does Gossip reach 1,000 nodes quickly without melting any central monitoring server?',
        answer:
          'Each second, every live node picks `K=3` random peers and merges state versions; infection spreads exponentially (`1 -> 4 -> 16 -> 64... -> 1000` in ~6-10 seconds) with tiny constant per-node CPU/bandwidth regardless of total `N`.',
      },
    ],
    practicePrompt: 'Design an e-commerce Order -> Reserve Inventory -> Charge Card -> Notify Saga with exact Outbox schema and Idempotent Compensating steps.',
  },
];
