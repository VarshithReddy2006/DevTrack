export type RevisionSubjectSlug =
  | 'oops-lld'
  | 'operating-systems'
  | 'dbms-sql'
  | 'computer-networks'
  | 'system-design'
  | 'dsa';

export type RevisionLinkKind = 'verified' | 'search';

export interface RevisionCuratedLink {
  title: string;
  channelOrSource: string;
  url: string;
  kind: RevisionLinkKind;
  moduleFocus: string;
  description: string;
}

export interface RevisionModuleNote {
  moduleOrder: number;
  title: string;
  level: string;
  estimatedMinutes: number;
  keyConcepts: string[];
  coreSummary: string;
  formulasOrPatterns: string;
  pitfallsAndTraps: string;
  sampleQAs: string[];
}

export interface RevisionSubjectEntry {
  slug: RevisionSubjectSlug;
  title: string;
  subtitle: string;
  summary: string;
  accentHex: string;
  gradientFrom: string;
  gradientTo: string;
  level: string;
  estimatedMinutes: number;
  pageCount: number;
  moduleCount: number;
  diagramCount: number;
  qaCount: number;
  downloadFilename: string;
  workspaceRoute: string;
  modules: RevisionModuleNote[];
  curatedLinks: RevisionCuratedLink[];
}

interface RevisionSubjectInternal extends RevisionSubjectEntry {
  assetFilename: string;
}

