export interface RolePhase {
  phase: number;
  title: string;
  skills: string[];
}

export interface RoleSubTrack {
  id: string;
  label: string;
  roadmapUrl: string;
  phases: RolePhase[];
}

export interface RoleCurriculum {
  role: string;
  slug: string;
  roadmapUrl: string;
  phases: RolePhase[];
  subTracks?: RoleSubTrack[];
}

function toSlug(role: string): string {
  return role.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export const ROLE_CURRICULUMS: Record<string, RoleCurriculum> = {
  'Frontend Developer': {
    role: 'Frontend Developer',
    slug: 'frontend-developer',
    roadmapUrl: 'https://roadmap.sh/frontend',
    phases: [
      {
        phase: 1,
        title: 'Foundations',
        skills: ['Internet & HTTP', 'HTML', 'CSS', 'JavaScript'],
      },
      {
        phase: 2,
        title: 'Version Control & Styling',
        skills: ['Git & GitHub', 'Package Managers', 'Tailwind CSS'],
      },
      {
        phase: 3,
        title: 'Core Framework & Type Safety',
        skills: ['React', 'State Management', 'TypeScript'],
      },
      {
        phase: 4,
        title: 'Tooling & Testing',
        skills: ['Build Tools (Vite)', 'Testing'],
      },
      {
        phase: 5,
        title: 'SSR, Security & Accessibility',
        skills: ['Next.js / SSR', 'Web Security & Performance', 'Accessibility'],
      },
    ],
  },
  'Backend Developer': {
    role: 'Backend Developer',
    slug: 'backend-developer',
    roadmapUrl: 'https://roadmap.sh/backend',
    phases: [
      {
        phase: 1,
        title: 'Internet, Language & VCS',
        skills: ['Internet & HTTP', 'Node.js', 'Git & GitHub'],
      },
      {
        phase: 2,
        title: 'Databases & Persistence',
        skills: ['SQL', 'NoSQL (MongoDB)'],
      },
      {
        phase: 3,
        title: 'APIs & Authentication',
        skills: ['Express / REST APIs', 'Authentication'],
      },
      {
        phase: 4,
        title: 'Caching & Reliability',
        skills: ['Redis', 'Caching', 'Testing'],
      },
      {
        phase: 5,
        title: 'Messaging, Containers & Scale',
        skills: ['Message Brokers', 'Docker', 'CI/CD', 'System Design'],
      },
    ],
  },
  'Full Stack Developer': {
    role: 'Full Stack Developer',
    slug: 'full-stack-developer',
    roadmapUrl: 'https://roadmap.sh/full-stack',
    phases: [
      {
        phase: 1,
        title: 'Web Foundations',
        skills: ['HTML', 'CSS', 'JavaScript', 'Git & GitHub'],
      },
      {
        phase: 2,
        title: 'Frontend Stack',
        skills: ['Tailwind CSS', 'React', 'TypeScript'],
      },
      {
        phase: 3,
        title: 'Backend APIs & Databases',
        skills: ['Node.js', 'Express', 'SQL', 'MongoDB'],
      },
      {
        phase: 4,
        title: 'Auth, Caching & Quality',
        skills: ['Authentication', 'Redis', 'Testing'],
      },
      {
        phase: 5,
        title: 'Containers & Delivery',
        skills: ['Docker', 'CI/CD'],
      },
    ],
  },
  'DevOps Engineer': {
    role: 'DevOps Engineer',
    slug: 'devops-engineer',
    roadmapUrl: 'https://roadmap.sh/devops',
    phases: [
      {
        phase: 1,
        title: 'OS, Networking & Scripting',
        skills: ['Linux', 'Networking & Protocols', 'Git & GitHub', 'Scripting (Python/Bash)'],
      },
      {
        phase: 2,
        title: 'Web Servers & Containers',
        skills: ['Web Servers & Reverse Proxies (Nginx)', 'Docker'],
      },
      {
        phase: 3,
        title: 'Cloud & Infrastructure as Code',
        skills: ['AWS / GCP', 'Terraform', 'Ansible'],
      },
      {
        phase: 4,
        title: 'CI/CD, Orchestration & Observability',
        skills: ['CI/CD', 'Kubernetes', 'Prometheus & Grafana'],
      },
    ],
  },
  'AI Engineer': {
    role: 'AI Engineer',
    slug: 'ai-engineer',
    roadmapUrl: 'https://roadmap.sh/ai-engineer',
    phases: [
      {
        phase: 1,
        title: 'Python & LLM Foundations',
        skills: ['Python', 'AI & LLM Fundamentals', 'Prompt Engineering'],
      },
      {
        phase: 2,
        title: 'LLM Applications & RAG',
        skills: ['LLM APIs & SDKs (OpenAI / Gemini)', 'Embeddings & Semantic Search', 'Vector Databases', 'RAG Pipelines'],
      },
      {
        phase: 3,
        title: 'Machine Learning & Deep Learning',
        skills: ['Machine Learning', 'PyTorch / TensorFlow'],
      },
      {
        phase: 4,
        title: 'Agents & Safety',
        skills: ['AI Agents & Tool Calling', 'AI Safety & Evaluation'],
      },
    ],
  },
  'Data Analyst': {
    role: 'Data Analyst',
    slug: 'data-analyst',
    roadmapUrl: 'https://roadmap.sh/data-analyst',
    phases: [
      {
        phase: 1,
        title: 'Spreadsheets & Querying',
        skills: ['Excel & Spreadsheets', 'SQL'],
      },
      {
        phase: 2,
        title: 'Python & Data Wrangling',
        skills: ['Python', 'Data Cleaning', 'Pandas & NumPy'],
      },
      {
        phase: 3,
        title: 'Statistics & BI Storytelling',
        skills: ['Statistics & Probability', 'Data Visualization', 'Reporting & BI Projects'],
      },
    ],
  },
  'Mobile Developer': {
    role: 'Mobile Developer',
    slug: 'mobile-developer',
    roadmapUrl: 'https://roadmap.sh/react-native',
    phases: [
      {
        phase: 1,
        title: 'Mobile Basics & Language',
        skills: ['Mobile UI & Design Basics', 'JavaScript / TypeScript'],
      },
      {
        phase: 2,
        title: 'Framework UI & Navigation',
        skills: ['React Native / Flutter', 'Navigation & State'],
      },
      {
        phase: 3,
        title: 'Persistence & Networking',
        skills: ['Local Storage', 'API Integration'],
      },
      {
        phase: 4,
        title: 'Quality & Distribution',
        skills: ['Testing', 'App Store Deployment'],
      },
    ],
    subTracks: [
      {
        id: 'cross-platform',
        label: 'Cross-Platform: React Native / Flutter',
        roadmapUrl: 'https://roadmap.sh/react-native',
        phases: [
          {
            phase: 1,
            title: 'Mobile Basics & Language',
            skills: ['Mobile UI & Design Basics', 'JavaScript / TypeScript'],
          },
          {
            phase: 2,
            title: 'Framework UI & Navigation',
            skills: ['React Native / Flutter', 'Navigation & State'],
          },
          {
            phase: 3,
            title: 'Persistence & Networking',
            skills: ['Local Storage', 'API Integration'],
          },
          {
            phase: 4,
            title: 'Quality & Distribution',
            skills: ['Testing', 'App Store Deployment'],
          },
        ],
      },
      {
        id: 'android',
        label: 'Android: Kotlin',
        roadmapUrl: 'https://roadmap.sh/android',
        phases: [
          {
            phase: 1,
            title: 'Mobile Basics & Kotlin',
            skills: ['Mobile UI & Design Basics', 'Kotlin'],
          },
          {
            phase: 2,
            title: 'Android Core UI & State',
            skills: ['Android Core UI', 'Navigation & State'],
          },
          {
            phase: 3,
            title: 'Persistence & Networking',
            skills: ['Local Storage', 'API Integration'],
          },
          {
            phase: 4,
            title: 'Quality & Distribution',
            skills: ['Testing', 'App Store Deployment'],
          },
        ],
      },
      {
        id: 'ios',
        label: 'iOS: Swift',
        roadmapUrl: 'https://roadmap.sh/ios',
        phases: [
          {
            phase: 1,
            title: 'Mobile Basics & Swift',
            skills: ['Mobile UI & Design Basics', 'Swift'],
          },
          {
            phase: 2,
            title: 'iOS Core UI & State',
            skills: ['iOS Core UI', 'Navigation & State'],
          },
          {
            phase: 3,
            title: 'Persistence & Networking',
            skills: ['Local Storage', 'API Integration'],
          },
          {
            phase: 4,
            title: 'Quality & Distribution',
            skills: ['Testing', 'App Store Deployment'],
          },
        ],
      },
    ],
  },
};

export const ROLE_SKILL_MATRIX: Record<string, string[]> = Object.fromEntries(
  Object.entries(ROLE_CURRICULUMS).map(([role, curriculum]) => [
    role,
    curriculum.phases.flatMap((p) => p.skills),
  ])
);

const ROLE_NAME_ALIASES: Record<string, string> = {
  'backend engineer': 'Backend Developer',
  'backend developer': 'Backend Developer',
  'frontend engineer': 'Frontend Developer',
  'frontend developer': 'Frontend Developer',
  'full stack engineer': 'Full Stack Developer',
  'full stack developer': 'Full Stack Developer',
  'fullstack developer': 'Full Stack Developer',
  'devops engineer': 'DevOps Engineer',
  'ai engineer': 'AI Engineer',
  'ml engineer': 'AI Engineer',
  'machine learning engineer': 'AI Engineer',
  'data analyst': 'Data Analyst',
  'mobile developer': 'Mobile Developer',
  'mobile engineer': 'Mobile Developer',
};

export function resolveRoleName(dreamRole?: string): string {
  const raw = (dreamRole || '').trim();
  if (!raw) return 'Backend Developer';
  if (ROLE_CURRICULUMS[raw]) return raw;
  const normalized = raw.toLowerCase().replace(/[-\s]+/g, ' ');
  if (ROLE_NAME_ALIASES[normalized]) return ROLE_NAME_ALIASES[normalized];
  const compact = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const role of Object.keys(ROLE_CURRICULUMS)) {
    const keyCompact = role.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (compact.includes(keyCompact) || keyCompact.includes(compact)) {
      return role;
    }
  }
  return 'Backend Developer';
}

