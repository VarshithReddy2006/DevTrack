import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import DSAIntelligencePage from './DSAIntelligencePage';
import {
  fetchDsaIntelligence,
  syncDsaIntelligence,
  type DsaIntelligenceResponse,
} from '../../features/readiness/services/dsaIntelligenceService';
import { readinessService } from '../../services/readinessService';
import {
  DSA_FALLBACK_REVISION_ENTRY,
} from '../../features/readiness/dsaPatternCatalog';
import { dsaCurriculumApi } from '../../features/readiness/dsa/dsaCurriculumApi';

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

vi.mock('../../store/userStore', () => ({
  useUserStore: () => ({ user: { id: 'test-user', email: 'student@devtrack.dev' } }),
}));

vi.mock('../../features/readiness/services/dsaIntelligenceService', () => ({
  fetchDsaIntelligence: vi.fn(),
  syncDsaIntelligence: vi.fn(),
}));

vi.mock('../../services/readinessService', () => ({
  readinessService: {
    getRevisionNotesCatalog: vi.fn(),
    fetchRevisionNotePdf: vi.fn(),
  },
}));

const sampleDsaState: DsaIntelligenceResponse = {
  readinessScore: 68,
  consistencyScore: 64,
  hardProgressScore: 42,
  readinessImpact: 14,
  difficultyDistribution: {
    easy: 120,
    medium: 90,
    hard: 22,
    total: 232,
  },
  strongTopics: [
    { topic: 'Arrays', solved: 65, mastery: 84, tier: 'Advanced' },
  ],
  weakTopics: [
    { topic: 'Trie', solved: 2, mastery: 18, tier: 'Novice' },
    { topic: 'Dynamic Programming', solved: 8, mastery: 26, tier: 'Novice' },
  ],
  nextTopics: ['dp'],
  confidenceScore: 82,
  verificationCoverage: 75,
  status: 'Active',
  lastUpdated: '2026-12-01T10:00:00.000Z',
};

const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

beforeAll(() => {
  URL.createObjectURL = vi.fn(() => 'blob:mock-dsa-pdf');
  URL.revokeObjectURL = vi.fn();
});

afterAll(() => {
  URL.createObjectURL = originalCreateObjectURL;
  URL.revokeObjectURL = originalRevokeObjectURL;
});

function renderAtRoute(route = '/readiness/dsa') {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path="/readiness/dsa" element={<DSAIntelligencePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('DSAIntelligencePage PDF integration, Pattern Flow & deep linking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    vi.mocked(fetchDsaIntelligence).mockResolvedValue(sampleDsaState);
    vi.mocked(syncDsaIntelligence).mockResolvedValue(sampleDsaState);
    vi.mocked(readinessService.getRevisionNotesCatalog).mockResolvedValue([
      DSA_FALLBACK_REVISION_ENTRY,
    ]);
    vi.mocked(readinessService.fetchRevisionNotePdf).mockResolvedValue({
      blob: new Blob(['%PDF-1.4\n'], { type: 'application/pdf' }),
      filename: 'DevTrack-DSA-Revision-Notes.pdf',
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('opens the email-stamped DSA handbook viewer on [View DSA PDF] and downloads on [Download PDF]', async () => {
    renderAtRoute('/readiness/dsa');

    const viewBtn = await screen.findByRole('button', { name: /DSA Handbook PDF/i });
    const downloadBtn = screen.getByRole('button', { name: /Download DSA PDF/i });

    fireEvent.click(viewBtn);
    await waitFor(() => {
      expect(readinessService.fetchRevisionNotePdf).toHaveBeenCalledWith('dsa', 'inline');
    });

    fireEvent.click(downloadBtn);
    await waitFor(() => {
      expect(readinessService.fetchRevisionNotePdf).toHaveBeenCalledWith('dsa', 'attachment');
    });
  });

  it('opens the Pattern Mastery Roadmap tab and removes legacy Pattern & Striver Flow', async () => {
    vi.mocked(dsaCurriculumApi.getOverview).mockResolvedValue({
      curriculumVersion: '2.0.0',
      stages: [
        { id: 'foundations', order: 1, title: 'Stage 1 — Foundations', subtitle: 'Core', isAdvanced: false },
      ],
      summary: {
        overallReadiness: 0,
        coreReadiness: 0,
        advancedReadiness: 0,
        topicsCompleted: 0,
        totalTopics: 24,
        patternsMastered: 0,
        totalPatterns: 50,
        essentialProblemsCompleted: 0,
        totalEssentialProblems: 110,
        canonicalProblemsSolved: 0,
        totalCanonicalProblems: 120,
        assessmentAccuracy: null,
        insufficientAssessmentData: true,
      },
      topics: [],
      weakestPatterns: [],
      recommendations: [],
    });

    renderAtRoute('/readiness/dsa?tab=curriculum');

    expect(screen.queryByRole('button', { name: /Pattern & Striver Flow/i })).toBeNull();
    expect(await screen.findByLabelText(/Hide completed topics/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Sort by progress/i)).toBeInTheDocument();
  });
});
