// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ReadinessPage from './ReadinessPage';

vi.hoisted(() => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (media: string) => ({
      matches: false,
      media,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => true,
    }),
  });
});

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
}));

vi.mock('@clerk/clerk-react', () => ({
  useAuth: () => ({ userId: 'user-1', isLoaded: true, isSignedIn: true }),
}));

vi.mock('../utils/axiosClient', () => ({
  default: {
    get: mocks.get,
    post: vi.fn(),
  },
}));

vi.mock('../features/flags/hooks/useFeatureFlags', () => ({
  useFeatureFlags: () => ({ isEnabled: () => true }),
}));

vi.mock('../features/readiness/hooks/useReadinessData', () => ({
  useReadinessData: () => ({
    loading: false,
    error: null,
    refetch: vi.fn(),
    data: {
      overallReadiness: 72,
      dynamicState: {
        progressionState: 'Solid Foundation',
        confidence: 82,
        momentumTrend: 'improving',
        roleAlignment: { role: 'Backend Developer', matchScore: 74, weakAreas: ['Caching'] },
      },
      adaptiveRoadmap: [
        { id: 'n1', label: 'Redis', completed: true },
        { id: 'n2', label: 'Kafka', completed: false },
      ],
      nextBestActions: [{ category: 'dsa', title: 'Solve Heaps', actionUrl: '/readiness/dsa' }],
      intelligenceFeed: [
        {
          id: 'f1',
          type: 'achievement',
          message: '5-day streak',
          timestamp: new Date().toISOString(),
        },
      ],
      rawMetrics: {
        dsa: { totalSolved: 120, consistencyScore: 70 },
        projects: { complexityMetrics: { architectureSophistication: 65 } },
      },
    },
  }),
}));

vi.mock('../features/readiness/components/PlacementRadarPanel', () => ({
  PlacementRadarPanel: () => (
    <section data-testid="placement-radar">Placement practice radar</section>
  ),
}));

const LocationProbe = () => {
  const loc = useLocation();
  return <div data-testid="current-location">{`${loc.pathname}${loc.search}`}</div>;
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ReadinessPage', () => {
  it('renders interactive hero, 2x2 unique workspaces, and direct sub-link navigation without double-triggering card clicks', async () => {
    mocks.get.mockResolvedValue({
      data: {
        success: true,
        data: {
          version: 'v1',
          generatedAt: '2026-11-29T00:00:00Z',
          coverage: 2,
          caveat: 'Practice only',
          axes: [
            {
              key: 'structures',
              label: 'Data structures',
              score: 60,
              evidence: ['trie: 5/100', 'arrays: 85/100'],
              gap: 'Lowest observed topic: trie',
            },
          ],
          plan: [],
          signals: {
            contestRatings: [],
            retentionPercent: null,
            reviews7d: 0,
            consistencyPercent: 70,
          },
        },
      },
    });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/readiness']}>
          <LocationProbe />
          <ReadinessPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByTestId('placement-radar')).toBeInTheDocument();

    // Interactive Hero: score breakdown toggle + Next Best Action CTA
    expect(screen.queryByTestId('score-breakdown-panel')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Score Breakdown' }));
    expect(screen.getByTestId('score-breakdown-panel')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Solve Heaps' })).toHaveAttribute(
      'href',
      '/readiness/dsa'
    );

    // 4-card 2x2 workspace grid without Evolution Intelligence
    expect(screen.getByText('DSA Intelligence')).toBeInTheDocument();
    expect(screen.getByText('Roadmap Intelligence')).toBeInTheDocument();
    expect(screen.getByText('AI Guidance')).toBeInTheDocument();
    expect(screen.getByText('System Design & CS Core Concepts')).toBeInTheDocument();

    const workspacesGrid = screen.getByTestId('intelligence-workspaces-grid');
    expect(workspacesGrid).toHaveClass('grid-cols-1', 'md:grid-cols-2');
    expect(workspacesGrid.children).toHaveLength(4);

    // Removed Evolution Intelligence, split cards, and bottom PDF wall
    expect(screen.queryByText('Evolution Intelligence')).toBeNull();
    expect(screen.queryByText('System Design Concepts')).toBeNull();
    expect(screen.queryByText('CS Concepts')).toBeNull();
    expect(screen.queryByLabelText('Subject Revision Notes & PDFs')).toBeNull();
    expect(screen.queryByText('Evidence Ledger')).toBeNull();

    // Clicking quickLink navigates straight to sub-route instead of parent card route
    const sdSubLink = screen.getByRole('link', { name: 'System Design' });
    fireEvent.click(sdSubLink);
    expect(screen.getByTestId('current-location')).toHaveTextContent(
      '/readiness/concepts/system-design'
    );

    // Starter prompt pill links directly to /readiness/copilot?prompt=...
    const promptLink = screen.getByRole('link', { name: 'Diagnose my score' });
    expect(promptLink).toHaveAttribute(
      'href',
      '/readiness/copilot?prompt=Diagnose%20my%20score'
    );
  });
});
