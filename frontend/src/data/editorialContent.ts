export interface JournalArticle {
  slug: string;
  category: 'Learning Systems' | 'Deep Work' | 'Career Craft' | 'Architecture';
  title: string;
  excerpt: string;
  readTime: string;
  publishedAt: string;
  author: { name: string; role: string };
  takeaways: string[];
  sections: Array<{ heading: string; paragraphs: string[] }>;
}

export interface CareerRole {
  id: string;
  title: string;
  team: string;
  location: string;
  commitment: string;
  summary: string;
  responsibilities: string[];
  expectations: string[];
}

export interface DocGuideSection {
  id: string;
  eyebrow: string;
  title: string;
  summary: string;
  steps: Array<{ title: string; detail: string }>;
}

export const JOURNAL_ARTICLES: JournalArticle[] = [
  {
    slug: 'linear-concept-flows-vs-tutorial-hopping',
    category: 'Learning Systems',
    title: 'Why Linear Concept Flows Outperform Tutorial Hopping',
    excerpt:
      'Structured, sequential mastery replaces scattered playlists with coherent mental models that hold under technical scrutiny.',
    readTime: '6 min read',
    publishedAt: 'November 2026',
    author: { name: 'DevTrack Curriculum Group', role: 'Engineering Education' },
    takeaways: [
      'Unstructured bookmarks create the illusion of coverage while leaving foundational gaps in state transitions and failure modes.',
      'Sequential concept flows mirror how real systems layer upward: memory and storage before caching, concurrency before consensus.',
      'Pairing active recall Q&As immediately beside architecture diagrams turns passive reading into retrieval practice.',
    ],
    sections: [
      {
        heading: 'The Hidden Tax of Context Switching',
        paragraphs: [
          'Most developers accumulate dozens of half-watched system design talks, scattered blog tabs, and disconnected cheat sheets. When every concept lives in a different visual format and assumes different prerequisites, your brain spends half its budget re-orienting instead of encoding.',
          'Linear Concept Flows inside DevTrack eliminate navigation fatigue. Whether studying Operating Systems or Distributed Caching, every subject opens as a calm spine: mental model first, visual architecture second, edge-case traps third, and rapid verification questions last.',
        ],
      },
      {
        heading: 'From Shallow Familiarity to Structural Fluency',
        paragraphs: [
          'Recognising terminology is easy; reasoning cleanly about lock contention, tail-latency amplification, or write amplification under interview constraints requires deliberate layering. Ordering topics sequentially ensures each new mechanism solves a concrete bottleneck introduced in the step before it.',
          'Each DevTrack handbook preserves that exact same sequence in portable PDF form so online study and offline revision reinforce identical diagrams and vocabulary.',
        ],
      },
      {
        heading: 'Designing for Recall, Not Accumulation',
        paragraphs: [
          'Every concept step concludes with concrete engineering questions rather than generic checklists. Marking a step complete represents verified comprehension across mechanisms, failure modes, and trade-offs.',
        ],
      },
    ],
  },
  {
    slug: 'structuring-deep-work-sprints-for-engineers',
    category: 'Deep Work',
    title: 'Structuring Deep-Work Sprints for Engineers',
    excerpt:
      'Protecting uninterrupted synthesis blocks with tactile rituals, calm acoustics, and explicit micro-goals that compound clarity.',
    readTime: '5 min read',
    publishedAt: 'November 2026',
    author: { name: 'DevTrack Studio Team', role: 'Product & Workflow Design' },
    takeaways: [
      'Timer interfaces fail when surrounded by noisy dashboards competing for visual attention.',
      'Scoping 25–90 minute sessions around 2 or 3 crisp micro-deliverables cuts mid-sprint drift dramatically.',
      'Deterministic soundscapes and subtle Web Audio cues cue entry into deep concentration without jarring notifications.',
    ],
    sections: [
      {
        heading: 'Why Engineering Output Follows Unbroken Attention',
        paragraphs: [
          'Debugging a subtle concurrency bug or drafting a clean service interface cannot happen in five-minute fragments. Cognitive loading—holding call graphs, invariants, and edge cases in working memory—takes nearly fifteen minutes to stabilize.',
          'DevTrack strips Focus Studio down to essentials: one clear timer ring, flexible sprint cycles, synthesized low-pass ambient audio such as Brown Noise or Rain, and a quiet three-item session checklist.',
        ],
      },
      {
        heading: 'Closing Every Sprint With Concrete Artifacts',
        paragraphs: [
          'Ambitious multi-week goals collapse when they never translate into what happens in the next fifty minutes. Anchoring each timed block to a project milestone or specific concept guarantees you leave every session with tangible forward motion.',
        ],
      },
    ],
  },
  {
    slug: 'turning-side-projects-into-verifiable-proof',
    category: 'Career Craft',
    title: 'Turning Side Projects Into Verifiable Proof',
    excerpt:
      'Transforming half-finished repositories into documented engineering artifacts with clear milestones, architecture notes, and measurable outcomes.',
    readTime: '7 min read',
    publishedAt: 'October 2026',
    author: { name: 'DevTrack Systems Team', role: 'Career Infrastructure' },
    takeaways: [
      'A repository full of vague commit messages rarely communicates technical ownership to hiring managers.',
      'Explicit milestones, scoped Kanban tasks, and live verification connect code directly to crisp resume impact bullets.',
      'Consistency beats hype: finishing one well-architected system with clean documentation outweighs ten abandoned prototypes.',
    ],
    sections: [
      {
        heading: 'The Gap Between Building and Communicating',
        paragraphs: [
          'Capable builders frequently undersell their own work because key architectural decisions remain buried inside commit histories. By the time interview season arrives, subtle performance trade-offs and schema fixes have faded from memory.',
          'DevTrack links project milestones, task boards, and repository telemetry directly to your career readiness workspace and ATS resume editor.',
        ],
      },
      {
        heading: 'Calibrating Impact Without Hyperbole',
        paragraphs: [
          'Instead of generic bullet rewrites, pairing milestone completion with honest architectural framing produces crisp, verifiable statements grounded in real engineering trade-offs you actually resolved.',
        ],
      },
    ],
  },
  {
    slug: 'first-principles-system-design-and-core-cs',
    category: 'Architecture',
    title: 'Preparing for Systems & Core CS Interviews from First Principles',
    excerpt:
      'Connecting OS primitives, database storage engines, and network protocols so senior architecture decisions become second nature.',
    readTime: '8 min read',
    publishedAt: 'October 2026',
    author: { name: 'DevTrack Curriculum Group', role: 'Distributed & Core Systems' },
    takeaways: [
      'High-level system design diagrams break down quickly when interviewers probe kernel sockets, B-Tree splits, or TLS handshakes.',
      'Mastering Core CS pillars unlocks intuition across caching, load balancing, indexing, and fault tolerance.',
      'Portable watermarked study handbooks let you review core trade-offs cleanly right before interviews.',
    ],
    sections: [
      {
        heading: 'Why Core CS Anchors Modern Architecture',
        paragraphs: [
          'Every high-scale distributed decision rests on foundational constraints: why network round-trips cost orders of magnitude more than L1/RAM reads, why B+Trees favor predictable reads while LSM-Trees absorb sequential write storms, and why connection pooling protects Linux ephemeral port budgets.',
          'By unifying System Design, OOPs & LLD, Operating Systems, DBMS & SQL, and Computer Networks under one structured Concept Hub, DevTrack helps engineers trace bottlenecks seamlessly from application code down to kernel sockets.',
        ],
      },
    ],
  },
];

