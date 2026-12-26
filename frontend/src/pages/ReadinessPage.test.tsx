import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ReadinessPage from './ReadinessPage';
import axiosClient from '../utils/axiosClient';
import { useReadinessData } from '../features/readiness/hooks/useReadinessData';

const matchMediaSetup = vi.hoisted(() => {
  const originalMatchMedia = window.matchMedia;
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({
    matches: false,
    media,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
    onchange: null,
  }));
  return { originalMatchMedia };
});

afterAll(() => {
  window.matchMedia = matchMediaSetup.originalMatchMedia;
});

vi.mock('@clerk/clerk-react', () => ({
  useAuth: () => ({ userId: 'user-1', isSignedIn: true, isLoaded: true }),
}));

vi.mock('../features/readiness/hooks/useReadinessData', () => ({
  useReadinessData: vi.fn(),
}));

vi.mock('../features/flags/hooks/useFeatureFlags', () => ({
  useFeatureFlags: () => ({ isEnabled: () => true }),
}));

vi.mock('../utils/axiosClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const mockRadar = {
  version: 'v1',
  generatedAt: '2026-12-01T10:00:00Z',
  coverage: 2,
  caveat: 'Practice evidence model only.',
  axes: [
    {
      key: 'structures',
      label: 'Data structures',
      score: 72,
      evidence: ['trie: 5/100', 'arrays: 88/100'],
      gap: 'Lowest observed topic: trie',
    },
    {
      key: 'algorithms',
      label: 'Algorithms',
      score: 48,
      evidence: ['queue: 25/100', 'dp: 75/100'],
      gap: 'Strengthen dynamic programming & queue mastery.',
    },
    {
      key: 'architecture',
      label: 'System architecture',
      score: null,
      evidence: [],
      gap: 'No system architecture evidence recorded yet.',
    },
    {
      key: 'coreCs',
      label: 'Core CS',
      score: null,
      evidence: [],
      gap: 'Complete OS, DBMS, and Networks tracks.',
    },
    {
      key: 'behavioral',
      label: 'Behavioral',
      score: null,
      evidence: [],
      gap: 'No mock interview sessions recorded yet.',
    },
  ],
  plan: [],
  signals: {
    contestRatings: [1810],
    contestPlatforms: [{ platform: 'leetcode', rating: 1810 }],
    retentionPercent: 82,
    reviews7d: 14,
    consistencyPercent: 60,
  },
};

const mockReadinessSnapshot = {
  dynamicState: {
    overallScore: 68,
    momentumTrend: 'improving',
    confidence: 64,
    progressionState: 'Structured Execution',
    roleAlignment: {
      role: 'Backend Engineer',
      matchScore: 74,
    },
  },
  nextBestActions: [
    {
      id: 'nba-1',
      title: 'Practice Weakest Topic: Trie',
      category: 'dsa',
      actionUrl: '/readiness/dsa?topic=trie',
      description: 'Close the lowest observed topic score first.',
    },
  ],
  adaptiveRoadmap: [
    { id: 'r1', title: 'Complete Graphs', status: 'completed' },
    { id: 'r2', title: 'Review System Design', status: 'pending' },
  ],
  rawMetrics: {
    core: { isDegraded: false },
    dsa: { totalSolved: 640, consistencyScore: 60 },
  },
};

describe('ReadinessPage interactive overview', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useReadinessData).mockReturnValue({
      data: mockReadinessSnapshot as any,
      loading: false,
      error: null,
      refetch: vi.fn(),
    } as any);
    vi.mocked(axiosClient.get).mockResolvedValue({
      data: { success: true, data: mockRadar },
    } as any);
  });

  afterEach(() => {
    cleanup();
  });

  function renderPage() {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    return render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <ReadinessPage />
        </MemoryRouter>
      </QueryClientProvider>
    );
  }

  it('toggles interactive Score Breakdown, shows primary Next Best Action CTA, and renders unique workspace cards with quick links', async () => {
    renderPage();

    // Wait for radar data hydration
    expect(await screen.findByText('Evidence and diagnosis (last seven days)')).toBeInTheDocument();

    // Interactive Score Breakdown starts collapsed and opens on click
    expect(screen.queryByTestId('score-breakdown-panel')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Score Breakdown' }));
    const breakdown = screen.getByTestId('score-breakdown-panel');
    expect(breakdown).toHaveTextContent('640 solved');
    expect(breakdown).toHaveTextContent('60% solve consistency');
    expect(breakdown).toHaveTextContent('Target: Backend Engineer');

    // Primary Next Best Action CTA points straight to recommendation route
    const nextActionLink = screen.getByRole('link', { name: /Practice Weakest Topic: Trie/i });
    expect(nextActionLink).toHaveAttribute('href', '/readiness/dsa?topic=trie');

    // Radar topic chips link cleanly & CS / System Design actions exist
    expect(screen.getByRole('link', { name: 'trie: 5/100' })).toHaveAttribute(
      'href',
      '/readiness/dsa?topic=trie'
    );
    expect(screen.getByRole('link', { name: 'queue: 25/100' })).toHaveAttribute(
      'href',
      '/readiness/dsa?topic=queue'
    );
    expect(screen.getByRole('link', { name: /Start System Design/i })).toHaveAttribute(
      'href',
      '/readiness/concepts/system-design'
    );

    // Unique workspace cards & quick links
    expect(screen.getAllByText('640 solved').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('link', { name: 'DSA Roadmap' })).toHaveAttribute(
      'href',
      '/readiness/dsa?tab=curriculum'
    );
    expect(screen.getByText('5 Tracks · 6 PDFs')).toBeInTheDocument();
    expect(screen.getByText('2 nodes')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Roadmap' })).toHaveAttribute(
      'href',
      '/readiness/roadmap'
    );

    // Score Ring also toggles breakdown panel closed
    fireEvent.click(screen.getByRole('button', { name: 'Toggle readiness score breakdown' }));
    expect(screen.queryByTestId('score-breakdown-panel')).not.toBeInTheDocument();

    // AI Guidance moved to top-level Pluto page
    expect(screen.queryByText('AI Guidance')).not.toBeInTheDocument();

    // System Design & CS Core Concepts subject quick jump pills
    expect(screen.getByRole('link', { name: 'OOPs & LLD' })).toHaveAttribute(
      'href',
      '/readiness/concepts/oops-lld'
    );
    expect(screen.getByRole('link', { name: 'Revision PDFs' })).toHaveAttribute(
      'href',
      '/readiness/concepts/revision-notes'
    );

    // Special CP-31 × TLE Eliminators affiliate partner card
    const partnerRegion = screen.getByRole('region', {
      name: 'CP-31 practice track',
    });
    expect(partnerRegion).toHaveTextContent(/Curated by Priyansh Agarwal and TLE Eliminators/i);
    expect(
      screen.getByRole('link', { name: /Open CP-31 Experience/i })
    ).toHaveAttribute('href', '/readiness/dsa?tab=cp31');
  });
});
