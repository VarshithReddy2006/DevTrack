import { ROLE_CURRICULUMS, type RoleCurriculum } from '../../readiness/role/roleSkills.js';

export interface MissingSkillDetail {
  skill: string;
  phase: string;
  hint: string;
}

export interface RoleSectionCheck {
  label: string;
  met: boolean;
  detail: string;
}

export interface RoleGapProfile {
  role: string;
  slug: string;
  matchScore: number;
  matchedCount: number;
  totalRequired: number;
  demonstratedSkills: string[];
  listedOnlySkills: string[];
  missingSkills: {
    critical: MissingSkillDetail[];
    recommended: MissingSkillDetail[];
  };
  sectionChecklist: RoleSectionCheck[];
}

export interface RoleGapAnalysis {
  detectedBestRole: string;
  selectedTargetRole: string;
  roles: RoleGapProfile[];
}

const SKILL_ALIASES: Record<string, string[]> = {
  // Frontend / Web
  'Internet & HTTP': ['http', 'https', 'dns', 'tcp', 'rest', 'web', 'browser', 'cors'],
  'HTML': ['html', 'html5', 'semantic html', 'dom'],
  'CSS': ['css', 'css3', 'flexbox', 'grid', 'sass', 'scss', 'styled-components'],
  'JavaScript': ['javascript', 'es6', 'ecmascript', 'js', 'dom'],
  'Git & GitHub': ['git', 'github', 'gitlab', 'version control'],
  'Package Managers': ['npm', 'yarn', 'pnpm', 'bun'],
  'Tailwind CSS': ['tailwind', 'tailwindcss'],
  'React': ['react', 'react.js', 'reactjs', 'hooks', 'jsx'],
  'State Management': ['redux', 'zustand', 'recoil', 'jotai', 'mobx', 'context api', 'react query', 'tanstack'],
  'TypeScript': ['typescript', 'ts', 'tsx'],
  'Build Tools (Vite)': ['vite', 'webpack', 'esbuild', 'rollup', 'turbopack', 'parcel'],
  'Testing': ['jest', 'vitest', 'cypress', 'playwright', 'testing library', 'mocha', 'pytest', 'unit test', 'e2e'],
  'Next.js / SSR': ['next.js', 'nextjs', 'ssr', 'server-side rendering', 'remix', 'astro'],
  'Web Security & Performance': ['xss', 'csrf', 'csp', 'lighthouse', 'core web vitals', 'lazy loading', 'code splitting', 'web security'],
  'Accessibility': ['a11y', 'accessibility', 'wcag', 'aria', 'screen reader'],

  // Backend
  'Node.js': ['node.js', 'nodejs', 'node', 'deno', 'bun'],
  'SQL': ['sql', 'postgresql', 'postgres', 'mysql', 'sqlite', 'mariadb', 'rdbms'],
  'NoSQL (MongoDB)': ['mongodb', 'nosql', 'mongoose', 'dynamodb', 'cassandra', 'firestore'],
  'Express / REST APIs': ['express', 'expressjs', 'rest api', 'restful', 'fastify', 'nestjs', 'fastapi', 'spring boot', 'django', 'flask'],
  'Authentication': ['jwt', 'oauth', 'oauth2', 'oidc', 'session', 'rbac', 'clerk', 'auth0', 'authentication'],
  'Redis': ['redis', 'upstash'],
  'Caching': ['caching', 'cache', 'redis', 'memcached', 'cdn', 'cache-control'],
  'Message Brokers': ['kafka', 'rabbitmq', 'sqs', 'pub/sub', 'bullmq', 'celery', 'message queue'],
  'Docker': ['docker', 'dockerfile', 'docker-compose', 'container'],
  'CI/CD': ['ci/cd', 'cicd', 'github actions', 'jenkins', 'gitlab ci', 'circleci', 'argocd', 'pipeline'],
  'System Design': ['system design', 'microservices', 'distributed systems', 'load balancer', 'sharding', 'scalability', 'rate limiting'],

  // Full Stack
  'React / Frontend Framework': ['react', 'vue', 'angular', 'svelte', 'next.js', 'nextjs'],
  'Node.js / Express': ['node.js', 'nodejs', 'express', 'nestjs', 'fastify', 'fastapi', 'django'],
  'SQL & Databases': ['sql', 'postgresql', 'postgres', 'mysql', 'mongodb', 'prisma', 'drizzle'],
  'REST / GraphQL APIs': ['rest', 'restful', 'graphql', 'trpc', 'apollo', 'api'],
  'Auth & Security': ['jwt', 'oauth', 'authentication', 'authorization', 'rbac', 'cors', 'helmet'],
  'Deployment & Cloud': ['aws', 'gcp', 'azure', 'vercel', 'render', 'railway', 'netlify', 'fly.io', 'ec2', 's3'],

  // DevOps
  'Linux': ['linux', 'ubuntu', 'debian', 'centos', 'unix', 'systemd'],
  'Networking & Protocols': ['tcp/ip', 'dns', 'http', 'load balancing', 'nginx', 'vpc', 'subnet', 'tls', 'ssl'],
  'Scripting (Python/Bash)': ['bash', 'shell', 'zsh', 'powershell', 'python', 'awk', 'sed'],
  'Web Servers & Reverse Proxies (Nginx)': ['nginx', 'caddy', 'haproxy', 'traefik', 'apache', 'reverse proxy'],
  'AWS / GCP': ['aws', 'gcp', 'google cloud', 'azure', 'ec2', 'eks', 'gke', 's3', 'lambda', 'iam'],
  'Terraform': ['terraform', 'iac', 'infrastructure as code', 'pulumi', 'cloudformation', 'opentofu'],
  'Ansible': ['ansible', 'chef', 'puppet', 'configuration management'],
  'Kubernetes': ['kubernetes', 'k8s', 'helm', 'kubectl', 'eks', 'gke', 'aks'],
  'Prometheus & Grafana': ['prometheus', 'grafana', 'datadog', 'elk', 'opentelemetry', 'observability', 'monitoring'],

  // AI Engineer
  'Python': ['python', 'py'],
  'AI & LLM Fundamentals': ['llm', 'llms', 'large language model', 'transformer', 'transformers', 'attention', 'generative ai', 'genai', 'foundation model'],
  'Prompt Engineering': ['prompt engineering', 'few-shot', 'chain-of-thought', 'system prompt', 'structured output'],
  'LLM APIs & SDKs (OpenAI / Gemini)': ['openai', 'gemini', 'anthropic', 'claude', 'gpt-4', 'gpt', 'langchain', 'llamaindex', 'vercel ai sdk', 'google-genai', 'bedrock'],
  'Embeddings & Semantic Search': ['embedding', 'embeddings', 'semantic search', 'cosine similarity', 'dense retrieval', 'hybrid search'],
  'Vector Databases': ['vector database', 'vector db', 'pinecone', 'pgvector', 'qdrant', 'weaviate', 'chroma', 'chromadb', 'milvus', 'faiss'],
  'RAG Pipelines': ['rag', 'retrieval augmented', 'retrieval-augmented', 'chunking', 'reranking', 'reranker'],
  'Machine Learning': ['machine learning', 'scikit-learn', 'sklearn', 'xgboost', 'lightgbm', 'regression', 'classification', 'pandas', 'numpy'],
  'PyTorch / TensorFlow': ['pytorch', 'tensorflow', 'keras', 'hugging face', 'huggingface', 'fine-tuning', 'lora', 'qlora', 'cuda'],
  'AI Agents & Tool Calling': ['ai agent', 'agents', 'agentic', 'tool calling', 'function calling', 'mcp', 'langgraph', 'autogen', 'crewai'],
  'AI Safety & Evaluation': ['evaluation', 'evals', 'ragas', 'guardrails', 'hallucination', 'benchmark', 'red teaming', 'llm-as-judge'],

  // Data Analyst
  'Excel & Spreadsheets': ['excel', 'spreadsheet', 'pivot table', 'vlookup', 'google sheets'],
  'Data Cleaning': ['data cleaning', 'etl', 'data wrangling', 'preprocessing', 'data pipeline'],
  'Pandas & NumPy': ['pandas', 'numpy', 'dataframe'],
  'Statistics & Probability': ['statistics', 'probability', 'hypothesis testing', 'a/b testing', 'regression', 'p-value'],
  'Data Visualization': ['tableau', 'power bi', 'looker', 'matplotlib', 'seaborn', 'plotly', 'data visualization'],
  'Reporting & BI Projects': ['dashboard', 'kpi', 'bi', 'business intelligence', 'reporting', 'analytics'],

  // Mobile Developer
  'Mobile UI & Design Basics': ['mobile ui', 'responsive', 'material design', 'human interface', 'figma'],
  'JavaScript / TypeScript': ['javascript', 'typescript'],
  'React Native / Flutter': ['react native', 'expo', 'flutter', 'dart'],
  'Navigation & State': ['react navigation', 'riverpod', 'bloc', 'provider', 'redux', 'zustand', 'navigation'],
  'Local Storage': ['asyncstorage', 'sqlite', 'realm', 'hive', 'sharedpreferences', 'coredata', 'room'],
  'API Integration': ['rest', 'graphql', 'axios', 'fetch', 'retrofit', 'alamofire', 'websocket'],
  'App Store Deployment': ['app store', 'play store', 'testflight', 'fastlane', 'eas build', 'apk', 'ipa'],
};

