import type { ConceptDefinition } from '../concepts.types.js';
import { getCsDiagramSvg } from '../csDiagrams.js';

const MODULE_ID = 'cs-mod-2';
const MODULE_TITLE = 'Module 2: Operating Systems (OS)';
const MODULE_ORDER = 2;

export const CS_MODULE_2: ConceptDefinition[] = [
  {
    id: 'cs-os-processes-threads',
    domain: 'cs-concepts',
    title: 'Processes vs Threads, PCB/TCB & Context Switching',
    subtitle: 'Virtual address space isolation, mode switches & TLB cache warmth',
    level: 'beginner',
    track: 'core-cs',
    subTrack: 'os',
    isOptional: false,
    estimatedMinutes: 15,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 1,
    summary:
      'Processes own isolated virtual memory spaces, PCB metadata, and kernel descriptors; threads share the process code/heap/open files while maintaining independent registers and call stacks for fast intra-process switching.',
    studyNotes: {
      coreDeepDive: [
        'When a process calls `fork()`, the OS creates an isolated Process Control Block (PCB), file descriptor table, and copy-on-write virtual page directory; child mutations never corrupt parent memory.',
        'All threads inside a process share the exact same Code segment, Global Heap, and open file/socket descriptors, owning only private TCB metadata, Program Counter, CPU registers, and call Stack.',
        'Switching between threads of different processes forces a CR3 page-directory swap that flushes/invalidates non-PCID Translation Lookaside Buffer (TLB) entries and warms cold L1/L2 caches.',
      ],
      capacityAndScale: [
        'Each OS thread reserves 1-8 MB of virtual stack space; spawning 20,000 blocking OS threads burns massive RAM and scheduler overhead compared to async epoll event loops or lightweight M:N goroutines (2 KB initial stack).',
        'System calls cross from User Mode (Ring 3) to Kernel Mode (Ring 0), paying CPU register/security mitigation overhead (Spectre/Meltdown KPTI), so batching I/O (io_uring, vectorized readv/writev) dramatically boosts throughput.',
      ],
      failureModes: [
        'One uncaught SIGSEGV / dereference crash inside a multi-threaded C++ worker crashes ALL sibling threads in the same process—browser tabs and Erlang/Postgres workers isolate faults via separate processes instead.',
        'Zombie processes accumulate if parent workers fail to call `wait()`/`waitpid()` on exited children, eventually exhausting system PID limits.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-os-processes-threads'),
    architectureFlow: [
      'Process starts with isolated virtual address space mapped via Page Table Directory (CR3 register) and initial main thread.',
      'Worker threads spawn rapidly sharing heap/file descriptors while reserving only small private stacks and TCBs.',
      'Hardware timer or blocking I/O enters kernel mode (Ring 0) and saves registers/PC into current TCB.',
      'Scheduler restores next runnable TCB; if same process, TLB remains warm (~1-3 us), else CR3 swaps page mappings.',
    ],
    tradeOffs: [
      {
        topic: 'Multi-Process Architecture (Nginx / Chrome Tabs / Postgres)',
        whenToUse: 'Strict crash/security isolation across untrusted tabs or isolated DB connections.',
        whenToAvoid: 'Fine-grained nanosecond shared in-memory graph traversal.',
        alternative: 'Shared-heap worker thread pool + IPC / shared memory',
      },
      {
        topic: 'Thread Pool vs Asynchronous Event Loop / Goroutines',
        whenToUse: 'Thread pool for blocking C FFI/CPU work; Event loop / M:N runtime for 100k+ concurrent idle sockets.',
        whenToAvoid: 'Blocking heavy CPU crypto directly inside a single-threaded Node event loop.',
        alternative: 'Hybrid: non-blocking netpoll + bounded CPU worker pool',
      },
    ],
    scaleBenchmarks: [
      { label: 'Thread vs Process Switch', value: '~1-3 us vs ~10-30 us', note: 'Cold L1/TLB misses amplify cross-process cost' },
      { label: 'OS Thread vs Goroutine Stack', value: '1-8 MB vs 2 KB', note: 'Go grows/shrinks segmented/contiguous stacks dynamically' },
      { label: 'Process Fault Blast Radius', value: 'Isolated vs Shared', note: 'Segfault kills 1 process vs every thread inside it' },
    ],
    youtubeLinks: [
      {
        title: 'Introduction to Operating Systems',
        channel: 'Neso Academy',
        url: 'https://www.youtube.com/watch?v=vBURTt97EkA',
        focus: 'OS kernel boundaries, hardware arbitration & process management overview',
      },
      {
        title: 'L-1.11: Process Vs Threads in Operating System',
        channel: 'Gate Smashers',
        url: 'https://www.youtube.com/watch?v=ITc09gOrqZk',
        focus: 'Clear interview comparison of shared vs private resources across PCBs and TCBs',
      },
      {
        title: 'Threads and Connections | The Backend Engineering Show',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=CZw57SIwgiE',
        focus: 'How OS threads, sockets, epoll and thread pools interact in real backend servers',
      },
    ],
    rapidQA: [
      {
        id: 'cs-os-proc-q1',
        question: 'Which memory segments are shared vs private among threads of the same process?',
        answer:
          'Shared: Text/Code segment, Data/Global variables, Heap, and open File Descriptors. Private per thread: Call Stack, CPU Registers, Program Counter, signal mask, and Thread-Local Storage.',
      },
      {
        id: 'cs-os-proc-q2',
        question: 'Why does switching processes cost noticeably more than switching sibling threads?',
        answer:
          'Switching processes swaps the active virtual memory page directory (CR3), causing TLB translation cache invalidations (unless tagged with PCID/ASID) and colder L1/L2 CPU caches.',
      },
      {
        id: 'cs-os-proc-q3',
        question: 'What is the difference between a Zombie process and an Orphan process?',
        answer:
          'A Zombie has already terminated but stays in the OS process table holding its exit code until its parent calls wait(); an Orphan is a still-running child whose parent died, immediately reparented to init/PID 1.',
      },
      {
        id: 'cs-os-proc-q4',
        question: 'Contrast User-Level Threads (N:1 / green threads) vs Kernel-Level Threads (1:1) vs M:N.',
        answer:
          'N:1 switches ultra-fast in user space without syscalls, but one blocking syscall stalls all threads on one core. 1:1 achieves multi-core parallelism cleanly at OS syscall cost. M:N (Go goroutines) multiplexes lightweight fibers across K OS kernel threads.',
      },
      {
        id: 'cs-os-proc-q5',
        question: 'How does `fork()` stay fast even when cloning a 16 GB Redis parent process for RDB snapshots?',
        answer:
          'Linux `fork()` marks parent memory pages read-only using Copy-on-Write (CoW), copying only metadata page tables initially and duplicating an actual 4 KB RAM page lazily if parent or child writes to it.',
      },
    ],
    practicePrompt: 'Explain why Node.js handles 50k concurrent WebSocket idle users effortlessly on 1 main thread while blocking image resizing on that thread spikes latency for all 50k users.',
  },
  {
    id: 'cs-os-cpu-scheduling',
    domain: 'cs-concepts',
    title: 'CPU Scheduling Algorithms (FCFS, SJF, Round Robin, MLFQ)',
    subtitle: 'Balancing turnaround time, response latency, fairness & starvation prevention',
    level: 'beginner',
    track: 'core-cs',
    subTrack: 'os',
    isOptional: false,
    estimatedMinutes: 14,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 2,
    summary:
      'OS schedulers arbitrate CPU bursts across ready queues: SJF proves mathematically optimal for average wait time, Round Robin guarantees bounded interactive response, and Multi-Level Feedback Queues adapt without needing known future bursts.',
    studyNotes: {
      coreDeepDive: [
        'Scheduling metrics oppose each other: CPU-heavy batch systems maximize Throughput & minimize Turnaround Time (`Completion - Arrival`), while interactive UIs optimize Response Time (`First Run - Arrival`).',
        'FCFS suffers the Convoy Effect when short fast interactive threads stall behind a 10-second CPU batch job; SJF / SRTF minimizes average wait mathematically but starves long jobs and cannot know exact future burst times.',
        'Multi-Level Feedback Queue (MLFQ) places new jobs in highest-priority short-quantum queues, demotes CPU hogs that burn their entire quantum, keeps frequent I/O blockers interactive, and applies periodic priority boost (Aging) so starved jobs eventually run.',
      ],
      capacityAndScale: [
        'Round Robin quantum sizing trade-off: too large degrades into FCFS latency stalls; too tiny (e.g., 0.1 ms) wastes huge % of CPU cycles inside context-switch overhead.',
        'Linux CFS (Completely Fair Scheduler) / EEVDF models fairness using virtual runtime (`vruntime`) weighted by `nice` values stored in an O(log N) red-black tree.',
      ],
      failureModes: [
        'Priority Inversion: High-priority thread H waits on a mutex held by low-priority thread L while medium-priority threads preempt L indefinitely (classic Mars Pathfinder bug — fixed by Priority Inheritance!).',
        'Thundering thread migration across NUMA sockets loses L1/L2 cache warmth if the scheduler lacks soft CPU affinity.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-os-cpu-scheduling'),
    architectureFlow: [
      'Newly runnable or I/O-awakened thread enters Queue 0 (highest priority, tiny time slice).',
      'Scheduler picks head of highest non-empty queue; preemptive tick interrupts execution if quantum expires.',
      'CPU-bound tasks using full slice demote gradually to lower queues with larger quantums.',
      'Periodic Aging priority boost lifts neglected lower-queue tasks back to Queue 0, preventing starvation.',
    ],
    tradeOffs: [
      {
        topic: 'Shortest Remaining Time First (SRTF)',
        whenToUse: 'Batch offline schedulers with predictable job runtimes targeting minimal avg wait.',
        whenToAvoid: 'Latency-sensitive user-facing servers where long jobs cannot starve.',
        alternative: 'MLFQ or Linux CFS / EEVDF',
      },
      {
        topic: 'Multi-Level Feedback Queue (MLFQ)',
        whenToUse: 'General-purpose desktops/servers balancing unknown I/O vs CPU mixes dynamically.',
        whenToAvoid: 'Hard real-time deadlines (aircraft/robotics).',
        alternative: 'Earliest Deadline First (EDF) or Fixed-Priority RTOS',
      },
    ],
    scaleBenchmarks: [
      { label: 'Typical RR Time Quantum', value: '10 - 100 ms', note: 'Keeps context switch overhead <1% while responsive' },
      { label: 'Linux CFS Runqueue', value: 'O(log N)', note: 'Red-black tree picks lowest vruntime quickly' },
    ],
    youtubeLinks: [
      {
        title: 'L-1.5: Process States in Operating System | Schedulers',
        channel: 'Gate Smashers',
        url: 'https://www.youtube.com/watch?v=2dJdHMpCLIg',
        focus: 'New/Ready/Running/Blocked/Suspend transitions & Long/Short/Medium-term schedulers',
      },
      {
        title: 'L-2.1: Process Scheduling Algorithms (Preemption vs Non-Preemption)',
        channel: 'Gate Smashers',
        url: 'https://www.youtube.com/watch?v=zFnrUVqtiOY',
        focus: 'When scheduler preempts running jobs & convoy vs starvation dynamics',
      },
      {
        title: 'How greedy are your processes? | Linux niceness',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=GsF8R6DBxSg',
        focus: 'Real-world Linux CFS scheduling weights, niceness & CPU share tuning',
      },
    ],
    rapidQA: [
      {
        id: 'cs-os-sched-q1',
        question: 'What is the Convoy Effect and which scheduler triggers it worst?',
        answer:
          'Under non-preemptive FCFS, dozens of fast 2ms I/O-bound processes get trapped behind one slow 5-second CPU hog, slashing both throughput and device utilization.',
      },
      {
        id: 'cs-os-sched-q2',
        question: 'Why does MLFQ beat strict Priority Scheduling on real operating systems?',
        answer:
          'MLFQ infers interactive vs CPU-bound behavior automatically from past quantum usage without hints, and applies periodic priority boost (aging) so CPU jobs never starve forever.',
      },
      {
        id: 'cs-os-sched-q3',
        question: 'Explain Priority Inversion and how Priority Inheritance prevents systems like Mars Pathfinder from resetting.',
        answer:
          'High-priority task H blocks waiting on a lock held by low-priority task L while medium-priority tasks continuously preempt L. Priority Inheritance temporarily elevates L to H priority until it releases the lock.',
      },
      {
        id: 'cs-os-sched-q4',
        question: 'How does Round Robin behave as time quantum `q -> infinity` vs `q -> 0`?',
        answer:
          'As q grows very large, Round Robin reduces to FCFS; as q shrinks toward zero, context-switch overhead dominates CPU cycles and effective throughput collapses.',
      },
      {
        id: 'cs-os-sched-q5',
        question: 'What is the difference between Short-Term, Medium-Term, and Long-Term OS schedulers?',
        answer:
          'Long-term admits jobs into RAM (multiprogramming degree); Medium-term swaps/suspends processes between RAM and disk; Short-term (dispatcher) allocates CPU ms-slices to Ready threads.',
      },
    ],
    practicePrompt: 'Compute average Waiting Time and Turnaround Time for P1(0,7ms), P2(2,4ms), P3(4,1ms) under FCFS vs SRTF.',
  },
  {
    id: 'cs-os-deadlocks',
    domain: 'cs-concepts',
    title: 'Deadlocks (Coffman Conditions, Banker Prevention & Recovery)',
    subtitle: 'Breaking circular wait, resource ranking & optimistic/timeout deadlock recovery',
    level: 'intermediate',
    track: 'core-cs',
    subTrack: 'os',
    isOptional: false,
    estimatedMinutes: 15,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 3,
    summary:
      'Deadlock freezes participating threads permanently when Mutual Exclusion, Hold-and-Wait, No Preemption, and Circular Wait hold simultaneously—eliminating just one Coffman invariant prevents deadlock altogether.',
    studyNotes: {
      coreDeepDive: [
        'All 4 Coffman conditions must hold together for deadlock: (1) Mutual Exclusion on non-shareable lock, (2) Hold-and-Wait keeping old locks while requesting new ones, (3) No Preemption by OS, (4) Circular Wait cycle `T1 -> R1 -> T2 -> R2 -> T1`.',
        'Prevention breaks a Coffman condition structurally: canonical lock rank ordering (`lock(minId) -> lock(maxId)`) makes Circular Wait mathematically impossible with zero runtime graph checks.',
        'Avoidance (Banker Algorithm) simulates every grant beforehand to stay in a "safe sequence" state (`O(M * N^2)`), while Production DBs use Wait-For-Graph cycle detection + victim abort OR deadlock detection timeouts.',
      ],
      capacityAndScale: [
        'Banker Algorithm requires declaring max future resource claims upfront and running `O(M * N^2)` safety scans—impractical for dynamic general kernels, used mainly in DB transaction admission or embedded schedulers.',
        'Watch out for Livelock (threads constantly backing off and colliding symmetrically without progress, e.g., Ethernet collisions or synchronous retries without jitter) and Starvation.',
      ],
      failureModes: [
        'Locking bank accounts in caller argument order `transfer(from, to)` deadlocks immediately when `transfer(A, B)` and `transfer(B, A)` execute concurrently unless ordered by ID (`min(A,B)` first).',
        'Re-acquiring a non-reentrant mutex recursively from a nested helper freezes a single thread on itself (self-deadlock).',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-os-deadlocks'),
    architectureFlow: [
      'Identify multi-resource critical sections where threads must hold two or more locks concurrently.',
      'Assign global deterministic lock ranks (memory address, account ID, table rank) breaking Coffman Circular Wait.',
      'Acquire locks strictly in ascending rank order; release in reverse order (or RAII scope guards).',
      'For external distributed/DB locks, pair short `lock_timeout` with exponential backoff + jitter on victim abort.',
    ],
    tradeOffs: [
      {
        topic: 'Global Lock Rank Ordering (Static Prevention)',
        whenToUse: 'Production mutexes, multi-account transfers, seat/inventory multi-row updates.',
        whenToAvoid: 'Dynamically discovered lock targets whose IDs cannot be sorted before locking.',
        alternative: 'try_lock + random backoff, or Wait-For-Graph victim abort',
      },
      {
        topic: 'Deadlock Detection & Victim Rollback (Databases)',
        whenToUse: 'Ad-hoc multi-row SQL transactions where lock order varies arbitrarily per query.',
        whenToAvoid: 'OS kernel mutexes lacking transactional undo logs.',
        alternative: 'Lock ordering hierarchy / Optimistic MVCC retries',
      },
    ],
    scaleBenchmarks: [
      { label: 'Canonical Ordering Cost', value: 'O(K log K) tiny sort', note: 'Mathematically eliminates circular cycles at near-zero overhead' },
      { label: 'Postgres Deadlock Check', value: '1s deadlock_timeout', note: 'Delays cycle scan 1s so fast locks finish cleanly without graph walk' },
    ],
    youtubeLinks: [
      {
        title: 'Operating Systems Full Course (Deadlocks & Sync Playlist)',
        channel: 'Neso Academy',
        url: 'https://www.youtube.com/playlist?list=PLBlnK6fEyqRiVhbXDGLXDk_OQAeuVcp2O',
        focus: 'Coffman conditions, RAG cycle detection & Banker safety algorithm proofs',
      },
      {
        title: 'Database Internals: Two Phase Locking (Wait-Die / Cycles)',
        channel: 'Jordan Has No Life',
        url: 'https://www.youtube.com/watch?v=gB7qazeSD3k',
        focus: 'How production databases detect deadlocks, run wait-for graphs & abort victims',
      },
      {
        title: 'OS Full Playlist (Deadlock Handling & Recovery)',
        channel: 'Gate Smashers',
        url: 'https://www.youtube.com/playlist?list=PLxCzCOWd7aiGz9donHRrE9I3Mwn6XdP8p',
        focus: 'Classic Banker Algorithm & numerical exam walkthroughs',
      },
    ],
    rapidQA: [
      {
        id: 'cs-os-dead-q1',
        question: 'State the 4 Coffman conditions required for deadlock and which one is easiest to break in application code.',
        answer:
          'Mutual Exclusion, Hold-and-Wait, No Preemption, and Circular Wait. Circular Wait is cleanest to break in practice via global canonical lock ordering (e.g., sort resource IDs).',
      },
      {
        id: 'cs-os-dead-q2',
        question: 'Contrast Deadlock, Livelock, and Starvation cleanly.',
        answer:
          'Deadlock: threads wait forever blocked sleeping on circular locks. Livelock: threads remain active retrying/yielding symmetrically with zero forward progress. Starvation: runnable thread waits indefinitely due to unfair scheduler priority.',
      },
      {
        id: 'cs-os-dead-q3',
        question: 'What is the difference between Deadlock Prevention and Deadlock Avoidance (Banker Algorithm)?',
        answer:
          'Prevention enforces static structural design rules (like lock ordering) guaranteeing one Coffman invariant never holds. Avoidance inspects dynamic future max-need declarations at runtime and delays grants that enter unsafe states.',
      },
      {
        id: 'cs-os-dead-q4',
        question: 'Can a single thread ever deadlock with itself?',
        answer:
          'Yes—if Thread A locks a non-reentrant mutex, calls a nested helper (or signal handler) that tries locking the same mutex again, it blocks forever.',
      },
      {
        id: 'cs-os-dead-q5',
        question: 'Why does PostgreSQL wait `deadlock_timeout` (~1s) before checking its Wait-For-Graph?',
        answer:
          'Walking the global lock graph under lock hurts throughput under load; 99% of normal waits resolve in milliseconds, so checking cycles only after 1 second avoids wasted work.',
      },
    ],
    practicePrompt: 'Show how transferFunds(fromAcct, toAcct, amount) deadlocks concurrently and rewrite it using sorted ID lock acquisition.',
  },
  {
    id: 'cs-os-virtual-memory',
    domain: 'cs-concepts',
    title: 'Virtual Memory, Multi-Level Paging, Page Replacement & TLB',
    subtitle: 'MMU hardware translation, hierarchical page tables, page faults & thrashing',
    level: 'intermediate',
    track: 'core-cs',
    subTrack: 'os',
    isOptional: false,
    estimatedMinutes: 18,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 4,
    summary:
      'Virtual memory gives every process a flat private address space mapped lazily onto non-contiguous physical RAM frames by the hardware MMU, accelerated to sub-nanosecond lookups via the TLB.',
    studyNotes: {
      coreDeepDive: [
        'Each 64-bit virtual address splits into Virtual Page Numbers (VPN indices across 4-level page hierarchy on x86-64: PML4 -> PDPT -> PD -> PT) plus a 12-bit Offset (4 KB page size). Multi-level tables avoid reserving gigabytes of contiguous page-table RAM for sparse processes.',
        'The hardware Translation Lookaside Buffer (TLB) caches hot `VPN -> PFN` entries inside CPU silicon (~99% hit rate in ~1 ns); a TLB miss forces 4 RAM lookups (or hardware page-walker reads).',
        'A Page Fault occurs when the `Present` bit is 0: Minor Fault maps an already-cached zero/shared RAM page (~microseconds), whereas Major Fault blocks the thread while reading swap/disk (~5-10 ms!).',
      ],
      capacityAndScale: [
        'Belady Anomaly proves pure FIFO replacement can suffer MORE faults when given MORE physical frames; stack algorithms like LRU / Clock (Second Chance using hardware `Accessed/Dirty` bits) never show Belady anomaly.',
        'Large HugePages (2 MB / 1 GB vs 4 KB) dramatically reduce TLB misses for databases (Postgres shared_buffers) and JVM heaps by covering 512x more RAM per TLB slot.',
      ],
      failureModes: [
        'Thrashing: when active process Working Sets exceed physical RAM, processes continuously steal frames from each other, collapsing CPU utilization near 0% while disk swap pegs 100%.',
        'OOM Killer terminates highest-memory-score backend pods abruptly when Linux cgroup limits are breached with no swap.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-os-virtual-memory'),
    architectureFlow: [
      'CPU issues virtual address load/store; MMU extracts VPN and checks fast associative TLB hardware cache.',
      'TLB Hit (99%+): Physical Frame Number + 12-bit Offset read L1/RAM in ~1 cycle.',
      'TLB Miss: MMU walks multi-level page directory using CR3 register; if Present=1, updates TLB and resumes.',
      'Page Fault (Present=0): Trap enters OS kernel -> loads page from file/swap -> evicts cold victim via Clock/LRU -> retries.',
    ],
    tradeOffs: [
      {
        topic: '4 KB Standard Pages vs 2 MB HugePages',
        whenToUse: '4 KB for dense sparse microservices with small footprints; HugePages for huge database buffer pools/ML weights to avoid TLB misses.',
        whenToAvoid: 'Memory-tight containers where internal page waste or CoW spikes Hurt.',
        alternative: 'Transparent Huge Pages (THP) tuned per workload',
      },
      {
        topic: 'Clock (Second Chance) vs Exact LRU Replacement',
        whenToUse: 'OS kernels (Hardware only sets `Accessed` bit—does not update linked lists on every memory read!).',
        whenToAvoid: 'User-space small caches like Redis/App LRU where explicit O(1) linked list moves work.',
        alternative: 'Working-Set tracking + Clock-Pro',
      },
    ],
    scaleBenchmarks: [
      { label: 'TLB Hit Latency', value: '~0.5 - 1 ns', note: 'Parallel MMU hardware lookup' },
      { label: '4-Level Page Walk', value: '~50 - 100 ns', note: 'Four dependent memory lookups on TLB miss' },
      { label: 'Major Swap Fault', value: '~1 - 10 ms', note: 'Million-x slower than RAM; drives severe tail latency' },
    ],
    youtubeLinks: [
      {
        title: 'Basics of OS (Storage Structure & Hierarchy)',
        channel: 'Neso Academy',
        url: 'https://www.youtube.com/watch?v=YcRd3WMbXnE',
        focus: 'Registers, L1/L2, RAM, SSD hierarchy underlying virtual memory caching',
      },
      {
        title: 'System Calls (User Trap -> Kernel Handler)',
        channel: 'Neso Academy',
        url: 'https://www.youtube.com/watch?v=lhToWeuWWfw',
        focus: 'How traps & page faults transition safely between user code and kernel handlers',
      },
      {
        title: 'Fundamentals of Operating Systems',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=gEsEl_NZORQ',
        focus: 'Practical backend view of virtual memory, page cache & kernel syscalls',
      },
    ],
    rapidQA: [
      {
        id: 'cs-os-vm-q1',
        question: 'If a single-level 32-bit page table works cleanly, why do 64-bit OS kernels require 4- or 5-level page tables?',
        answer:
          'A flat table for `2^52` pages (`4 KB` pages on 64-bit) would require petabytes per process! Multi-level sparse trees allocate leaf tables only for mapped virtual memory regions.',
      },
      {
        id: 'cs-os-vm-q2',
        question: 'Calculate Effective Access Time (EAT) given TLB hit = 1ns, RAM = 100ns, and 98% TLB hit rate (1-level page table).',
        answer:
          '`EAT = 0.98 * (1 + 100) + 0.02 * (1 + 100 + 100) = 98.98 + 4.02 = 103.0 ns` — proving why high TLB hit rate keeps virtual memory fast.',
      },
      {
        id: 'cs-os-vm-q3',
        question: 'Why do OS kernels implement Clock (Second Chance) rather than pure O(1) linked-list LRU for physical frames?',
        answer:
          'Updating a doubly-linked list on every single CPU load/store instruction is impossible in hardware; MMUs only flip a single `Referenced/Accessed` bit per page table entry, which the OS sweeps circularly.',
      },
      {
        id: 'cs-os-vm-q4',
        question: 'What is Thrashing and why does simply adding more worker processes worsen it?',
        answer:
          'Thrashing occurs when the combined working sets exceed physical RAM—adding more processes shrinks each slice further, raising page-fault rates exponentially until CPU stalls doing constant swap I/O.',
      },
      {
        id: 'cs-os-vm-q5',
        question: 'What happens during a Minor Page Fault vs a Major Page Fault?',
        answer:
          'Minor Fault resolves purely in memory (mapping a shared library page already in Page Cache or allocating a fresh zeroed page); Major Fault stalls waiting for NVMe/disk I/O to read swapped/mmap bytes.',
      },
    ],
    practicePrompt: 'Explain why Redis forbids OS swap on production nodes and why HugePages hurt Redis `BGSAVE` Copy-on-Write tail latency.',
  },
  {
    id: 'cs-os-concurrency',
    domain: 'cs-concepts',
    title: 'Concurrency Primitives (Mutex, Semaphore, Monitors & RW Locks)',
    subtitle: 'Atomic hardware CAS, futexes, condition variables & starvation-free reader-writer guards',
    level: 'advanced',
    track: 'core-cs',
    subTrack: 'os',
    isOptional: false,
    estimatedMinutes: 19,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 5,
    summary:
      'Safe multi-core coordination builds upward from hardware Compare-And-Swap (CAS) into binary Mutex ownership, counting Semaphores, Monitor Condition Variables (always wrapped in a `while` loop!), and Reader-Writer Locks.',
    studyNotes: {
      coreDeepDive: [
        'A Mutex enforces strict mutual exclusion WITH thread ownership—only the acquiring thread may unlock it (preventing accidental release & enabling Priority Inheritance). A Semaphore is a non-owned signaling counter (`wait`/`signal`) ideal for bounded connection pools or producer-consumer slots.',
        'Condition Variables (`pthread_cond_wait(cv, mu)`) atomically release the mutex and sleep until signaled, then re-acquire the mutex upon wake. ALWAYS guard `cond.wait()` inside a `while (!predicate)` loop—never `if`—due to Mesa semantics and OS spurious wakeups.',
        'Reader-Writer Locks (`RWMutex` / `StampedLock`) let N readers proceed simultaneously when uncontested by writes, reserving exclusive access for writers (prefer writer-starvation prevention under write contention).',
      ],
      capacityAndScale: [
        'Linux `futex` (Fast Userspace Mutex) performs uncontended lock/unlock completely in user RAM via 1 atomic CAS (~10 ns), hitting the kernel sleep queue ONLY upon real collision.',
        'Under high core contention on read-heavy caches, plain mutex cache-line bouncing hurts; Sharded Locks (ConcurrentHashMap segments) or Read-Copy-Update (RCU) scale near-linearly with cores.',
      ],
      failureModes: [
        'Using `if (!queue.empty())` instead of `while (!queue.empty())` before `cond.wait()` causes two woken consumers to race and pop an empty queue on Mesa-semantic OSes.',
        'Holding a busy Spinlock longer than ~2 microseconds on a pre-emptible core wastes 100% CPU—worst case spinning while the lock-holder itself got preempted on the same single core!',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-os-concurrency'),
    architectureFlow: [
      'Uncontended acquire runs hardware atomic CAS (`LOCK CMPXCHG`) inside user space (futex fast path).',
      'On contention, caller transitions into kernel sleep queue (avoiding spinlock burn unless hold <1us on multi-core).',
      'With Monitors, thread checks predicate in `while (!ready) cond.wait(mu)` before proceeding safely.',
      'For high read:write ratios, RWLock grants shared read tokens while queueing writers cleanly without starvation.',
    ],
    tradeOffs: [
      {
        topic: 'Futex / Blocking Mutex vs Spinlock',
        whenToUse: 'Futex almost everywhere in user-space apps; Spinlock only in short kernel/interrupt paths guaranteeing no preemption.',
        whenToAvoid: 'User-space Spinlocks for database/file/network waits.',
        alternative: 'Adaptive mutex (spin briefly, then kernel sleep)',
      },
      {
        topic: 'Reader-Writer Lock vs Fine-Grained Mutex Sharding',
        whenToUse: 'Read-heavy (>90% reads) medium critical sections; Sharding when writes also run frequently.',
        whenToAvoid: 'Tiny 20-ns hashmap reads (RWLock atomic counter updates themselves cause cache-line bouncing!).',
        alternative: 'Sharded Concurrent Map or Lock-Free RCU snapshot pointer swap',
      },
    ],
    scaleBenchmarks: [
      { label: 'Uncontended CAS Mutex', value: '~10 - 20 ns', note: 'Zero kernel syscall transition via futex' },
      { label: 'Kernel Sleep/Wake Cost', value: '~2 - 10 us', note: 'Context switch + runqueue wake latency' },
    ],
    youtubeLinks: [
      {
        title: 'Concurrency in Low-level Design Interviews w/ Staff Engineer',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/watch?v=d8rmosXttTE',
        focus: 'Practical Mutex, Condition Variable & Sharded-Lock concurrency design walkthrough',
      },
      {
        title: 'Logger Part 2: Solving for Concurrency and Locking',
        channel: 'Gaurav Sen',
        url: 'https://www.youtube.com/watch?v=bPkXQszkkpY',
        focus: 'Fine-grained lock queues, deadlocks & lock contention analysis',
      },
      {
        title: 'How does the Kernel manage backend Connections?',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=Mc7hAjgFBvY',
        focus: 'Kernel SYN queues, epoll wakeups & multi-worker contention on accept locks',
      },
    ],
    rapidQA: [
      {
        id: 'cs-os-conc-q1',
        question: 'Why is a Binary Semaphore NOT identical to a Mutex?',
        answer:
          'A Mutex enforces strict thread ownership (only the locking thread may unlock, enabling Priority Inheritance and preventing accidental unlocks), whereas a Semaphore is an ownerless signaling permit counter usable across distinct producer/consumer threads.',
      },
      {
        id: 'cs-os-conc-q2',
        question: 'Why must `conditionVariable.wait()` ALWAYS be wrapped inside a `while` loop instead of an `if` statement?',
        answer:
          'Under Mesa semantics, another racing consumer may steal the item between `signal()` and the waiter re-acquiring the mutex—and POSIX/OSes permit spurious wakeups—so the predicate must always be re-checked.',
      },
      {
        id: 'cs-os-conc-q3',
        question: 'What is False Sharing and how does CPU cache-line padding solve it?',
        answer:
          'When two threads write to completely independent variables residing inside the same 64-byte L1 cache line, hardware MESI coherence invalidates the line across cores constantly. Adding padding/alignment separates variables onto distinct cache lines.',
      },
      {
        id: 'cs-os-conc-q4',
        question: 'Why can Reader-Preference RW locks starve Writers, and how is that fixed?',
        answer:
          'Continuous overlapping read requests hold the shared read count above zero indefinitely, blocking pending writers. Writer-preference or fair-FIFO ticketing queues block new incoming readers once a writer arrives.',
      },
      {
        id: 'cs-os-conc-q5',
        question: 'How does a bounded BlockingQueue work cleanly using Mutex + 2 Condition Variables (notFull, notEmpty)?',
        answer:
          'Producers lock mutex, `while (count == cap) notFull.wait(mu)`, append item, and `notEmpty.signal()`. Consumers symmetrically wait `while (count == 0) notEmpty.wait(mu)`, pop, and `notFull.signal()`.',
      },
    ],
    practicePrompt: 'Implement a Bounded Blocking Queue in pseudocode/Java using 1 ReentrantLock and 2 Condition objects (`notFull`, `notEmpty`).',
  },
];
