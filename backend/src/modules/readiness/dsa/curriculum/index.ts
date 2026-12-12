import { CANONICAL_PROBLEMS } from './problemsCatalog.js';
import { STAGE3_AND_4_PROBLEMS } from './problemsCatalogStage3And4.js';
import { STAGE1_PATTERNS, STAGE1_TOPICS } from './stage1Foundations.js';
import { STAGE2_PATTERNS, STAGE2_TOPICS } from './stage2CoreStructures.js';
import { STAGE3_PATTERNS, STAGE3_TOPICS } from './stage3InterviewMastery.js';
import { STAGE4_PATTERNS, STAGE4_TOPICS } from './stage4AdvancedDsa.js';
import {
  CURRICULUM_VERSION,
  DSA_STAGES,
  type CanonicalProblem,
  type DsaPattern,
  type DsaTopic,
} from './types.js';

export * from './types.js';

export const ALL_TOPICS: DsaTopic[] = [
  ...STAGE1_TOPICS,
  ...STAGE2_TOPICS,
  ...STAGE3_TOPICS,
  ...STAGE4_TOPICS,
];

export const ALL_PATTERNS: DsaPattern[] = [
  ...STAGE1_PATTERNS,
  ...STAGE2_PATTERNS,
  ...STAGE3_PATTERNS,
  ...STAGE4_PATTERNS,
];

export const ALL_PROBLEMS: CanonicalProblem[] = [
  ...CANONICAL_PROBLEMS,
  ...STAGE3_AND_4_PROBLEMS,
];

export const TOPIC_BY_ID = new Map<string, DsaTopic>(
  ALL_TOPICS.map((topic) => [topic.id, topic])
);

export const PATTERN_BY_ID = new Map<string, DsaPattern>(
  ALL_PATTERNS.map((pattern) => [pattern.id, pattern])
);

export const PROBLEM_BY_ID = new Map<string, CanonicalProblem>(
  ALL_PROBLEMS.map((problem) => [problem.id, problem])
);

export const PATTERNS_BY_TOPIC = new Map<string, DsaPattern[]>();
for (const pattern of ALL_PATTERNS) {
  const existing = PATTERNS_BY_TOPIC.get(pattern.topicId) ?? [];
  existing.push(pattern);
  PATTERNS_BY_TOPIC.set(pattern.topicId, existing);
}

export const PROBLEMS_BY_PATTERN = new Map<string, CanonicalProblem[]>();
for (const problem of ALL_PROBLEMS) {
  for (const patternId of problem.patternIds) {
    const existing = PROBLEMS_BY_PATTERN.get(patternId) ?? [];
    existing.push(problem);
    PROBLEMS_BY_PATTERN.set(patternId, existing);
  }
}

export { CURRICULUM_VERSION, DSA_STAGES };
