import axiosClient from '../../../utils/axiosClient';
import type {
  DsaAssessmentSessionStart,
  DsaAssessmentSubmitResponse,
  DsaCurriculumOverviewResponse,
  DsaPatternDetailResponse,
  DsaTopicDetailResponse,
} from './types';

export const dsaCurriculumApi = {
  async getOverview(): Promise<DsaCurriculumOverviewResponse> {
    const res = await axiosClient.get<{ success: boolean; data: DsaCurriculumOverviewResponse }>(
      '/readiness/dsa/curriculum'
    );
    return res.data.data;
  },

  async getTopicDetail(topicId: string): Promise<DsaTopicDetailResponse> {
    const res = await axiosClient.get<{ success: boolean; data: DsaTopicDetailResponse }>(
      `/readiness/dsa/topics/${encodeURIComponent(topicId)}`
    );
    return res.data.data;
  },

  async getPatternDetail(patternId: string): Promise<DsaPatternDetailResponse> {
    const res = await axiosClient.get<{ success: boolean; data: DsaPatternDetailResponse }>(
      `/readiness/dsa/patterns/${encodeURIComponent(patternId)}`
    );
    return res.data.data;
  },

  async updateProblemProgress(
    canonicalProblemId: string,
    payload: {
      status: 'not_started' | 'attempted' | 'solved' | 'revisit';
      usedHint?: boolean;
      solvedIndependently?: boolean;
      source?: 'manual' | 'assessment';
    }
  ): Promise<void> {
    await axiosClient.put(
      `/readiness/dsa/problems/${encodeURIComponent(canonicalProblemId)}/progress`,
      payload
    );
  },

  async startAssessment(payload: {
    mode: 'pattern' | 'topic' | 'mixed';
    targetId: string;
  }): Promise<DsaAssessmentSessionStart> {
    const res = await axiosClient.post<{ success: boolean; data: DsaAssessmentSessionStart }>(
      '/readiness/dsa/assessments',
      payload
    );
    return res.data.data;
  },

  async submitAssessment(
    sessionId: string,
    answers: Array<{
      canonicalProblemId: string;
      selectedPatternId: string;
      solvedOnPlatform?: boolean;
      usedHint?: boolean;
    }>
  ): Promise<DsaAssessmentSubmitResponse> {
    const res = await axiosClient.post<{ success: boolean; data: DsaAssessmentSubmitResponse }>(
      `/readiness/dsa/assessments/${encodeURIComponent(sessionId)}/submit`,
      { answers }
    );
    return res.data.data;
  },
};
