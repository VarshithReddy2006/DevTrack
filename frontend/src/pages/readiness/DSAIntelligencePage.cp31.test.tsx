import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { cp31Api } from '../../features/readiness/dsa/cp31Api';
import { dsaCurriculumApi } from '../../features/readiness/dsa/dsaCurriculumApi';
import { fetchDsaIntelligence, syncDsaIntelligence } from '../../features/readiness/services/dsaIntelligenceService';
import DSAIntelligencePage from './DSAIntelligencePage';

vi.mock('../../store/userStore', () => ({ useUserStore: () => ({ user: { id: 'test-user' } }) }));
vi.mock('../../features/readiness/services/dsaIntelligenceService', () => ({
  fetchDsaIntelligence: vi.fn(),
  syncDsaIntelligence: vi.fn(),
}));
vi.mock('../../services/readinessService', () => ({
  readinessService: {
    getRevisionNotesCatalog: vi.fn().mockResolvedValue([]),
    fetchRevisionNotePdf: vi.fn(),
  },
}));
vi.mock('../../features/readiness/dsa/dsaCurriculumApi', () => ({
  dsaCurriculumApi: {
    getOverview: vi.fn(),
    getTopicDetail: vi.fn(),
    getPatternDetail: vi.fn(),
    updateProblemProgress: vi.fn(),
    startAssessment: vi.fn(),
    submitAssessment: vi.fn(),
  },
}));
vi.mock('../../features/readiness/dsa/cp31Api', () => ({
  cp31Api: {
    getSheet: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it('switches cleanly between the Striver Pattern Mastery Roadmap and the CP-31 Practice Sheet', async () => {
  vi.mocked(fetchDsaIntelligence).mockResolvedValue({
    readinessScore: 55,
    consistencyScore: 50,
    hardProgressScore: 30,
    readinessImpact: 11,
    difficultyDistribution: { easy: 10, medium: 5, hard: 2, total: 17 },
    strongTopics: [],
    weakTopics: [],
    nextTopics: [],
    confidenceScore: 70,
    verificationCoverage: 100,
    status: 'stable',
    lastUpdated: '2026-12-10T10:00:00Z',
  });
  vi.mocked(syncDsaIntelligence).mockResolvedValue({
    readinessScore: 55,
    consistencyScore: 50,
    hardProgressScore: 30,
    readinessImpact: 11,
    difficultyDistribution: { easy: 10, medium: 5, hard: 2, total: 17 },
    strongTopics: [],
    weakTopics: [],
    nextTopics: [],
    confidenceScore: 70,
    verificationCoverage: 100,
    status: 'stable',
    lastUpdated: '2026-12-10T10:00:00Z',
  });
  vi.mocked(dsaCurriculumApi.getOverview).mockResolvedValue({
    curriculumVersion: '2.0.0',
    stages: [],
    summary: {
      overallReadiness: 0,
      coreReadiness: 0,
      advancedReadiness: 0,
      topicsCompleted: 0,
      totalTopics: 1,
      patternsMastered: 0,
      totalPatterns: 1,
      essentialProblemsCompleted: 0,
      totalEssentialProblems: 1,
      canonicalProblemsSolved: 0,
      totalCanonicalProblems: 1,
      assessmentAccuracy: null,
      insufficientAssessmentData: true,
    },
    topics: [],
    weakestPatterns: [],
    recommendations: [],
  });
  vi.mocked(cp31Api.getSheet).mockResolvedValue({
    catalogMode: 'sample',
    catalogVersion: '2026-preview-1',
    attribution: {
      creator: 'Priyansh Agarwal',
      organization: 'TLE Eliminators',
      officialSheetUrl: 'https://www.tle-eliminators.com/cp-sheet',
      announcementUrl: 'https://codeforces.com/blog/entry/139079',
    },
    tlePrimeAffiliate: null,
    syncState: {
      status: 'unlinked',
      progressAvailable: false,
      handle: null,
      lastSyncedAt: null,
      syncError: null,
      indexedSolvedCount: 0,
      reportedSolvedCount: null,
    },
    totalSolved: null,
    totalProblems: 372,
    groups: [
      {
        rating: 800,
        solvedCount: null,
        totalCount: 31,
        problems: Array.from({ length: 31 }, (_, i) => ({
          order: i + 1,
          contestId: 1900 + i,
          index: 'A',
          problemKey: `codeforces:${1900 + i}-a`,
          title: `Sample ${i + 1}`,
          url: `https://codeforces.com/problemset/problem/${1900 + i}/A`,
          solved: false,
        })),
      },
    ],
  });

  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/readiness/dsa?tab=cp31']}>
        <DSAIntelligencePage />
      </MemoryRouter>
    </QueryClientProvider>
  );

  expect(await screen.findByText(/Official Affiliate · CP-31 by TLE Eliminators/i)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Pattern Mastery Roadmap' })).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Pattern Mastery Roadmap' }));
  expect(await screen.findByPlaceholderText(/Search data structures or patterns/i)).toBeVisible();
});
