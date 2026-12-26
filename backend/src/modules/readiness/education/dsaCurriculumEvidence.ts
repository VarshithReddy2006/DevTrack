import {
  ALL_PATTERNS,
  ALL_PROBLEMS,
  ALL_TOPICS,
  PATTERN_BY_ID,
  TOPIC_BY_ID,
} from '../dsa/curriculum/index.js';
import type { EducationEvidence } from './officialEducationSources.js';

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const GENERIC_WORDS = new Set([
  'array', 'arrays', 'string', 'strings', 'tree', 'trees', 'graph', 'graphs',
  'binary', 'search', 'number', 'numbers', 'using', 'with', 'from', 'find',
  'minimum', 'maximum', 'valid', 'sorted', 'algorithm', 'algorithms', 'problem',
  'pattern', 'patterns', 'core', 'basic', 'advanced', 'fundamentals', 'two',
]);

const DISTINCTIVE_ALGO_TERMS = [
  'kadane', 'kmp', 'dijkstra', 'bellman', 'floyd', 'kosaraju', 'tarjan',
  'kruskal', 'prim', 'manacher', 'rabin', 'kahn', 'morris', 'boyer',
  'quickselect', 'fenwick', 'knapsack', 'bitmask', 'lifting', 'aho', 'trie',
];

const QUERY_ALIASES: Array<[RegExp, string]> = [
  [/\bbst\b/i, 'binary search tree'],
  [/\bdsu\b|\bunion[\s-]?find\b/i, 'disjoint set union'],
  [/\blca\b/i, 'lowest common ancestor'],
  [/\blis\b/i, 'longest increasing subsequence'],
  [/\blcs\b/i, 'longest common subsequence'],
  [/\bkmp\b/i, 'kmp algorithm'],
  [/\bkadane\b/i, 'kadane s algorithm'],
  [/\bquickselect\b/i, 'quickselect'],
  [/\bbitmask\b/i, 'bitmask dp'],
  [/\bbinary lifting\b/i, 'binary lifting'],
  [/\bsegment tree\b|\blazy propagation\b/i, 'segment trees'],
  [/\bfenwick\b|\bbinary indexed tree\b/i, 'fenwick trees'],
  [/\btrie\b|\bmaximum xor\b/i, 'tries maximum xor'],
  [/\b0\/1 knapsack\b|\bunbounded knapsack\b/i, 'knapsack dp'],
];

export type DsaEvidenceDetail = boolean | 'hint' | 'trace' | 'walkthrough';

/**
 * Finds grounded DSA V2 problems, patterns, and topics matching a user question
 * using weighted relevance scoring so specific patterns/problems outrank generic word overlaps.
 */
