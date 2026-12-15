export type DsaStageId = 'foundations' | 'core' | 'mastery' | 'advanced';

export interface DsaStageMeta {
  id: DsaStageId;
  order: number;
  title: string;
  subtitle: string;
  isAdvanced: boolean;
}

export interface CanonicalProblem {
  id: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  leetcodeUrl: string;
  englishHint: string;
  isEssential: boolean;
  level: 1 | 2 | 3 | 4 | 5;
  patternIds: string[];
  aliases?: string[];
}

export interface PatternTemplates {
  python: string;
  java: string;
  cpp: string;
  javascript: string;
}

export interface DsaPattern {
  id: string;
  topicId: string;
  subtopicId: string;
  stageId: DsaStageId;
  order: number;
  title: string;
  whatItIs: string;
  whyItExists: string;
  prerequisites: string[];
  whenToUse: string[];
  whenNotToUse: string[];
  signals: string[];
  visualDryRun: string;
  bruteForce: string;
  optimizedApproach: string;
  templates: PatternTemplates;
  timeComplexity: string;
  spaceComplexity: string;
  edgeCases: string[];
  commonMistakes: string[];
  relatedPatterns: string[];
  striverVideoUrl: string;
  problemIds: string[];
}

export interface DsaSubtopic {
  id: string;
  topicId: string;
  order: number;
  title: string;
  description: string;
  patternIds: string[];
}

export interface DsaTopicExplanation {
  whatItIs: string;
  whyWeUseIt: string;
  whyWeNeedIt: string;
  timeComplexitySummary: string;
  spaceComplexitySummary: string;
}

export interface DsaTopic {
  id: string;
  number: number;
  stageId: DsaStageId;
  title: string;
  shortDescription: string;
  explanation: DsaTopicExplanation;
  striverPlaylistUrl: string;
  subtopics: DsaSubtopic[];
}

export const CURRICULUM_VERSION = '2.0.0';

export const DSA_STAGES: DsaStageMeta[] = [
  {
    id: 'foundations',
    order: 1,
    title: 'Stage 1 — Foundations',
    subtitle: 'Build core algorithmic intuition across Arrays, Strings, Hashing, Sorting, Binary Search & Bit Math.',
    isAdvanced: false,
  },
  {
    id: 'core',
    order: 2,
    title: 'Stage 2 — Core Data Structures & Problem Solving',
    subtitle: 'Master Linked Lists, Stacks, Queues, Heaps, Recursion/Backtracking & Greedy proofs.',
    isAdvanced: false,
  },
  {
    id: 'mastery',
    order: 3,
    title: 'Stage 3 — Interview & Algorithmic Mastery',
    subtitle: 'Deep mastery of Trees, Graphs & Dynamic Programming patterns tested in top engineering interviews.',
    isAdvanced: false,
  },
  {
    id: 'advanced',
    order: 4,
    title: 'Stage 4 — Advanced DSA',
    subtitle: 'Specialized structures & competitive-grade techniques recommended after core mastery.',
    isAdvanced: true,
  },
];
