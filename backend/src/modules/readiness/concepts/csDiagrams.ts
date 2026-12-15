// Reusable color-coded inline SVG architecture & CS internals diagrams for all 32 CS Concepts subtopics.
// Strictly self-contained (zero scripts, external images, or foreignObject) so both browser UI and
// SVG rasterizers render them reliably.

import { buildSvg } from './diagramPrimitives.js';

const CS_DIAGRAM_BUILDERS: Record<string, () => string> = {
  // ─── Module 1: OOPs & Low-Level Design (LLD) ─────────────────────────────────
  'cs-oops-memory-lifecycle': () =>
    buildSvg('cs-oops-memory-lifecycle', 'Stack Frames vs Heap Objects & Garbage Collection', {
      zones: [
        { x: 16, y: 38, w: 340, h: 212, label: 'Thread Stack (LIFO, Fast Pointer Bump)', tone: 'indigo' },
        { x: 374, y: 38, w: 370, h: 212, label: 'Managed Heap + Mark-Sweep / Generational GC', tone: 'emerald' },
      ],
      boxes: [
        { x: 34, y: 68, w: 304, h: 48, title: 'main() Frame: int count = 3', sub: 'Primitives + reference pointer 0x7A4', tone: 'indigo' },
        { x: 34, y: 128, w: 304, h: 48, title: 'process() Frame: Order* ref -> 0x7A4', sub: 'Auto popped on return (~ns cost)', tone: 'cyan' },
        { x: 34, y: 186, w: 304, h: 48, title: 'Escape Analysis / RAII Destructor', sub: 'Stack-allocated if never escapes', tone: 'slate' },
        { x: 392, y: 68, w: 162, h: 72, title: '0x7A4: Order Object', sub: 'Fields + vptr / MarkHeader', tone: 'emerald' },
        { x: 572, y: 68, w: 156, h: 72, title: 'Young Gen (Eden)', sub: 'Minor GC copies live', tone: 'amber' },
        { x: 392, y: 158, w: 162, h: 74, title: 'Unreachable Node', sub: 'Swept / reclaimed by GC', tone: 'rose' },
        { x: 572, y: 158, w: 156, h: 74, title: 'Old / Tenured Gen', sub: 'Promoted long-lived state', tone: 'violet' },
      ],
      arrows: [
        { x1: 338, y1: 102, x2: 392, y2: 102, label: 'ptr 0x7A4', lx: 365, ly: 92 },
        { x1: 554, y1: 104, x2: 572, y2: 104 },
        { x1: 650, y1: 140, x2: 650, y2: 158, label: 'promote', lx: 684, ly: 150 },
      ],
    }),

  'cs-oops-pillars-polymorphism': () =>
    buildSvg('cs-oops-pillars-polymorphism', 'Four Pillars & Runtime Polymorphism via VTable Dispatch', {
      zones: [
        { x: 16, y: 38, w: 230, h: 212, label: 'Compile-Time (Static)', tone: 'cyan' },
        { x: 262, y: 38, w: 482, h: 212, label: 'Runtime Dynamic Dispatch (vptr -> vtable)', tone: 'indigo' },
      ],
      boxes: [
        { x: 32, y: 68, w: 198, h: 58, title: 'Overloading', sub: 'pay(card) vs pay(upi)', tone: 'cyan' },
        { x: 32, y: 148, w: 198, h: 80, title: 'Encapsulation', sub: 'Private state + invariants', tone: 'emerald' },
        { x: 280, y: 68, w: 175, h: 66, title: 'Payment p = new UPI()', sub: 'Hidden vptr inside header', tone: 'indigo' },
        { x: 488, y: 68, w: 238, h: 66, title: 'UPI::vtable Slot [0]', sub: 'Points to UPI::charge()', tone: 'violet' },
        { x: 280, y: 158, w: 175, h: 68, title: 'Base Interface Contract', sub: 'Abstraction hides wire SDK', tone: 'slate' },
        { x: 488, y: 158, w: 238, h: 68, title: 'p->charge() Resolves at Runtime', sub: '1 pointer dereference (~1-2 ns)', tone: 'amber' },
      ],
      arrows: [
        { x1: 455, y1: 101, x2: 488, y2: 101, label: 'vptr', lx: 471, ly: 91 },
        { x1: 607, y1: 134, x2: 607, y2: 158 },
        { x1: 367, y1: 134, x2: 367, y2: 158 },
      ],
    }),

  'cs-oops-solid-composition': () =>
    buildSvg('cs-oops-solid-composition', 'SOLID Principles & Composition Over Deep Inheritance', {
      zones: [
        { x: 16, y: 38, w: 728, h: 92, label: 'S-O-L-I-D Architecture Checklist', tone: 'indigo' },
        { x: 16, y: 144, w: 728, h: 106, label: 'Composition Pipeline (Inject Interfaces, Zero Fragile Subclasses)', tone: 'emerald' },
      ],
      boxes: [
        { x: 28, y: 64, w: 132, h: 52, title: 'S: Single Resp.', sub: '1 reason to change', tone: 'indigo' },
        { x: 170, y: 64, w: 132, h: 52, title: 'O: Open/Closed', sub: 'Extend via plugins', tone: 'cyan' },
        { x: 312, y: 64, w: 132, h: 52, title: 'L: Liskov Sub.', sub: 'Subtype honors spec', tone: 'emerald' },
        { x: 454, y: 64, w: 132, h: 52, title: 'I: Interface Seg.', sub: 'Focused contracts', tone: 'amber' },
        { x: 596, y: 64, w: 136, h: 52, title: 'D: Dep. Invert', sub: 'Depend on abstractions', tone: 'violet' },
        { x: 36, y: 174, w: 205, h: 60, title: 'NotifierService (High)', sub: 'Depends on IChannel', tone: 'emerald' },
        { x: 278, y: 174, w: 205, h: 60, title: '<<interface>> IChannel', sub: 'send(msg) contract', tone: 'indigo' },
        { x: 520, y: 174, w: 206, h: 60, title: 'Email / Slack / SMS', sub: 'Swapped without edits', tone: 'cyan' },
      ],
      arrows: [
        { x1: 241, y1: 204, x2: 278, y2: 204, label: 'uses', lx: 259, ly: 194 },
        { x1: 520, y1: 204, x2: 483, y2: 204, label: 'impl', lx: 501, ly: 194, dashed: true },
      ],
    }),

  'cs-oops-interfaces-copy-immutability': () =>
    buildSvg('cs-oops-interfaces-copy-immutability', 'Shallow vs Deep Copy Aliasing & Persistent Immutability', {
      zones: [
        { x: 16, y: 38, w: 355, h: 212, label: 'Shallow Copy Bug (Shared Inner Ref)', tone: 'rose' },
        { x: 388, y: 38, w: 356, h: 212, label: 'Deep Copy / Immutable Value Object', tone: 'emerald' },
      ],
      boxes: [
        { x: 32, y: 68, w: 140, h: 56, title: 'User A Copy', sub: 'addrPtr -> 0xB2', tone: 'amber' },
        { x: 32, y: 144, w: 140, h: 56, title: 'User B (Shallow)', sub: 'addrPtr -> 0xB2', tone: 'rose' },
        { x: 204, y: 106, w: 150, h: 66, title: 'Shared Heap 0xB2', sub: 'Mutating A corrupts B!', tone: 'rose' },
        { x: 404, y: 68, w: 152, h: 64, title: 'Immutable Order', sub: 'final fields + defensive copy', tone: 'emerald' },
        { x: 580, y: 68, w: 148, h: 64, title: 'Isolated Heap 0xC9', sub: 'New snapshot on edit', tone: 'cyan' },
        { x: 404, y: 158, w: 324, h: 68, title: 'Thread-Safe Sharing Without Locks', sub: 'Structural sharing + zero race bugs', tone: 'indigo' },
      ],
      arrows: [
        { x1: 172, y1: 96, x2: 204, y2: 126, color: '#e11d48' },
        { x1: 172, y1: 172, x2: 204, y2: 152, color: '#e11d48' },
        { x1: 556, y1: 100, x2: 580, y2: 100, label: 'with()', lx: 568, ly: 90 },
      ],
    }),

  'cs-oops-design-patterns': () =>
    buildSvg('cs-oops-design-patterns', 'Core GoF Design Patterns Mapped by Problem Domain', {
      zones: [
        { x: 16, y: 38, w: 230, h: 212, label: 'Creational (Instantiation)', tone: 'indigo' },
        { x: 262, y: 38, w: 236, h: 212, label: 'Behavioral (Algorithms)', tone: 'emerald' },
        { x: 514, y: 38, w: 230, h: 212, label: 'Structural (Wrapping)', tone: 'amber' },
      ],
      boxes: [
        { x: 30, y: 68, w: 202, h: 72, title: 'Thread-Safe Singleton', sub: 'Double-checked / static init', tone: 'indigo' },
        { x: 30, y: 156, w: 202, h: 72, title: 'Factory / Abstract Factory', sub: 'Decouple new() concrete types', tone: 'cyan' },
        { x: 276, y: 68, w: 208, h: 72, title: 'Strategy Pattern', sub: 'Swap Pricing / Sort at runtime', tone: 'emerald' },
        { x: 276, y: 156, w: 208, h: 72, title: 'Observer Pattern', sub: '1-to-N decoupled event bus', tone: 'violet' },
        { x: 528, y: 68, w: 202, h: 72, title: 'Decorator Pattern', sub: 'Stackable streams / auth layers', tone: 'amber' },
        { x: 528, y: 156, w: 202, h: 72, title: 'Composition Chain', sub: 'Base -> Logging -> Cached', tone: 'slate' },
      ],
      arrows: [
        { x1: 629, y1: 140, x2: 629, y2: 156 },
      ],
    }),

  'cs-lld-parking-splitwise': () =>
    buildSvg('cs-lld-parking-splitwise', 'Parking Lot Strategy Dispatch & Splitwise Debt Simplification', {
      zones: [
        { x: 16, y: 38, w: 356, h: 212, label: 'Parking Lot Domain Model', tone: 'indigo' },
        { x: 388, y: 38, w: 356, h: 212, label: 'Splitwise Net-Balance Graph', tone: 'emerald' },
      ],
      boxes: [
        { x: 30, y: 68, w: 155, h: 56, title: 'EntryGate + Strategy', sub: 'NearestSpot / EV Strategy', tone: 'indigo' },
        { x: 205, y: 68, w: 152, h: 56, title: 'ParkingSpot Pool', sub: 'Lock spot per Floor', tone: 'cyan' },
        { x: 30, y: 148, w: 327, h: 76, title: 'Ticket -> ExitGate -> PricingStrategy', sub: 'Hourly / Weekend rates decoupled cleanly', tone: 'amber' },
        { x: 404, y: 68, w: 152, h: 58, title: 'Expense + SplitStrategy', sub: 'Equal / Exact / Percent', tone: 'emerald' },
        { x: 576, y: 68, w: 152, h: 58, title: 'Net Balance Map', sub: 'User -> +/- ledger delta', tone: 'violet' },
        { x: 404, y: 148, w: 324, h: 76, title: 'Min-Cash-Flow Settle Solver', sub: 'Match max creditor with max debtor', tone: 'cyan' },
      ],
      arrows: [
        { x1: 185, y1: 96, x2: 205, y2: 96 },
        { x1: 192, y1: 124, x2: 192, y2: 148 },
        { x1: 556, y1: 97, x2: 576, y2: 97 },
        { x1: 566, y1: 126, x2: 566, y2: 148 },
      ],
    }),

  'cs-lld-elevator-bookmyshow': () =>
    buildSvg('cs-lld-elevator-bookmyshow', 'Elevator LOOK Scheduler & BookMyShow Seat TTL Locking', {
      zones: [
        { x: 16, y: 38, w: 348, h: 212, label: 'Elevator Car LOOK Dispatcher', tone: 'cyan' },
        { x: 382, y: 38, w: 362, h: 212, label: 'BookMyShow Pessimistic Seat Lock', tone: 'rose' },
      ],
      boxes: [
        { x: 30, y: 68, w: 152, h: 62, title: 'External / Internal Req', sub: 'UpMinHeap + DownMaxHeap', tone: 'cyan' },
        { x: 198, y: 68, w: 152, h: 62, title: 'Dispatch Strategy', sub: 'Same-dir penalty min cost', tone: 'indigo' },
        { x: 30, y: 152, w: 320, h: 74, title: 'ElevatorState Machine', sub: 'IDLE -> MOVING_UP -> DOOR_OPEN', tone: 'slate' },
        { x: 398, y: 68, w: 156, h: 62, title: 'AVAILABLE -> LOCKED', sub: 'Redis TTL / Row Lock 10m', tone: 'amber' },
        { x: 574, y: 68, w: 156, h: 62, title: 'Payment Confirm', sub: 'Fencing token verifies hold', tone: 'emerald' },
        { x: 398, y: 152, w: 332, h: 74, title: 'Timeout Reaper -> AVAILABLE', sub: 'Double-booking impossible under lock', tone: 'rose' },
      ],
      arrows: [
        { x1: 182, y1: 99, x2: 198, y2: 99 },
        { x1: 190, y1: 130, x2: 190, y2: 152 },
        { x1: 554, y1: 99, x2: 574, y2: 99, label: 'pay', lx: 564, ly: 89 },
        { x1: 476, y1: 130, x2: 476, y2: 152, label: 'expire', lx: 504, ly: 142, dashed: true },
      ],
    }),

  // ─── Module 2: Operating Systems (OS) ────────────────────────────────────────
  'cs-os-processes-threads': () =>
    buildSvg('cs-os-processes-threads', 'Process Isolation (CR3 Page Tables) vs Shared-Heap Threads', {
      zones: [
        { x: 16, y: 38, w: 468, h: 212, label: 'Process A Virtual Address Space (Own PCB & Page Tables)', tone: 'indigo' },
        { x: 502, y: 38, w: 242, h: 212, label: 'Process B (CR3 Swap on Switch)', tone: 'amber' },
      ],
      boxes: [
        { x: 32, y: 68, w: 205, h: 56, title: 'Thread 1: Own Stack + Regs', sub: 'TCB1 + Program Counter', tone: 'cyan' },
        { x: 256, y: 68, w: 210, h: 56, title: 'Thread 2: Own Stack + Regs', sub: 'TCB2 + Thread-Local', tone: 'cyan' },
        { x: 32, y: 146, w: 434, h: 82, title: 'Shared Process Memory: Code + Global Heap + Open FDs', sub: 'Fast intra-process switch (~1-3 us): TLB stays warm!', tone: 'emerald' },
        { x: 520, y: 74, w: 206, h: 68, title: 'Isolated Heap & Code', sub: 'Separate CR3 page table', tone: 'amber' },
        { x: 520, y: 160, w: 206, h: 68, title: 'Cross-Process Switch', sub: 'TLB flush + L1 miss (~10-30 us)', tone: 'rose' },
      ],
      arrows: [
        { x1: 134, y1: 124, x2: 134, y2: 146 },
        { x1: 361, y1: 124, x2: 361, y2: 146 },
        { x1: 484, y1: 130, x2: 520, y2: 130, label: 'IPC', lx: 502, ly: 120, dashed: true },
      ],
    }),

  'cs-os-cpu-scheduling': () =>
    buildSvg('cs-os-cpu-scheduling', 'Multi-Level Feedback Queue (MLFQ) & Preemptive Dispatch', {
      zones: [
        { x: 16, y: 38, w: 472, h: 212, label: 'Ready Queues (Interactive High -> CPU-Bound Low)', tone: 'emerald' },
        { x: 504, y: 38, w: 240, h: 212, label: 'CPU Core & Timer IRQ', tone: 'indigo' },
      ],
      boxes: [
        { x: 32, y: 68, w: 438, h: 48, title: 'Queue 0 (Highest Priority, q = 8ms)', sub: 'New interactive I/O tasks run immediately', tone: 'emerald' },
        { x: 32, y: 126, w: 438, h: 48, title: 'Queue 1 (Medium Priority, q = 16ms)', sub: 'Demoted if full quantum exhausted', tone: 'cyan' },
        { x: 32, y: 184, w: 438, h: 48, title: 'Queue 2 (Batch Round Robin, q = 64ms)', sub: 'Periodic Aging Boost resets starvation', tone: 'amber' },
        { x: 522, y: 76, w: 204, h: 66, title: 'CPU Hardware Thread', sub: 'Preempts on timer tick', tone: 'indigo' },
        { x: 522, y: 162, w: 204, h: 70, title: 'Wait Queue (Blocked I/O)', sub: 'Wakes back into Queue 0', tone: 'slate' },
      ],
      arrows: [
        { x1: 470, y1: 92, x2: 522, y2: 100 },
        { x1: 250, y1: 116, x2: 250, y2: 126 },
        { x1: 250, y1: 174, x2: 250, y2: 184 },
        { x1: 624, y1: 142, x2: 624, y2: 162, label: 'I/O wait', lx: 658, ly: 152 },
      ],
    }),

  'cs-os-deadlocks': () =>
    buildSvg('cs-os-deadlocks', 'Coffman Circular Wait Cycle & Canonical Lock Ordering', {
      zones: [
        { x: 16, y: 38, w: 356, h: 212, label: 'Deadlock State (All 4 Coffman Conditions)', tone: 'rose' },
        { x: 388, y: 38, w: 356, h: 212, label: 'Prevention: Global Lock Rank Ordering', tone: 'emerald' },
      ],
      boxes: [
        { x: 36, y: 72, w: 140, h: 52, title: 'Thread T1', sub: 'Holds Lock A', tone: 'amber' },
        { x: 216, y: 72, w: 140, h: 52, title: 'Thread T2', sub: 'Holds Lock B', tone: 'amber' },
        { x: 36, y: 166, w: 320, h: 64, title: '4 Necessary Conditions', sub: 'Mutual Excl + HoldWait + NoPreempt + Cycle', tone: 'rose' },
        { x: 408, y: 72, w: 316, h: 58, title: 'Strict Lock Order: Always A -> B', sub: 'Rank(A)=1 < Rank(B)=2', tone: 'emerald' },
        { x: 408, y: 154, w: 316, h: 76, title: 'Cycle Mathematically Impossible', sub: 'Plus tryLock timeout & Banker safe-state', tone: 'cyan' },
      ],
      arrows: [
        { x1: 176, y1: 90, x2: 216, y2: 90, label: 'waits B', lx: 196, ly: 80, color: '#e11d48' },
        { x1: 216, y1: 112, x2: 176, y2: 112, label: 'waits A', lx: 196, ly: 126, color: '#e11d48' },
        { x1: 566, y1: 130, x2: 566, y2: 154 },
      ],
    }),

  'cs-os-virtual-memory': () =>
    buildSvg('cs-os-virtual-memory', 'MMU Address Translation: TLB Fast Path vs Page Fault', {
      zones: [
        { x: 16, y: 38, w: 728, h: 212, label: 'Virtual Address -> Physical RAM Translation Pipeline', tone: 'indigo' },
      ],
      boxes: [
        { x: 30, y: 92, w: 142, h: 66, title: 'CPU Virtual Addr', sub: 'VPN | 4KB Offset', tone: 'indigo' },
        { x: 206, y: 66, w: 150, h: 56, title: 'TLB Cache Lookup', sub: '99% hit (~1 ns)', tone: 'emerald' },
        { x: 206, y: 154, w: 150, h: 68, title: '4-Level Page Walk', sub: 'On TLB miss (~100 ns)', tone: 'amber' },
        { x: 394, y: 66, w: 156, h: 64, title: 'Physical RAM Frame', sub: 'PFN + Offset read', tone: 'cyan' },
        { x: 584, y: 66, w: 146, h: 64, title: 'Page Eviction (LRU)', sub: 'Clock / Dirty writeback', tone: 'violet' },
        { x: 394, y: 154, w: 336, h: 68, title: 'Page Fault IRQ -> OS Reads Swap / File', sub: 'Blocking fault stalls CPU 5-10 ms on HDD/SSD', tone: 'rose' },
      ],
      arrows: [
        { x1: 172, y1: 112, x2: 206, y2: 94 },
        { x1: 281, y1: 122, x2: 281, y2: 154, label: 'miss', lx: 305, ly: 140, dashed: true },
        { x1: 356, y1: 94, x2: 394, y2: 94, label: 'hit', lx: 375, ly: 84 },
        { x1: 550, y1: 98, x2: 584, y2: 98 },
        { x1: 356, y1: 188, x2: 394, y2: 188, label: 'not present', lx: 375, ly: 177, color: '#e11d48' },
      ],
    }),

  'cs-os-concurrency': () =>
    buildSvg('cs-os-concurrency', 'Mutex Ownership, Counting Semaphores & Monitor CondVars', {
      zones: [
        { x: 16, y: 38, w: 230, h: 212, label: 'Mutex (Binary Ownership)', tone: 'indigo' },
        { x: 262, y: 38, w: 234, h: 212, label: 'Semaphore (K Permits)', tone: 'emerald' },
        { x: 512, y: 38, w: 232, h: 212, label: 'Monitor + RWLock', tone: 'amber' },
      ],
      boxes: [
        { x: 32, y: 72, w: 198, h: 64, title: 'Owner Thread Only', sub: 'Locks & must unlock same thread', tone: 'indigo' },
        { x: 32, y: 156, w: 198, h: 72, title: 'Futex Fast Path', sub: 'User atomic CAS; kernel on contention', tone: 'cyan' },
        { x: 278, y: 72, w: 202, h: 64, title: 'Signal wait() / post()', sub: 'Pool limit N (cross-thread safe)', tone: 'emerald' },
        { x: 278, y: 156, w: 202, h: 72, title: 'DB Pool Bounded Wait', sub: 'Throttles concurrency to K', tone: 'slate' },
        { x: 528, y: 72, w: 200, h: 64, title: 'Condition Variable', sub: 'while(!ready) wait(mu)', tone: 'amber' },
        { x: 528, y: 156, w: 200, h: 72, title: 'Reader-Writer Lock', sub: 'N concurrent R OR 1 W (writer pref)', tone: 'violet' },
      ],
      arrows: [
        { x1: 131, y1: 136, x2: 131, y2: 156 },
        { x1: 379, y1: 136, x2: 379, y2: 156 },
        { x1: 628, y1: 136, x2: 628, y2: 156 },
      ],
    }),

  // ─── Module 3: DBMS & Practical SQL ──────────────────────────────────────────
  'cs-dbms-normalization-er': () =>
    buildSvg('cs-dbms-normalization-er', '1NF -> 3NF / BCNF Decomposition vs OLAP Denormalization', {
      zones: [
        { x: 16, y: 38, w: 468, h: 212, label: 'OLTP Normalization Progression', tone: 'indigo' },
        { x: 502, y: 38, w: 242, h: 212, label: 'Intentional Denormalization', tone: 'amber' },
      ],
      boxes: [
        { x: 30, y: 70, w: 134, h: 66, title: '1NF: Atomic', sub: 'No repeating lists', tone: 'slate' },
        { x: 184, y: 70, w: 134, h: 66, title: '2NF: Full Key', sub: 'No partial PK dep', tone: 'cyan' },
        { x: 338, y: 70, w: 132, h: 66, title: '3NF / BCNF', sub: 'Zero transitive deps', tone: 'emerald' },
        { x: 30, y: 158, w: 440, h: 68, title: 'Foreign Keys + ER Cardinality (1:N, M:N Junction)', sub: 'Single source of truth stops update & delete anomalies', tone: 'indigo' },
        { x: 518, y: 70, w: 210, h: 66, title: 'Materialized Views', sub: 'Pre-joined feed snapshots', tone: 'amber' },
        { x: 518, y: 158, w: 210, h: 68, title: 'Read-Heavy Trade-Off', sub: 'Faster SELECT vs async sync', tone: 'rose' },
      ],
      arrows: [
        { x1: 164, y1: 103, x2: 184, y2: 103 },
        { x1: 318, y1: 103, x2: 338, y2: 103 },
        { x1: 623, y1: 136, x2: 623, y2: 158 },
      ],
    }),

  'cs-dbms-acid-isolation': () =>
    buildSvg('cs-dbms-acid-isolation', 'MVCC Snapshot Visibility & Isolation Anomaly Spectrum', {
      zones: [
        { x: 16, y: 38, w: 452, h: 212, label: 'MVCC Row Version Chain (Non-Blocking Reads)', tone: 'emerald' },
        { x: 486, y: 38, w: 258, h: 212, label: 'ANSI & Real Anomalies', tone: 'rose' },
      ],
      boxes: [
        { x: 30, y: 70, w: 196, h: 58, title: 'Tx Snapshot @ ts=42', sub: 'Reads committed versions <=42', tone: 'indigo' },
        { x: 254, y: 70, w: 198, h: 58, title: 'Concurrent Writer @ 45', sub: 'Appends new row tuple v45', tone: 'cyan' },
        { x: 30, y: 152, w: 422, h: 74, title: 'Readers Never Block Writers (Unlike 2PL Read Locks)', sub: 'Undo log reconstructs historical tuple cleanly for Tx 42', tone: 'emerald' },
        { x: 502, y: 68, w: 226, h: 48, title: 'Read Committed', sub: 'Allows non-repeatable read', tone: 'amber' },
        { x: 502, y: 126, w: 226, h: 48, title: 'Snapshot Isolation', sub: 'Prevents phantom; allows write skew', tone: 'violet' },
        { x: 502, y: 184, w: 226, h: 48, title: 'Serializable (SSI)', sub: 'Zero anomalies via conflict graph', tone: 'rose' },
      ],
      arrows: [
        { x1: 226, y1: 99, x2: 254, y2: 99, label: 'versioned', lx: 240, ly: 89 },
        { x1: 353, y1: 128, x2: 353, y2: 152 },
      ],
    }),

  'cs-dbms-btree-lsm': () =>
    buildSvg('cs-dbms-btree-lsm', 'B+Tree In-Place Page Update vs LSM-Tree MemTable + SSTables', {
      zones: [
        { x: 16, y: 38, w: 355, h: 212, label: 'B+Tree (PostgreSQL / InnoDB)', tone: 'indigo' },
        { x: 388, y: 38, w: 356, h: 212, label: 'LSM-Tree (RocksDB / Cassandra)', tone: 'emerald' },
      ],
      boxes: [
        { x: 32, y: 68, w: 322, h: 52, title: 'Internal Branch Pages -> Leaf DLL', sub: 'Fanout ~500 => 3-4 hops for 100M rows', tone: 'indigo' },
        { x: 32, y: 136, w: 154, h: 90, title: 'WAL Sequential', sub: 'Crash redo safety', tone: 'cyan' },
        { x: 202, y: 136, w: 152, h: 90, title: 'Random 4K/16K I/O', sub: 'Sub-ms point & range reads', tone: 'amber' },
        { x: 404, y: 68, w: 156, h: 58, title: 'WAL + MemTable', sub: 'Sequential O(1) ingest', tone: 'emerald' },
        { x: 576, y: 68, w: 152, h: 58, title: 'L0 / L1 SSTables', sub: 'Immutable sorted files', tone: 'cyan' },
        { x: 404, y: 148, w: 324, h: 78, title: 'Bloom Filters + Leveled Compaction', sub: 'Skip missing SSTables; trade write amp vs read amp', tone: 'violet' },
      ],
      arrows: [
        { x1: 186, y1: 181, x2: 202, y2: 181 },
        { x1: 560, y1: 97, x2: 576, y2: 97, label: 'flush', lx: 568, ly: 87 },
        { x1: 652, y1: 126, x2: 652, y2: 148, label: 'merge', lx: 682, ly: 138 },
      ],
    }),

  'cs-dbms-query-plans-indexing': () =>
    buildSvg('cs-dbms-query-plans-indexing', 'Query Optimizer Plans: Seq Scan vs Covering Index-Only Scan', {
      zones: [
        { x: 16, y: 38, w: 728, h: 212, label: 'EXPLAIN ANALYZE Cost & Index Access Paths', tone: 'cyan' },
      ],
      boxes: [
        { x: 30, y: 74, w: 145, h: 68, title: 'SQL Parser & AST', sub: 'Catalog & Histograms', tone: 'slate' },
        { x: 202, y: 74, w: 158, h: 68, title: 'Cost Optimizer', sub: 'Row selectivity est.', tone: 'indigo' },
        { x: 392, y: 64, w: 160, h: 54, title: 'Index-Only Scan', sub: 'Covering cols -> 0 heap fetch', tone: 'emerald' },
        { x: 392, y: 134, w: 160, h: 54, title: 'Leftmost Composite', sub: '(user_id, created_at)', tone: 'cyan' },
        { x: 582, y: 64, w: 146, h: 54, title: 'Seq Scan Fallback', sub: 'High % rows / SELECT *', tone: 'amber' },
        { x: 582, y: 134, w: 146, h: 54, title: 'Avoid Function Wrap', sub: 'Kills index sargability', tone: 'rose' },
      ],
      arrows: [
        { x1: 175, y1: 108, x2: 202, y2: 108 },
        { x1: 360, y1: 95, x2: 392, y2: 91 },
        { x1: 360, y1: 125, x2: 392, y2: 161 },
      ],
      notes: [
        { x: 32, y: 222, text: 'Rule: Equality columns BEFORE Range/Sort columns in composite B+Tree indexes.', tone: 'indigo' },
      ],
    }),

  'cs-dbms-sql-joins-subqueries': () =>
    buildSvg('cs-dbms-sql-joins-subqueries', 'SQL Logical Execution Order & Hash / Merge Joins', {
      zones: [
        { x: 16, y: 38, w: 728, h: 98, label: 'SQL Logical Evaluation Pipeline (Why WHERE Cannot Reference Alias)', tone: 'indigo' },
        { x: 16, y: 148, w: 728, h: 102, label: 'Join Algorithms & Null-Safe Filtering', tone: 'emerald' },
      ],
      boxes: [
        { x: 28, y: 68, w: 128, h: 52, title: '1. FROM / JOIN', sub: 'Row source + ON filter', tone: 'indigo' },
        { x: 172, y: 68, w: 128, h: 52, title: '2. WHERE', sub: 'Prune raw rows early', tone: 'cyan' },
        { x: 316, y: 68, w: 132, h: 52, title: '3. GROUP BY', sub: 'Bucket + Aggregates', tone: 'emerald' },
        { x: 464, y: 68, w: 128, h: 52, title: '4. HAVING', sub: 'Filter groups', tone: 'amber' },
        { x: 608, y: 68, w: 124, h: 52, title: '5. SELECT / ORD', sub: 'Windows + LIMIT', tone: 'violet' },
        { x: 36, y: 176, w: 220, h: 58, title: 'INNER vs LEFT JOIN Trap', sub: 'WHERE B.x=1 kills LEFT NULLs', tone: 'rose' },
        { x: 274, y: 176, w: 220, h: 58, title: 'EXISTS vs IN(subquery)', sub: 'EXISTS short-circuits safely', tone: 'emerald' },
        { x: 512, y: 176, w: 214, h: 58, title: 'Nested vs Hash Join', sub: 'Hash small build side in RAM', tone: 'cyan' },
      ],
      arrows: [
        { x1: 156, y1: 94, x2: 172, y2: 94 },
        { x1: 300, y1: 94, x2: 316, y2: 94 },
        { x1: 448, y1: 94, x2: 464, y2: 94 },
        { x1: 592, y1: 94, x2: 608, y2: 94 },
      ],
    }),

  'cs-dbms-sql-window-cte': () =>
    buildSvg('cs-dbms-sql-window-cte', 'CTEs & Analytical Window Functions (Keep Granular Rows)', {
      zones: [
        { x: 16, y: 38, w: 468, h: 212, label: 'PARTITION BY Frame Evaluation', tone: 'violet' },
        { x: 500, y: 38, w: 244, h: 212, label: 'Tie-Handling Functions', tone: 'emerald' },
      ],
      boxes: [
        { x: 32, y: 68, w: 200, h: 64, title: 'WITH ranked_sales AS (...)', sub: 'Readable modular CTE pipeline', tone: 'indigo' },
        { x: 256, y: 68, w: 210, h: 64, title: 'PARTITION BY dept', sub: 'Splits without collapsing rows', tone: 'violet' },
        { x: 32, y: 156, w: 434, h: 72, title: 'ORDER BY salary DESC -> LAG(salary) OVER (...)', sub: 'Compare prior/next rows or running totals in 1 sorted pass', tone: 'cyan' },
        { x: 516, y: 68, w: 212, h: 48, title: 'ROW_NUMBER(): 1, 2, 3, 4', sub: 'Strict unique Top-N pick', tone: 'emerald' },
        { x: 516, y: 126, w: 212, h: 48, title: 'RANK(): 1, 2, 2, 4', sub: 'Leaves gaps after ties', tone: 'amber' },
        { x: 516, y: 184, w: 212, h: 48, title: 'DENSE_RANK(): 1, 2, 2, 3', sub: 'Nth highest salary w/ ties', tone: 'indigo' },
      ],
      arrows: [
        { x1: 232, y1: 100, x2: 256, y2: 100 },
        { x1: 361, y1: 132, x2: 361, y2: 156 },
      ],
    }),

  // ─── Module 4: Computer Networks ─────────────────────────────────────────────
  'cs-net-osi-tcpip': () =>
    buildSvg('cs-net-osi-tcpip', 'OSI Encapsulation, CIDR Subnetting & NAT Translation', {
      zones: [
        { x: 16, y: 38, w: 422, h: 212, label: 'L7 -> L2 Packet Encapsulation Stack', tone: 'indigo' },
        { x: 454, y: 38, w: 290, h: 212, label: 'CIDR /24 + Stateful NAT Table', tone: 'emerald' },
      ],
      boxes: [
        { x: 30, y: 66, w: 185, h: 48, title: 'L7 App (HTTP / DNS)', sub: 'Application Payload', tone: 'indigo' },
        { x: 30, y: 124, w: 185, h: 48, title: 'L4 Transport (TCP/UDP)', sub: '+ Src/Dst Port Header', tone: 'cyan' },
        { x: 30, y: 182, w: 185, h: 48, title: 'L3 IP + L2 Ethernet Frame', sub: '+ IP Header + MAC + FCS', tone: 'emerald' },
        { x: 242, y: 80, w: 180, h: 66, title: 'Stateful NAT Router', sub: '10.0.1.5:51234 -> PubIP:9001', tone: 'amber' },
        { x: 242, y: 164, w: 180, h: 66, title: 'MTU (1500B Frame)', sub: 'MSS ~ 1460B avoids frag.', tone: 'slate' },
        { x: 470, y: 68, w: 258, h: 72, title: 'CIDR 192.168.10.0/24', sub: '2^(32-24) - 2 = 254 usable IPs', tone: 'emerald' },
        { x: 470, y: 158, w: 258, h: 72, title: 'ARP Resolves Next-Hop MAC', sub: 'Broadcast Who-Has inside L2 LAN', tone: 'violet' },
      ],
      arrows: [
        { x1: 215, y1: 148, x2: 242, y2: 120 },
      ],
    }),

  'cs-net-tcp-handshake': () =>
    buildSvg('cs-net-tcp-handshake', 'TCP 3-Way Handshake, Flow Window (rwnd) & Congestion (cwnd)', {
      zones: [
        { x: 16, y: 38, w: 432, h: 212, label: 'SYN / SYN-ACK / ACK State Machine & Teardown', tone: 'cyan' },
        { x: 464, y: 38, w: 280, h: 212, label: 'In-Flight Cap: min(rwnd, cwnd)', tone: 'amber' },
      ],
      boxes: [
        { x: 30, y: 70, w: 128, h: 52, title: '1. SYN (seq=x)', sub: 'Client SYN_SENT', tone: 'indigo' },
        { x: 174, y: 70, w: 132, h: 52, title: '2. SYN-ACK (y, x+1)', sub: 'Server SYN_RCVD', tone: 'cyan' },
        { x: 322, y: 70, w: 112, h: 52, title: '3. ACK (y+1)', sub: 'ESTABLISHED', tone: 'emerald' },
        { x: 30, y: 150, w: 404, h: 76, title: 'FIN Teardown -> 2x MSL TIME_WAIT on Active Closer', sub: 'Prevents stale delayed packets from corrupting reused 4-tuple ports', tone: 'slate' },
        { x: 480, y: 70, w: 248, h: 70, title: 'Slow Start + CUBIC / BBR', sub: 'Probes bottleneck bandwidth vs RTT', tone: 'amber' },
        { x: 480, y: 158, w: 248, h: 68, title: 'Fast Retransmit (3 Dup ACK)', sub: 'Halves cwnd on drop without timeout', tone: 'rose' },
      ],
      arrows: [
        { x1: 158, y1: 96, x2: 174, y2: 96 },
        { x1: 306, y1: 96, x2: 322, y2: 96 },
      ],
    }),

  'cs-net-tcp-vs-udp': () =>
    buildSvg('cs-net-tcp-vs-udp', 'TCP Ordered Byte Stream (HoL) vs UDP / QUIC Streams', {
      zones: [
        { x: 16, y: 38, w: 356, h: 212, label: 'TCP Single Ordered Stream (HoL Risk)', tone: 'rose' },
        { x: 388, y: 38, w: 356, h: 212, label: 'UDP / QUIC Independent Streams + Migration', tone: 'emerald' },
      ],
      boxes: [
        { x: 32, y: 72, w: 152, h: 58, title: 'Pkt 1 LOST (Drop)', sub: 'Kernel stalls buffer!', tone: 'rose' },
        { x: 202, y: 72, w: 152, h: 58, title: 'Pkt 2 & 3 Arrived', sub: 'Blocked behind Pkt 1', tone: 'amber' },
        { x: 32, y: 156, w: 322, h: 72, title: 'TCP Use Cases: HTTP/2, DBs, SSH', sub: '20B header, kernel congestion + guaranteed order', tone: 'indigo' },
        { x: 404, y: 72, w: 154, h: 58, title: 'Stream A Loses Pkt', sub: 'Stream B keeps reading!', tone: 'emerald' },
        { x: 576, y: 72, w: 152, h: 58, title: '8B UDP / Connection ID', sub: 'Survives WiFi -> 5G', tone: 'cyan' },
        { x: 404, y: 156, w: 324, h: 72, title: 'UDP / QUIC: WebRTC, DNS, HTTP/3', sub: 'Zero kernel HoL delay; user-space pacing', tone: 'violet' },
      ],
      arrows: [
        { x1: 184, y1: 101, x2: 202, y2: 101, color: '#e11d48' },
        { x1: 558, y1: 101, x2: 576, y2: 101 },
      ],
    }),

  'cs-net-http-evolution': () =>
    buildSvg('cs-net-http-evolution', 'HTTP/1.1 -> HTTP/2 Multiplexing -> HTTP/3 QUIC + Real-Time', {
      zones: [
        { x: 16, y: 38, w: 728, h: 98, label: 'Protocol Evolution (Latency Reduction)', tone: 'indigo' },
        { x: 16, y: 148, w: 728, h: 102, label: 'Bi-Directional & Server Push Channels', tone: 'emerald' },
      ],
      boxes: [
        { x: 30, y: 66, w: 215, h: 56, title: 'HTTP/1.1 (6 Conns)', sub: 'Serial 1-req-per-socket HoL', tone: 'slate' },
        { x: 274, y: 66, w: 215, h: 56, title: 'HTTP/2 (Single TCP)', sub: 'Binary frames + HPACK', tone: 'indigo' },
        { x: 518, y: 66, w: 210, h: 56, title: 'HTTP/3 (QUIC / UDP)', sub: '1-RTT / 0-RTT + Zero HoL', tone: 'emerald' },
        { x: 36, y: 174, w: 332, h: 60, title: 'WebSockets (ws/wss Full-Duplex)', sub: 'HTTP Upgrade -> persistent stateful TCP frames', tone: 'cyan' },
        { x: 392, y: 174, w: 332, h: 60, title: 'Server-Sent Events (SSE Text Stream)', sub: 'HTTP unidirectional live feed + auto-reconnect', tone: 'amber' },
      ],
      arrows: [
        { x1: 245, y1: 94, x2: 274, y2: 94 },
        { x1: 489, y1: 94, x2: 518, y2: 94 },
      ],
    }),

  'cs-net-tls-dns': () =>
    buildSvg('cs-net-tls-dns', 'Recursive DNS Resolution & TLS 1.3 1-RTT Key Exchange', {
      zones: [
        { x: 16, y: 38, w: 356, h: 212, label: 'Hierarchical DNS + Anycast Edge', tone: 'indigo' },
        { x: 388, y: 38, w: 356, h: 212, label: 'TLS 1.3 ECDHE + PKI Chain Verify', tone: 'emerald' },
      ],
      boxes: [
        { x: 32, y: 68, w: 152, h: 54, title: 'Local Resolver Cache', sub: 'OS -> Recursive ISP', tone: 'indigo' },
        { x: 202, y: 68, w: 154, h: 54, title: 'Root -> .com -> Auth NS', sub: 'Anycast routes nearest', tone: 'cyan' },
        { x: 32, y: 148, w: 324, h: 78, title: 'A/AAAA IP + CNAME + TTL Window', sub: 'Short TTL speeds failover at cost of resolver cache miss', tone: 'slate' },
        { x: 404, y: 68, w: 154, h: 54, title: '1. ClientHello + KeyShare', sub: 'Zero extra DH round-trip', tone: 'emerald' },
        { x: 576, y: 68, w: 152, h: 54, title: '2. ServerHello + Cert', sub: 'RSA/ECDSA sig + Finished', tone: 'amber' },
        { x: 404, y: 148, w: 324, h: 78, title: 'AEAD AES-GCM + Perfect Forward Secrecy', sub: 'Past sessions stay safe even if private key leaks later', tone: 'violet' },
      ],
      arrows: [
        { x1: 184, y1: 95, x2: 202, y2: 95 },
        { x1: 558, y1: 95, x2: 576, y2: 95 },
        { x1: 566, y1: 122, x2: 566, y2: 148 },
      ],
    }),

  // ─── Module 5: Distributed Systems (Optional · Bonus Track) ─────────────────
  'cs-ds-cap-pacelc': () =>
    buildSvg('cs-ds-cap-pacelc', 'CAP Under Partition & PACELC Latency vs Consistency Trade-Off', {
      zones: [
        { x: 16, y: 38, w: 356, h: 212, label: 'IF Partition (P): Choose CP vs AP', tone: 'rose' },
        { x: 388, y: 38, w: 356, h: 212, label: 'ELSE Healthy (E): Choose Latency (L) vs Consist (C)', tone: 'emerald' },
      ],
      boxes: [
        { x: 34, y: 70, w: 152, h: 66, title: 'CP (Reject Stale)', sub: 'ZooKeeper, Spanner, etcd', tone: 'indigo' },
        { x: 202, y: 70, w: 152, h: 66, title: 'AP (Serve Local)', sub: 'Dynamo, Cassandra, DNS', tone: 'emerald' },
        { x: 34, y: 158, w: 320, h: 72, title: 'Consistency Spectrum', sub: 'Linearizable > Sequential > Causal > Eventual', tone: 'rose' },
        { x: 406, y: 70, w: 154, h: 66, title: 'PA / EL (Fast Edge)', sub: 'DynamoDB default reads', tone: 'cyan' },
        { x: 576, y: 70, w: 152, h: 66, title: 'PC / EC (Strict)', sub: 'Bank ledger / Spanner TrueTime', tone: 'violet' },
        { x: 406, y: 158, w: 322, h: 72, title: 'Physics Limits Unpartitioned Path', sub: 'Quorum RTT adds ms even with zero network splits', tone: 'amber' },
      ],
      arrows: [
        { x1: 194, y1: 136, x2: 194, y2: 158 },
        { x1: 567, y1: 136, x2: 567, y2: 158 },
      ],
    }),

  'cs-ds-logical-vector-clocks': () =>
    buildSvg('cs-ds-logical-vector-clocks', 'Lamport Causal Order vs Vector Clock Conflict Detection', {
      zones: [
        { x: 16, y: 38, w: 728, h: 212, label: 'Why Wall Clocks Fail (NTP Skew) -> Causal Clocks', tone: 'violet' },
      ],
      boxes: [
        { x: 32, y: 68, w: 205, h: 64, title: 'Node A: [1,0] -> [2,0]', sub: 'Writes key=v1 at V(A)=[1,0]', tone: 'indigo' },
        { x: 274, y: 68, w: 205, h: 64, title: 'Node B: [0,1] Concurrent', sub: 'Never saw Node A msg!', tone: 'amber' },
        { x: 516, y: 68, w: 212, h: 64, title: 'Conflict: Neither <= Other', sub: 'Preserve siblings / CRDT merge', tone: 'rose' },
        { x: 32, y: 156, w: 334, h: 72, title: 'Lamport Clock: If a -> b then L(a) < L(b)', sub: 'One-way only: cannot tell if two events were concurrent', tone: 'cyan' },
        { x: 392, y: 156, w: 336, h: 72, title: 'Vector Clock: Exact Partial Order', sub: 'Identifies causal ancestry OR concurrent sibling conflicts', tone: 'emerald' },
      ],
      arrows: [
        { x1: 237, y1: 100, x2: 274, y2: 100, label: 'incomparable', lx: 255, ly: 89, dashed: true },
        { x1: 479, y1: 100, x2: 516, y2: 100 },
      ],
    }),

  'cs-ds-dynamo-quorums': () =>
    buildSvg('cs-ds-dynamo-quorums', 'Leaderless Dynamo Quorums (W + R > N) & Anti-Entropy', {
      zones: [
        { x: 16, y: 38, w: 460, h: 212, label: 'Strict Overlap: N=3, W=2, R=2 -> W+R > N Guarantees Intersection', tone: 'indigo' },
        { x: 492, y: 38, w: 252, h: 212, label: 'Self-Healing Loops', tone: 'emerald' },
      ],
      boxes: [
        { x: 32, y: 102, w: 140, h: 76, title: 'Coordinator Node', sub: 'Fans writes to N=3', tone: 'indigo' },
        { x: 208, y: 66, w: 120, h: 52, title: 'Replica 1 (v5)', sub: 'W ACK', tone: 'emerald' },
        { x: 208, y: 128, w: 120, h: 52, title: 'Replica 2 (v5)', sub: 'W ACK + R Hit', tone: 'emerald' },
        { x: 342, y: 96, w: 118, h: 64, title: 'Replica 3 (v4)', sub: 'Stale node healed', tone: 'rose' },
        { x: 510, y: 68, w: 216, h: 50, title: 'Read Repair (Sync)', sub: 'Writes v5 back to R3 on read', tone: 'cyan' },
        { x: 510, y: 128, w: 216, h: 50, title: 'Hinted Handoff (Sloppy)', sub: 'Writes to temp peer during outage', tone: 'amber' },
        { x: 510, y: 186, w: 216, h: 48, title: 'Background Merkle Sync', sub: 'Reconciles divergent ranges', tone: 'violet' },
      ],
      arrows: [
        { x1: 172, y1: 124, x2: 208, y2: 92 },
        { x1: 172, y1: 146, x2: 208, y2: 154 },
        { x1: 328, y1: 146, x2: 342, y2: 136, dashed: true },
      ],
    }),

  'cs-ds-consistent-hashing': () =>
    buildSvg('cs-ds-consistent-hashing', 'Consistent Hashing Ring, Virtual Nodes & Hot-Key Splitting', {
      zones: [
        { x: 16, y: 38, w: 420, h: 212, label: 'Hash Ring [0 .. 2^32 - 1] Walk Clockwise', tone: 'cyan' },
        { x: 452, y: 38, w: 292, h: 212, label: 'Rebalance Impact & Mitigations', tone: 'emerald' },
      ],
      boxes: [
        { x: 34, y: 70, w: 162, h: 60, title: 'hash(key) -> Ring Pos', sub: 'Find first vnode >= hash', tone: 'cyan' },
        { x: 226, y: 70, w: 192, h: 60, title: 'Physical Node -> 150 vnodes', sub: 'Prevents skewed load slices', tone: 'indigo' },
        { x: 34, y: 154, w: 384, h: 72, title: 'Add/Drop 1 Node Moves Only ~(K / N) Keys', sub: 'Unlike modulo hash(k)%N which invalidates ~90% cache', tone: 'emerald' },
        { x: 470, y: 70, w: 256, h: 70, title: 'Hot-Key Suffix Salting', sub: 'hotkey#0..9 spreads across N nodes', tone: 'amber' },
        { x: 470, y: 158, w: 256, h: 68, title: 'Bounded-Load Hashing', sub: 'Spills to next node if > (1+e)*avg', tone: 'violet' },
      ],
      arrows: [
        { x1: 196, y1: 100, x2: 226, y2: 100 },
        { x1: 322, y1: 130, x2: 322, y2: 154 },
      ],
    }),

  'cs-ds-raft-consensus': () =>
    buildSvg('cs-ds-raft-consensus', 'Raft Term Election, Quorum Commit & Fencing Tokens', {
      zones: [
        { x: 16, y: 38, w: 462, h: 212, label: 'Raft State Machine & Log Safety', tone: 'indigo' },
        { x: 494, y: 38, w: 250, h: 212, label: 'Split-Brain Defense', tone: 'rose' },
      ],
      boxes: [
        { x: 32, y: 70, w: 130, h: 60, title: 'Follower Node', sub: 'Randomized timer', tone: 'slate' },
        { x: 184, y: 70, w: 130, h: 60, title: 'Candidate (Term+1)', sub: 'Needs >N/2 votes', tone: 'amber' },
        { x: 336, y: 70, w: 126, h: 60, title: 'Elected Leader', sub: 'Appends Entries', tone: 'emerald' },
        { x: 32, y: 156, w: 430, h: 72, title: 'Log Committed Once Stored on Majority (e.g. 2/3 or 3/5)', sub: 'Up-to-date log check guarantees new leader holds all committed entries', tone: 'indigo' },
        { x: 510, y: 70, w: 218, h: 66, title: 'Minority Partition Isolated', sub: 'Cannot achieve N/2+1 ACK', tone: 'rose' },
        { x: 510, y: 156, w: 218, h: 72, title: 'Monotonic Fencing Token', sub: 'Storage rejects stale term writes', tone: 'violet' },
      ],
      arrows: [
        { x1: 162, y1: 100, x2: 184, y2: 100, label: 'timeout', lx: 173, ly: 89 },
        { x1: 314, y1: 100, x2: 336, y2: 100, label: 'majority', lx: 325, ly: 89 },
      ],
    }),

  'cs-ds-2pc-vs-saga': () =>
    buildSvg('cs-ds-2pc-vs-saga', '2PC Blocking Coordinator vs Saga Compensation & Merkle Sync', {
      zones: [
        { x: 16, y: 38, w: 356, h: 212, label: '2PC (Strong Atomic / Blocking Locks)', tone: 'amber' },
        { x: 388, y: 38, w: 356, h: 212, label: 'Saga Choreography + Gossip/Merkle Sync', tone: 'emerald' },
      ],
      boxes: [
        { x: 32, y: 68, w: 152, h: 58, title: 'Phase 1: Prepare', sub: 'Participants lock rows', tone: 'amber' },
        { x: 202, y: 68, w: 152, h: 58, title: 'Phase 2: Commit', sub: 'All-or-nothing commit', tone: 'indigo' },
        { x: 32, y: 148, w: 322, h: 80, title: 'Coordinator Crash Holds Locks', sub: 'Blocks availability until coord recovers', tone: 'rose' },
        { x: 404, y: 68, w: 154, h: 58, title: 'Local Tx T1 -> T2', sub: 'Forward Outbox events', tone: 'emerald' },
        { x: 576, y: 68, w: 152, h: 58, title: 'Compensating C1', sub: 'Undoes step on failure', tone: 'cyan' },
        { x: 404, y: 148, w: 324, h: 80, title: 'Gossip Membership + Merkle Diff', sub: 'O(log N) convergence & anti-entropy sync', tone: 'violet' },
      ],
      arrows: [
        { x1: 184, y1: 97, x2: 202, y2: 97 },
        { x1: 558, y1: 97, x2: 576, y2: 97, label: 'rollback', lx: 567, ly: 87, dashed: true },
      ],
    }),

  // ─── Module 6: Behavioral & Engineering Leadership ───────────────────────────
  'cs-beh-star-conflict-ownership': () =>
    buildSvg('cs-beh-star-conflict-ownership', 'Structured STAR Story Arc & Blameless Conflict Resolution', {
      zones: [
        { x: 16, y: 38, w: 728, h: 112, label: 'STAR Execution Structure (3-Minute Signal-Rich Story)', tone: 'indigo' },
        { x: 16, y: 162, w: 728, h: 88, label: 'Ownership & Disagreement Playbook', tone: 'emerald' },
      ],
      boxes: [
        { x: 30, y: 68, w: 160, h: 66, title: 'S: Situation (15s)', sub: 'Scale, team & stakes', tone: 'slate' },
        { x: 208, y: 68, w: 160, h: 66, title: 'T: Task (15s)', sub: 'Your exact ownership', tone: 'indigo' },
        { x: 386, y: 68, w: 166, h: 66, title: 'A: Action (90s)', sub: '"I" choices & trade-offs', tone: 'cyan' },
        { x: 570, y: 68, w: 158, h: 66, title: 'R: Result (30s)', sub: 'Metrics + Lesson learned', tone: 'emerald' },
        { x: 30, y: 186, w: 338, h: 52, title: 'Shared Goal -> Data -> Small Reversible Prototype', sub: 'Disagree with evidence, commit cleanly', tone: 'emerald' },
        { x: 388, y: 186, w: 340, h: 52, title: 'Zero Excuse Ownership ("I fixed & guarded...")', sub: 'Turn mistakes into automated guardrails', tone: 'amber' },
      ],
      arrows: [
        { x1: 190, y1: 101, x2: 208, y2: 101 },
        { x1: 368, y1: 101, x2: 386, y2: 101 },
        { x1: 552, y1: 101, x2: 570, y2: 101 },
      ],
    }),

  'cs-beh-postmortem-tradeoffs': () =>
    buildSvg('cs-beh-postmortem-tradeoffs', 'Incident Triage Loop, Blameless COE & Ambiguity Framing', {
      zones: [
        { x: 16, y: 38, w: 468, h: 212, label: 'Production Incident Lifecycle', tone: 'rose' },
        { x: 500, y: 38, w: 244, h: 212, label: 'Ambiguity Decision Frame', tone: 'indigo' },
      ],
      boxes: [
        { x: 32, y: 68, w: 198, h: 60, title: '1. Mitigate Customer Pain', sub: 'Rollback / disable flag FIRST', tone: 'rose' },
        { x: 256, y: 68, w: 210, h: 60, title: '2. Isolate Root Cause', sub: 'Logs, traces & 5-Whys', tone: 'amber' },
        { x: 32, y: 152, w: 434, h: 76, title: '3. Blameless Postmortem (Fix System, Never Person)', sub: 'Add canary checks, circuit breakers, runbooks & P0 action owners', tone: 'emerald' },
        { x: 516, y: 68, w: 212, h: 66, title: '1-Way vs 2-Way Door', sub: 'Speed on reversible choices', tone: 'indigo' },
        { x: 516, y: 154, w: 212, h: 74, title: 'Explicit Risk & Cut Scope', sub: 'Align stakeholders on trade-off', tone: 'cyan' },
      ],
      arrows: [
        { x1: 230, y1: 98, x2: 256, y2: 98 },
        { x1: 361, y1: 128, x2: 361, y2: 152 },
      ],
    }),

  'cs-beh-leadership-questions': () =>
    buildSvg('cs-beh-leadership-questions', 'Leadership Principles Matrix & High-Signal Closing Questions', {
      zones: [
        { x: 16, y: 38, w: 356, h: 212, label: 'Story Bank Mapping (Reuse 6 Deep Stories)', tone: 'indigo' },
        { x: 388, y: 38, w: 356, h: 212, label: 'High-Signal Questions for Interviewers', tone: 'emerald' },
      ],
      boxes: [
        { x: 32, y: 68, w: 152, h: 56, title: 'Bias for Action', sub: 'Unblocked stalled work', tone: 'indigo' },
        { x: 202, y: 68, w: 154, h: 56, title: 'Dive Deep', sub: 'Found hidden bug metric', tone: 'cyan' },
        { x: 32, y: 146, w: 324, h: 82, title: 'Deliver Results + Earn Trust', sub: 'Explicit metrics, honest trade-offs & proactive updates', tone: 'violet' },
        { x: 404, y: 68, w: 324, h: 56, title: 'Engineering Culture & Tech Debt', sub: '"What technical challenge excites the team?"', tone: 'emerald' },
        { x: 404, y: 146, w: 324, h: 82, title: '90-Day Impact & Success Criteria', sub: '"What distinguishes top new-grad/SDE hires in 6 mo?"', tone: 'amber' },
      ],
      arrows: [
        { x1: 184, y1: 96, x2: 202, y2: 96 },
      ],
    }),
};

export function getCsDiagramSvg(conceptId: string): string | undefined {
  return CS_DIAGRAM_BUILDERS[conceptId]?.();
}