const REVISION_SUBJECTS_INTERNAL: RevisionSubjectInternal[] = [
  {
    slug: 'oops-lld',
    title: 'OOPs & Low-Level Design (LLD)',
    subtitle: 'OOP Memory Model · Four Pillars · SOLID · GoF Patterns · Machine Coding Blueprints',
    summary:
      'Complete Java-first OOP & machine-coding handbook covering Stack vs Heap & GC, vtable/vptr dynamic dispatch, SOLID, immutability, GoF patterns, Parking Lot, Splitwise, Elevator LOOK, BookMyShow locks, LRU cache & token bucket.',
    accentHex: '#4338CA',
    gradientFrom: '#EEF2FF',
    gradientTo: '#E0E7FF',
    level: 'Beginner -> Advanced',
    estimatedMinutes: 480,
    pageCount: 43,
    moduleCount: 7,
    diagramCount: 12,
    qaCount: 38,
    assetFilename: 'oops-lld.pdf',
    downloadFilename: 'DevTrack-OOPs-and-LLD-Revision-Notes.pdf',
    workspaceRoute: '/readiness/concepts/oops-lld',
    modules: [
      {
        moduleOrder: 1,
        title: 'Module 1: Classes, Objects, Memory Model & Object Lifecycle',
        level: 'Beginner',
        estimatedMinutes: 45,
        keyConcepts: [
          'Stack vs heap allocation',
          'Pass-by-value object references',
          'Copy constructors vs shallow cloning',
          'Mark-and-sweep & generational GC',
          'this/super & static/final',
        ],
        coreSummary:
          'Thread stacks confine local primitives and reference addresses per frame while the shared heap hosts runtime instances managed by tracing GC or C++ RAII destructors.',
        formulasOrPatterns:
          'Copy Constructor deep-copy pattern + try-with-resources deterministic cleanup for non-memory OS sockets and files.',
        pitfallsAndTraps:
          'Calling overridable methods inside constructors runs subclass overrides before subclass fields initialize; shallow clones share mutable child lists.',
        sampleQAs: [
          'Where do objects, references and primitives live — stack or heap?',
          'Is Java pass-by-value or pass-by-reference? Prove it with a swap method.',
          'Shallow vs deep copy — how do you implement a safe copy and what can go wrong?',
          'How does garbage collection decide an object is dead?',
        ],
      },
      {
        moduleOrder: 2,
        title: 'Module 2: The Four Pillars of OOP & Runtime Dispatch Internals',
        level: 'Beginner -> Intermediate',
        estimatedMinutes: 50,
        keyConcepts: [
          'Encapsulation invariant guards',
          'Abstraction vs implementation hiding',
          'Inheritance vs composition',
          'Compile-time overloading vs overriding',
          'vtable & vptr dynamic dispatch',
        ],
        coreSummary:
          'Separates invariant-protecting Encapsulation from contract Abstraction and explains exact runtime indirect lookup via hidden per-object vptr into per-class vtables.',
        formulasOrPatterns:
          'Composition delegation (has-a) preferred over brittle deep is-a subclassing; virtual destructors mandatory on polymorphic C++ bases.',
        pitfallsAndTraps:
          'Attempting return-type-only overloading fails compilation; hiding static base methods misleads callers expecting runtime polymorphism.',
        sampleQAs: [
          'Explain vtable and vptr when calling a.speak() on an Animal reference pointing to Dog.',
          'Difference between method overloading and overriding — and f(Object) vs f(String)?',
          'C++: why should a base class with virtual functions have a virtual destructor?',
        ],
      },
      {
        moduleOrder: 3,
        title: 'Module 3: SOLID Principles & Clean Object Modeling',
        level: 'Intermediate',
        estimatedMinutes: 55,
        keyConcepts: [
          'Single Responsibility (actor cohesion)',
          'Open/Closed plugin seams',
          'Liskov Substitution (Square/Rectangle)',
          'Interface Segregation',
          'Dependency Inversion, DI & IoC',
        ],
        coreSummary:
          'Structures maintainable domains where high-level business logic depends solely on consumer-owned interfaces and extends smoothly at proven variation seams.',
        formulasOrPatterns:
          'Constructor Dependency Injection wiring CheckoutService to PaymentGateway interfaces instead of hardcoded concrete clients.',
        pitfallsAndTraps:
          'Subclass overrides throwing UnsupportedOperationException violate LSP; circular constructor injection signals missing domain events or facade extraction.',
        sampleQAs: [
          'What does the Single Responsibility Principle really mean?',
          'Explain the Liskov Substitution Principle with the Square/Rectangle trap.',
          'Dependency Inversion vs Dependency Injection vs IoC container?',
        ],
      },
      {
        moduleOrder: 4,
        title: 'Module 4: Interfaces, Abstract Classes, Equality & Immutability',
        level: 'Intermediate',
        estimatedMinutes: 50,
        keyConcepts: [
          'Interface vs abstract class contracts',
          'Diamond problem (C++ virtual vs Java default)',
          'equals() & hashCode() symmetry contract',
          'Immutable Value Objects (Money, DateRange)',
          'Builder vs Java records',
        ],
        coreSummary:
          'Establishes safe key contracts for HashMap/HashSet lookups alongside immutable value-object construction using defensive copies in constructors and getters.',
        formulasOrPatterns:
          'Immutable Recipe: final class + private final fields + no setters + defensive List.copyOf() in ctor and unmodifiable views out.',
        pitfallsAndTraps:
          'Mutating a field involved in hashCode() after insertion leaves the key unreachable in HashMap buckets; overriding equals() without hashCode() breaks Set/Map uniqueness.',
        sampleQAs: [
          'Interface vs abstract class — how do you choose, and what changed with default methods?',
          'State the equals/hashCode contract. What breaks if you override only equals?',
          'How do you make a class immutable, and why bother?',
        ],
      },
      {
        moduleOrder: 5,
        title: 'Module 5: Essential GoF Design Patterns for Interviews',
        level: 'Intermediate -> Advanced',
        estimatedMinutes: 90,
        keyConcepts: [
          'Thread-safe Singleton (volatile DCL & Enum)',
          'Factory Method & Abstract Factory',
          'Builder, Strategy, Observer & State',
          'Decorator vs Adapter vs Proxy intent test',
        ],
        coreSummary:
          'Side-by-side intent comparisons showing exact concurrency mechanics (volatile memory barrier on DCL Singleton, safe Observer unsubscribe & async dispatch) and stackable Decorator pipelines.',
        formulasOrPatterns:
          'Adapter changes interface; Proxy preserves interface to gate/cache; Decorator preserves interface to stack additive behaviors without 2^N subclasses.',
        pitfallsAndTraps:
          'Missing volatile in Java Double-Checked Locking allows half-constructed references to escape across threads; synchronous Observers leak listeners and stall publishers.',
        sampleQAs: [
          'Implement a thread-safe Singleton. Why is volatile required in double-checked locking?',
          'Strategy vs State — what is the difference?',
          'Why prefer Decorator over inheritance for add-ons?',
        ],
      },
      {
        moduleOrder: 6,
        title: 'Module 6: LLD Machine Coding Blueprints — Part I',
        level: 'Advanced',
        estimatedMinutes: 90,
        keyConcepts: [
          '60-90m machine-coding pacing framework',
          'Parking Lot multi-floor concurrent dispatch',
          'Ticket snapshotting & pricing Decorators',
          'Splitwise Equal/Exact/Percentage splits',
          'Min-cash-flow net balance debt solver',
        ],
        coreSummary:
          'Production-ready entity models, concurrency spot locks, integer-cents remainder distribution, and greedy max-creditor/max-debtor simplification for Splitwise.',
        formulasOrPatterns:
          'BigDecimal / integer minor-cents accounting + two-heap greedy solver reducing O(N^2) group owes to <= N-1 net transfers.',
        pitfallsAndTraps:
          'Floating-point penny drift in Equal splits and unprotected multi-gate spot allocation allowing two cars to claim the final empty parking bay.',
        sampleQAs: [
          'Walk me through designing a multi-floor Parking Lot and preventing concurrent gate double allocation.',
          'Splitwise: how do you model Equal, Exact and Percentage splits, and what rounding do you need?',
          'Explain the simplify debts algorithm and its complexity.',
        ],
      },
      {
        moduleOrder: 7,
        title: 'Module 7: LLD Machine Coding Blueprints — Part II',
        level: 'Advanced',
        estimatedMinutes: 100,
        keyConcepts: [
          'Elevator LOOK vs SCAN scheduler queues',
          'BookMyShow temporary seat TTL holds',
          'Sorted multi-seat lock ordering',
          'Thread-safe O(1) LRU Cache',
          'Token-bucket distributed rate limiter',
        ],
        coreSummary:
          'Solves real-time concurrent state machines: LOOK directional elevator dispatch, deadlock-free sorted seat leases backed by conditional payment confirm, O(1) DLL+HashMap LRU, and token refill math.',
        formulasOrPatterns:
          'Canonical seatId.sort() prevents AB/BA checkout deadlocks; HashMap + Doubly Linked List delivers O(1) LRU get/put under exclusive lock.',
        pitfallsAndTraps:
          'Using RWLock shared read locks on LRU get() races while mutating doubly-linked recency pointers; holding SQL locks across user card OTP stalls connection pools.',
        sampleQAs: [
          'Design an elevator system. SCAN vs LOOK vs nearest-car — how do you dispatch?',
          'How do you prevent double booking in BookMyShow across app servers?',
          'Design a thread-safe LRU cache. Why cannot a ReadWriteLock read lock protect get()?',
        ],
      },
    ],
    curatedLinks: [
      {
        title: 'Design Patterns Playlist (Strategy, Observer, Decorator, Factory)',
        channelOrSource: 'Christopher Okhravi',
        url: 'https://www.youtube.com/playlist?list=PLrhzvIcii6GNjpARdnO4ueTUAVR9eMBpc',
        kind: 'verified',
        moduleFocus: 'Modules 2–5: OOP Dispatch, SOLID & GoF Patterns',
        description: 'Head-First Design Patterns visual deep dives explaining composition over inheritance and pattern intent.',
      },
      {
        title: 'Concept && Coding — Java + Low-Level Design Courses',
        channelOrSource: 'Shrayansh Jain',
        url: 'https://www.youtube.com/@ConceptAndCodingByShrayansh',
        kind: 'verified',
        moduleFocus: 'Modules 1–7: SOLID, Parking Lot, Splitwise, Elevator & BookMyShow',
        description: 'Official channel hosting step-by-step Java OOP, SOLID, Design Patterns & interview machine-coding playlists.',
      },
      {
        title: 'Gaurav Sen — Low-Level Design & Concurrency Channel',
        channelOrSource: 'Gaurav Sen (@gkcs)',
        url: 'https://www.youtube.com/@gkcs',
        kind: 'verified',
        moduleFocus: 'Modules 6–7: Machine Coding & Concurrency',
        description: 'Dedicated LLD playlist covering chess, inventory, logger locking, and seat reservation mechanics.',
      },
      {
        title: 'Search: Kunal Kushwaha Java OOP, SOLID & Singleton',
        channelOrSource: 'YouTube Search',
        url: 'https://www.youtube.com/results?search_query=Kunal+Kushwaha+Java+OOP+inheritance+polymorphism',
        kind: 'search',
        moduleFocus: 'Modules 1–5: Java OOP Foundations',
        description: 'Curated search results for beginner-friendly Java classes, constructors, polymorphism & interface walks.',
      },
      {
        title: 'Search: Splitwise & BookMyShow LLD Machine Coding',
        channelOrSource: 'YouTube Search',
        url: 'https://www.youtube.com/results?search_query=BookMyShow+low+level+design+seat+booking+concurrency',
        kind: 'search',
        moduleFocus: 'Modules 6–7: Case Studies',
        description: 'Live coding walkthroughs of seat TTL locks, fencing tokens, and Splitwise debt simplification.',
      },
    ],
  },
  {
    slug: 'operating-systems',
    title: 'Operating Systems',
    subtitle: 'Processes & Threads · CPU Scheduling · Locks & Atomics · Deadlocks · Virtual Memory · Linux I/O',
    summary:
      'Bottom-up systems revision guide bridging OS textbook theory to production Linux: COW fork, EEVDF/CFS, futex vs spinlocks, memory barriers & ABA, Coffman deadlock prevention, 4-level paging & TLB shootdowns, epoll vs io_uring, and zero-copy sendfile.',
    accentHex: '#0F766E',
    gradientFrom: '#F0FDFA',
    gradientTo: '#CCFBF1',
    level: 'Foundational -> Advanced',
    estimatedMinutes: 350,
    pageCount: 29,
    moduleCount: 6,
    diagramCount: 12,
    qaCount: 36,
    assetFilename: 'operating-systems.pdf',
    downloadFilename: 'DevTrack-Operating-Systems-Revision-Notes.pdf',
    workspaceRoute: '/readiness/concepts/operating-systems',
    modules: [
      {
        moduleOrder: 1,
        title: 'Module 1: Processes, Threads, PCB/TCB & Context Switching',
        level: 'Foundational',
        estimatedMinutes: 50,
        keyConcepts: [
          'Process vs thread address space isolation',
          'Zombie vs Orphan process reaping',
          'fork()+COW vs execve()',
          '1:1, N:1 & M:N (Go G-M-P) threading',
          'Ring 3->0 syscall & CR3 TLB flush cost',
        ],
        coreSummary:
          'Contrasts heavy PCB memory isolation and cross-process CR3 TLB invalidations against light sibling thread TCB switches and fast Copy-on-Write forks.',
        formulasOrPatterns:
          'Thread switch (~1-3 us, warm TLB) vs Process switch (~10-30 us, cold TLB without PCID); Go goroutines start at ~2-4 KB.',
        pitfallsAndTraps:
          'Forgetting waitpid() leaks ZOMBIE PIDs; blocking CPU tasks directly on Node event loop stalls every idle socket cleanly.',
        sampleQAs: [
          'How does fork() avoid copying all of a parent process RAM?',
          'Distinguish Zombie vs Orphan processes. Can you kill a Zombie with kill -9?',
          'Contrast 1:1, N:1, and M:N threading models. Why did Go pick M:N over 1:1?',
        ],
      },
      {
        moduleOrder: 2,
        title: 'Module 2: CPU Scheduling, Starvation & Multi-Core Execution',
        level: 'Intermediate',
        estimatedMinutes: 55,
        keyConcepts: [
          'TAT, Wait, Response (P99) & Throughput',
          'FCFS Convoy Effect vs SJF/SRTF optimality',
          'Round Robin quantum sizing',
          'MLFQ interactive queues + Aging',
          'Linux CFS vruntime, EEVDF & NUMA affinity',
        ],
        coreSummary:
          'Quantifies throughput-vs-tail latency trade-offs from non-preemptive FCFS convoys to adaptive MLFQ feedback queues and Linux vruntime/EEVDF eligibility.',
        formulasOrPatterns:
          'TAT = Completion - Arrival; Wait = TAT - Burst; RR 80% burst-fits-within-quantum sizing (10-50 ms).',
        pitfallsAndTraps:
          'Microscopic RR quantums burn CPU in context switches; aggressive load balancing across sockets destroys L1/L2 cache affinity.',
        sampleQAs: [
          'Explain the Convoy Effect in FCFS and prove intuitively why SRTF minimizes average waiting time.',
          'How does Linux CFS work using vruntime — and why did Linux 6.6 introduce EEVDF?',
          'How do Aging and cgroup shares solve scheduling starvation?',
        ],
      },
      {
        moduleOrder: 3,
        title: 'Module 3: Concurrency, Synchronization & Lock Internals',
        level: 'Intermediate -> Advanced',
        estimatedMinutes: 65,
        keyConcepts: [
          'Critical Section 3 laws',
          'Futex Mutex ownership vs Semaphore permits',
          'Spinlocks vs sleeping mutex crossover',
          'Mesa Condition Variable while() loops',
          'Atomics, Acquire/Release fences & ABA',
        ],
        coreSummary:
          'Builds multi-core correctness bottom-up from CPU Store Buffers and CAS fences through Linux futexes, Monitor condition checks, and RWLock trade-offs.',
        formulasOrPatterns:
          'ALWAYS write while (!ready) cond.wait(mu); tag CAS pointers with monotonic version counters (AtomicStampedReference) to stop ABA.',
        pitfallsAndTraps:
          'Using if() instead of while() before cond.wait() fails under Mesa spurious wakeups; spinlocks held in preemptible user space waste 100% CPU.',
        sampleQAs: [
          'Compare a Mutex and a Binary Semaphore. Can they always replace each other?',
          'Why must await() / pthread_cond_wait() ALWAYS be wrapped in a while loop?',
          'Explain how Hardware CAS and Memory Barriers prevent core reordering bugs and ABA.',
        ],
      },
      {
        moduleOrder: 4,
        title: 'Module 4: Deadlocks — Coffman Conditions, Prevention & Recovery',
        level: 'Intermediate',
        estimatedMinutes: 50,
        keyConcepts: [
          'Deadlock vs Livelock vs Starvation',
          '4 Coffman conditions',
          'Resource Allocation Graph (multi-instance) cycles',
          'Global canonical lock rank DAG',
          'Banker Safety vs Priority Inversion (Mars Pathfinder)',
        ],
        coreSummary:
          'Shows how breaking Circular Wait cleanly via global sorted lock order eliminates deadlocks without OS overhead, alongside Priority Inheritance fixes.',
        formulasOrPatterns:
          'lock(min(a, b)) -> lock(max(a, b)) guarantees a cycle-free lock DAG; tryLock(timeout) + randomized jitter stops symmetrical livelocks.',
        pitfallsAndTraps:
          'Banker Algorithm requires static upfront max-need declarations unavailable in dynamic OS workloads; priority inversion starves high-priority responders behind low-priority mutex holders.',
        sampleQAs: [
          'Compare Deadlock, Livelock, and Starvation with concrete systems triggers.',
          'List the 4 Coffman conditions and give a production fix for each.',
          'Explain Priority Inversion using the 1997 Mars Pathfinder bug and Priority Inheritance.',
        ],
      },
      {
        moduleOrder: 5,
        title: 'Module 5: Virtual Memory, Paging, Page Replacement & TLB',
        level: 'Intermediate -> Advanced',
        estimatedMinutes: 65,
        keyConcepts: [
          'MMU isolation & demand paging',
          '4-level sparse page tables (PML4->PT)',
          'TLB + ASID/PCID & IPI TLB Shootdowns',
          'Minor vs Major Page Fault EAT math',
          'Belady Anomaly, Clock LRU & Thrashing',
        ],
        coreSummary:
          'Explains why 64-bit kernels compact address spaces via 4-level page trees, cache translations in associative TLBs, and evade Thrashing with Clock working-set bounds.',
        formulasOrPatterns:
          'EAT = hitRate * (tlb + mem) + (1 - hitRate) * (tlb + levels * mem); 2 MB HugePages shrink TLB miss bursts.',
        pitfallsAndTraps:
          'Naive FIFO suffers Belady Anomaly when adding RAM; munmap() across 64 cores triggers costly Inter-Processor Interrupt TLB shootdowns.',
        sampleQAs: [
          'Why is a flat single-level page table unusable on 64-bit CPUs?',
          'Why do hardware MMUs approximate LRU via Clock (R/D bits) instead of linked lists?',
          'Explain TLB Shootdowns across multi-core CPUs and how PCID + HugePages help.',
        ],
      },
      {
        moduleOrder: 6,
        title: 'Module 6: File Systems, I/O Multiplexing & Linux Performance',
        level: 'Advanced',
        estimatedMinutes: 65,
        keyConcepts: [
          'select / poll vs epoll (RB-tree + ready list)',
          'io_uring shared lock-free SQ/CQ rings',
          'Buffered Page Cache vs O_DIRECT + fsync',
          'Zero-copy sendfile() DMA path',
          'Inodes, hard/symlinks, ext4 journaling vs CoW',
        ],
        coreSummary:
          'Maps high-concurrency server socket readiness from O(N) poll scans to O(1) epoll and zero-syscall io_uring, plus storage crash safety and double-caching avoidance.',
        formulasOrPatterns:
          'sendfile() slashes read()+write() from 4 copies + 4 context switches down to 2 DMA hops + 2 switches.',
        pitfallsAndTraps:
          'Edge-triggered EPOLLET drains sockets in while(read()) until EAGAIN or forever stalls unread bytes; double-buffering DBs wastes 50% RAM.',
        sampleQAs: [
          'Compare select, poll, epoll, and io_uring at 100k concurrent sockets.',
          'Edge-Triggered vs Level-Triggered epoll: what bug occurs if a handler reads 1 chunk?',
          'Why do PostgreSQL, RocksDB, and MySQL often choose O_DIRECT + fsync()?',
        ],
      },
    ],
    curatedLinks: [
      {
        title: 'Gate Smashers — Complete Operating Systems Playlist',
        channelOrSource: 'Gate Smashers',
        url: 'https://www.youtube.com/playlist?list=PLxCzCOWd7aiGz9donHRrE9I3Mwn6XdP8p',
        kind: 'verified',
        moduleFocus: 'Modules 1–5: Process States, CPU Math, Banker & Paging',
        description: 'Worked scheduling Gantt charts, fork trees, Banker matrices, and page-replacement numericals.',
      },
      {
        title: 'Neso Academy — Operating Systems Full Playlist',
        channelOrSource: 'Neso Academy',
        url: 'https://www.youtube.com/playlist?list=PLBlnK6fEyqRiVhbXDGLXDk_OQAeuVcp2O',
        kind: 'verified',
        moduleFocus: 'Modules 1–5: Thread Models, Semaphores & Virtual Memory',
        description: 'Clean foundational OS lectures covering critical section laws, monitors, and multi-level paging.',
      },
      {
        title: 'Core Dumped — Visual OS, MMU & Concurrency Internals',
        channelOrSource: 'Core Dumped',
        url: 'https://www.youtube.com/@CoreDumpped',
        kind: 'verified',
        moduleFocus: 'Modules 1, 3, 5, 6: Stack/Heap, Mutexes, TLB & I/O',
        description: 'Animated computer architecture visuals dissecting syscalls, atomics, CPU caches, and page tables.',
      },
      {
        title: 'Hussein Nasser — epoll, io_uring & Kernel Storage Internals',
        channelOrSource: 'Hussein Nasser (@hnasr)',
        url: 'https://www.youtube.com/@hnasr',
        kind: 'verified',
        moduleFocus: 'Module 6: Linux I/O, Page Cache & O_DIRECT',
        description: 'Production backend engineering breakdowns of Linux socket queues, io_uring, and filesystem durability.',
      },
      {
        title: 'Search: Memory Barriers, CAS & ABA Concurrency Internals',
        channelOrSource: 'YouTube Search',
        url: 'https://www.youtube.com/results?search_query=memory+barriers+acquire+release+CAS+ABA+problem+concurrency',
        kind: 'search',
        moduleFocus: 'Module 3: Lock-Free CPU Semantics',
        description: 'Targeted video explanations on Acquire/Release fences, store buffers & tagged pointers.',
      },
    ],
  },
  {
    slug: 'dbms-sql',
    title: 'DBMS & Practical SQL',
    subtitle: 'Normalization 1NF–BCNF · ACID & MVCC · B+Trees vs LSM · Optimizer & Joins · CTEs & Window Functions',
    summary:
      'Dual-track database bible uniting relational storage engine internals (Postgres xmin/xmax MVCC vs InnoDB Undo logs, B+Tree page fan-out vs LSM SSTables + Bloom Filters, CBO EXPLAIN plans) with hands-on FAANG SQL lab patterns (Anti-Joins, Recursive CTEs, Top-N, Gaps & Islands).',
    accentHex: '#7C3AED',
    gradientFrom: '#F5F3FF',
    gradientTo: '#EDE9FE',
    level: 'Foundational -> Advanced',
    estimatedMinutes: 360,
    pageCount: 28,
    moduleCount: 6,
    diagramCount: 12,
    qaCount: 36,
    assetFilename: 'dbms-sql.pdf',
    downloadFilename: 'DevTrack-DBMS-and-SQL-Revision-Notes.pdf',
    workspaceRoute: '/readiness/concepts/dbms-sql',
    modules: [
      {
        moduleOrder: 1,
        title: 'Module 1: Relational Modeling, Keys & Normalization (1NF -> BCNF)',
        level: 'Foundational',
        estimatedMinutes: 50,
        keyConcepts: [
          'Super / Candidate / Primary / Alternate Keys',
          'Insertion, Update & Deletion Anomalies',
          '1NF -> 2NF -> 3NF -> BCNF decomposition',
          'Lossless Join & Dependency Preservation',
          'OLTP normalization vs OLAP Star Schemas',
        ],
        coreSummary:
          'Decomposes multi-entity domains cleanly into anomaly-free 3NF/BCNF tables while pinpointing when intentional snapshots (like unit_price_at_purchase) or Star schemas win.',
        formulasOrPatterns:
          'Surrogate monotonic BIGINT/UUIDv7 PKs avoid B+Tree random splits; explicit indexes required on child FK columns in Postgres.',
        pitfallsAndTraps:
          'Storing CSV IDs ruins indexability; cascading deletes across unindexed child FKs stall parent mutations with sequential scans.',
        sampleQAs: [
          'Walk through 2NF, 3NF, and BCNF with a concrete counterexample where 3NF fails BCNF.',
          'Why copy unit_price onto order_items instead of reading strictly via FK?',
          'When intentionally denormalize an OLTP schema — and how guard against stale copies?',
        ],
      },
      {
        moduleOrder: 2,
        title: 'Module 2: ACID, Transactions, Isolation Levels & MVCC Internals',
        level: 'Intermediate -> Advanced',
        estimatedMinutes: 65,
        keyConcepts: [
          'Dirty, Non-Repeatable, Phantom & Write Skew',
          'SQL-92 2PL/Next-Key vs MVCC Snapshots',
          'Postgres Heap (xmin/xmax + VACUUM) vs InnoDB Undo',
          'Serializable Snapshot Isolation (SSI)',
          'WAL Steal / No-Force ARIES recovery',
        ],
        coreSummary:
          'Contrasts PostgreSQL multi-version Heap tuples and InnoDB in-place + Undo rollback segments, proving how MVCC gives lock-free reads and where Write Skew creeps past Snapshot Isolation.',
        formulasOrPatterns:
          'Protect check-then-act invariants with atomic WHERE bal >= amt updates, SELECT FOR UPDATE, or SERIALIZABLE + retry on SQLSTATE 40001.',
        pitfallsAndTraps:
          'Idle open transactions pin old MVCC horizons blocking Postgres VACUUM globally until bloat and freeze storms cascade.',
        sampleQAs: [
          'Contrast PostgreSQL MVCC (Heap + VACUUM) vs MySQL InnoDB MVCC (In-Place + Undo).',
          'Explain Phantom Read vs Write Skew across READ COMMITTED and REPEATABLE READ.',
          'Why does a long-running idle transaction freeze a healthy Postgres database?',
        ],
      },
      {
        moduleOrder: 3,
        title: 'Module 3: Storage Engines, B+Trees, LSM-Trees & Indexing',
        level: 'Intermediate -> Advanced',
        estimatedMinutes: 65,
        keyConcepts: [
          '4-16 KB Slotted Pages (Heap vs Clustered PK)',
          'B+Tree ~500 fan-out & doubly-linked leaves',
          'LSM-Tree WAL + MemTable + SSTables + Bloom',
          'Composite ESR rule (Equality -> Sort -> Range)',
          'Covering INCLUDE, Partial & BRIN indexes',
        ],
        coreSummary:
          'Explains physical page I/O behind read-first B+Tree stores vs write-first LSM compaction engines and teaches exact composite index column ordering.',
        formulasOrPatterns:
          'Index Order Law: Equality cols FIRST -> Sort cols -> Range cols; Index-Only Scans skip Heap visits via Postgres Visibility Map.',
        pitfallsAndTraps:
          'Random UUIDv4 PKs fragment InnoDB clustered B+Tree leaves at 50% fill; wrapping indexed columns in YEAR()/LOWER() breaks SARGability.',
        sampleQAs: [
          'Why use B+Trees over Binary Search Trees or classic B-Trees?',
          'Contrast MySQL InnoDB Clustered PKs vs PostgreSQL Heap + CTID secondary lookups.',
          'Explain the Composite Index Equality -> Sort -> Range rule with (tenant_id, status, created_at).',
        ],
      },
      {
        moduleOrder: 4,
        title: 'Module 4: Query Optimizer, Execution Plans & Join Algorithms',
        level: 'Intermediate -> Advanced',
        estimatedMinutes: 55,
        keyConcepts: [
          'SQL logical evaluation order',
          'Cost-Based Optimizer stats & cardinality MCVs',
          'Index-Only vs Index vs Bitmap Heap vs Seq Scan',
          'Nested Loop vs Grace Hash vs Sort-Merge Joins',
          'Keyset Cursor pagination vs slow OFFSET',
        ],
        coreSummary:
          'Demystifies EXPLAIN (ANALYZE, BUFFERS) choices—when Postgres chooses Bitmap Heap Scans for ~2-15% selectivity and how Hash Joins hash the smaller side in work_mem.',
        formulasOrPatterns:
          'Keyset tie-breaker: WHERE (created_at, id) < (?, ?) ORDER BY created_at DESC, id DESC LIMIT 20 stays O(log N) at page 50,000.',
        pitfallsAndTraps:
          'Stale ANALYZE histograms underestimate 250k actual rows as 50, tricking the planner into catastrophic Nested Loop joins.',
        sampleQAs: [
          'Why does SQL forbid a SELECT alias inside WHERE yet sometimes allow it in ORDER BY?',
          'Explain Bitmap Heap Scan and why it sits cleanly between Index Scan and Seq Scan.',
          'Why does OFFSET 1000000 degrade linearly, and how fix keyset ties?',
        ],
      },
      {
        moduleOrder: 5,
        title: 'Module 5: Practical SQL Query Lab I — Joins, Grouping & CTEs',
        level: 'Intermediate',
        estimatedMinutes: 60,
        keyConcepts: [
          'INNER / LEFT / FULL / CROSS / Self Joins',
          'LEFT JOIN filter inside ON vs WHERE trap',
          'Three-Valued Logic & NOT IN NULL poison',
          'WHERE vs HAVING efficiency & COALESCE',
          'WITH RECURSIVE org/tree traversal & dedup',
        ],
        coreSummary:
          'Turns common SQL interview failures into clean muscle memory: NULL-safe NOT EXISTS anti-joins, correct join grain aggregation, and cycle-guarded Recursive CTEs.',
        formulasOrPatterns:
          'Anti-join cleanly via NOT EXISTS (...) or LEFT JOIN ... WHERE right.id IS NULL; use COALESCE(SUM(x), 0) on outer joins.',
        pitfallsAndTraps:
          'Putting right-table checks inside WHERE destroys LEFT JOIN unmatched rows; single NULL in subquery empties NOT IN results.',
        sampleQAs: [
          'Why does SELECT * FROM a WHERE a.id NOT IN (SELECT b.id FROM b) return 0 rows on 1 NULL?',
          'What breaks when moving a right-table filter from ON into WHERE in a LEFT JOIN?',
          'How does WITH RECURSIVE execute and prevent infinite cycles on corrupt graphs?',
        ],
      },
      {
        moduleOrder: 6,
        title: 'Module 6: Practical SQL Query Lab II — Window Functions & Analytics',
        level: 'Intermediate -> Advanced',
        estimatedMinutes: 65,
        keyConcepts: [
          'OVER (PARTITION BY ... ORDER BY ...)',
          'ROW_NUMBER vs RANK vs DENSE_RANK ties',
          'LAG / LEAD & CTE outer filtering',
          'ROWS BETWEEN vs default RANGE jump trap',
          'Top-N Per Group, Sessionization & Streaks',
        ],
        coreSummary:
          'Covers analytical window patterns asked across backend & data loops: Top-3 per department, Day-over-Day deltas, moving averages with ROWS BETWEEN, and Gaps & Islands streaks.',
        formulasOrPatterns:
          'Gaps & Islands anchor: SELECT DISTINCT user_id, dt -> dt - (ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY dt) * INTERVAL 1 day).',
        pitfallsAndTraps:
          'Window SUM() OVER (ORDER BY day) defaults to RANGE merging duplicate dates into sudden step jumps; filtering window outputs requires CTE/subquery wrapping.',
        sampleQAs: [
          'Compare ROW_NUMBER(), RANK(), and DENSE_RANK() for 2nd Highest Distinct Salary.',
          'Why can SUM(amt) OVER (ORDER BY day) jump unexpectedly vs ROWS BETWEEN?',
          'Walk through the Gaps & Islands (Date - ROW_NUMBER) streak pattern and its dedup trap.',
        ],
      },
    ],
    curatedLinks: [
      {
        title: 'Gate Smashers — Full DBMS Playlist (Keys, 3NF, ACID & B+Trees)',
        channelOrSource: 'Gate Smashers · DBMS',
        url: 'https://www.youtube.com/playlist?list=PLxCzCOWd7aiFAN6I8CuViBuCdJgiOkT2Y',
        kind: 'verified',
        moduleFocus: 'Modules 1–4: Normalization, Schedules & Indexing',
        description: 'Complete DBMS lecture series covering keys, functional dependencies, conflict serializability, and B+Tree block factors.',
      },
      {
        title: 'Gate Smashers — SQL Queries, Joins & Subqueries Playlist',
        channelOrSource: 'Gate Smashers · SQL',
        url: 'https://www.youtube.com/playlist?list=PLxCzCOWd7aiHqU4HKL7-SITyuSIcD93id',
        kind: 'verified',
        moduleFocus: 'Modules 5–6: Joins, HAVING, EXISTS & Analytical SQL',
        description: 'Worked SQL examples spanning nested subqueries, GROUP BY vs HAVING, self-joins, and ranking questions.',
      },
      {
        title: 'CMU 15-445 Database Systems (Andy Pavlo)',
        channelOrSource: 'CMU Database Group (@CMUDatabaseGroup)',
        url: 'https://www.youtube.com/@CMUDatabaseGroup',
        kind: 'verified',
        moduleFocus: 'Modules 2–4: Slotted Pages, B+Trees, MVCC, ARIES & Grace Hash Join',
        description: 'Canonical university deep dives into database storage, latch crabbing, 2PL, MVCC, and cost optimization.',
      },
      {
        title: 'Hussein Nasser — Postgres Internals, Indexing & EXPLAIN',
        channelOrSource: 'Hussein Nasser (@hnasr)',
        url: 'https://www.youtube.com/@hnasr',
        kind: 'verified',
        moduleFocus: 'Modules 1–4, 6: Postgres vs InnoDB, UUIDv4 Splits & EXPLAIN',
        description: 'Backend database breakdowns analyzing clustered vs heap tables, Bitmap scans, VACUUM, and query plans.',
      },
      {
        title: 'StrataScratch — Real FAANG SQL Interview Walkthroughs',
        channelOrSource: 'StrataScratch (@stratascratch)',
        url: 'https://www.youtube.com/@stratascratch',
        kind: 'verified',
        moduleFocus: 'Modules 5–6: CTEs, Window Functions & Top-N Patterns',
        description: 'Real Meta/Uber/Stripe SQL interview queries solved step-by-step with CTEs and window frames.',
      },
      {
        title: 'Search: LSM-Tree SSTables, Bloom Filters & Leveled Compaction',
        channelOrSource: 'YouTube Search',
        url: 'https://www.youtube.com/results?search_query=LSM+tree+SSTable+Bloom+filter+compaction+RocksDB',
        kind: 'search',
        moduleFocus: 'Module 3: Write-Optimized Storage Engines',
        description: 'Deep dives on MemTable flushing, read amplification, tombstones, and leveled vs size-tiered compaction.',
      },
    ],
  },
  {
    slug: 'computer-networks',
    title: 'Computer Networks',
    subtitle: 'OSI/TCP-IP & Subnetting · TCP Congestion & TIME_WAIT · QUIC & Sockets · HTTP/3 & CORS · DNS/BGP/LB · TLS 1.3',
    summary:
      'Packet-to-kernel networking guide pairing Wireshark foundations (CIDR subnet math, ARP, 3-way handshake, BDP window scaling, CUBIC vs BBR) with production infrastructure (QUIC 0-RTT & migration, SO_REUSEPORT, HTTP/2->3, CORS/ETag, Anycast BGP, L4 DSR vs L7 LB, TLS 1.3 PFS).',
    accentHex: '#0284C7',
    gradientFrom: '#F0F9FF',
    gradientTo: '#E0F2FE',
    level: 'Foundational -> Advanced',
    estimatedMinutes: 330,
    pageCount: 25,
    moduleCount: 6,
    diagramCount: 12,
    qaCount: 36,
    assetFilename: 'computer-networks.pdf',
    downloadFilename: 'DevTrack-Computer-Networks-Revision-Notes.pdf',
    workspaceRoute: '/readiness/concepts/computer-networks',
    modules: [
      {
        moduleOrder: 1,
        title: 'Module 1: OSI vs TCP/IP Layers, Encapsulation, ARP & Subnetting',
        level: 'Foundational',
        estimatedMinutes: 50,
        keyConcepts: [
          '7 OSI vs 4 TCP/IP model layers',
          'PDUs (Segment/Datagram -> Packet -> Frame)',
          'End-to-end IP vs hop-by-hop MAC + ARP',
          'IPv4 CIDR (/23, /24, /26, /28) host math',
          'NAT/PAT 5-tuple translation & IPv6',
        ],
        coreSummary:
          'Traces how payloads wrap top-down into MTU-sized Ethernet frames while L3 routers swap L2 MACs per hop via ARP and NAT/PAT multiplexes private LAN hosts cleanly.',
        formulasOrPatterns:
          'Usable Hosts = 2^(32 - prefix) - 2; keep MSS <= 1460 B (1500 MTU - 20B IP - 20B TCP) to prevent blackholed VPN fragmentation.',
        pitfallsAndTraps:
          'Routing globally on flat 48-bit MAC addresses cannot aggregate prefixes; blackholing ICMP PMTUD breaks large HTTPS payloads over GRE/VXLAN.',
        sampleQAs: [
          'Why do computers need BOTH a MAC address and an IP address?',
          'Given 10.20.4.0/23, how many usable host IPs exist and what is the broadcast address?',
          'Compare a Collision Domain vs a Broadcast Domain across Hubs, L2 Switches, and L3 Routers.',
        ],
      },
      {
        moduleOrder: 2,
        title: 'Module 2: TCP Internals — Handshake, Teardown, Flow & Congestion',
        level: 'Intermediate -> Advanced',
        estimatedMinutes: 65,
        keyConcepts: [
          'TCP flags, sequence offsets & 3-Way Handshake',
          '4-Way Teardown & 2xMSL TIME_WAIT safety',
          'Flow RWND vs Congestion CWND & BDP math',
          'Slow Start, 3-Dup-ACK Fast Recovery & RTO collapse',
          'CUBIC vs BBR & Nagle + Delayed ACK stall',
        ],
        coreSummary:
          'Unpacks exact TCP reliability state transitions, why 2xMSL TIME_WAIT guards stale stray segments, and how BDP * Window Scaling keeps fat WAN links saturated.',
        formulasOrPatterns:
          'BDP = Bandwidth x RTT (1 Gbps x 80 ms = 10 MB -> needs RFC 7323 Window Scaling!); In-Flight Cap = min(RWND, CWND).',
        pitfallsAndTraps:
          'Short unpooled HTTP calls exhaust ephemeral ports in TIME_WAIT; Nagle + Delayed ACK injects symmetric 40ms-200ms stalls unless TCP_NODELAY is on.',
        sampleQAs: [
          'Why does TCP use a 3-Way Handshake instead of 2-Way, and 4-step teardown?',
          'Why does TIME_WAIT last 2xMSL (~60-120s), and how fix port exhaustion safely?',
          'Explain Bandwidth-Delay Product (BDP) and why a 64 KB window bottlenecks gigabit WANs.',
        ],
      },
      {
        moduleOrder: 3,
        title: 'Module 3: UDP, QUIC, BSD Sockets & High-Concurrency Networking',
        level: 'Intermediate -> Advanced',
        estimatedMinutes: 55,
        keyConcepts: [
          'Minimal 8B UDP datagram semantics',
          'TCP packet-loss HoL vs QUIC independent streams',
          'QUIC 64-bit Connection ID mobile roaming',
          'Linux SYN Queue vs Accept Queue (somaxconn)',
          'SO_REUSEADDR vs SO_REUSEPORT multi-worker scaling',
        ],
        coreSummary:
          'Shows how QUIC moves reliable stream multiplexing and TLS 1.3 into user space over UDP to eliminate cross-stream HoL, plus Linux listen() accept-queue tuning.',
        formulasOrPatterns:
          '1 server port :443 handles 1M+ clients because kernel demultiplexes distinct 4-tuples (srcIP, srcPort, dstIP, 443).',
        pitfallsAndTraps:
          'Stalled workers overflowing somaxconn Accept Queue cause silent SYN drops or ignored ACKs; expecting 1 TCP recv() == 1 send() ignores stream framing.',
        sampleQAs: [
          'Can a single server port :443 accept 1,000,000 concurrent TCP clients if ports are 16-bit?',
          'Why was QUIC built over UDP instead of changing TCP in OS kernels directly?',
          'Compare SO_REUSEADDR vs SO_REUSEPORT in high-throughput multi-core servers.',
        ],
      },
      {
        moduleOrder: 4,
        title: 'Module 4: HTTP Evolution (1.1 -> 2 -> 3), Caching, CORS & Real-Time',
        level: 'Intermediate',
        estimatedMinutes: 55,
        keyConcepts: [
          'Safe vs Idempotent methods & 301/308/401/403/5xx',
          'HTTP/1.1 6-conn cap -> H2 HPACK -> H3 QUIC',
          'Cache-Control, ETag/304 & stale-while-revalidate',
          'CORS Preflight OPTIONS + Credentials wildcard rule',
          'Polling vs SSE vs WebSockets vs gRPC',
        ],
        coreSummary:
          'Connects wire protocol evolution directly to web engineering primitives: caching headers, CORS preflight traps, sticky stateful WebSockets vs HTTP/2 SSE.',
        formulasOrPatterns:
          'Keep backend keepAliveTimeout > Load Balancer idle timeout (e.g., 65s vs 60s) to stop Keep-Alive 502 races; use Idempotency-Key on POST.',
        pitfallsAndTraps:
          'Domain sharding slows down HTTP/2; Access-Control-Allow-Origin: * fails browsers whenever Access-Control-Allow-Credentials: true is set.',
        sampleQAs: [
          'Contrast 401 vs 403, 301 vs 308, and 502 vs 503 vs 504 during incidents.',
          'Explain when CORS triggers OPTIONS preflight and why wildcard * fails with cookies.',
          'When pick Server-Sent Events (SSE) over WebSockets?',
        ],
      },
      {
        moduleOrder: 5,
        title: 'Module 5: DNS Resolution, Anycast CDN, BGP Routing & Load Balancing',
        level: 'Intermediate -> Advanced',
        estimatedMinutes: 55,
        keyConcepts: [
          'A/AAAA/CNAME apex restriction/MX/TXT/SRV',
          'Iterative Root -> TLD -> Auth DNS + negative TTL',
          'Anycast BGP multi-PoP shortest AS routing',
          'CDN Pull request coalescing & cache invalidation',
          'L4 NAT vs L4 Direct Server Return vs L7 Proxy',
        ],
        coreSummary:
          'Explains global edge ingress from recursive DNS resolution and Anycast BGP prefix announcements down to high-bandwidth Direct Server Return vs smart L7 routing.',
        formulasOrPatterns:
          'Pre-drop DNS TTLs to 30-60s 24h before planned cutovers; L4 DSR bypasses LB on massive video egress.',
        pitfallsAndTraps:
          'CNAME at zone apex breaks sibling MX/NS records (use ALIAS flattening); L4 load balancers unbalance long-lived multiplexed gRPC/HTTP2 streams.',
        sampleQAs: [
          'Why cannot a standard CNAME record sit at your apex domain alongside MX records?',
          'How does Anycast + BGP allow 1.1.1.1 to share ONE IP cleanly across 300+ cities?',
          'Contrast L4 NAT vs L4 DSR vs L7 Reverse Proxy — why does L4 unbalance gRPC?',
        ],
      },
      {
        moduleOrder: 6,
        title: 'Module 6: TLS 1.3 Cryptography, Certificates (PKI) & Security',
        level: 'Intermediate -> Advanced',
        estimatedMinutes: 60,
        keyConcepts: [
          'Hybrid Asymmetric auth + Symmetric AEAD bulk cipher',
          'ECDHE Perfect Forward Secrecy (PFS)',
          'TLS 1.2 (2-RTT) vs TLS 1.3 (1-RTT / 0-RTT replay risk)',
          'X.509 CA chain (Root -> Intermediate -> Leaf)',
          'SNI, OCSP Stapling, mTLS & SYN Cookies',
        ],
        coreSummary:
          'Details why modern TLS couples fast hardware AEAD encryption with ephemeral ECDHE keys for Forward Secrecy, 1-RTT KeyShare latency wins, and strict zero-trust mTLS.',
        formulasOrPatterns:
          'Reject TLS 1.3 0-RTT early data cleanly on non-idempotent POST endpoints; always serve complete Intermediate CA chain bundles.',
        pitfallsAndTraps:
          'Static RSA key exchange allows retroactive traffic decryption if private keys leak years later; omitting Intermediate CA breaks strict mobile/backend TLS verification.',
        sampleQAs: [
          'Why does TLS combine slow asymmetric cryptography with fast symmetric AEAD ciphers?',
          'What is Perfect Forward Secrecy (PFS), and why did TLS 1.3 ban static RSA transport?',
          'Trace how TLS 1.3 reaches 1-RTT — and why must 0-RTT stay disabled on /transfer?',
        ],
      },
    ],
    curatedLinks: [
      {
        title: 'Ben Eater — Networking First Principles & Packet Capture',
        channelOrSource: 'Ben Eater',
        url: 'https://www.youtube.com/playlist?list=PLowKtXNTBypH19whXTVoG3oKSuOcw_XeW',
        kind: 'verified',
        moduleFocus: 'Modules 1–2: Ethernet, ARP, IP, TCP 3-Way Handshake',
        description: 'Packet-level hardware & Wireshark walkthroughs of framing, routing, sequence offsets & teardown.',
      },
      {
        title: 'Gate Smashers — Complete Computer Networks Playlist',
        channelOrSource: 'Gate Smashers',
        url: 'https://www.youtube.com/playlist?list=PLxCzCOWd7aiGFBD2-2joCpWOLUrDLvVV_',
        kind: 'verified',
        moduleFocus: 'Modules 1–6: OSI, Subnetting, Sliding Window, DNS, BGP & PKI',
        description: 'Complete interview & GATE coverage of subnet math, congestion windows, routing & crypto basics.',
      },
      {
        title: 'Neso Academy — Subnetting, CIDR & Network Layer Playlist',
        channelOrSource: 'Neso Academy',
        url: 'https://www.youtube.com/playlist?list=PLBlnK6fEyqRgMCUAG0XRw78UA8qnv6jEx',
        kind: 'verified',
        moduleFocus: 'Module 1: OSI Layers, CIDR & Addressing',
        description: 'Structured foundational lectures on IPv4 classes, CIDR masks, MAC vs IP, and layer multiplexing.',
      },
      {
        title: 'Hussein Nasser — TCP Kernel Queues, QUIC, HTTP/3 & TLS',
        channelOrSource: 'Hussein Nasser (@hnasr)',
        url: 'https://www.youtube.com/@hnasr',
        kind: 'verified',
        moduleFocus: 'Modules 2–6: TIME_WAIT, SO_REUSEPORT, L4/L7 LB & TLS 1.3',
        description: 'Production Linux socket deep dives covering accept queues, Nagle stalls, gRPC LB, and SNI/OCSP.',
      },
      {
        title: 'ByteByteGo — HTTP/3, Anycast CDN & HTTPS Visual Explainers',
        channelOrSource: 'ByteByteGo (@ByteByteGo)',
        url: 'https://www.youtube.com/@ByteByteGo',
        kind: 'verified',
        moduleFocus: 'Modules 3–6: QUIC, WebSockets/gRPC, Maglev DSR & PKI',
        description: 'Clean animated architecture diagrams for modern web protocols, CDNs, load balancers & TLS flows.',
      },
      {
        title: 'Search: TLS 1.3 Handshake ECDHE Forward Secrecy & mTLS',
        channelOrSource: 'YouTube Search',
        url: 'https://www.youtube.com/results?search_query=TLS+1.3+handshake+ECDHE+forward+secrecy+0-RTT+mTLS+explained',
        kind: 'search',
        moduleFocus: 'Module 6: Cryptography & Security',
        description: 'Curated search results inspecting ClientHello key_share negotiation and zero-trust mTLS rotation.',
      },
    ],
  },
  {
    slug: 'system-design',
    title: 'System Design',
    subtitle: 'Estimation & CAP/PACELC · Edge & Rate Limiting · Storage & Sharding · Caching · Messaging · Case Studies',
    summary:
      'Senior-bar distributed architecture handbook aligned to roadmap.sh/system-design & liquidslr/system-design-notes: latency math & 9s budgets, Redis Lua rate limiters, consistent hashing & S3 multipart, W-TinyLFU & singleflight, Kafka zero-copy & Outbox CDC, plus 5 full blueprints.',
    accentHex: '#4F46E5',
    gradientFrom: '#EEF2FF',
    gradientTo: '#E0E7FF',
    level: 'Foundational -> Advanced',
    estimatedMinutes: 365,
    pageCount: 25,
    moduleCount: 6,
    diagramCount: 12,
    qaCount: 36,
    assetFilename: 'system-design.pdf',
    downloadFilename: 'DevTrack-System-Design-Revision-Notes.pdf',
    workspaceRoute: '/readiness/concepts/system-design',
    modules: [
      {
        moduleOrder: 1,
        title: 'Module 1: Foundations, Back-of-the-Envelope Math & Consistency',
        level: 'Foundational',
        estimatedMinutes: 50,
        keyConcepts: [
          'Vertical vs horizontal scaling limits',
          'SLI/SLO/SLA & 99.99% (52.6m/yr) budgets',
          'Latency numbers (RAM 100ns vs SSD vs WAN)',
          'DAU -> Avg/Peak QPS, 5-yr Storage & Bandwidth math',
          'CAP under Partition & PACELC (PC/EC vs PA/EL)',
        ],
        coreSummary:
          'Translates product DAU and latency targets into concrete compute/cache sizing in minutes while grounding consistency trade-offs in CAP, PACELC, and Linearizable vs Causal order.',
        formulasOrPatterns:
          '10M req/day ~ 115 avg QPS (3x-5x Peak); 20% Pareto working-set rule guides hot Redis cluster RAM allocation.',
        pitfallsAndTraps:
          'Sizing strictly on average QPS triggers flash-crowd meltdowns; chaining 5 synchronous 99.9% dependencies drops compound SLA to ~99.5%.',
        sampleQAs: [
          'Why does 99.99% availability demand active cross-AZ failover & low fan-out?',
          'How fix Read-Your-Own-Writes after a profile edit without losing read replica scaling?',
          'Contrast Strong Consistency (Linearizability) vs Causal Consistency with a concrete bug.',
        ],
      },
      {
        moduleOrder: 2,
        title: 'Module 2: Networking Edge, API Gateways, LB & Distributed Rate Limiting',
        level: 'Intermediate -> Advanced',
        estimatedMinutes: 60,
        keyConcepts: [
          'GeoDNS vs BGP Anycast CDN (Push vs Pull)',
          'L4 NAT/DSR vs L7 Reverse Proxy',
          'API Gateway & BFF centralization',
          'Token/Leaky Bucket vs Sliding Window Log/Counter',
          'Atomic Redis Lua limiters & fail-open vs closed',
        ],
        coreSummary:
          'Builds edge ingress topologies stacking L4 NLB/DSR with TLS-terminating L7 Envoy/ALB proxies and atomic single-round-trip Redis Lua rate limiters.',
        formulasOrPatterns:
          'Sliding Window Counter: prev_count * (1 - elapsed/window) + curr_count gives O(1) memory smoothing without boundary 2x bursts.',
        pitfallsAndTraps:
          'Un-atomic Redis GET+SET races under parallel API workers; failing-closed during Redis control-plane hiccups blacks out valid user logins.',
        sampleQAs: [
          'Why do naive GET+SET Redis rate limits fail concurrently, and how do Lua scripts fix it?',
          'Should a Rate Limiter fail-open or fail-closed if the Redis cluster goes down?',
          'Compare Push CDN vs Pull CDN — and how invalidate a leaked asset instantly?',
        ],
      },
      {
        moduleOrder: 3,
        title: 'Module 3: Data Storage Engines, Replication, Sharding & Blob Storage',
        level: 'Intermediate -> Advanced',
        estimatedMinutes: 65,
        keyConcepts: [
          'Polyglot DB selection (SQL/KV/Wide-Col/Search)',
          'B+Tree reads vs LSM-Tree write throughput',
          'Single/Multi-Leader & Leaderless Dynamo W+R>N',
          'Consistent Hashing Rings + Vnodes & Hot-Key Salt',
          'Split-brain Fencing Tokens & S3 Pre-Signed Uploads',
        ],
        coreSummary:
          'Unifies partition scaling, quorum durability math, and direct-to-S3 multipart uploads so multi-GB media payloads bypass API application servers entirely.',
        formulasOrPatterns:
          'W + R > N (N=3, W=2, R=2) overlaps read/write quorums; Hot-key suffix salting (key#0..#9) scatters viral celebrity spikes.',
        pitfallsAndTraps:
          'Even W+R>N can briefly serve stale reads before Read Repair completes; proxy-buffering 10 GB uploads inside Node/API pods causes OOM crashes.',
        sampleQAs: [
          'How design a DynamoDB/Cassandra partition key when one celebrity gets 500k writes/sec?',
          'Under Dynamo N=3, W=2, R=2, can a client STILL read stale data?',
          'What is Split-Brain during DB failover, and how do Consensus + Fencing Tokens stop corruption?',
        ],
      },
      {
        moduleOrder: 4,
        title: 'Module 4: Distributed Caching Strategies, Eviction & Resilience',
        level: 'Intermediate -> Advanced',
        estimatedMinutes: 55,
        keyConcepts: [
          'L1 Caffeine (~50 ns) + L2 Redis (~0.5 ms)',
          'Cache-Aside vs Write-Through / Write-Back',
          'LRU vs LFU vs W-TinyLFU (scan resistance)',
          'Penetration (Bloom) / Stampede (Singleflight) / Avalanche (Jitter)',
          'Redis Cluster 16,384 hash slots & RDB vs AOF',
        ],
        coreSummary:
          'Eliminates cascading origin meltdowns by pairing Cache-Aside invalidation ordering with Bloom negative filters, Singleflight request coalescing, and randomized TTL jitter.',
        formulasOrPatterns:
          'Invalidate cache AFTER DB commit (Write DB -> DEL Cache) rather than setting cache upfront; apply +-15% TTL Jitter globally.',
        pitfallsAndTraps:
          'Pure LRU flushes hot keys on 1-time table scans; Write-Back in-memory queues silently lose recent customer updates on node crash.',
        sampleQAs: [
          'Why is Update DB -> DELETE Cache safer than Update DB -> SET Cache concurrently?',
          'Distinguish Cache Penetration, Stampede, and Avalanche with exact mitigations.',
          'Why does pure LRU suffer on scan bursts, and how does W-TinyLFU solve it?',
        ],
      },
      {
        moduleOrder: 5,
        title: 'Module 5: Asynchronous Messaging, Event Streaming, IDs & Sagas',
        level: 'Intermediate -> Advanced',
        estimatedMinutes: 65,
        keyConcepts: [
          'RabbitMQ/SQS task queues vs Kafka partitioned logs',
          'At-Least-Once + Idempotent Consumers + DLQ',
          'Snowflake 64-bit time-ordered IDs & UUIDv7',
          'Dual-Write Bug & Transactional Outbox + Debezium CDC',
          'Blocking 2PC vs Saga Choreography/Orchestration',
        ],
        coreSummary:
          'Fixes cross-service reliability pitfalls using zero-copy Kafka log partitions, Debezium CDC WAL tailing out of local SQL Outbox tables, Poison Pill DLQs, and Sagas.',
        formulasOrPatterns:
          'Snowflake 64-bit = 41b epoch ms (69 yrs) + 10b machine/datacenter ID + 12b per-ms seq (4096 IDs/ms/node).',
        pitfallsAndTraps:
          'Calling DB.commit() then kafka.send() directly loses events on crashes (Dual-Write Bug); 1 poisoned unparseable message stalls its Kafka consumer indefinitely without DLQ.',
        sampleQAs: [
          'Compare RabbitMQ/SQS vs Apache Kafka — when does each win clearly?',
          'Trace the Dual-Write bug and explain why Transactional Outbox + Debezium CDC fixes it.',
          'Why do microservices favor Saga Patterns over Two-Phase Commit (2PC)?',
        ],
      },
      {
        moduleOrder: 6,
        title: 'Module 6: Resiliency Patterns, Observability & End-to-End Case Studies',
        level: 'Advanced',
        estimatedMinutes: 70,
        keyConcepts: [
          'Exponential Backoff + Full Jitter',
          'Circuit Breaker, Bulkheads & LIFO Load Shedding',
          'RED / USE Metrics & OpenTelemetry trace spans',
          'Case Studies: URL Shortener & Hybrid News Feed',
          'Chat Ordering, Priority Notify, Video HLS & Double-Entry Ledger',
        ],
        coreSummary:
          'Applies every prior module inside senior interview walkthroughs spanning fail-fast Bulkheads, Hybrid celebrity feed fan-out, WhatsApp/Discord ordering, OTP vs blast isolation, and immutable Ledgers.',
        formulasOrPatterns:
          'Full Jitter = rand(0, min(cap, base * 2^attempt)); LIFO Load Shedding drops stale queued requests first under 5x spikes.',
        pitfallsAndTraps:
          'Sharing one global Kafka notification topic lets 10M promo emails starve 2FA OTPs; overwriting balance floats corrupts financial ledgers.',
        sampleQAs: [
          'Design a URL Shortener cleanly — why avoid MD5 truncation and when use 301 vs 302?',
          'Walk through Twitter/X Hybrid News Feed fan-out for 50M-follower celebrities in <50ms.',
          'Design a Scalable Notification System isolating critical OTPs from bulk marketing blasts.',
        ],
      },
    ],
    curatedLinks: [
      {
        title: 'Hello Interview — System Design Framework & Staff Case Studies',
        channelOrSource: 'Hello Interview (@hello_interview)',
        url: 'https://www.youtube.com/@hello_interview',
        kind: 'verified',
        moduleFocus: 'Modules 1–2, 5–6: Delivery Framework, Rate Limiter, Feed & Chat',
        description: 'Official Staff-engineer channel covering estimation pacing, deep-dive framing, News Feed, and Chat.',
      },
      {
        title: 'Jordan Has No Life — CAP, LSM vs B+Tree, Caching & Kafka Internals',
        channelOrSource: 'Jordan Has No Life (@jordanhasnolife5163)',
        url: 'https://www.youtube.com/@jordanhasnolife5163',
        kind: 'verified',
        moduleFocus: 'Modules 1, 3, 4, 5: Consistency, Dynamo, TinyLFU & Outbox',
        description: 'DDIA-depth systems breakdowns on Linearizability, Quorums, Consistent Hashing, Eviction & CDC.',
      },
      {
        title: 'ByteByteGo — Rate Limiter, Consistent Hashing, Redis & Sagas',
        channelOrSource: 'ByteByteGo (@ByteByteGo)',
        url: 'https://www.youtube.com/@ByteByteGo',
        kind: 'verified',
        moduleFocus: 'Modules 2–5: Visual Architecture Diagrams',
        description: 'Animated visual explanations of Redis Lua limiters, virtual nodes, S3 multipart, Kafka & Snowflake IDs.',
      },
      {
        title: 'Gaurav Sen — Sharding, Availability & Fan-Out Architecture',
        channelOrSource: 'Gaurav Sen (@gkcs)',
        url: 'https://www.youtube.com/@gkcs',
        kind: 'verified',
        moduleFocus: 'Modules 1, 3, 6: Scaling, Sharding & WhatsApp/Twitter',
        description: 'Classic interviews on horizontal database sharding, celebrity hot spots & messaging architectures.',
      },
      {
        title: 'Hussein Nasser — L4/L7 Load Balancing & Redis Single-Threaded Loop',
        channelOrSource: 'Hussein Nasser (@hnasr)',
        url: 'https://www.youtube.com/@hnasr',
        kind: 'verified',
        moduleFocus: 'Modules 2, 4: Envoy/DSR Proxying & Redis Internals',
        description: 'Backend internals on L4 vs L7 load balancing, Redis epoll/pipelining, and persistence trade-offs.',
      },
      {
        title: 'System Design Fight Club — Messaging, Video & Payment Ledgers',
        channelOrSource: 'System Design Fight Club (@SDFC)',
        url: 'https://www.youtube.com/@SDFC',
        kind: 'verified',
        moduleFocus: 'Module 6: Senior Case Studies',
        description: 'Detailed high-scale walkthroughs of Discord/WhatsApp chat, HLS streaming & payment ledgers.',
      },
      {
        title: 'Search: Transactional Outbox Debezium CDC & Poison Pill DLQ',
        channelOrSource: 'YouTube Search',
        url: 'https://www.youtube.com/results?search_query=transactional+outbox+Debezium+CDC+idempotent+consumer+DLQ',
        kind: 'search',
        moduleFocus: 'Module 5: Reliable Event Streaming',
        description: 'YouTube search results walking through Postgres WAL Debezium CDC relays and DLQ recovery.',
      },
    ],
  },
  {
    slug: 'dsa',
    title: 'Data Structures & Algorithms',
    subtitle: 'Arrays & Sliding Window · Binary Search · Strings & LL · Stacks/Heaps · Trees/Tries · Graphs, Greedy & DP',
    summary:
      'Systematic Parent -> Subtopic algorithmic handbook covering rotations, two pointers, sliding windows, prefix sums, monotonic binary search on answer, KMP & LRU Cache, monotonic stacks & two-heaps median, Morris & bitwise XOR tries, Kahn/DSU/Dijkstra graphs, greedy proofs & Striver A2Z/SDE DP templates.',
    accentHex: '#4F46E5',
    gradientFrom: '#EEF2FF',
    gradientTo: '#E0E7FF',
    level: 'Foundational -> Advanced',
    estimatedMinutes: 350,
    pageCount: 25,
    moduleCount: 6,
    diagramCount: 12,
    qaCount: 36,
    assetFilename: 'dsa.pdf',
    downloadFilename: 'DevTrack-DSA-Revision-Notes.pdf',
    workspaceRoute: '/readiness/dsa?tab=patterns',
    modules: [
      {
        moduleOrder: 1,
        title: 'Module 1: Arrays, Hashing & Subarray Patterns',
        level: 'Foundational -> Inter.',
        estimatedMinutes: 55,
        keyConcepts: [
          'In-place triple-reverse rotations & Dutch National Flag',
          'Converging Two Pointers & O(1) write-index compaction',
          'Fixed & variable amortized O(2N) Sliding Windows',
          'Prefix Sum + HashMap (arbitrary negatives) & Difference Arrays',
          'Kadane maximum subarray & Merge Overlapping Intervals',
        ],
        coreSummary:
          'Pairs cache-friendly contiguous scans with monotonic two-pointer windows, HashMap prefix lookbacks for negative offsets, and O(1) range difference sweeps.',
        formulasOrPatterns:
          'Prefix HashMap count += freq[sum - k] seeded with {0: 1}; Difference Array diff[L] += v, diff[R + 1] -= v.',
        pitfallsAndTraps:
          'Variable Sliding Window fails exact sum == k when arrays contain negative elements; forgetting {0: 1} misses subarrays starting at index 0.',
        sampleQAs: [
          'Why does Sliding Window fail on Subarray Sum == K when negative numbers exist?',
          'Walk through Dutch National Flag 3-way partition invariants cleanly.',
          'How does Boyer-Moore Majority Voting achieve O(1) extra space?',
        ],
      },
      {
        moduleOrder: 2,
        title: 'Module 2: Binary Search & Divide-and-Conquer Sorting',
        level: 'Inter. -> Advanced',
        estimatedMinutes: 55,
        keyConcepts: [
          'Exact match, lower_bound & upper_bound invariants',
          'Rotated Sorted Array search (distinct & duplicate shrink)',
          '2D Matrix O(log(M*N)) flattening vs O(M+N) staircase',
          'Binary Search on Answer Space (F,F,T,T / T,T,F,F)',
          'MergeSort inversion batch count & randomized QuickSelect',
        ],
        coreSummary:
          'Transfers binary search from raw index lookup to arbitrary monotonic feasibility predicates while uniting MergeSort inversion counting and partitioning.',
        formulasOrPatterns:
          'mid = lo + ((hi - lo) >> 1); MergeSort batch inversions += (mid - i + 1) when L[i] > R[j].',
        pitfallsAndTraps:
          'Rotated Search II requires shrinking lo++, hi-- when a[lo] == a[mid] == a[hi]; Reverse Pairs must be swept prior to merging halves.',
        sampleQAs: [
          'Why does tracking ans = mid with lo <= hi prevent infinite loops?',
          'How do you pick bounds for Aggressive Cows vs Allocate Books?',
          'Explain Median of Two Sorted Arrays in O(log min(N, M)).',
        ],
      },
      {
        moduleOrder: 3,
        title: 'Module 3: Strings & Linked Lists',
        level: 'Inter. -> Advanced',
        estimatedMinutes: 55,
        keyConcepts: [
          'Palindrome expand-around-center & fixed 26-char window anagrams',
          'KMP Longest Prefix-Suffix (LPS) table & Rabin-Karp hashing',
          'Dummy head sentinel & Floyd cycle entry proof (L = kC - x)',
          'Reverse Nodes in k-Group & A->A\' random-pointer unweave',
          'LRU Cache O(1) get/put via HashMap + Sentinel DLL',
        ],
        coreSummary:
          'Eliminates quadratic string backtracking via KMP failure jumps and O(N^2) list manipulation bugs via sentinel heads, interleaved clones, and DLL O(1) eviction.',
        formulasOrPatterns:
          'KMP on mismatch while (j > 0) j = lps[j - 1]; Floyd cycle reset slow = head advances equally to cycle entry.',
        pitfallsAndTraps:
          'Evaluating fast->next->next prematurely crashes 1-node lists; LRU put on an existing key at capacity must update without evicting tail->prev.',
        sampleQAs: [
          'Prove why resetting slow = head finds the Linked List cycle entry.',
          'Why does KMP build its LPS array in O(M) worst-case time?',
          'How does LRU Cache pair HashMap lookups with a Doubly Linked List?',
        ],
      },
      {
        moduleOrder: 4,
        title: 'Module 4: Stacks, Queues & Heaps (Priority Queues)',
        level: 'Inter. -> Advanced',
        estimatedMinutes: 55,
        keyConcepts: [
          'Balanced parentheses & O(1) Min Stack encoded deltas',
          'Monotonic Stack: Next Greater Element & Largest Rectangle Histogram',
          'Circular Ring Buffer & Monotonic Deque (Sliding Window Max)',
          'Binary Heap Floyd O(N) bottom-up heapify siftDown',
          'Top-K Min-Heap size K, K-Way Merge & Two-Heaps Median',
        ],
        coreSummary:
          'Resolves nearest boundary queries in linear time via monotonic index stacks/deques while bounding streaming Top-K and median maintenance in logarithmic time.',
        formulasOrPatterns:
          'Histogram width = st.empty() ? i : i - st.top() - 1; Two-Heaps keep MaxHeap size == MinHeap or +1.',
        pitfallsAndTraps:
          'Pushing values instead of indices breaks width & sliding window expiry checks; building Top-K Largest with a Max-Heap wastes O(N) RAM.',
        sampleQAs: [
          'Why does bottom-up buildHeap run in O(N) instead of O(N log N)?',
          'How does Largest Rectangle in Histogram flush remaining stack bars?',
          'How do Two Heaps maintain an exact streaming median in O(log N)?',
        ],
      },
      {
        moduleOrder: 5,
        title: 'Module 5: Recursion, Backtracking, Trees, BSTs & Tries',
        level: 'Inter. -> Advanced',
        estimatedMinutes: 60,
        keyConcepts: [
          'Sorted duplicate pruning (i > idx && a[i] == a[i-1])',
          'Binary tree level-order traversal with a queue (BFS), tree DFS, and Morris O(1) space threading',
          'Diameter, Max Path Sum (clamp max(0, L/R)) & LCA bubble',
          'BST range validation (min, max) & 2-swap Inorder recovery',
          'Prefix Trie & MSB 31-bit Bitwise XOR Maximization Trie',
        ],
        coreSummary:
          'Binary tree level-order traversal visits nodes one depth at a time using a FIFO queue. At each level, record the queue size, then dequeue that many nodes and enqueue their non-null children from left to right. Each node is visited once, so time is O(N) and queue space is O(W), where W is the maximum tree width. Tree DP separates single-branch return values from global fork updates, Morris traversal threads the tree in O(1) auxiliary space, and tries accelerate dictionary and bitwise XOR queries to linear bit depth.',
        formulasOrPatterns:
          'Tree DP returns node + max(0, L, R) while updating global ans = max(ans, node + max(0,L) + max(0,R)); XOR queries branch MSB 30 -> 0.',
        pitfallsAndTraps:
          'Checking only direct children fails BST validation; allowing negative branch weights drags down Max Path Sum totals.',
        sampleQAs: [
          'Prove why Morris Inorder runs in O(N) time despite walking predecessor chains.',
          'How do you recover a BST with two swapped nodes in O(1) extra space?',
          'Why must a Bitwise XOR Trie traverse bits from MSB 30 down to LSB 0?',
        ],
      },
      {
        moduleOrder: 6,
        title: 'Module 6: Graphs, Greedy & Dynamic Programming',
        level: 'Advanced · High Impact',
        estimatedMinutes: 70,
        keyConcepts: [
          'Multi-source BFS grids, Bipartite & Directed cycle onPath',
          'Kahn\'s Indegree Topological Sort & DSU rank + path compression',
          'Dijkstra Min-PQ, 0-1 BFS Deque, Bellman-Ford & Kruskal MST',
          'Interval end-time Greedy & Exchange Argument verification',
          '0/1 vs Unbounded 1D Knapsack loop order, LCS/Edit, Stocks & O(N log N) LIS',
        ],
        coreSummary:
          'Routes shortest-path variants across unweighted, 0/1, non-negative, and negative graphs while unifying Greedy proofs and compressed 1D/state-machine DP transitions.',
        formulasOrPatterns:
          '0/1 Knapsack loops w = W down to wt[i]; Unbounded loops forward; LIS patience tails use lower_bound(tails, x).',
        pitfallsAndTraps:
          'Negative edges break Dijkstra permanently once popped; Coin Change greedy fails non-canonical coin sets like {1, 3, 4} for target 6.',
        sampleQAs: [
          'Why does Dijkstra break when negative edge weights exist?',
          'Why iterate capacity backward in 0/1 Knapsack vs forward in Unbounded Knapsack?',
          'Does the tails array in O(N log N) LIS hold the actual subsequence elements?',
        ],
      },
    ],
    curatedLinks: [
      {
        title: 'takeUforward — Striver A2Z DSA & SDE Sheet Video Playlists',
        channelOrSource: 'takeUforward (@takeUforward)',
        url: 'https://www.youtube.com/@takeUforward',
        kind: 'verified',
        moduleFocus: 'Modules 1–6: Complete A2Z Arrays, Binary Search, Trees, Graphs & DP',
        description: 'Official Striver channel covering full intuition-to-code derivations matching takeuforward.org A2Z & SDE Sheets.',
      },
      {
        title: 'NeetCode — Visual DSA Pattern Walkthroughs',
        channelOrSource: 'NeetCode (@NeetCode)',
        url: 'https://www.youtube.com/@NeetCode',
        kind: 'verified',
        moduleFocus: 'Modules 1–6: Sliding Window, Graphs, Backtracking & DP Diagrams',
        description: 'Visual whiteboard explanations emphasizing pattern triggers and optimal interview implementations.',
      },
      {
        title: 'Abdul Bari — Algorithms, Sorting & KMP Recurrences',
        channelOrSource: 'Abdul Bari (@abdul_bari)',
        url: 'https://www.youtube.com/@abdul_bari',
        kind: 'verified',
        moduleFocus: 'Modules 2, 3 & 6: Divide-and-Conquer, KMP LPS & DP Proofs',
        description: 'Deep algorithmic proofs spanning recurrence trees, Master Theorem, KMP prefix table & Greedy/DP principles.',
      },
      {
        title: 'William Fiset — Heaps, Union-Find (DSU) & Shortest Paths',
        channelOrSource: 'William Fiset (@WilliamFiset-videos)',
        url: 'https://www.youtube.com/@WilliamFiset-videos',
        kind: 'verified',
        moduleFocus: 'Modules 4 & 6: Binary Heaps, DSU Path Compression & Graph Algorithms',
        description: 'High-precision animations and production code breakdowns for Heaps, DSU, Dijkstra, Bellman-Ford & MST.',
      },
      {
        title: 'Search: Striver Binary Search on Answer, Morris & LIS O(N log N)',
        channelOrSource: 'YouTube Search',
        url: 'https://www.youtube.com/results?search_query=striver+binary+search+on+answer+morris+traversal+LIS+binary+search',
        kind: 'search',
        moduleFocus: 'Modules 2, 5 & 6: High-Yield Interview Proofs',
        description: 'Curated YouTube search results reviewing F,F,T,T binary search bounds, O(1) Morris threading & LIS tails.',
      },
    ],
  },
];

export const REVISION_SUBJECT_SLUGS: ReadonlyArray<RevisionSubjectSlug> = [
  'oops-lld',
  'operating-systems',
  'dbms-sql',
  'computer-networks',
  'system-design',
  'dsa',
];

export const REVISION_SUBJECTS_CATALOG: RevisionSubjectEntry[] = REVISION_SUBJECTS_INTERNAL.map(
  ({ assetFilename: _asset, ...publicEntry }) => publicEntry
);

export function findRevisionSubject(slug: string): RevisionSubjectInternal {
  const found = REVISION_SUBJECTS_INTERNAL.find((item) => item.slug === slug);
  if (!found) {
    throw new RevisionNotesError(`Unknown revision notes subject "${slug}"`, 404, 'SUBJECT_NOT_FOUND');
  }
  return found;
}

export class RevisionNotesError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 400, code = 'REVISION_NOTES_ERROR') {
    super(message);
    this.name = 'RevisionNotesError';
    this.status = status;
    this.code = code;
  }
}
