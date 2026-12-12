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

/**
 * Finds grounded DSA V2 problems, patterns, and topics matching a user question
 * so DevTrack Copilot can explain problems with non-spoiler English hints,
 * intuition, complexity, and edge cases even without external web search.
 */
export function findDsaCurriculumEvidence(question: string, hintOnly: boolean): EducationEvidence[] {
  const normQ = normalize(question);
  if (!normQ) return [];

  const results: EducationEvidence[] = [];
  const seenIds = new Set<string>();

  // 1. Direct canonical problem match (e.g. from "Explain in Chat" or problem name)
  for (const prob of ALL_PROBLEMS) {
    const normTitle = normalize(prob.title);
    if (normTitle.length < 4) continue;
    if (normQ.includes(normTitle) || normQ.includes(prob.id.replace(/-/g, ' '))) {
      const primaryPattern = PATTERN_BY_ID.get(prob.patternIds[0]);
      const topic = primaryPattern ? TOPIC_BY_ID.get(primaryPattern.topicId) : undefined;
      const id = `dsa-problem-${prob.id}`;
      if (seenIds.has(id)) continue;
      seenIds.add(id);

      const passages: Array<{ label: string; text: string }> = [
        { label: 'Thinking Hint (No Spoiler)', text: prob.englishHint },
      ];
      if (!hintOnly && primaryPattern) {
        passages.push(
          { label: 'Core Pattern', text: `${primaryPattern.title}: ${primaryPattern.whatItIs}` },
          { label: 'Approach & Complexity', text: `${primaryPattern.optimizedApproach} Time: ${primaryPattern.timeComplexity}, Space: ${primaryPattern.spaceComplexity}.` },
          { label: 'Edge Cases', text: primaryPattern.edgeCases.join('; ') || 'Check empty or single-element boundaries.' }
        );
      }

      results.push({
        id,
        title: `${prob.title} (${prob.difficulty})`,
        handbook: topic ? `DSA V2 · ${topic.title}` : 'DSA V2 Curriculum',
        href: topic ? `/readiness/dsa?tab=curriculum&topic=${topic.id}` : '/readiness/dsa?tab=curriculum',
        passages,
      });
      if (results.length >= 2) break;
    }
  }

  // 2. Pattern match (e.g. "Monotonic Stack", "Kadane", "Sliding Window", "LCA")
  for (const pat of ALL_PATTERNS) {
    if (results.length >= 3) break;
    const normPat = normalize(pat.title);
    const words = normPat.split(' ').filter((w) => w.length >= 4);
    const matched =
      normQ.includes(normPat) ||
      (words.length > 0 && words.filter((w) => normQ.includes(w)).length >= Math.min(2, words.length));

    if (matched) {
      const id = `dsa-pattern-${pat.id}`;
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      const topic = TOPIC_BY_ID.get(pat.topicId);

      const passages: Array<{ label: string; text: string }> = hintOnly
        ? [
            { label: 'Pattern Intuition', text: pat.whatItIs },
            { label: 'When to Use', text: pat.whenToUse.join('; ') },
          ]
        : [
            { label: 'What It Is', text: pat.whatItIs },
            { label: 'Why It Exists', text: pat.whyItExists },
            { label: 'Dry Run & Complexity', text: `${pat.visualDryRun} Time: ${pat.timeComplexity}, Space: ${pat.spaceComplexity}.` },
            { label: 'Common Mistakes', text: pat.commonMistakes.join('; ') || 'Watch boundary conditions.' },
          ];

      results.push({
        id,
        title: pat.title,
        handbook: topic ? `DSA V2 · ${topic.title}` : 'DSA V2 Pattern',
        href: `/readiness/dsa?tab=curriculum&topic=${pat.topicId}`,
        passages,
      });
    }
  }

  // 3. Topic match (e.g. "Trees", "Graphs", "Dynamic Programming")
  if (results.length === 0) {
    for (const topic of ALL_TOPICS) {
      const normTopic = normalize(topic.title);
      if (normQ.includes(normTopic)) {
        results.push({
          id: `dsa-topic-${topic.id}`,
          title: topic.title,
          handbook: 'DSA V2 Curriculum',
          href: `/readiness/dsa?tab=curriculum&topic=${topic.id}`,
          passages: [
            { label: 'Overview', text: `${topic.explanation.whatItIs} ${topic.explanation.whyWeUseIt}` },
            { label: 'Complexity', text: `Time: ${topic.explanation.timeComplexitySummary} | Space: ${topic.explanation.spaceComplexitySummary}` },
          ],
        });
        break;
      }
    }
  }

  return results.slice(0, 3);
}