const SKILL_HINTS: Record<string, string> = {
  'AI & LLM Fundamentals': 'Highlight LLM architecture, context-window management, or token/latency trade-offs in a project.',
  'Prompt Engineering': 'Mention structured JSON outputs, few-shot prompting, or prompt versioning in an AI feature.',
  'LLM APIs & SDKs (OpenAI / Gemini)': 'Show production integration with OpenAI, Gemini, Anthropic, or LangChain/LlamaIndex.',
  'Embeddings & Semantic Search': 'Add a bullet describing text embeddings, chunking strategy, or semantic similarity retrieval.',
  'Vector Databases': 'Include experience with pgvector, Pinecone, Qdrant, Chroma, or FAISS for vector indexing.',
  'RAG Pipelines': 'Detail an end-to-end RAG workflow (ingestion, chunking, retrieval, reranking, and citation accuracy).',
  'Machine Learning': 'Reference supervised/unsupervised modeling, feature engineering, or scikit-learn/XGBoost pipelines.',
  'PyTorch / TensorFlow': 'Showcase model training, fine-tuning (LoRA/QLoRA), or inference optimization with PyTorch/TensorFlow.',
  'AI Agents & Tool Calling': 'Describe multi-step agent workflows, function/tool calling, or MCP integrations.',
  'AI Safety & Evaluation': 'Include automated evals (precision/recall, RAGAS, LLM-as-judge) or guardrails against hallucinations.',
  'CI/CD': 'Add automated build, test, and deployment pipelines (GitHub Actions, GitLab CI, or Jenkins).',
  'Docker': 'Mention containerizing services with multi-stage Dockerfiles or Docker Compose.',
  'Kubernetes': 'Highlight K8s deployments, Helm charts, autoscaling, or health probes.',
  'Terraform': 'Include Infrastructure-as-Code provisioning for cloud resources with Terraform.',
  'Prometheus & Grafana': 'Show observability metrics, dashboards, alerting, or distributed tracing.',
  'Testing': 'Add unit, integration, or E2E test coverage metrics (Jest, Vitest, Pytest, or Playwright).',
  'React Native / Flutter': 'Include cross-platform mobile apps built with React Native/Expo or Flutter.',
  'App Store Deployment': 'Mention shipping builds to Google Play / App Store, TestFlight, or Fastlane/EAS.',
};

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesTerm(haystackLower: string, term: string): boolean {
  const normalized = term.toLowerCase().trim();
  if (!normalized) return false;
  // Enforce non-alphanumeric boundaries on alphanumeric edges to prevent substring false positives (e.g., "scala" in "scalable")
  const prefix = /^[a-z0-9]/.test(normalized) ? '(^|[^a-z0-9])' : '';
  const suffix = /[a-z0-9]$/.test(normalized) ? '([^a-z0-9]|$)' : '';
  const regex = new RegExp(`${prefix}${escapeRegExp(normalized)}${suffix}`, 'i');
  return regex.test(haystackLower);
}