export function getRolePhases(dreamRole: string, subTrackId?: string): RolePhase[] {
  const resolved = resolveRoleName(dreamRole);
  const curriculum = ROLE_CURRICULUMS[resolved] ?? ROLE_CURRICULUMS['Backend Developer'];
  if (curriculum.subTracks && subTrackId) {
    const normalizedSub = subTrackId.replace(/^mobile:/i, '').trim().toLowerCase();
    const match = curriculum.subTracks.find(
      (st) => st.id.toLowerCase() === normalizedSub || st.label.toLowerCase() === normalizedSub
    );
    if (match) return match.phases;
  }
  return curriculum.phases;
}

export function getRequiredSkills(dreamRole: string, subTrackId?: string): string[] {
  return getRolePhases(dreamRole, subTrackId).flatMap((phase) => phase.skills);
}

export function getAllRoleKnownSkillKeys(role: string): string[] {
  const curriculum = ROLE_CURRICULUMS[resolveRoleName(role)];
  if (!curriculum) return [];
  if (!curriculum.subTracks) {
    return curriculum.phases.flatMap((p) => p.skills);
  }
  return [
    ...new Set([
      ...curriculum.phases.flatMap((p) => p.skills),
      ...curriculum.subTracks.flatMap((st) => st.phases.flatMap((p) => p.skills)),
    ]),
  ];
}

