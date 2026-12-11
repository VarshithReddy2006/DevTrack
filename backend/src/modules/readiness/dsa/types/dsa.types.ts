export type Platform = 'leetcode' | 'codeforces' | 'manual';

export type TrendStatus = 'improving' | 'stable' | 'declining';

export interface TopicBreakdown {
  arrays: number;
  hashing: number;
  strings: number;
  linkedList: number;
  stack: number;
  queue: number;
  trees: number;
  graphs: number;
  heaps: number;
  recursion: number;
  backtracking: number;
  dp: number;
  greedy: number;
  binarySearch: number;
}

export type TopicTier = 'Novice' | 'Proficient' | 'Advanced' | 'Mastery';

export interface TopicDifficultyBreakdown {
  easy: number;
  medium: number;
  hard: number;
}

export type TopicDifficultyBreakdownMap = Partial<Record<keyof TopicBreakdown, TopicDifficultyBreakdown>>;

export interface DifficultyDistribution {
  easy: number;
  medium: number;
  hard: number;
  total: number;
  unknown?: number;
}

export interface TopicAnalysis {
  topic: string;
  solved: number;
  mastery: number; // 0-100
  tier: TopicTier;
  difficulty: TopicDifficultyBreakdown;
  isEstimatedDifficulty?: boolean;
}

export interface DSAIntelligenceInput {
  userId: string;
  platform?: Platform;
}

export interface PlatformBreakdownItem {
  platform: string;
  solved: number;
}

export interface CodeforcesRatingBands {
  '800-1100': number;
  '1200-1400': number;
  '1500-1700': number;
  '1800+': number;
  unrated: number;
}

export interface DSAIntelligenceOutput {
  readinessScore: number;
  consistencyScore: number;
  hardProgressScore: number;
  readinessImpact: number;
  difficultyDistribution: DifficultyDistribution;
  strongTopics: TopicAnalysis[];
  weakTopics: TopicAnalysis[];
  nextTopics: string[];
  confidenceScore: number;
  verificationCoverage: number;
  status: TrendStatus;
  lastUpdated: Date | null;
  identifiedSolved?: number;
  solvedProblemKeys?: string[];
  topicExamples?: Record<string, Array<{ title: string; url: string }>>;
  pendingSources?: number;
  staleSources?: number;
  failedSources?: number;
  platformBreakdown?: PlatformBreakdownItem[];
  codeforcesRatingBands?: CodeforcesRatingBands;
}

export interface ReadinessScoreInput {
  totalSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  topicBreakdown: TopicBreakdown;
  consistencyScore: number;
}

export interface ConsistencyScoreInput {
  currentStreak: number;
  longestStreak: number;
  lastSolvedDate: Date | null;
  totalSolved: number;
  /** Accepted solves inside the recent observation window, when available. */
  recentSolved?: number;
  /** Length of the recent observation window in days. Defaults to 30. */
  recentWindowDays?: number;
  /** First recorded solve, used as a cadence fallback when no recent window is supplied. */
  firstSolvedDate?: Date | null;
}

export interface HardProgressInput {
  hardSolved: number;
  totalSolved: number;
  hardGrowthTrend: number; // -1 to 1
}

export interface ConfidenceScoreInput {
  lastSyncedAt: Date | null;
  isVerified: boolean;
  totalSolved: number;
  lastSolvedDate: Date | null;
  platform: Platform;
}

export interface TrendInput {
  recentActivity: number[];
  currentStreak: number;
  hardGrowthTrend: number;
}

export interface RecommendationInput {
  evidenceOnly?: boolean;
  targetRole?: string;
  topicBreakdown: TopicBreakdown;
  difficultyDistribution?: {
    easy: number;
    medium: number;
    hard: number;
  };
  topicDifficultyBreakdown?: TopicDifficultyBreakdownMap;
}
