import axiosClient from '../../../utils/axiosClient';

export type TopicTier = 'Novice' | 'Proficient' | 'Advanced' | 'Mastery';

export interface TopicDifficultyBreakdown {
  easy: number;
  medium: number;
  hard: number;
}

export interface DsaTopicAnalysisItem {
  topic: string;
  solved: number;
  mastery: number;
  tier?: TopicTier;
  difficulty?: TopicDifficultyBreakdown;
  isEstimatedDifficulty?: boolean;
}

export interface DsaIntelligenceResponse {
  readinessScore: number;
  consistencyScore: number;
  hardProgressScore: number;
  readinessImpact: number;
  difficultyDistribution: {
    easy: number;
    medium: number;
    hard: number;
    total: number;
    unknown?: number;
  };
  strongTopics: DsaTopicAnalysisItem[];
  weakTopics: DsaTopicAnalysisItem[];
  nextTopics: string[];
  confidenceScore: number;
  verificationCoverage: number;
  status: string;
  lastUpdated: string | null;
  identifiedSolved?: number;
  solvedProblemKeys?: string[];
  topicExamples?: Record<string, Array<{ title: string; url: string }>>;
  pendingSources?: number;
  staleSources?: number;
  failedSources?: number;
  platformBreakdown?: Array<{ platform: string; solved: number }>;
  codeforcesRatingBands?: {
    '800-1100': number;
    '1200-1400': number;
    '1500-1700': number;
    '1800+': number;
    unrated: number;
  };
}

export const fetchDsaIntelligence = async (): Promise<DsaIntelligenceResponse> => {
  const response = await axiosClient.get<{ success: boolean; data: DsaIntelligenceResponse }>('/readiness/dsa');
  return response.data.data;
};

export const syncDsaIntelligence = async (): Promise<DsaIntelligenceResponse> => {
  const response = await axiosClient.post<{ success: boolean; data: DsaIntelligenceResponse }>('/readiness/dsa/sync');
  return response.data.data;
};

