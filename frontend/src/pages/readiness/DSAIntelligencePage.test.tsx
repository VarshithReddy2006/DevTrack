import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { fetchDsaIntelligence, syncDsaIntelligence, type DsaIntelligenceResponse } from '../../features/readiness/services/dsaIntelligenceService';
import DSAIntelligencePage from './DSAIntelligencePage';

vi.mock('../../store/userStore', () => ({ useUserStore: () => ({ user: { id: 'test-user' } }) }));
vi.mock('../../features/readiness/services/dsaIntelligenceService', () => ({
  fetchDsaIntelligence: vi.fn(),
  syncDsaIntelligence: vi.fn(),
}));
vi.mock('../../services/readinessService', () => ({
  readinessService: {
    getRevisionNotesCatalog: vi.fn().mockResolvedValue([]),
    fetchRevisionNotePdf: vi.fn().mockResolvedValue({
      blob: new Blob(['%PDF-1.4\n'], { type: 'application/pdf' }),
      filename: 'DevTrack-DSA-Revision-Notes.pdf',
    }),
  },
}));

const fetchData = vi.mocked(fetchDsaIntelligence);
const syncData = vi.mocked(syncDsaIntelligence);
const snapshot: DsaIntelligenceResponse = {
  readinessScore: 67,
  consistencyScore: 48,
  hardProgressScore: 40,
  readinessImpact: 13,
  difficultyDistribution: { easy: 174, medium: 262, hard: 32, unknown: 195, total: 663 },
  identifiedSolved: 130,
  strongTopics: [{ topic: 'dp', solved: 60, mastery: 100 }],
  weakTopics: [{ topic: 'heaps', solved: 1, mastery: 4, difficulty: { easy: 1, medium: 0, hard: 0 } }],
  nextTopics: ['heaps'],
  confidenceScore: 65,
  verificationCoverage: 100,
  status: 'stable',
  lastUpdated: '2026-12-10T14:00:00Z',
};

afterEach(() => {
  cleanup();
  localStorage.clear();
  fetchData.mockReset();
  syncData.mockReset();
});

function renderPage(route = '/readiness/dsa') {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}><DSAIntelligencePage /></MemoryRouter>
    </QueryClientProvider>
  );
}

it('shows the combined count and reported difficulty without repeating profile cards', async () => {
  fetchData.mockResolvedValueOnce(snapshot);
  renderPage();

  expect(await screen.findByText('663')).toBeInTheDocument();
  for (const [label, count] of [['Easy:', '174'], ['Medium:', '262'], ['Hard:', '32'], ['Unclassified:', '195']]) {
    expect(screen.getByText(label).closest('div')).toHaveTextContent(count);
  }
  expect(screen.getByText(/130 of 663 solves/)).toBeInTheDocument();
  expect(screen.queryByText('Connected Platforms')).toBeNull();
});

it('lets users inspect recorded topic evidence', async () => {
  fetchData.mockResolvedValueOnce(snapshot);
  renderPage('/readiness/dsa?tab=topics');

  const search = await screen.findByRole('searchbox', { name: 'Search topics' });
  fireEvent.change(search, { target: { value: 'heap' } });
  expect(screen.queryByText('Dynamic Programming')).toBeNull();
  expect(screen.getByText('Heaps & Priority Queues')).toBeVisible();
  expect(screen.getByText('Easy 1 · Medium 0 · Hard 0')).toBeVisible();
});

it('restores a swapped assignment and advances when sync confirms the solve', async () => {
  fetchData.mockResolvedValue(snapshot);
  const firstView = renderPage('/readiness/dsa?tab=practice');
  expect(await screen.findByRole('heading', { name: 'Top K Frequent Elements' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Swap' }));
  expect(screen.getByRole('link', { name: 'Solve problem' })).toHaveAttribute(
    'href', 'https://leetcode.com/problems/find-median-from-data-stream/'
  );
  expect(screen.getByRole('link', { name: /25m Focus Sprint/i })).toHaveAttribute(
    'href', '/focus?mission=Find%20Median%20from%20Data%20Stream&duration=25&mode=dsa'
  );
  firstView.unmount();

  renderPage('/readiness/dsa?tab=practice');
  expect(await screen.findByRole('heading', { name: 'Find Median from Data Stream' })).toBeVisible();
  syncData.mockResolvedValueOnce({ ...snapshot, solvedProblemKeys: ['leetcode:find-median-from-data-stream'] });
  fireEvent.click(screen.getByRole('button', { name: 'Sync Now' }));
  expect(await screen.findByRole('heading', { name: 'Last Stone Weight' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Mark already solved' }));
  expect(screen.queryByRole('heading', { name: 'Last Stone Weight' })).toBeNull();
});

it('keeps the last snapshot visible during refresh and reports a partial failure', async () => {
  fetchData.mockResolvedValueOnce(snapshot);
  let finish!: (data: DsaIntelligenceResponse) => void;
  syncData.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  renderPage();
  expect(await screen.findByText('663')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Sync Now' }));
  expect(await screen.findByRole('button', { name: 'Syncing…' })).toBeDisabled();
  expect(screen.getByText('663')).toBeVisible();
  finish({ ...snapshot, failedSources: 1 });
  expect(await screen.findByRole('alert')).toHaveTextContent('Some DSA data could not be refreshed');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Sync Now' })).toBeEnabled());
});