export const ABOUT_CONTENT = {
  eyebrow: 'OUR PHILOSOPHY',
  headline: 'Closing the distance between learning and real engineering.',
  intro:
    'Modern engineers have unlimited information and scarce clarity. DevTrack was built to replace scattered tabs, superficial streaks, and chaotic notes with one calm, disciplined upskilling environment.',
  principles: [
    {
      number: '01',
      title: 'Sequence Over Noise',
      body: 'Deep technical mastery compounds when fundamentals follow a clear architectural dependency chain—from memory and storage engines up to distributed resilience.',
    },
    {
      number: '02',
      title: 'Attention Is Non-Negotiable',
      body: 'Great software requires sustained uninterrupted blocks. Our tools respect your focus by stripping visual clutter away during execution.',
    },
    {
      number: '03',
      title: 'Proof Over Vanity Metrics',
      body: 'Real confidence comes from shipped milestones, reasoned design trade-offs, and crisp communication—never artificial badges.',
    },
    {
      number: '04',
      title: 'Unified Career Narrative',
      body: 'Your study notes, project deliverables, skill diagnostics, and resume belong in a single connected loop.',
    },
  ],
};

export const CAREERS_CONTENT = {
  eyebrow: 'CAREERS AT DEVTRACK',
  headline: 'Building calm infrastructure for lifelong technical craft.',
  intro:
    'We are a small, engineering-led team obsessed with clarity, craftsmanship, and software that feels effortless to inhabit. Every feature in DevTrack begins with solving real bottlenecks faced by working engineers and serious learners.',
  values: [
    {
      title: 'Architectural Simplicity',
      description: 'We delete twice as much UI as we add. Every control must earn its pixels by helping engineers think or ship more clearly.',
    },
    {
      title: 'Writing-First Collaboration',
      description: 'Specs, trade-off memos, and design critiques are written clearly so deep work remains uninterrupted across time zones.',
    },
    {
      title: 'End-to-End Ownership',
      description: 'Builders own the full arc—from database schema design and type safety through typography, motion, and verification tests.',
    },
  ],
  roles: [
    {
      id: 'product-engineer',
      title: 'Senior Full-Stack Product Engineer',
      team: 'Core Workspace',
      location: 'Remote · Hybrid',
      commitment: 'Full-Time',
      summary: 'Architect high-trust interactive workflows spanning Focus Studio, Project execution boards, and Readiness diagnostics.',
      responsibilities: [
        'Own React + TypeScript state machines, optimistic updates, and clean accessibility across core workspaces.',
        'Design resilient Express / MongoDB / Redis backend endpoints with clean test coverage.',
        'Simplify complex multi-step UX down to fast, intuitive keyboard-first flows.',
      ],
      expectations: [
        'Strong command of TypeScript, React, Node.js, and relational/document data modeling.',
        'Demonstrated eye for typography, layout pacing, and responsive craft.',
      ],
    },
    {
      id: 'curriculum-architect',
      title: 'Curriculum & Systems Architect',
      team: 'Learning Systems',
      location: 'Remote',
      commitment: 'Full-Time / Advisory',
      summary: 'Craft first-principles technical guides, SVG system diagrams, and interactive diagnostic exercises across CS & Architecture.',
      responsibilities: [
        'Design linear concept progressions connecting OS, DBMS, Networking, LLD, and System Design.',
        'Maintain print-grade PDF revision handbooks with accurate edge-case benchmarks.',
        'Author senior-level technical evaluation scenarios.',
      ],
      expectations: [
        'Production experience building distributed systems, backend services, or storage infrastructure.',
        'Rare ability to explain complex trade-offs visually and concisely.',
      ],
    },
    {
      id: 'design-systems',
      title: 'Design Systems & Visual Engineer',
      team: 'Interface Craft',
      location: 'Remote',
      commitment: 'Full-Time',
      summary: 'Shape DevTrack’s Studio Daylight aesthetic across web, interactive visualizations, and automated PDF typography.',
      responsibilities: [
        'Evolve token architecture for effortless light palette variations and crisp typography.',
        'Build custom SVG diagrams, smooth motion choreography, and accessible modals/drawers.',
      ],
      expectations: [
        'Portfolio showcasing calm, editorial software interfaces over noisy templates.',
        'Fluent in modern CSS, Framer Motion, and accessible React component architecture.',
      ],
    },
  ] satisfies CareerRole[],
};