export function findDsaCurriculumEvidence(question: string, detail: DsaEvidenceDetail): EducationEvidence[] {
  const resolvedDetail: 'hint' | 'trace' | 'walkthrough' =
    typeof detail === 'boolean' ? (detail ? 'hint' : 'walkthrough') : detail;
  let normQ = normalize(question);
  if (!normQ) return [];

  for (const [pattern, expansion] of QUERY_ALIASES) {
    if (pattern.test(question)) {
      normQ = `${normQ} ${expansion}`;
    }
  }

  const normQWords = new Set(normQ.split(' ').filter(Boolean));
  const scored: Array<{ score: number; evidence: EducationEvidence }> = [];
  const seenIds = new Set<string>();

  // 1. Canonical problems
  const asksAboutBst = /\bbinary search tree\b|\bbst\b/i.test(question);
  for (const prob of ALL_PROBLEMS) {
    const normTitle = normalize(prob.title);
    if (normTitle.length < 4) continue;
    if (normTitle === 'binary search' && asksAboutBst) continue;
    const normSlug = prob.id.replace(/-/g, ' ');
    const allTitleWords = normTitle.split(' ').filter((w) => w.length >= 2);
    let score = 0;
    if (normQ.includes(normTitle) || normQ.includes(normSlug)) {
      score = 130 + normTitle.length;
    } else if (allTitleWords.length >= 2 && allTitleWords.every((w) => normQWords.has(w))) {
      score = 120 + normTitle.length;
    } else {
      const titleWords = normTitle.split(' ').filter((w) => w.length >= 4 && !GENERIC_WORDS.has(w));
      const hits = titleWords.filter((w) => normQ.includes(w)).length;
      if (titleWords.length >= 2 && hits >= 2) {
        score = hits * 28;
      }
    }
    if (score === 0) continue;

    const id = `dsa-problem-${prob.id}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const primaryPattern = PATTERN_BY_ID.get(prob.patternIds[0]);
    const topic = primaryPattern ? TOPIC_BY_ID.get(primaryPattern.topicId) : undefined;
    const passages: Array<{ label: string; text: string }> = [];
    if (resolvedDetail === 'hint') {
      if (primaryPattern) {
        passages.push({ label: 'Method / Pattern', text: `${primaryPattern.title}: ${primaryPattern.whatItIs}` });
      }
      passages.push({ label: 'Thinking Hint (No Spoiler)', text: prob.englishHint });
      if (primaryPattern?.edgeCases.length) {
        passages.push({ label: 'Edge Cases to Consider', text: primaryPattern.edgeCases.slice(0, 2).join('; ') });
      }
    } else if (resolvedDetail === 'trace') {
      if (primaryPattern) {
        passages.push({ label: 'Method / Pattern', text: `${primaryPattern.title}: ${primaryPattern.whatItIs}` });
        if (primaryPattern.visualDryRun) {
          passages.push({ label: 'Visual Dry Run', text: primaryPattern.visualDryRun });
        }
      }
      passages.push({ label: 'Thinking Hint (No Spoiler)', text: prob.englishHint });
      if (primaryPattern?.edgeCases.length) {
        passages.push({ label: 'Edge Cases', text: primaryPattern.edgeCases.join('; ') });
      }
      if (primaryPattern?.commonMistakes.length) {
        passages.push({ label: 'Common Mistakes', text: primaryPattern.commonMistakes.join('; ') });
      }
    } else {
      passages.push({ label: 'Thinking Hint (No Spoiler)', text: prob.englishHint });
      if (primaryPattern) {
        passages.push(
          { label: 'Core Pattern', text: `${primaryPattern.title}: ${primaryPattern.whatItIs}` },
          { label: 'Approach & Complexity', text: `${primaryPattern.optimizedApproach} Time: ${primaryPattern.timeComplexity}, Space: ${primaryPattern.spaceComplexity}.` },
          { label: 'Edge Cases', text: primaryPattern.edgeCases.join('; ') || 'Check empty or single-element boundaries.' }
        );
      }
    }

    scored.push({
      score,
      evidence: {
        id,
        title: `${prob.title} (${prob.difficulty})`,
        handbook: topic ? `DSA V2 · ${topic.title}` : 'DSA V2 Curriculum',
        href: topic ? `/readiness/dsa?tab=curriculum&topic=${topic.id}` : '/readiness/dsa?tab=curriculum',
        passages,
      },
    });
  }

  // 2. Patterns
  for (const pat of ALL_PATTERNS) {
    if (pat.topicId === 'binary-search' && asksAboutBst) continue;
    const normPat = normalize(pat.title);
    const allWords = normPat.split(' ').filter((w) => w.length >= 3);
    const specificWords = allWords.filter((w) => w.length >= 4 && !GENERIC_WORDS.has(w));
    const subtopicText = normalize([pat.whatItIs, pat.whyItExists, ...pat.whenToUse].join(' '));

    let score = 0;
    if (normQ.includes(normPat)) {
      score = 115 + normPat.length;
    } else if (specificWords.length > 0) {
      const hits = specificWords.filter((w) => normQ.includes(w)).length;
      if (hits >= Math.min(2, specificWords.length) || (specificWords.length === 1 && hits === 1 && specificWords[0].length >= 5)) {
        score = hits * 32;
      }
    }
    // Boost if query mentions a distinctive named algorithm in this pattern
    for (const term of DISTINCTIVE_ALGO_TERMS) {
      if (normQ.includes(term) && normPat.includes(term)) {
        score = Math.max(score, 105 + term.length);
      }
    }
    if (score > 0 && subtopicText.includes('knapsack') && normQ.includes('knapsack')) score += 25;

    if (score === 0) continue;
    const id = `dsa-pattern-${pat.id}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    const topic = TOPIC_BY_ID.get(pat.topicId);

    const passages: Array<{ label: string; text: string }> =
      resolvedDetail === 'hint'
        ? [
            { label: 'Pattern Intuition', text: pat.whatItIs },
            { label: 'When to Use', text: pat.whenToUse.join('; ') },
          ]
        : resolvedDetail === 'trace'
          ? [
              { label: 'Method / Pattern', text: `${pat.title}: ${pat.whatItIs}` },
              ...(pat.visualDryRun ? [{ label: 'Visual Dry Run', text: pat.visualDryRun }] : []),
              ...(pat.edgeCases.length ? [{ label: 'Edge Cases', text: pat.edgeCases.join('; ') }] : []),
              ...(pat.commonMistakes.length ? [{ label: 'Common Mistakes', text: pat.commonMistakes.join('; ') }] : []),
            ]
          : [
              { label: 'What It Is', text: pat.whatItIs },
              { label: 'Why It Exists', text: pat.whyItExists },
              { label: 'Dry Run & Complexity', text: `${pat.visualDryRun} Time: ${pat.timeComplexity}, Space: ${pat.spaceComplexity}.` },
              { label: 'Common Mistakes', text: pat.commonMistakes.join('; ') || 'Watch boundary conditions.' },
            ];

    scored.push({
      score,
      evidence: {
        id,
        title: pat.title,
        handbook: topic ? `DSA V2 · ${topic.title}` : 'DSA V2 Pattern',
        href: `/readiness/dsa?tab=curriculum&topic=${pat.topicId}`,
        passages,
      },
    });
  }

  // 3. Topics
  for (const topic of ALL_TOPICS) {
    const normTopic = normalize(topic.title);
    if (normTopic === 'binary search' && asksAboutBst) continue;
    if (normQ.includes(normTopic)) {
      scored.push({
        score: 70 + normTopic.length,
        evidence: {
          id: `dsa-topic-${topic.id}`,
          title: topic.title,
          handbook: 'DSA V2 Curriculum',
          href: `/readiness/dsa?tab=curriculum&topic=${topic.id}`,
          passages: [
            { label: 'Overview', text: `${topic.explanation.whatItIs} ${topic.explanation.whyWeUseIt}` },
            { label: 'Complexity', text: `Time: ${topic.explanation.timeComplexitySummary} | Space: ${topic.explanation.spaceComplexitySummary}` },
          ],
        },
      });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.evidence);
}
