export type DsaStageId = 'foundations' | 'core' | 'mastery' | 'advanced';

export type PatternMasteryState =
  | 'Not Started'
  | 'Learning'
  | 'Practicing'
  | 'Developing'
  | 'Proficient'
  | 'Mastered'
  | 'Needs Revision';

export interface DsaStageMeta {
  id: DsaStageId;
  order: number;
  title: string;
  subtitle: string;
  isAdvanced: boolean;
}

export interface DsaCurriculumSummary {
  overallReadiness: number;
  coreReadiness: number;
  advancedReadiness: number;
  topicsCompleted: number;
  totalTopics: number;
  patternsMastered: number;
  totalPatterns: number;
  essentialProblemsCompleted: number;
  totalEssentialProblems: number;
  canonicalProblemsSolved: number;
  totalCanonicalProblems: number;
  assessmentAccuracy: number | null;
  insufficientAssessmentData: boolean;
}

export interface DsaTopicSummaryCard {
  id: string;
  number: number;
  stageId: DsaStageId;
  title: string;
  shortDescription: string;
  explanation: {
    whatItIs: string;
    whyWeUseIt: string;
    whyWeNeedIt: string;
    timeComplexitySummary: string;
    spaceComplexitySummary: string;
  };
  striverPlaylistUrl: string;
  availablePatterns: number;
  patternsMastered: number;
  problemsCompleted: number;
  totalProblems: number;
  readinessPercentage: number;
  masteryStatus: string;
  recommendedNextPattern: { id: string; title: string } | null;
}

export interface DsaRecommendationItem {
  type: 'weak_pattern' | 'unexplored_pattern' | 'needs_revision' | 'missing_prerequisite';
  patternId: string;
  patternTitle: string;
  topicId: string;
  topicTitle: string;
  reason: string;
  priority: number;
}

export interface DsaCurriculumOverviewResponse {
  curriculumVersion: string;
  stages: DsaStageMeta[];
  summary: DsaCurriculumSummary;
  topics: DsaTopicSummaryCard[];
  weakestPatterns: Array<{
    patternId: string;
    title: string;
    topicId: string;
    masteryState: PatternMasteryState;
    masteryScore: number;
  }>;
  recommendations: DsaRecommendationItem[];
}

export interface CanonicalProblemWithProgress {
  id: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  leetcodeUrl: string;
  englishHint: string;
  isEssential: boolean;
  level: 1 | 2 | 3 | 4 | 5;
  patternIds: string[];
  userStatus: 'not_started' | 'attempted' | 'solved' | 'revisit';
  source: string | null;
  hintUsedCount: number;
  solvedIndependently: boolean;
}

export interface PatternMasteryStats {
  patternId: string;
  topicId: string;
  stageId: DsaStageId;
  masteryState: PatternMasteryState;
  masteryScore: number;
  problemsSolved: number;
  problemsTotal: number;
  independentSolveRate: number;
  assessmentAccuracy: number | null;
  retentionScore: number;
  hintDependency: number;
  lastPracticedAt: string | null;
}

export interface DsaPatternDetail {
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
  templates: {
    python: string;
    java: string;
    cpp: string;
    javascript: string;
  };
  timeComplexity: string;
  spaceComplexity: string;
  edgeCases: string[];
  commonMistakes: string[];
  relatedPatterns: string[];
  striverVideoUrl: string;
  problemIds: string[];
  mastery: PatternMasteryStats | null;
  problems: CanonicalProblemWithProgress[];
}

export interface DsaAssessmentQuestion {
  canonicalProblemId: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  leetcodeUrl: string;
}

export interface DsaAssessmentSessionStart {
  sessionId: string;
  mode: 'pattern' | 'topic' | 'mixed';
  targetId: string;
  status: 'in_progress' | 'completed' | 'abandoned';
  candidatePatterns: Array<{ id: string; title: string }>;
  questions: DsaAssessmentQuestion[];
}

export interface DsaAssessmentSubmitResponse {
  sessionId: string;
  status: string;
  score: number;
  total: number;
  accuracy: number;
  results: Array<{
    canonicalProblemId: string;
    title: string;
    expectedPatternId: string;
    expectedPatternTitle: string;
    selectedPatternId: string | null;
    usedHint: boolean;
    passed: boolean | null;
    englishHint: string;
  }>;
}

export interface DsaTopicDetailResponse {
  curriculumVersion: string;
  topic: {
    id: string;
    number: number;
    stageId: DsaStageId;
    title: string;
    shortDescription: string;
    explanation: {
      whatItIs: string;
      whyWeUseIt: string;
      whyWeNeedIt: string;
      timeComplexitySummary: string;
      spaceComplexitySummary: string;
    };
    striverPlaylistUrl: string;
  };
  subtopics: Array<{
    id: string;
    topicId: string;
    order: number;
    title: string;
    description: string;
    patterns: DsaPatternDetail[];
  }>;
}

export interface DsaPatternDetailResponse {
  curriculumVersion: string;
  topic: DsaTopicDetailResponse['topic'] | null;
  pattern: Omit<DsaPatternDetail, 'mastery' | 'problems'>;
  mastery: PatternMasteryStats | null;
  problems: CanonicalProblemWithProgress[];
}

export interface DsaAssessmentQuestion {
  canonicalProblemId: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  leetcodeUrl: string;
}

export interface DsaAssessmentSessionStart {
  sessionId: string;
  mode: 'pattern' | 'topic' | 'mixed';
  targetId: string;
  status: 'in_progress' | 'completed' | 'abandoned';
  candidatePatterns: Array<{ id: string; title: string }>;
  questions: DsaAssessmentQuestion[];
}

export interface DsaAssessmentSubmitResponse {
  sessionId: string;
  status: string;
  score: number;
  total: number;
  accuracy: number;
  results: Array<{
    canonicalProblemId: string;
    title: string;
    expectedPatternId: string;
    expectedPatternTitle: string;
    selectedPatternId: string | null;
    usedHint: boolean;
    passed: boolean | null;
    englishHint: string;
  }>;
}