function skillMatchesText(skill: string, haystackLower: string): boolean {
  if (!haystackLower) return false;
  const aliases = SKILL_ALIASES[skill] ?? [];
  const candidates = [skill.toLowerCase(), ...aliases];
  return candidates.some((term) => matchesTerm(haystackLower, term));
}

function defaultHintForSkill(skill: string, role: string): string {
  if (SKILL_HINTS[skill]) return SKILL_HINTS[skill];
  return `Add concrete ${skill} experience or a measurable project bullet aligned with ${role} expectations.`;
}

function resolveTargetRole(rawTarget: string | undefined, rankedRoles: RoleGapProfile[]): string {
  const best = rankedRoles[0]?.role ?? 'Full Stack Developer';
  if (!rawTarget || !rawTarget.trim()) return best;

  const q = rawTarget.trim().toLowerCase();
  const exact = rankedRoles.find((r) => r.role.toLowerCase() === q || r.slug === q);
  if (exact) return exact.role;

  if (q.includes('ai') || q.includes('ml') || q.includes('machine learning')) return 'AI Engineer';
  if (q.includes('full')) return 'Full Stack Developer';
  if (q.includes('front') || q.includes('web')) return 'Frontend Developer';
  if (q.includes('back')) return 'Backend Developer';
  if (q.includes('devops') || q.includes('platform') || q.includes('sre') || q.includes('cloud')) return 'DevOps Engineer';
  if (q.includes('mobile') || q.includes('app') || q.includes('android') || q.includes('ios') || q.includes('flutter')) return 'Mobile Developer';
  if (q.includes('data') || q.includes('analyst')) return 'Data Analyst';

  return best;
}

