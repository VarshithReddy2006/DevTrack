import type {
  ConceptDomain,
  ConceptItem,
  ConceptLevel,
  CsSubTrack,
  RevisionCuratedLink,
  RevisionSubjectSlug,
} from '../../../services/readinessService';

export const LEVEL_LABELS: Record<ConceptLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  'case-study': 'Case Studies',
};

export const LEVEL_BADGE_CLASSES: Record<ConceptLevel, string> = {
  beginner: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  intermediate: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  advanced: 'border-purple-200 bg-purple-50 text-purple-700',
  'case-study': 'border-amber-200 bg-amber-50 text-amber-800',
};

export interface CoreSubjectConfig {
  slug: RevisionSubjectSlug;
  title: string;
  tagline: string;
  domain: ConceptDomain;
  subTrack?: CsSubTrack;
  defaultPageCount: number;
  defaultTopicCount: number;
  stripeColor: string;
  accentColor: string;
}

export const CORE_SUBJECTS: ReadonlyArray<CoreSubjectConfig> = [
  {
    slug: 'system-design',
    title: 'System Design',
    tagline: 'Estimation, networking edge, sharding, caching, messaging & case studies',
    domain: 'system-design',
    defaultPageCount: 25,
    defaultTopicCount: 26,
    stripeColor: '#818CF8',
    accentColor: '#4338CA',
  },
  {
    slug: 'oops-lld',
    title: 'OOPs & LLD',
    tagline: 'Memory model, four pillars, SOLID, GoF patterns & machine coding blueprints',
    domain: 'cs-concepts',
    subTrack: 'oops',
    defaultPageCount: 43,
    defaultTopicCount: 7,
    stripeColor: '#A78BFA',
    accentColor: '#6D28D9',
  },
  {
    slug: 'operating-systems',
    title: 'Operating Systems',
    tagline: 'Processes, CPU scheduling, locks & atomics, deadlocks, virtual memory & Linux I/O',
    domain: 'cs-concepts',
    subTrack: 'os',
    defaultPageCount: 29,
    defaultTopicCount: 5,
    stripeColor: '#2DD4BF',
    accentColor: '#0F766E',
  },
  {
    slug: 'dbms-sql',
    title: 'DBMS & Practical SQL',
    tagline: 'Normalization, ACID & MVCC, B+Trees vs LSM, execution plans & window SQL',
    domain: 'cs-concepts',
    subTrack: 'dbms',
    defaultPageCount: 28,
    defaultTopicCount: 6,
    stripeColor: '#F472B6',
    accentColor: '#BE185D',
  },
  {
    slug: 'computer-networks',
    title: 'Computer Networks',
    tagline: 'OSI/TCP-IP, congestion control, QUIC, HTTP/3, Anycast DNS & TLS 1.3',
    domain: 'cs-concepts',
    subTrack: 'networks',
    defaultPageCount: 25,
    defaultTopicCount: 5,
    stripeColor: '#38BDF8',
    accentColor: '#0369A1',
  },
];

export function findCoreSubjectConfig(slug?: string): CoreSubjectConfig | undefined {
  if (!slug) return undefined;
  return CORE_SUBJECTS.find((item) => item.slug === slug);
}

export function filterAndSortSubjectConcepts(
  concepts: ConceptItem[],
  config: CoreSubjectConfig
): ConceptItem[] {
  const scoped = concepts.filter((item) => {
    if (item.domain !== config.domain) return false;
    if (config.domain === 'system-design') return true;
    return item.subTrack === config.subTrack && !item.isOptional && !item.isBehavioral;
  });

  return [...scoped].sort((a, b) => {
    const modDiff = (a.moduleOrder ?? 0) - (b.moduleOrder ?? 0);
    if (modDiff !== 0) return modDiff;
    const subDiff = (a.subtopicOrder ?? 0) - (b.subtopicOrder ?? 0);
    if (subDiff !== 0) return subDiff;
    return a.title.localeCompare(b.title);
  });
}

export function deduplicateCuratedLinks(links: RevisionCuratedLink[]): RevisionCuratedLink[] {
  const seenUrls = new Set<string>();
  const result: RevisionCuratedLink[] = [];
  for (const link of links) {
    const normalized = link.url.trim().toLowerCase();
    if (!normalized || seenUrls.has(normalized)) continue;
    seenUrls.add(normalized);
    result.push(link);
  }
  return result;
}

export function formatCuratedLinkLabel(link: RevisionCuratedLink): string {
  if (link.kind === 'search') {
    return link.title.replace(/^Search:\s*/i, '').trim();
  }
  return link.channelOrSource;
}

export function sanitizeSvgMarkup(rawSvg: string): string {
  const trimmed = rawSvg.trim();
  if (!trimmed.startsWith('<svg')) return '';
  return trimmed
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/javascript:/gi, '');
}

export function safeYouTubeHref(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return 'https://www.youtube.com';
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
