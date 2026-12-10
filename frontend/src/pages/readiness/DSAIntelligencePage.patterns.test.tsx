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
  STRIVER_A2Z_SHEET_URL,
  STRIVER_SDE_SHEET_URL,
} from '../../features/readiness/dsaPatternCatalog';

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
  nextTopics: ['Trie', 'Dynamic Programming'],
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

    const viewBtn = await screen.findByRole('button', { name: /View DSA PDF/i });
    const downloadBtn = screen.getByRole('button', { name: /Download PDF/i });

    fireEvent.click(viewBtn);
    await waitFor(() => {
      expect(readinessService.fetchRevisionNotePdf).toHaveBeenCalledWith('dsa', 'inline');
    });

    fireEvent.click(downloadBtn);
    await waitFor(() => {
      expect(readinessService.fetchRevisionNotePdf).toHaveBeenCalledWith('dsa', 'attachment');
    });
  });

  it('opens DSA Pattern Flow automatically on ?topic=trie deep links and persists Striver sheet checkboxes', async () => {
    renderAtRoute('/readiness/dsa?topic=trie');

    const patternFlow = await screen.findByTestId('dsa-pattern-flow');
    expect(patternFlow).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: 'Prefix Trie & Bitwise 31-Bit XOR Maximization Trie' })
    ).toBeInTheDocument();

    // Verify official Striver A2Z & SDE Sheet URLs
    expect(screen.getByRole('link', { name: /Striver A2Z Sheet/i })).toHaveAttribute(
      'href',
      STRIVER_A2Z_SHEET_URL
    );
    expect(screen.getByRole('link', { name: /Striver SDE Sheet/i })).toHaveAttribute(
      'href',
      STRIVER_SDE_SHEET_URL
    );

    // Toggle a Striver problem checkbox and confirm localStorage persistence
    const checkbox = screen.getByRole('checkbox');
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();

    const stored = window.localStorage.getItem('devtrack:dsa-striver-progress-v1');
    expect(stored).toContain('striver-trie-max-xor');
  });

  it('jumps from Recommended Next Topics -> Review Pattern directly into that topic in DSA Pattern Flow', async () => {
    renderAtRoute('/readiness/dsa');

    const reviewButtons = await screen.findAllByRole('button', { name: /Review Pattern/i });
    expect(reviewButtons.length).toBeGreaterThanOrEqual(2);

    // Second recommended topic is Dynamic Programming -> Module 6 DP subtopic
    fireEvent.click(reviewButtons[1]!);

    expect(await screen.findByTestId('dsa-pattern-flow')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'DP: 0/1 & Unbounded Knapsack, Grids, LCS/Edit & LIS O(N log N)',
      })
    ).toBeInTheDocument();
  });
});
