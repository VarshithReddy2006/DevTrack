import type { ConceptDefinition } from '../concepts.types.js';
import { getCsDiagramSvg } from '../csDiagrams.js';

const MODULE_ID = 'cs-mod-6';
const MODULE_TITLE = 'Module 6: Behavioral & Engineering Leadership';
const MODULE_ORDER = 6;

export const CS_MODULE_6: ConceptDefinition[] = [
  {
    id: 'cs-beh-star-conflict-ownership',
    domain: 'cs-concepts',
    title: 'STAR Storytelling Framework, Ownership & Conflict Resolution',
    subtitle: 'Signal-dense 3-minute engineering narratives, extreme ownership & constructive disagreement',
    level: 'beginner',
    track: 'core-cs',
    subTrack: 'behavioral',
    isOptional: false,
    isBehavioral: true,
    estimatedMinutes: 15,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 1,
    summary:
      'Top behavioral interviewers evaluate engineering judgment rather than rehearsed buzzwords—spending 70% of your STAR story on YOUR concrete technical trade-offs, measurable results, blameless conflict alignment, and genuine accountability.',
    studyNotes: {
      coreDeepDive: [
        'Structure every answer around tight STAR timing: Situation (15s constraints/stakes) -> Task (15s YOUR scope) -> Action (90s concrete "I" decisions, rejected alternatives, alignment steps) -> Result (30s telemetry before/after + honest retrospective takeaway).',
        'Never say "We fixed the cache"—always clarify exact personal ownership ("We noticed the P99 spike, so I profiled Redis misses, proposed singleflight locking, and rolled out the patch").',
        'Constructive technical disagreement follows 4 beats: (1) Acknowledge shared project goal, (2) Listen first to surface hidden constraints ("What risk worries you most?"), (3) Compare concrete prototypes/benchmarks objectively, (4) Disagree & Commit wholeheartedly once decided.',
      ],
      capacityAndScale: [
        'Prepare 6 versatile deep technical stories (Biggest Technical Challenge, Mistake/Failure, Peer Conflict, Tight Deadline/Cut Scope, Mentoring/Influence, Production Outage) mapping smoothly across 30+ behavioral prompts.',
        'Include real before/after engineering metrics (`P99 latency 1.4s -> 95ms`, `CI deploy wait 28m -> 6m`, `$4.2k/mo AWS cut`) rather than vague claims ("made it much faster").',
      ],
      failureModes: [
        'Spending 2 minutes rambling through irrelevant project backstory (`Situation`) leaves zero time for `Action` and `Result`, forcing interviewers to probe skeptically.',
        'Disguising ego or blaming teammates ("Tell me about a weakness / mistake" answered with "I work too hard" or "QA missed it") fails Ownership filters immediately.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-beh-star-conflict-ownership'),
    architectureFlow: [
      'Open cleanly with a 1-sentence Headline Summary ("I want to tell you about migrating our checkout queue when zero downtime was required").',
      'Establish tight stakes (`S`/`T` in <30s) before diving deeply into technical options YOU evaluated (`A`).',
      'Highlight interpersonal alignment—how you brought skeptical peers or PMs along via data or timeboxed PoCs.',
      'Close decisively with concrete numeric impact (`R`) and one systemic guardrail you changed afterward.',
    ],
    tradeOffs: [
      {
        topic: 'Shared Prototype Data vs Positional Debate in Conflicts',
        whenToUse: 'Architectural disagreements stalled on opinions—build a 1-day benchmark or spike cleanly.',
        whenToAvoid: 'Urgent production outages needing clear single-incident commander call.',
        alternative: 'Explicit RFC trade-off table scored against top non-functional requirements',
      },
      {
        topic: '2-Minute Story Core + Invite Follow-Up vs 6-Minute Monologue',
        whenToUse: 'Every initial behavioral prompt—gives interviewer room to drill into details they care most about.',
        whenToAvoid: 'Dumping every minor helper library detail upfront.',
        alternative: 'Check-in prompt: "Happy to dive deeper into the schema migration or monitoring rollout!"',
      },
    ],
    scaleBenchmarks: [
      { label: 'Target Story Duration', value: '2.5 - 3.5 min', note: 'Leaves ample time for deep technical follow-up probes' },
      { label: 'Action Time Share', value: '60 - 70% ("I")', note: 'Interviewers score personal agency, not passive team participation' },
    ],
    youtubeLinks: [
      {
        title: 'The Visibility Habit That Got Me To Principal Engineer',
        channel: 'A Life Engineered',
        url: 'https://www.youtube.com/watch?v=Z9UrJdd2CFs',
        focus: 'Communicating engineering ownership, trade-offs & impact clearly across levels',
      },
      {
        title: 'Live Q&A with FAANG Engineers and Managers',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/watch?v=2eGYK_-r4Hc',
        focus: 'How Staff engineers and hiring managers calibrate behavioral ownership signals',
      },
    ],
    rapidQA: [
      {
        id: 'cs-beh-star-q1',
        question: 'How do you answer "Tell me about a time you disagreed strongly with a senior engineer or manager"?',
        answer:
          'Pick a respectful technical debate (not ego clash!): frame the shared business constraint, articulate WHY their approach had merit, explain the benchmark/data you gathered for your alternative, describe the constructive resolution (or how you committed cleanly if theirs won), and note the measurable outcome.',
      },
      {
        id: 'cs-beh-star-q2',
        question: 'Why does saying "We built X" hurt strong candidates in behavioral rounds?',
        answer:
          'Interviewers cannot calibrate whether you architected X, coded one helper ticket, or merely attended daily standups. Frame team context briefly, then pivot cleanly to "Specifically, I owned Y and decided Z because..."',
      },
      {
        id: 'cs-beh-star-q3',
        question: 'What makes a genuine "Tell me about your biggest engineering mistake" answer pass senior bars?',
        answer:
          'Pick a REAL impactful mistake with zero excuses, detail fast customer mitigation first, explain the missing system guardrail (lack of canary, missing automated migration check, no circuit breaker), and prove how you engineered systemic prevention afterward.',
      },
      {
        id: 'cs-beh-star-q4',
        question: 'How do you rescue a story mid-interview if you realize you have spent 90 seconds on Situation background?',
        answer:
          'Pause explicitly: "To cut straight to my actions here—there were three concrete blockers I had to resolve..." Pivoting decisively demonstrates executive communication maturity.',
      },
      {
        id: 'cs-beh-star-q5',
        question: 'How should students or early-career devs handle "Have you ever influenced a cross-team roadmap" without corporate experience?',
        answer:
          'Draw directly from capstone architecture debates, hackathon pivot calls, open-source PR discussions, or internship reliability wins—interviewers score structured reasoning & ownership at ANY scale!',
      },
    ],
    practicePrompt: 'Draft 1 sharp 3-minute STAR outline from your DevTrack or internship work highlighting concrete trade-offs, numbers, and lessons learned.',
  },
  {
    id: 'cs-beh-postmortem-tradeoffs',
    domain: 'cs-concepts',
    title: 'Debugging Under Pressure, Incident Postmortems & Ambiguity',
    subtitle: 'Customer-first triage, blameless 5-Whys COEs & navigating one-way vs two-way doors',
    level: 'intermediate',
    track: 'core-cs',
    subTrack: 'behavioral',
    isOptional: false,
    isBehavioral: true,
    estimatedMinutes: 16,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 2,
    summary:
      'High-stakes reliability interviews probe how calmly you separate rapid mitigation from root-cause detective work during incidents, run blameless postmortems that harden systems, and carve crisp milestones out of ambiguous requirements.',
    studyNotes: {
      coreDeepDive: [
        'Incident Triage Rule #1: Stop the bleeding BEFORE hunting deep code elegance—roll back the last deploy, flip the feature flag off, shed non-critical load, and restore user availability first; preserve logs/heap dumps cleanly before restarting containers!',
        'Blameless Postmortems (COEs / 5-Whys) reject "human error" as a root cause ("Why could one accidental command wipe staging without multi-party confirmation or backup?"). Every COE yields P0/P1 owner-assigned action items with concrete target dates.',
        'Ambiguity & Trade-Offs (Jeff Bezos Door Model): Two-Way Doors (UI copy, reversible DB index, internal API shape behind feature flag) demand fast decoupled action; One-Way Doors (public wire API contracts, primary tenant sharding key) demand careful RFC review & prototype validation.',
      ],
      capacityAndScale: [
        'When facing tight deadlines + changing scope: surface explicit trade-off options early to PM/stakeholders ("Option A cuts non-essential export CSV to hit Friday safely; Option B keeps everything cleanly by Tuesday")—never go silent until deadline day!',
        'Effective debugging follows hypothesis-driven bisection (`metrics -> logs -> distributed trace -> repro test`), eliminating broad guesswork systematically.',
      ],
      failureModes: [
        'Jumping straight to restarting crashed pods repeatedly wipes ephemeral debug evidence (OOM state, thread dumps, network state) cleanly before capturing root proof.',
        'Agreeing passively to unrealistic deadlines without cutting scope produces untested late-night hotfixes that trigger secondary outages.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-beh-postmortem-tradeoffs'),
    architectureFlow: [
      'Alert fires -> Acknowledge incident channel -> Rollback / toggle feature flag to restore healthy customer SLO immediately.',
      'Capture telemetry snapshot (metrics, error traces, git SHA diff) and isolate true technical cause systematically.',
      'Lead blameless postmortem documenting Timeline, 5-Whys root causes, and automated prevention guardrails.',
      'For vague specs: decompose constraints into One-Way vs Two-Way door decisions and drive fast stakeholder alignment.',
    ],
    tradeOffs: [
      {
        topic: 'Immediate Rollback vs Live Forward-Fix Patch',
        whenToUse: 'Rollback almost always under live customer outage (known safe build restores SLA in minutes).',
        whenToAvoid: 'Irreversible additive schema migrations already partially written—use backward-compatible forward patch.',
        alternative: 'Feature-flag instant kill switch decoupling deploy from release',
      },
      {
        topic: 'Timeboxed Prototype vs Waiting for Complete Specs',
        whenToUse: 'Ambiguous high-uncertainty projects where concrete mock/prototype clarifies edge cases rapidly.',
        whenToAvoid: 'Immutable external compliance/security schemas.',
        alternative: 'Written 1-page RFC clarifying non-goals upfront',
      },
    ],
    scaleBenchmarks: [
      { label: 'MTTR Mindset', value: 'Mitigate -> Diagnose', note: 'Restore customer SLO first; debug deeply safely afterward' },
      { label: '5-Whys Depth', value: 'System Guardrail', note: 'Never stop at "developer forgot flag"—fix pipeline gate' },
    ],
    youtubeLinks: [
      {
        title: '6 Signs You Sound Junior (And Don’t Even Know It)',
        channel: 'A Life Engineered',
        url: 'https://www.youtube.com/watch?v=awI5nf2ZQoQ',
        focus: 'Framing trade-offs, ambiguity & accountability like a senior engineer',
      },
      {
        title: 'Tech Skills alone are Useless',
        channel: 'NeetCode',
        url: 'https://www.youtube.com/watch?v=AXNLKMKlruA',
        focus: 'Why communication, shipping velocity & cross-team pragmatic decisions define impact',
      },
      {
        title: 'Live Q&A with FAANG Engineers and Managers (Part 2)',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/watch?v=FbEKrBcrLiI',
        focus: 'Evaluating ambiguity handling, debugging stories & engineering maturity in interviews',
      },
    ],
    rapidQA: [
      {
        id: 'cs-beh-inc-q1',
        question: 'How do you handle a situation where your manager asks for an impossible deadline with changing requirements?',
        answer:
          'Decompose tasks cleanly into Must-Have vs Nice-to-Have milestones, expose risk transparently with concrete data ("Testing + rollout need 2 days; shipping everything takes 8 days unless we defer CSV export cleanly to v1.1"), and align collaboratively early—never silently miss or cut quality.',
      },
      {
        id: 'cs-beh-inc-q2',
        question: 'Describe your playbook when a production service P99 spikes 10x right after your Friday release.',
        answer:
          '1) Communicate openly in incident channel immediately. 2) Capture current trace/metric snapshot, then roll back/disable feature flag cleanly (`mitigate first!`). 3) Reproduce locally using captured trace -> isolate N+1 query/lock -> add regression load check + canary rollout gate before re-shipping.',
      },
      {
        id: 'cs-beh-inc-q3',
        question: 'Why do engineering organizations insist on "Blameless" Postmortems?',
        answer:
          'Blaming individuals teaches engineers to hide near-misses instead of reporting fragile architecture early. Blameless reviews dissect the missing checks, unclear runbooks, and unsafe defaults so ANY future hire is protected by stronger automation.',
      },
      {
        id: 'cs-beh-inc-q4',
        question: 'How do you proceed calmly when handed an open-ended prompt ("Improve onboarding conversion" or vague feature ticket)?',
        answer:
          'Audit current funnel metrics first to pinpoint the real bottleneck, draft 2-3 clear solution options contrasting cost vs impact, validate assumptions in 15 mins with stakeholders, and ship an instrumented vertical slice behind a flag.',
      },
      {
        id: 'cs-beh-inc-q5',
        question: 'Explain a time you knowingly shipped "technical debt" intentionally and why.',
        answer:
          'Senior engineers separate deliberate timeboxed debt (e.g., manual cron backfill to launch customer pilot 2 weeks faster while logging explicit follow-up ticket & metric alert) from sloppy unmanaged hacks.',
      },
    ],
    practicePrompt: 'Outline a 5-Whys blameless analysis for a bug where a missing cache TTL or unindexed query took down checkout.',
  },
  {
    id: 'cs-beh-leadership-questions',
    domain: 'cs-concepts',
    title: 'Leadership Principles Matrix, Growth Mindset & Smart Closer Questions',
    subtitle: 'Mapping 6 deep stories to Amazon/Google rubrics & closing with high-signal interviewer questions',
    level: 'beginner',
    track: 'core-cs',
    subTrack: 'behavioral',
    isOptional: false,
    isBehavioral: true,
    estimatedMinutes: 14,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 3,
    summary:
      'Consistent preparation turns unpredictable behavioral interviews into predictable exercises—mapping a compact 6-story bank smoothly onto Ownership, Dive Deep, Bias for Action, and Deliver Results principles while ending every loop with insightful engineer-to-engineer questions.',
    studyNotes: {
      coreDeepDive: [
        'Build a 6x6 Story Bank Matrix before interview week: every row is one authentic project/incident you lived cleanly, tagged across primary signals (`Customer Obsession`, `Ownership`, `Dive Deep`, `Bias for Action`, `Earn Trust`, `Deliver Results`). One deep story often adapts smoothly depending on whether the interviewer asks about ambiguity or root-cause diving!',
        'Growth Mindset & Coachability signals: demonstrate unsolicited feedback you sought, tough code-review critiques that improved your engineering craft, and curiosity when you were proven wrong.',
        'The final 5 minutes ("Do you have any questions for me?") never stay blank ("No, I am good"): prepare thoughtful questions probing real engineering engineering trade-offs, incident culture, onboarding expectations, and team tech roadmap.',
      ],
      capacityAndScale: [
        'Great closer questions: "What technical bottleneck or architecture debate is the team tackling right now?", "What distinguishes an engineer who thrives in their first 6 months here?", and "How does your team balance feature delivery vs paying down tech debt?"',
        'Adjust depth by target seniority: New-Grad/SDE-1 highlights learning velocity, clean execution, and asking good questions early; SDE-2/Senior highlights multi-team tradeoffs, mentoring peers, and preempting systemic failures.',
      ],
      failureModes: [
        'Asking generic Google-able questions ("What does your company do?") or compensation trivia in a technical round wastes valuable rapport.',
        'Sounding overly scripted/robotic reciting memorized bullet points instead of holding a natural two-way engineering conversation.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-beh-leadership-questions'),
    architectureFlow: [
      'Audit 6 concrete personal engineering projects/incidents and tag each with exact metrics & LP signals.',
      'Practice pivoting story emphasis naturally based on interviewer follow-up cues ("Go deeper on debugging").',
      'Highlight concrete mentoring, peer unblocking, and continuous improvement without bragging.',
      'Close the interview with 2-3 tailored questions demonstrating genuine curiosity about the team’s architecture and culture.',
    ],
    tradeOffs: [
      {
        topic: 'Flexible 6-Story Matrix vs Memorizing 40 Scripted Answers',
        whenToUse: 'Always: 6 rich authentic memories flex naturally to unexpected variations without robotic delivery.',
        whenToAvoid: 'Reading word-for-word scripts off screen (obvious instantly on video calls!).',
        alternative: '1-line bullet flash cards (`Situation | Metric | Hook`)',
      },
      {
        topic: 'Tailored Team-Specific Closer Questions vs Generic HR Prompts',
        whenToUse: 'Reference specifics discussed earlier in the interview or engineering blog posts.',
        whenToAvoid: 'Repeating scripted "work-life balance / PTO" checklists to principal tech interviewers (save benefits specifics for recruiter!).',
        alternative: 'Ask engineering managers about 90-day onboarding & engineering quality bars',
      },
    ],
    scaleBenchmarks: [
      { label: 'Core Story Bank Size', value: '6 - 8 deep stories', note: 'Covers >95% of top-tier FAANG & startup behavioral rubrics' },
      { label: 'Closer Questions Prep', value: '3 tailored prompts', note: 'One technical challenge, one team culture, one 6-mo success prompt' },
    ],
    youtubeLinks: [
      {
        title: 'Amazon’s Secret to Success Will Get You Promoted',
        channel: 'A Life Engineered',
        url: 'https://www.youtube.com/watch?v=0y6ausItcx4',
        focus: 'How Leadership Principles (Dive Deep, Bias for Action, Ownership) play out in real work',
      },
      {
        title: '3 Steps to Make Your Work Impossible to Ignore',
        channel: 'A Life Engineered',
        url: 'https://www.youtube.com/watch?v=gF_JUryYxe4',
        focus: 'Documenting impact, communicating results & delivering measurable engineering value',
      },
      {
        title: 'What I Learned From Being Around Amazon’s Top 1%',
        channel: 'A Life Engineered',
        url: 'https://www.youtube.com/watch?v=XL-Tge8a2eg',
        focus: 'Habits of high-bar engineers on clarity, curiosity & continuous growth mindset',
      },
    ],
    rapidQA: [
      {
        id: 'cs-beh-lp-q1',
        question: 'Explain "Dive Deep" and what concrete proof differentiates strong answers from surface-level answers.',
        answer:
          'Dive Deep means verifying assumptions directly against raw data/logs/code rather than blindly trusting summaries. Mention opening wireshark, reading library source code, running `EXPLAIN ANALYZE`, or correlating production histograms directly.',
      },
      {
        id: 'cs-beh-lp-q2',
        question: 'What is "Bias for Action" WITHOUT sounding reckless ("Are Rights A Lot" balance)?',
        answer:
          'Moving rapidly on Two-Way Doors (reversible spikes, telemetry instrumentation, unblocking stagnant PR reviews) while pausing proportionally on One-Way irreversible schema/security boundaries.',
      },
      {
        id: 'cs-beh-lp-q3',
        question: 'Give 3 high-signal questions to ask an Engineering Manager vs a Senior IC at the end of an interview.',
        answer:
          'For EM: "What distinguishes top performers here in their first 6 months?", "How do you protect engineering time for reliability/tech debt?". For IC: "What hardest architectural scaling bottleneck is the team debating right now?"',
      },
      {
        id: 'cs-beh-lp-q4',
        question: 'How do you demonstrate "Earn Trust" effectively inside a behavioral answer?',
        answer:
          'Show how you openly admitted a gap or mistake early, gave credit generously to peers, sought dissenting code-review critiques proactively, and earned stakeholder confidence via transparent predictable delivery.',
      },
      {
        id: 'cs-beh-lp-q5',
        question: 'How should you adapt the exact same capstone project story when asked "Tell me about tight deadlines" vs "Tell me about Dive Deep"?',
        answer:
          'Keep Situation constant in 15s: for Deadlines, spotlight scope prioritization & staged ship; for Dive Deep, swap Action details cleanly toward profiling bottlenecks, tracing root queries, and validating benchmark numbers.',
      },
    ],
    practicePrompt: 'Map 6 of your real DevTrack/project experiences cleanly across Ownership, Dive Deep, Bias for Action, Conflict, Failure, and Growth.',
  },
];