export interface RoleCatalogEntry {
  role: string;
  slug: string;
  roadmapUrl: string;
  phases: RolePhase[];
  skills: string[];
  subTracks?: RoleSubTrack[];
}

export function getRoleCatalog(): RoleCatalogEntry[] {
  return Object.values(ROLE_CURRICULUMS).map((entry) => ({
    role: entry.role,
    slug: entry.slug || toSlug(entry.role),
    roadmapUrl: entry.roadmapUrl,
    phases: entry.phases,
    skills: entry.phases.flatMap((p) => p.skills),
    ...(entry.subTracks ? { subTracks: entry.subTracks } : {}),
  }));
}

export function normalizeSkill(skill: string): string {
  if (!skill) return '';
  const s = skill.trim().toLowerCase().replace(/\s+/g, ' ');

  const mappings: Record<string, string> = {
    'internet & http': 'internet & http',
    'internet and http': 'internet & http',
    'http': 'internet & http',
    'https': 'internet & http',
    'html': 'html',
    'html5': 'html',
    'css': 'css',
    'css3': 'css',
    'javascript': 'javascript',
    'js': 'javascript',
    'git & github': 'git & github',
    'git and github': 'git & github',
    'git': 'git & github',
    'github': 'git & github',
    'package managers': 'package managers',
    'npm': 'package managers',
    'pnpm': 'package managers',
    'yarn': 'package managers',
    'tailwind': 'tailwind css',
    'tailwindcss': 'tailwind css',
    'tailwind css': 'tailwind css',
    'reactjs': 'react',
    'react js': 'react',
    'react': 'react',
    'state management': 'state management',
    'redux': 'state management',
    'zustand': 'state management',
    'typescript': 'typescript',
    'ts': 'typescript',
    'build tools (vite)': 'build tools (vite)',
    'vite': 'build tools (vite)',
    'webpack': 'build tools (vite)',
    'bundlers': 'build tools (vite)',
    'testing': 'testing',
    'jest': 'testing',
    'vitest': 'testing',
    'playwright': 'testing',
    'cypress': 'testing',
    'next.js / ssr': 'next.js / ssr',
    'nextjs': 'next.js / ssr',
    'next.js': 'next.js / ssr',
    'ssr': 'next.js / ssr',
    'web security & performance': 'web security & performance',
    'web security': 'web security & performance',
    'web performance': 'web security & performance',
    'accessibility': 'accessibility',
    'a11y': 'accessibility',
    'nodejs': 'node.js',
    'node js': 'node.js',
    'node': 'node.js',
    'node.js': 'node.js',
    'expressjs': 'express',
    'express js': 'express',
    'express': 'express',
    'express / rest apis': 'express',
    'rest apis': 'express',
    'rest api': 'express',
    'sql': 'sql',
    'postgresql': 'sql',
    'postgres': 'sql',
    'mysql': 'sql',
    'sqlite': 'sql',
    'mongodb': 'mongodb',
    'mongo db': 'mongodb',
    'mongo': 'mongodb',
    'nosql (mongodb)': 'mongodb',
    'nosql': 'mongodb',
    'authentication': 'authentication',
    'auth': 'authentication',
    'jwt': 'authentication',
    'oauth': 'authentication',
    'redis': 'redis',
    'caching': 'caching',
    'message brokers': 'message brokers',
    'kafka': 'message brokers',
    'rabbitmq': 'message brokers',
    'bullmq': 'message brokers',
    'docker': 'docker',
    'ci/cd': 'ci/cd',
    'cicd': 'ci/cd',
    'github actions': 'ci/cd',
    'jenkins': 'ci/cd',
    'pipelines': 'ci/cd',
    'system design': 'system design',
    'linux': 'linux',
    'networking & protocols': 'networking & protocols',
    'networking': 'networking & protocols',
    'tcp/ip': 'networking & protocols',
    'scripting (python/bash)': 'scripting (python/bash)',
    'bash': 'scripting (python/bash)',
    'shell scripting': 'scripting (python/bash)',
    'web servers & reverse proxies (nginx)': 'nginx',
    'nginx': 'nginx',
    'reverse proxies': 'nginx',
    'aws / gcp': 'aws / gcp',
    'aws': 'aws / gcp',
    'gcp': 'aws / gcp',
    'google cloud': 'aws / gcp',
    'terraform': 'terraform',
    'iac': 'terraform',
    'ansible': 'ansible',
    'kubernetes': 'kubernetes',
    'k8s': 'kubernetes',
    'prometheus & grafana': 'prometheus & grafana',
    'prometheus': 'prometheus & grafana',
    'grafana': 'prometheus & grafana',
    'python': 'python',
    'ai & llm fundamentals': 'ai & llm fundamentals',
    'llm': 'ai & llm fundamentals',
    'llms': 'ai & llm fundamentals',
    'prompt engineering': 'prompt engineering',
    'llm apis & sdks (openai / gemini)': 'llm apis & sdks',
    'llm apis & sdks': 'llm apis & sdks',
    'openai': 'llm apis & sdks',
    'gemini': 'llm apis & sdks',
    'embeddings & semantic search': 'embeddings & semantic search',
    'embeddings': 'embeddings & semantic search',
    'vector databases': 'vector databases',
    'pgvector': 'vector databases',
    'pinecone': 'vector databases',
    'rag pipelines': 'rag pipelines',
    'rag': 'rag pipelines',
    'machine learning': 'machine learning',
    'ml': 'machine learning',
    'pytorch / tensorflow': 'pytorch / tensorflow',
    'pytorch': 'pytorch / tensorflow',
    'tensorflow': 'pytorch / tensorflow',
    'deep learning': 'pytorch / tensorflow',
    'ai agents & tool calling': 'ai agents & tool calling',
    'ai agents': 'ai agents & tool calling',
    'ai safety & evaluation': 'ai safety & evaluation',
    'excel & spreadsheets': 'excel & spreadsheets',
    'excel': 'excel & spreadsheets',
    'data cleaning': 'data cleaning',
    'pandas & numpy': 'pandas & numpy',
    'pandas': 'pandas & numpy',
    'numpy': 'pandas & numpy',
    'statistics & probability': 'statistics & probability',
    'statistics': 'statistics & probability',
    'data visualization': 'data visualization',
    'tableau': 'data visualization',
    'power bi': 'data visualization',
    'reporting & bi projects': 'reporting & bi projects',
    'mobile ui & design basics': 'mobile ui & design basics',
    'mobile design': 'mobile ui & design basics',
    'javascript / typescript': 'javascript / typescript',
    'react native / flutter': 'react native / flutter',
    'react native': 'react native / flutter',
    'flutter': 'react native / flutter',
    'dart': 'react native / flutter',
    'kotlin': 'kotlin',
    'swift': 'swift',
    'android core ui': 'android core ui',
    'android': 'android core ui',
    'jetpack compose': 'android core ui',
    'ios core ui': 'ios core ui',
    'ios': 'ios core ui',
    'swiftui': 'ios core ui',
    'navigation & state': 'navigation & state',
    'local storage': 'local storage',
    'api integration': 'api integration',
    'app store deployment': 'app store deployment',
  };

  return mappings[s] || s.replace(/[^a-z0-9. /&-]/g, '');
}