export function analyzeResumeRoleGaps(
  contentText: string,
  parsedSections: Record<string, string> = {},
  targetRole?: string,
): RoleGapAnalysis {
  const safeContentText = typeof contentText === 'string' ? contentText : '';
  const sectionEntries =
    parsedSections && typeof parsedSections === 'object' ? Object.entries(parsedSections) : [];
  const evidenceChunks: string[] = [];
  const skillsOnlyChunks: string[] = [];

  for (const [key, val] of sectionEntries) {
    if (typeof val !== 'string' || !val) continue;
    const lowerKey = key.toLowerCase();
    if (/experience|work|employment|internship|project|build|achievement/.test(lowerKey)) {
      evidenceChunks.push(val);
    } else {
      skillsOnlyChunks.push(val);
    }
  }

  const hasEvidenceSections = evidenceChunks.length > 0;
  const evidenceTextLower = evidenceChunks.join('\n').toLowerCase();
  const sectionText = [...evidenceChunks, ...skillsOnlyChunks].join('\n');
  const fullTextLower = (safeContentText || sectionText).toLowerCase();
  const hasMetrics = /\d+\s*(%|ms|s|x|k|m|users|requests|rps|latency)/i.test(safeContentText);

  const roles: RoleGapProfile[] = Object.values(ROLE_CURRICULUMS).map((curriculum: RoleCurriculum) => {
    const demonstratedSkills: string[] = [];
    const listedOnlySkills: string[] = [];
    const critical: MissingSkillDetail[] = [];
    const recommended: MissingSkillDetail[] = [];

    const seenSkills = new Set<string>();
    const totalSkills: Array<{ skill: string; phase: number; phaseTitle: string }> = [];

    for (const phase of curriculum.phases) {
      for (const skill of phase.skills) {
        if (seenSkills.has(skill)) continue;
        seenSkills.add(skill);
        totalSkills.push({ skill, phase: phase.phase, phaseTitle: phase.title });
      }
    }

    for (const item of totalSkills) {
      const inEvidence = hasEvidenceSections
        ? skillMatchesText(item.skill, evidenceTextLower)
        : skillMatchesText(item.skill, fullTextLower);
      const inFullText = inEvidence || skillMatchesText(item.skill, fullTextLower);

      if (inEvidence) {
        demonstratedSkills.push(item.skill);
      } else if (inFullText) {
        listedOnlySkills.push(item.skill);
      } else {
        const detail: MissingSkillDetail = {
          skill: item.skill,
          phase: item.phaseTitle,
          hint: defaultHintForSkill(item.skill, curriculum.role),
        };
        if (item.phase <= 2) {
          critical.push(detail);
        } else {
          recommended.push(detail);
        }
      }
    }

    const totalRequired = totalSkills.length;
    const matchedCount = demonstratedSkills.length + listedOnlySkills.length;
    const weightedMatched = demonstratedSkills.length + listedOnlySkills.length * 0.65;
    const matchScore = totalRequired > 0 ? Math.min(100, Math.round((weightedMatched / totalRequired) * 100)) : 0;

    const sectionChecklist: RoleSectionCheck[] = [
      {
        label: 'Core stack demonstrated in Experience/Projects',
        met: demonstratedSkills.length >= Math.max(2, Math.ceil(totalRequired * 0.3)),
        detail: `${demonstratedSkills.length} of ${totalRequired} required skills proven in bullets`,
      },
      {
        label: 'Quantified impact metrics',
        met: hasMetrics,
        detail: hasMetrics ? 'Numeric impact metrics detected' : 'Add measurable outcomes (%, latency, scale, users)',
      },
      {
        label: `Zero critical ${curriculum.role} skill gaps`,
        met: critical.length === 0,
        detail: critical.length === 0 ? 'All Phase 1–2 core skills covered' : `${critical.length} core requirement${critical.length === 1 ? '' : 's'} missing`,
      },
    ];

    return {
      role: curriculum.role,
      slug: curriculum.slug,
      matchScore,
      matchedCount,
      totalRequired,
      demonstratedSkills,
      listedOnlySkills,
      missingSkills: {
        critical,
        recommended,
      },
      sectionChecklist,
    };
  });

  roles.sort((a, b) => b.matchScore - a.matchScore);

  const detectedBestRole = roles[0]?.role ?? 'Full Stack Developer';
  const selectedTargetRole = resolveTargetRole(targetRole, roles);

  return {
    detectedBestRole,
    selectedTargetRole,
    roles,
  };
}
