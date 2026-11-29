import type { ConceptDefinition } from '../concepts.types.js';
import { getCsDiagramSvg } from '../csDiagrams.js';

const MODULE_ID = 'cs-mod-1';
const MODULE_TITLE = 'Module 1: OOPs & Low-Level Design (LLD)';
const MODULE_ORDER = 1;

export const CS_MODULE_1: ConceptDefinition[] = [
  {
    id: 'cs-oops-memory-lifecycle',
    domain: 'cs-concepts',
    title: 'Classes, Objects, Stack vs Heap Memory & Object Lifecycle',
    subtitle: 'Stack frames vs heap allocation, constructors, destructors & generational GC',
    level: 'beginner',
    track: 'core-cs',
    subTrack: 'oops',
    isOptional: false,
    estimatedMinutes: 15,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 1,
    summary:
      'Classes act as compile-time blueprints defining fields and vtable pointers, while runtime object instances live on stack frames or the dynamic heap until RAII scope exit or tracing garbage collection reclaims them.',
    studyNotes: {
      coreDeepDive: [
        'Each thread owns an isolated Stack storing local primitives and object reference pointers in LIFO frames popped automatically at function return, whereas the Heap stores dynamically sized objects shared across threads via references.',
        'Constructors enforce class invariants immediately upon instantiation (or throw before publishing an uninitialized reference), whereas destructors (C++ RAII) or try-with-resources / finalize patterns release non-memory OS handles like sockets and file descriptors.',
        'JIT compilers run Escape Analysis to prove whether a newly allocated object never outlives its creating method or escapes to another thread—allowing scalar replacement or stack allocation with zero GC pressure.',
      ],
      capacityAndScale: [
        'Bump-pointer allocation in a thread-local allocation buffer (TLAB) takes ~5-10 ns (comparable to stack allocation), whereas unpooled C++ malloc/free locks global arenas and fragments over long uptimes.',
        'Every managed JVM/CLR object carries an 8-16 byte object header (Mark Word + Klass pointer), meaning millions of tiny boxed wrapper objects can inflate heap RAM by 2x-4x.',
      ],
      failureModes: [
        'Leaking object references inside static caches, unclosed listeners, or ThreadLocal maps on pooled worker threads keeps unreachable objects alive in Tenured Gen until OOM.',
        'Calling virtual/overridden methods inside a base constructor runs subclass logic before subclass fields are initialized, triggering subtle NullPointerExceptions.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-oops-memory-lifecycle'),
    architectureFlow: [
      'Caller allocates fixed-size stack frame containing local primitives and reference addresses pointing into the heap.',
      'Allocator grabs memory in TLAB / Young Generation Eden, zeroes fields, writes header metadata, and executes constructor chain.',
      'Objects surviving several minor GC mark-and-copy cycles are promoted to Old/Tenured Generation.',
      'On scope exit or unreachable sweep, RAII destructors close OS handles deterministically while tracing GC reclaims heap blocks.',
    ],
    tradeOffs: [
      {
        topic: 'Tracing Generational GC (Java / Go / C#)',
        whenToUse: 'High developer velocity, eliminates use-after-free and double-free memory safety bugs.',
        whenToAvoid: 'Hard real-time microsecond latency budgets sensitive to stop-the-world pause spikes.',
        alternative: 'RAII Ownership & Borrow Checker (Rust / Modern C++)',
      },
      {
        topic: 'Value Structs / Primitives on Stack',
        whenToUse: 'Small, short-lived DTOs, coordinates, or tight inner-loop records needing cache locality.',
        whenToAvoid: 'Large polymorphic graphs passed widely by mutable reference.',
        alternative: 'Heap-allocated class instances',
      },
    ],
    scaleBenchmarks: [
      { label: 'Stack Push / Pop', value: '~1-2 ns', note: 'Single SP register add/subtract instruction' },
      { label: 'TLAB Object Alloc', value: '~5-10 ns', note: 'Per-thread fast bump pointer without global mutex' },
      { label: 'Full STW Mark-Compact', value: '10-200 ms', note: 'Sub-millisecond with ZGC / Shenandoah concurrent collectors' },
    ],
    youtubeLinks: [
      {
        title: 'What is LLD (Low Level Design)',
        channel: 'Concept & Coding (Shrayansh)',
        url: 'https://www.youtube.com/watch?v=mQM3V8E13yc',
        focus: 'Translating domain nouns, objects & lifecycle responsibilities into clean LLD classes',
      },
      {
        title: 'Design Software Systems Like a Senior Engineer - Complete Course',
        channel: 'freeCodeCamp',
        url: 'https://www.youtube.com/watch?v=soTfFFIQQ8U',
        focus: 'End-to-end object boundaries, memory efficiency, and production maintainable design',
      },
    ],
    rapidQA: [
      {
        id: 'cs-oops-mem-q1',
        question: 'Where do reference variables vs actual objects live in Java/C#/Python?',
        answer:
          'Local reference variables (pointers) live on the calling thread Stack frame; actual class objects and instance fields live on the Heap (unless JIT Escape Analysis safely scalarizes or stack-allocates them).',
      },
      {
        id: 'cs-oops-mem-q2',
        question: 'Why does Generational Garbage Collection divide heap memory into Young and Old generations?',
        answer:
          'Based on the Weak Generational Hypothesis (most objects die young), minor GCs rapidly evacuate only surviving objects out of small Eden space without scanning long-lived Tenured caches.',
      },
      {
        id: 'cs-oops-mem-q3',
        question: 'Can memory leaks still occur in a garbage-collected language like Java or JavaScript?',
        answer:
          'Yes—logical memory leaks happen whenever live GC roots (static maps, unremoved event listeners, ThreadLocals in thread pools, unclosed closures) retain references to objects no longer needed.',
      },
      {
        id: 'cs-oops-mem-q4',
        question: 'Why can GC Finalizers never replace RAII / try-with-resources for file descriptors or DB sockets?',
        answer:
          'GC runs non-deterministically on heap pressure—not OS descriptor limits—so finite sockets/files can exhaust long before finalize() ever triggers.',
      },
      {
        id: 'cs-oops-mem-q5',
        question: 'What happens if an exception is thrown inside a constructor before object construction completes?',
        answer:
          'The partially constructed object never receives a valid returned reference to callers; already-constructed base/member subobjects (in C++ RAII) roll back destructors cleanly to prevent resource leaks.',
      },
    ],
    practicePrompt: 'Trace stack frames vs heap objects when passing an object reference by value into a swap(a, b) method vs mutating a.balance.',
  },
  {
    id: 'cs-oops-pillars-polymorphism',
    domain: 'cs-concepts',
    title: 'Four Pillars & Compile-Time vs Runtime Polymorphism (vtables)',
    subtitle: 'Encapsulation, abstraction, inheritance & dynamic dispatch via vptr/vtable',
    level: 'beginner',
    track: 'core-cs',
    subTrack: 'oops',
    isOptional: false,
    estimatedMinutes: 15,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 2,
    summary:
      'Encapsulation guards mutable state behind invariant-preserving methods, abstraction hides volatile implementation details, and polymorphism switches implementations seamlessly via overload resolution or runtime vtable lookup.',
    studyNotes: {
      coreDeepDive: [
        'Encapsulation bundles private state with validation rules inside a class so callers cannot put an Account into a negative balance, whereas Abstraction exposes what an interface does ("charge(amount)") while hiding Stripe/UPI SDK wiring.',
        'Compile-time (static) polymorphism resolves overloaded signatures and generics/templates purely at build time via static binding, whereas Runtime (dynamic) polymorphism resolves overridden methods through an object hidden vptr pointing to its concrete class vtable.',
        'Operator overloading and method overloading differ strictly by parameter signature at the same scope; return-type-only differences never compile because call-site expressions may ignore return values.',
      ],
      capacityAndScale: [
        'Virtual table dispatch adds just one extra L1-cached pointer dereference (~1-2 ns); modern JITs (HotSpot C2) inline monomorphic and bimorphic call sites directly to eliminate even that overhead.',
        'Monolithic deep inheritance hierarchies (5+ levels) create tight fragile coupling where overriding one parent hook breaks undocumented invariants downstream.',
      ],
      failureModes: [
        'Hiding static methods in subclasses (method shadowing) misleads engineers because static calls bind to the declared reference type rather than the runtime object.',
        'Violating behavioral contracts during overriding (e.g., Square extending Rectangle with broken setWidth/setHeight semantics) silently corrupts polymorphic callers.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-oops-pillars-polymorphism'),
    architectureFlow: [
      'Caller invokes interface method payment.charge(order) against a base/interface reference variable.',
      'Compiler emits indirect call instruction reading hidden vptr stored at offset 0 of runtime heap object.',
      'vptr indexes into concrete class vtable (e.g., UpiProcessor::vtable[0]) shared across all instances of that class.',
      'CPU jumps directly to concrete implementation without if/else type checks or switch chains.',
    ],
    tradeOffs: [
      {
        topic: 'Runtime Polymorphism (Interfaces / Virtual Dispatch)',
        whenToUse: 'Plugins, strategy swapping, testing mocks, and Open/Closed extensibility.',
        whenToAvoid: 'Ultra-hot tight inner numerical loops processing millions of tiny records per ms.',
        alternative: 'Compile-time generics / templates / data-oriented batching',
      },
      {
        topic: 'Inheritance ("is-a") vs Encapsulated Helpers',
        whenToUse: 'True behavioral subtyping where Liskov Substitution holds universally.',
        whenToAvoid: 'Reusing a couple utility methods across unrelated domain classes.',
        alternative: 'Has-a composition with injected helpers',
      },
    ],
    scaleBenchmarks: [
      { label: 'vptr Memory Cost', value: '1 ptr / object', note: 'Shared read-only vtable stored once per class type' },
      { label: 'Virtual Call Latency', value: '~1-2 ns', note: 'Often devirtualized to 0 ns by JIT guarded inlining' },
    ],
    youtubeLinks: [
      {
        title: 'Design Patterns in Object Oriented Programming (Playlist)',
        channel: 'Christopher Okhravi',
        url: 'https://www.youtube.com/playlist?list=PLrhzvIcii6GNjpARdnO4ueTUAVR9eMBpc',
        focus: 'Deep mental model of interfaces, polymorphism, and behavioral flexibility in OOP',
      },
      {
        title: 'Ultimate LLD and HLD Roadmap',
        channel: 'Concept & Coding (Shrayansh)',
        url: 'https://www.youtube.com/watch?v=rliSgjoOFTs',
        focus: 'Applying OOP fundamentals to cleanly structure low-level interview designs',
      },
    ],
    rapidQA: [
      {
        id: 'cs-oops-pil-q1',
        question: 'What is the real difference between Encapsulation and Abstraction?',
        answer:
          'Encapsulation is data hiding—restricting direct field access so object invariants hold via controlled getters/setters/commands. Abstraction is complexity hiding—exposing only essential behavioral contracts while hiding implementation mechanics.',
      },
      {
        id: 'cs-oops-pil-q2',
        question: 'How does the JVM / C++ runtime know which overridden method implementation to invoke at runtime?',
        answer:
          'Every polymorphic instance carries a hidden vtable pointer (vptr) referencing its concrete class virtual method table (vtable), mapping method slot offsets to the concrete subclass implementation.',
      },
      {
        id: 'cs-oops-pil-q3',
        question: 'Why cannot two methods be overloaded purely by differing return types?',
        answer:
          'Callers are allowed to ignore a returned value (e.g., compute(5);), making it ambiguous at the call site which signature the compiler should statically bind.',
      },
      {
        id: 'cs-oops-pil-q4',
        question: 'Why does the Diamond Problem happen in multiple implementation inheritance and how do languages solve it?',
        answer:
          'When classes B and C both inherit from A and override A.foo(), class D inheriting B and C faces ambiguity on which foo() and how many copies of A state exist. C++ uses virtual inheritance; Java/C#/Go disallow multi-class state inheritance and resolve default interface conflicts explicitly.',
      },
      {
        id: 'cs-oops-pil-q5',
        question: 'Why are constructors never virtual/overridable while destructors in base C++ classes should be virtual?',
        answer:
          'An object has no initialized concrete vptr until its constructor starts running; conversely, deleting a Derived* through a Base* pointer leaks Derived resources unless ~Base() is virtual.',
      },
    ],
    practicePrompt: 'Sketch a Base Notification class, two subclasses (Email, Push), and trace the vtable slot lookup vs a static helper method.',
  },
  {
    id: 'cs-oops-solid-composition',
    domain: 'cs-concepts',
    title: 'SOLID Principles & Composition Over Inheritance',
    subtitle: 'Decoupled extensible modules using SRP, OCP, LSP, ISP & Dependency Inversion',
    level: 'intermediate',
    track: 'core-cs',
    subTrack: 'oops',
    isOptional: false,
    estimatedMinutes: 18,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 3,
    summary:
      'SOLID keeps large codebases modular and refactorable: small focused responsibilities, plugin extension via interfaces rather than edits, substitutable subtypes, lean interfaces, and inverted dependencies.',
    studyNotes: {
      coreDeepDive: [
        'Single Responsibility (SRP) means one actor/reason to change (separate InvoiceCalculator from InvoicePdfPrinter and InvoiceRepo); Open/Closed (OCP) lets new discount rules or payment gateways plug in via new classes instead of modifying core switch chains.',
        'Liskov Substitution (LSP) demands subclasses uphold base preconditions, postconditions, and never throw surprise UnsupportedOperationExceptions (e.g., ReadOnlyFile must not inherit MutableFile.write()).',
        'Interface Segregation (ISP) splits fat "God Interfaces" (Worker.work/eat/sleep) into role-specific interfaces, while Dependency Inversion (DIP) ensures high-level domain services depend on abstractions (OrderRepo interface) rather than concrete Postgres drivers.',
      ],
      capacityAndScale: [
        'Favouring Composition ("has-a" via constructor injection) avoids exponential 2^N subclass explosions when combining orthogonal features (e.g., Compressed + Encrypted + Buffered streams).',
        'Zero-downtime A/B testing, shadow traffic, and unit mocking require DIP seams at every external network, clock, or database boundary.',
      ],
      failureModes: [
        'Over-engineering SRP/DIP on trivial 1-file scripts produces "interface-itis" (10 abstraction files for 1 implementation) with zero real extension need.',
        'LSP violation via subclass type checking (`if (bird instanceof Penguin) throw`) signals a broken abstraction hierarchy that callers must constantly patch.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-oops-solid-composition'),
    architectureFlow: [
      'Identify volatile axes of variation (payment providers, notification channels, storage engines).',
      'Define lean ISP-compliant interfaces owned by the high-level consumer module (DIP).',
      'Inject concrete implementations via constructor composition rather than `new ConcreteClient()` or subclassing.',
      'Add new capabilities by implementing the interface cleanly without editing orchestrator code (OCP).',
    ],
    tradeOffs: [
      {
        topic: 'Composition + Dependency Injection',
        whenToUse: 'Combinatorial behaviors, mockable unit tests, and runtime feature swapping.',
        whenToAvoid: 'Pure immutable leaf value objects with zero dependencies.',
        alternative: 'Simple plain functions or concrete classes',
      },
      {
        topic: 'Deep Class Inheritance',
        whenToUse: 'Small stable template-method skeletons inside one tightly bounded module.',
        whenToAvoid: 'Sharing utilities across independent product features.',
        alternative: 'Composed collaborator objects',
      },
    ],
    scaleBenchmarks: [
      { label: 'Unit Test Speed (DIP)', value: '<1 ms / test', note: 'In-memory fake repo avoids spinning DB connections' },
      { label: 'Subclass Explosion', value: '2^K vs K', note: 'Composition cuts K orthogonal mixins from 2^K classes to K decorators' },
    ],
    youtubeLinks: [
      {
        title: '1. SOLID Principles with Easy Examples | OOPs SOLID Principles',
        channel: 'Concept & Coding (Shrayansh)',
        url: 'https://www.youtube.com/watch?v=XI7zep97c-Y',
        focus: 'Practical violations and clean refactored Java/OOP examples for every SOLID rule',
      },
      {
        title: '1.1 Liskov Substitution Principle (LSP) with Solution',
        channel: 'Concept & Coding (Shrayansh)',
        url: 'https://www.youtube.com/watch?v=129QkkXUHeQ',
        focus: 'Spotting classic LSP traps (Vehicle/Bicycle, Rectangle/Square) in LLD interviews',
      },
      {
        title: 'Strategy Pattern - Design Patterns (ep 1)',
        channel: 'Christopher Okhravi',
        url: 'https://www.youtube.com/watch?v=v9ejT8FO-7I',
        focus: 'Classic textbook proof of why composition beats subclass inheritance',
      },
    ],
    rapidQA: [
      {
        id: 'cs-oops-solid-q1',
        question: 'Give a concrete example of violating Liskov Substitution Principle (LSP) and how to fix it.',
        answer:
          'Having Penguin extend Bird if Bird.fly() promises flight forces Penguin.fly() to throw UnsupportedOperationException. Fix by separating Bird -> FlyingBird vs NonFlyingBird (or compositional FlyBehavior).',
      },
      {
        id: 'cs-oops-solid-q2',
        question: 'How does Dependency Inversion (DIP) differ from Dependency Injection (DI)?',
        answer:
          'DIP is an architectural principle (high-level policies depend on abstractions, not low-level concrete I/O details). DI is the wiring technique (passing dependencies via constructor/factory) used to realize DIP cleanly.',
      },
      {
        id: 'cs-oops-solid-q3',
        question: 'Why does Composition over Inheritance prevent fragile base-class bugs?',
        answer:
          'Inheritance exposes protected internals and tightly couples subclass assumptions to parent method call order, whereas composition interacts strictly through public interface contracts.',
      },
      {
        id: 'cs-oops-solid-q4',
        question: 'When does adding Open/Closed interfaces create unnecessary bloat?',
        answer:
          'Rule of Three: abstracting simple stable logic prematurely with single-implementation interfaces adds boilerplate without flexibility—refactor toward interfaces when a second real variant arrives.',
      },
      {
        id: 'cs-oops-solid-q5',
        question: 'How do Interface Segregation (ISP) and Single Responsibility (SRP) relate?',
        answer:
          'SRP focuses a concrete class on one cohesive business actor, while ISP keeps client-facing interfaces small so callers never recompile or stub unused methods.',
      },
    ],
    practicePrompt: 'Refactor a switch(paymentType) CheckoutService violating SRP/OCP/DIP into clean composed SOLID interfaces.',
  },
  {
    id: 'cs-oops-interfaces-copy-immutability',
    domain: 'cs-concepts',
    title: 'Interfaces vs Abstract Classes, Shallow/Deep Copy & Immutability',
    subtitle: 'Contract modeling, aliasing bug prevention & thread-safe value objects',
    level: 'intermediate',
    track: 'core-cs',
    subTrack: 'oops',
    isOptional: false,
    estimatedMinutes: 14,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 4,
    summary:
      'Interfaces capture pure capability contracts ("can-do") across unrelated hierarchies, abstract classes share protected state/skeleton templates ("is-a"), and immutable + deep-copied structures eliminate shared aliasing race bugs.',
    studyNotes: {
      coreDeepDive: [
        'Use an Interface when unrelated classes share capabilities (`Comparable`, `Serializable`, `PaymentGateway`) and a type may implement many contracts; use an Abstract Class when cohesive subclasses share constructor initialization, mutable fields, and a common template algorithm.',
        'Shallow copy duplicates top-level primitives and object pointers—so both original and clone alias the same mutable nested Array/Address heap object. Deep copy recursively clones nested object graphs (handling cycle graphs with a visited IdentityHashMap).',
        'True Immutability requires `final` class/fields, private non-mutating APIs, and defensive copying both into the constructor (`new ArrayList<>(items)`) and out of getters (`Collections.unmodifiableList`).',
      ],
      capacityAndScale: [
        'Persistent immutable data structures use structural sharing (copy-on-write path copying on trees/tries), turning deep clones from O(N) into O(log N).',
        'Immutable objects are inherently thread-safe with zero mutex overhead and can be safely used as HashMap keys or cached across threads.',
      ],
      failureModes: [
        'Implementing Java `Cloneable` without overriding every mutable nested field leaves callers thinking they have isolated copies when nested lists still mutate jointly.',
        'Exposing an internal `Date` or `List` field directly via a getter lets callers mutate an supposedly "immutable" object silently.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-oops-interfaces-copy-immutability'),
    architectureFlow: [
      'Model cross-cutting behaviors with minimal interfaces; reserve abstract base classes for shared invariants + template steps.',
      'At value-object constructor boundary, defensively clone incoming mutable collections and nested refs.',
      'On read getters, return immutable views or fresh copies so internal state cannot escape.',
      'Perform state transitions by returning a modified new snapshot (`withAmount(x)`) rather than in-place mutation.',
    ],
    tradeOffs: [
      {
        topic: 'Interface Contracts',
        whenToUse: 'Multiple unrelated implementations, capability mixins, clean mocking seams.',
        whenToAvoid: 'Need protected constructor state shared across tightly coupled siblings.',
        alternative: 'Abstract Base Class (Template Method)',
      },
      {
        topic: 'Immutable Value Objects (Money, DateRange, Config)',
        whenToUse: 'Multi-threaded reads, HashMap keys, money/precision invariants, undo history.',
        whenToAvoid: 'Massive high-frequency mutable matrix or ring-buffer writes per microsecond.',
        alternative: 'Controlled mutable buffer with thread confinement',
      },
    ],
    scaleBenchmarks: [
      { label: 'Lock-Free Reads', value: '0 Mutexes', note: 'Immutable state requires zero synchronization across CPU cores' },
      { label: 'Deep Copy Cost', value: 'O(V + E)', note: 'Graph traversal proportional to nested object nodes; skipped if immutable' },
    ],
    youtubeLinks: [
      {
        title: 'Structural Patterns Comparison - Design Patterns (ep 12)',
        channel: 'Christopher Okhravi',
        url: 'https://www.youtube.com/watch?v=lPsSL6_7NBg',
        focus: 'How clean interface boundaries compose behaviors without fragile state sharing',
      },
      {
        title: 'Cache | Low Level Design Episode 2',
        channel: 'Jordan Has No Life',
        url: 'https://www.youtube.com/watch?v=9wJgeze4esA',
        focus: 'Practical interface design, concurrency ownership & safe state boundaries in LLD',
      },
    ],
    rapidQA: [
      {
        id: 'cs-oops-int-q1',
        question: 'When should you pick an Interface over an Abstract Class even in languages supporting default interface methods?',
        answer:
          'When classes only share a behavioral contract without common mutable fields, constructors, or single-inheritance ancestry—for instance, Invoice, Task, and Event can all implement Exportable while extending different domains.',
      },
      {
        id: 'cs-oops-int-q2',
        question: 'Why does making all fields `final` NOT automatically guarantee a class is immutable?',
        answer:
          'If a `final` field points to a mutable `List` or `User` object, callers holding the incoming reference or calling a raw getter can still mutate elements inside that collection.',
      },
      {
        id: 'cs-oops-int-q3',
        question: 'How do you deep-copy an object graph that contains circular references without infinite recursion?',
        answer:
          'Maintain a HashMap<OriginalRef, ClonedRef> keyed by object identity (`IdentityHashMap`) and return the memoized clone immediately if a node is revisited.',
      },
      {
        id: 'cs-oops-int-q4',
        question: 'Why are Strings immutable in Java, Python, C#, and Go?',
        answer:
          'String immutability enables safe string-pool interning, O(1) cached hashCodes for HashMap lookups, thread-safe sharing across boundaries, and security for file paths / DB URLs.',
      },
      {
        id: 'cs-oops-int-q5',
        question: 'What happens if a mutable object is used as a HashMap key and mutated after insertion?',
        answer:
          'Its `hashCode()` changes while the entry stays stranded in the old bucket, causing future `.get(key)` and `.remove(key)` lookups to fail silently—a classic production memory leak.',
      },
    ],
    practicePrompt: 'Design an immutable Money(amountMinorUnits, currency) class with safe defensive copy checks and add(Money) returning a new instance.',
  },
  {
    id: 'cs-oops-design-patterns',
    domain: 'cs-concepts',
    title: 'Core Design Patterns in Practice',
    subtitle: 'Thread-safe Singleton, Factory, Strategy, Observer & Decorator',
    level: 'intermediate',
    track: 'core-cs',
    subTrack: 'oops',
    isOptional: false,
    estimatedMinutes: 20,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 5,
    summary:
      'GoF patterns solve recurring structural problems cleanly: controlling single shared resources safely, decoupling object creation, swapping algorithms at runtime, broadcasting events 1-to-N, and stacking wrappers cleanly.',
    studyNotes: {
      coreDeepDive: [
        'Thread-safe Singleton options: Eager / Bill Pugh static inner class holder (lazy thread-safe via classloader init guarantees), Enum singleton (immune to reflection/deserialization), or Double-Checked Locking using `volatile` to stop instruction-reordering partial reads.',
        'Factory Method / Abstract Factory encapsulate complex creation switches so callers request `PaymentFactory.create(mode)` without depending on concrete SDK constructors.',
        'Strategy swaps interchangeable runtime algorithms (e.g., SurgePricing vs FlatPricing); Observer decouples event producers from N listeners cleanly; Decorator wraps an interface identically to compose cross-cutting layers dynamically (e.g., BaseStream -> Buffered -> Gzip -> Encrypted).',
      ],
      capacityAndScale: [
        'Observer lists must hold weak references or provide explicit `unsubscribe()` + async bounded queues so slow subscribers never block publishers or leak RAM.',
        'Prefer passing Singleton dependencies via DI container (`scoped singleton`) rather than global static `getInstance()` calls everywhere, which hinder parallel unit tests.',
      ],
      failureModes: [
        'Broken Double-Checked Locking in C++/Java without `volatile`/memory fence allows another thread to read an uninitialized reference before its constructor finishes.',
        'Deep Decorator stacks complicate stack traces if not kept concise; Adapter converts interfaces, Decorator keeps the exact same interface while adding behavior.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-oops-design-patterns'),
    architectureFlow: [
      'Encapsulate varying object instantiation inside Factory / Abstract Factory helpers.',
      'Inject interchangeable runtime policies via Strategy interface rather than boolean flag cascades.',
      'Broadcast state mutations cleanly via Observer / EventBus while isolating subscriber failures.',
      'Layer optional cross-cutting behavior dynamically using same-interface Decorators instead of subclass matrices.',
    ],
    tradeOffs: [
      {
        topic: 'Bill Pugh Holder / Enum Singleton vs Double-Checked Locking',
        whenToUse: 'Holder/Enum for simplicity + zero memory-barrier mistakes; DCL only if constructor arguments arrive late.',
        whenToAvoid: 'Hidden global mutable singletons across business logic.',
        alternative: 'Dependency-injected container singleton lifetime',
      },
      {
        topic: 'Decorator vs Inheritance Subclassing',
        whenToUse: 'Dynamic mix-and-match stacking (e.g., Pizza toppings, HTTP client retries + logging).',
        whenToAvoid: 'Order-independent flat data transformations.',
        alternative: 'Middleware pipeline list',
      },
    ],
    scaleBenchmarks: [
      { label: 'Enum / Holder Init', value: 'Zero lock overhead', note: 'Classloader synchronizes once per JVM load' },
      { label: 'Strategy Switch', value: 'O(1) hot swap', note: 'Swap pricing/sorting logic per tenant cleanly' },
    ],
    youtubeLinks: [
      {
        title: 'Singleton Pattern - Design Patterns (ep 6)',
        channel: 'Christopher Okhravi',
        url: 'https://www.youtube.com/watch?v=hUE_j6q0LTQ',
        focus: 'Why naive Singletons fail under threads & reflection and how to write them safely',
      },
      {
        title: 'Factory Method Pattern - Design Patterns (ep 4)',
        channel: 'Christopher Okhravi',
        url: 'https://www.youtube.com/watch?v=EcFVTgRHJLM',
        focus: 'Decoupling concrete instantiation from domain business flows',
      },
      {
        title: 'Observer Pattern - Design Patterns (ep 2)',
        channel: 'Christopher Okhravi',
        url: 'https://www.youtube.com/watch?v=_BpmfnqjgzQ',
        focus: 'Building cleanly decoupled publisher-subscriber notification systems',
      },
      {
        title: 'Decorator Pattern - Design Patterns (ep 3)',
        channel: 'Christopher Okhravi',
        url: 'https://www.youtube.com/watch?v=GCraGHx6gso',
        focus: 'Eliminating subclass explosion with composable runtime wrappers',
      },
    ],
    rapidQA: [
      {
        id: 'cs-oops-pat-q1',
        question: 'Why does Double-Checked Locking fail if the `instance` field is NOT marked `volatile`?',
        answer:
          'CPU/JIT reordering can write the memory reference pointer before constructor field writes finish; another thread sees `instance != null` on the unsynchronized outer check and reads uninitialized fields.',
      },
      {
        id: 'cs-oops-pat-q2',
        question: 'What is the practical difference between Decorator, Proxy, and Adapter patterns?',
        answer:
          'Decorator implements the same interface to stack additive behavior; Proxy shares the same interface to gate/lazy-load/cache access; Adapter translates an incompatible interface into the one a caller expects.',
      },
      {
        id: 'cs-oops-pat-q3',
        question: 'How do Strategy and State patterns differ structurally despite having nearly identical UML diagrams?',
        answer:
          'In Strategy, the external caller selects and passes an independent algorithm; in State, the Context owns transitions internally as one state explicitly mutates Context to the next state.',
      },
      {
        id: 'cs-oops-pat-q4',
        question: 'What subtle memory & reliability bugs appear in naive Observer implementations?',
        answer:
          'Lapsed listener leaks (subscribers never unsubscribed remain pinned in memory) and cascading latency when synchronous notification blocks on one slow or throwing observer.',
      },
      {
        id: 'cs-oops-pat-q5',
        question: 'When is Singleton an anti-pattern in modern backend architectures?',
        answer:
          'Whenever it stores mutable global state that breaks test isolation or prevents horizontal scaling across stateless workers—prefer DI-managed shared pools injected cleanly.',
      },
    ],
    practicePrompt: 'Write thread-safe Java Double-Checked Locking Singleton and a composable Espresso + Milk + Mocha Decorator chain.',
  },
  {
    id: 'cs-lld-parking-splitwise',
    domain: 'cs-concepts',
    title: 'LLD Machine Coding: Parking Lot & Splitwise Expense Ledger',
    subtitle: 'Requirement clarification, clean class schemas & greedy minimum-transaction settlement',
    level: 'case-study',
    track: 'core-cs',
    subTrack: 'oops',
    isOptional: false,
    estimatedMinutes: 24,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 6,
    summary:
      'Clean machine-coding walkthroughs translate vague prompts into modular entities, enums, Strategy plugins, and algorithmic settlement solvers within 45-60 minutes.',
    studyNotes: {
      coreDeepDive: [
        'Parking Lot Core Schema: ParkingLot -> List<ParkingFloor> -> ParkingSpot (Compact/Large/EV/Bike enums), EntryGate -> SpotAllocationStrategy (NearestToGate min-heap per floor+type), Active Ticket, ExitGate -> PricingStrategy (Hourly/Peak/EV-Charge).',
        'Avoid coupling Vehicle subclasses to physical bay logic directly; instead define `canFit(VehicleType)` compatibility rules cleanly and track free-spot counts per type in O(1) priority queues.',
        'Splitwise Core Schema: User, Group, Expense (payer, totalMinorUnits, SplitStrategy: Equal/Exact/Percent), BalanceSheet ledger (`Map<UserId, Long> netBalance` or pairwise map). Simplifying group debts uses a Two-Heap Greedy solver: match largest Debtor with largest Creditor greedily in O(N log N) transfers.',
      ],
      capacityAndScale: [
        'Priority-heap spot allocation finds the nearest free spot per gate in O(log S) time instead of scanning 10,000 parking spaces linearly per car.',
        'Storing currency strictly in integer minor units (paise/cents) eliminates IEEE-754 floating-point penny drift (`0.1 + 0.2 != 0.3`) on Splitwise remainder cents.',
      ],
      failureModes: [
        'Two concurrent entry gates assigning the exact same ParkingSpot requires atomic spot reservation (mutex / CAS / SQL `UPDATE spots SET occupied=true WHERE id=? AND occupied=false`).',
        'Equal Split of 100 across 3 friends loses 1 cent (33.33 * 3 = 99.99) unless deterministic remainder distribution awards +1 minor unit cleanly.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-lld-parking-splitwise'),
    architectureFlow: [
      'Clarify core entities, enums, constraints, and concurrency boundaries first (5 mins).',
      'Parking Lot: EntryGate queries SpotAllocationStrategy min-heap, atomically marks spot occupied, and mints Ticket; ExitGate runs PricingStrategy and releases spot back to heap.',
      'Splitwise: ExpenseService validates split sum invariant (exact == total or percent == 100%), updates net creditor/debtor balances atomically inside transaction.',
      'Group Simplify: Separate non-zero net balances into MaxCreditor heap and MaxDebtor heap, settling `min(credit, -debt)` per step.',
    ],
    tradeOffs: [
      {
        topic: 'Splitwise Pairwise Map vs Net-Balance Debt Simplification',
        whenToUse: 'Pairwise if users only want direct peer settlement; Greedy Net-Balance for fewest overall group transfers (at most N-1 transactions).',
        whenToAvoid: 'Regulatory tax/escrow environments banning cross-party debt netting.',
        alternative: 'Optimal NP-hard zero-sum subset partition (exact min count for tiny N <= 12 groups)',
      },
      {
        topic: 'Min-Heap per (Gate, SpotType) vs Full Floor Scan',
        whenToUse: 'Multi-gate high-throughput garages needing sub-ms deterministic dispatch.',
        whenToAvoid: 'Tiny 20-spot lot where simple linear loop is plenty.',
        alternative: 'Bitset scan',
      },
    ],
    scaleBenchmarks: [
      { label: 'Spot Dispatch (Heap)', value: 'O(log S)', note: 'Fastest closest-spot lookup per vehicle class' },
      { label: 'Greedy Debt Settle', value: '<= N - 1 txns', note: 'Reduces dense O(N^2) owe graphs to linear transfers' },
    ],
    youtubeLinks: [
      {
        title: '6. Parking Lot, Low Level Design | SDE2 Design Interview',
        channel: 'Concept & Coding (Shrayansh)',
        url: 'https://www.youtube.com/watch?v=MtjZf7291zc',
        focus: 'Step-by-step entities, SpotManager, Entry/Exit gates & PricingStrategy walkthrough',
      },
      {
        title: 'Design A Parking Garage | Low Level Design Episode 4',
        channel: 'Jordan Has No Life',
        url: 'https://www.youtube.com/watch?v=-TSwjzJB74k',
        focus: 'Concurrency-safe spot tracking, floor abstractions & production code clarity',
      },
      {
        title: 'Hello Interview LLD Playlist',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/playlist?list=PL5q3E8eRUieUQCl6CAF4AlOZnmICKmAec',
        focus: 'Staff-engineer rubric for machine-coding class structure and concurrency extensions',
      },
    ],
    rapidQA: [
      {
        id: 'cs-lld-park-q1',
        question: 'How do you handle a Parking Lot with multiple Entry Gates concurrently assigning spots without double booking?',
        answer:
          'Guard each spot assignment atomically via per-floor/per-type synchronized heap pop + spot status CAS (or DB `UPDATE ... WHERE occupied=false` with row lock), rather than locking the entire garage.',
      },
      {
        id: 'cs-lld-park-q2',
        question: 'How should Equal Split distribute 100 rupees among 3 roommates cleanly in Splitwise?',
        answer:
          'Convert to integer minor units (10000 paise): floor divide `10000 / 3 = 3333` and distribute `10000 % 3 = 1` extra unit deterministically to the first R non-payer shares so debits and credits always sum to exact zero.',
      },
      {
        id: 'cs-lld-park-q3',
        question: 'What is the time complexity of finding minimum transactions to simplify a group Splitwise ledger?',
        answer:
          'Finding the strict mathematical minimum (max zero-sum subset partition) is NP-Complete `O(3^N)` backtracking for small groups; production apps typically apply `O(N log N)` two-heap greedy matching producing `<= N - 1` clean transfers.',
      },
      {
        id: 'cs-lld-park-q4',
        question: 'Which SOLID pattern makes adding EV Charging Spot + Per-kWh Pricing effortless in Parking Lot?',
        answer:
          'Inject `SpotAllocationStrategy` and `PricingStrategy` (or a `FeeDecorator` adding EV meter cost atop base hourly tariff) without rewriting Gate controllers (Open/Closed Principle).',
      },
      {
        id: 'cs-lld-park-q5',
        question: 'How do you support DisplayBoards showing live vacant counts on every ParkingFloor efficiently?',
        answer:
          'Maintain per-type atomic availability counters on each floor and notify subscribed DisplayBoards via Observer whenever `park()` or `unpark()` succeeds.',
      },
    ],
    practicePrompt: 'Implement Splitwise ExpenseManager.simplifyDebts(groupId) using integer cents and PriorityQueues, verifying zero balance drift.',
  },
  {
    id: 'cs-lld-elevator-bookmyshow',
    domain: 'cs-concepts',
    title: 'LLD Concurrency: Elevator Dispatch & BookMyShow Seat Locking',
    subtitle: 'LOOK elevator scheduling vs temporary TTL seat holds & fencing tokens',
    level: 'case-study',
    track: 'core-cs',
    subTrack: 'oops',
    isOptional: false,
    estimatedMinutes: 24,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 7,
    summary:
      'State-machine control and race-free seat reservation test real concurrency mastery: Elevator dispatch combines LOOK directional heaps with dispatcher heuristics, while ticket booking blends Redis/DB temporary TTL holds with idempotent payment confirmation.',
    studyNotes: {
      coreDeepDive: [
        'Elevator LLD: Separate `ExternalButton` (floor, UP/DOWN) from `InternalButton` (destination) and `ElevatorCar` state machine (`IDLE`, `MOVING_UP`, `MOVING_DOWN`, `MAINTENANCE`). Inside each car, the LOOK algorithm maintains an `upMinHeap` and `downMaxHeap` so cars serve all requested floors in the current direction before reversing—zero starvation!',
        'BookMyShow LLD: `ShowSeat` status transitions `AVAILABLE -> LOCKED -> BOOKED`. Never hold a database `SELECT ... FOR UPDATE` row lock across external user Stripe/Razorpay payment (which takes minutes and kills DB connection pools)!',
        'Instead, acquire a short-TTL reservation lock (`lockSeat(showId, seatIds, userId, ttl=600s)` in Redis SET NX or Postgres `locked_until` column + version/fencing token), and verify lock ownership + validity atomically when webhook/payment confirms.',
      ],
      capacityAndScale: [
        'Sorting lock acquisition order (`Collections.sort(seatIds)`) guarantees zero deadlocks when two users select `[A1, A2]` vs `[A2, A1]` at the exact same millisecond.',
        'Redis `MSET` / Lua multi-key atomic check OR Postgres partial row locking touches only requested seat rows (~2-6 seats), handling thousands of bookings/sec.',
      ],
      failureModes: [
        'FCFS naive elevator scheduling ping-pongs empty cars between floor 1 and floor 40 while passengers wait between.',
        'If a user pays right after the 10-minute seat lock TTL expired and another user locked Seat A1, blind `UPDATE status=BOOKED` causes catastrophic double booking unless gated by expected `lockOwner == userId && status == LOCKED` (triggers automated refund!).',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-lld-elevator-bookmyshow'),
    architectureFlow: [
      'Elevator External Request hits Dispatcher Strategy (Lowest Cost / Same Direction En-Route) assigning best car.',
      'Car processes `upMinHeap` until empty, flips direction cleanly (LOOK), and serves `downMaxHeap`.',
      'BookMyShow Checkout canonicalizes `seatIds.sort()`, atomically sets `LOCKED` with `lockedUntil = now + 10m` and `lockToken`.',
      'Payment webhook verifies `lockToken` + expiry atomically in a single DB transaction (`BOOKED`), or releases/refunds safely.',
    ],
    tradeOffs: [
      {
        topic: 'Redis Distributed Lease vs Postgres Row Column Lock + Optimistic Version',
        whenToUse: 'Redis Lua lease cuts DB write bursts on flash ticket drops; Postgres transactional row check works cleanly with strong ACID fallback.',
        whenToAvoid: 'Long-held manual DB transaction locks across user checkout screens.',
        alternative: 'Hybrid: Redis soft-hold + Postgres conditional final commit (`WHERE version = ?`)',
      },
      {
        topic: 'Elevator LOOK vs Odd-Even Zoning',
        whenToUse: 'LOOK minimizes directional reversals for medium-rise banks; Odd-Even / Sectoring scales 60-floor skyscrapers.',
        whenToAvoid: 'Naive global FIFO queue.',
        alternative: 'Destination Dispatch grouping riders by target floor beforehand',
      },
    ],
    scaleBenchmarks: [
      { label: 'Seat Hold TTL Window', value: '5-10 min', note: 'Balances user checkout completion against inventory starvation' },
      { label: 'Sorted Lock Acquisition', value: '0 Deadlocks', note: 'Canonical seat ID sort breaks Coffman circular wait' },
    ],
    youtubeLinks: [
      {
        title: 'Low-Level Design Interview: Design an Elevator w/ Staff Engineer',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/watch?v=fODT0ldeBiU',
        focus: 'Clean ElevatorCar states, LOOK queues & Dispatcher trade-offs in interviews',
      },
      {
        title: 'Concurrency in Low-level Design Interviews w/ Staff Engineer',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/watch?v=d8rmosXttTE',
        focus: 'Deadlock-free multi-seat locking, CAS/optimistic retries & thread safety in LLD',
      },
      {
        title: 'Low-Level Design Interview: Design Amazon Locker',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/watch?v=s6nGkoGJhXk',
        focus: 'State transitions, expiration timers & physical resource allocation modeling',
      },
    ],
    rapidQA: [
      {
        id: 'cs-lld-elev-q1',
        question: 'Why does the LOOK elevator algorithm beat SCAN (Elevator algorithm) and FCFS in real buildings?',
        answer:
          'FCFS thrashes vertically across extreme floors; SCAN wastes time travelling all the way to the top/bottom floor even when empty; LOOK reverses immediately at the highest/lowest pending request.',
      },
      {
        id: 'cs-lld-elev-q2',
        question: 'Suppose Elevator 1 is at Floor 3 moving UP to Floor 9 and someone at Floor 2 presses UP. Should it turn back?',
        answer:
          'No—under LOOK it finishes moving UP (if queued requests exist above Floor 3), serves Floor 2 on the next cycle (pending queue), preventing Floor 9 passengers from starving behind backward detours.',
      },
      {
        id: 'cs-lld-elev-q3',
        question: 'Why must BookMyShow NEVER keep an active SQL transaction open while waiting for the user to enter card OTP?',
        answer:
          'Open SQL transactions pin DB connection-pool slots, hold long lock queues, and risk timeout rollbacks—a persisted `LOCKED` status + `locked_until` timestamp releases the DB connection in <2ms.',
      },
      {
        id: 'cs-lld-elev-q4',
        question: 'How do you prevent deadlock when User A locks seats [C1, C2] and User B simultaneously locks [C2, C1]?',
        answer:
          'Enforce canonical ascending ordering on seat IDs before acquiring per-seat locks or running `SELECT ... ORDER BY seat_id FOR UPDATE`.',
      },
      {
        id: 'cs-lld-elev-q5',
        question: 'What happens if Payment succeeds 2 seconds AFTER the seat lock expired and User B bought Seat C1?',
        answer:
          'The conditional SQL `UPDATE show_seats SET status=BOOKED WHERE lock_token=? AND status=LOCKED` updates 0 rows; the booking service aborts confirmation cleanly and dispatches an idempotent refund.',
      },
    ],
    practicePrompt: 'Design the SeatLockProvider interface with acquireLock(showId, seats, userId, ttl) and show the exact SQL/Redis compare-and-set transition.',
  },
];