export const DOCS_GUIDES: DocGuideSection[] = [
  {
    id: 'concept-flows',
    eyebrow: 'CORE ARCHITECTURE',
    title: 'System Design & CS Concept Flows',
    summary: 'Follow structured sequential modules across System Design, OOPs & LLD, Operating Systems, DBMS & SQL, and Computer Networks.',
    steps: [
      { title: 'Navigate Sequentially', detail: 'Move step-by-step through the left spine—each topic includes mental models, diagrams, pitfalls, and rapid recall Q&As.' },
      { title: 'Download Personal Handbooks', detail: 'Preview or download full multi-module PDF revision guides automatically watermarked with your signed-in account email.' },
    ],
  },
  {
    id: 'focus-studio',
    eyebrow: 'EXECUTION RHYTHM',
    title: 'Deliberate Focus Studio',
    summary: 'Protect deep concentration using distraction-free sprints, synthesized soundscapes, and session micro-checklists.',
    steps: [
      { title: 'Choose Mode & Presets', detail: 'Pick Deep Work, Backend Build, Architecture, or Debugging blocks with 15m–90m presets and optional auto-break cycles.' },
      { title: 'Ambient Audio & Zen Mode', detail: 'Enable subtle Brown Noise, Rain, or Lo-Fi streams along with soft Web Audio chimes and keyboard shortcuts (Space, F, M, R).' },
    ],
  },
  {
    id: 'projects-and-readiness',
    eyebrow: 'SHIPPING & CAREER CRAFT',
    title: 'Project Workspaces, Readiness & Resume Studio',
    summary: 'Unite project delivery with gap diagnostics and ATS-calibrated resume refinement.',
    steps: [
      { title: 'Track Milestones & Tasks', detail: 'Break builds into scoped tasks with due dates, priority tiers, milestones, and GitHub repository synchronization.' },
      { title: 'Align With Target Roles', detail: 'Review Readiness axes alongside Resume Intelligence to identify gaps and sharpen quantified impact statements.' },
    ],
  },
];
