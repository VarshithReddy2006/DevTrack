// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Cp31SheetSection } from './components/Cp31SheetSection';
import { cp31Api } from './cp31Api';
import type { Cp31Rating, Cp31SheetResponse } from './cp31Types';

vi.mock('./cp31Api', () => ({
  cp31Api: {
    getSheet: vi.fn(),
    syncProblem: vi.fn(),
  },
}));

const RATINGS: Cp31Rating[] = [
  800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900,
];

function buildMockSheet(overrides?: Partial<Cp31SheetResponse>): Cp31SheetResponse {
  const solvedIn800 = new Set([1, 3, 5, 6, 8, 10, 12, 15, 18, 21, 25, 31]);
  const groups = RATINGS.map((rating) => {
    const problems = Array.from({ length: 31 }, (_, idx) => {
      const order = idx + 1;
      const contestId = 1900 + (rating - 800) / 10 + order;
      const index = 'A';
      return {
        order,
        contestId,
        index,
        problemKey: `codeforces:${contestId}-a`,
        title: `Problem ${rating}-${order}`,
        url: `https://codeforces.com/problemset/problem/${contestId}/${index}`,
        solved: rating === 800 ? solvedIn800.has(order) : false,
      };
    });

    return {
      rating,
      solvedCount: rating === 800 ? solvedIn800.size : 0,
      totalCount: 31,
      problems,
    };
  });

  return {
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
      status: 'ready',
      progressAvailable: true,
      handle: 'tourist',
      lastSyncedAt: '2026-12-18T10:00:00.000Z',
      syncError: null,
      indexedSolvedCount: 12,
      reportedSolvedCount: 12,
    },
    totalSolved: 12,
    totalProblems: 372,
    groups,
    ...overrides,
  };
}

function renderSheet(props?: React.ComponentProps<typeof Cp31SheetSection>) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Cp31SheetSection {...props} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Cp31SheetSection', () => {
  it('syncs one problem and distinguishes a submission from an accepted solve', async () => {
    const submitted = buildMockSheet();
    submitted.groups[0].problems[1].submitted = true;
    const solved = structuredClone(submitted);
    solved.groups[0].problems[1].solved = true;
    solved.groups[0].solvedCount = 13;
    solved.totalSolved = 13;
    vi.mocked(cp31Api.getSheet)
      .mockResolvedValueOnce(buildMockSheet())
      .mockResolvedValueOnce(submitted)
      .mockResolvedValueOnce(solved);
    vi.mocked(cp31Api.syncProblem)
      .mockResolvedValueOnce({ submitted: true, solved: false, verdictStatus: 'attempted' })
      .mockResolvedValueOnce({ submitted: true, solved: true, verdictStatus: 'accepted' });

    renderSheet({ initialRating: 800 });
    const button = await screen.findByRole('button', { name: 'Sync Problem 800-2' });
    const row = within(button.closest('li')!);
    fireEvent.click(button);
    expect(await row.findByText('To do · Attempted')).toBeVisible();
    expect(cp31Api.syncProblem).toHaveBeenCalledWith('codeforces:1902-a');
    expect(screen.getByText('12 / 31 solved')).toBeVisible();

    fireEvent.click(button);
    expect(await row.findByText('Solved')).toBeVisible();
    expect(screen.getByText('13 / 31 solved')).toBeVisible();
  });

  it('reports pending verdicts, missing submissions, and errors per row without wiping sibling feedback', async () => {
    vi.mocked(cp31Api.getSheet).mockResolvedValue(buildMockSheet());
    vi.mocked(cp31Api.syncProblem)
      .mockResolvedValueOnce({ submitted: false, solved: false, verdictStatus: 'none' })
      .mockResolvedValueOnce({ submitted: true, solved: false, verdictStatus: 'pending' })
      .mockRejectedValueOnce(new Error('Provider unavailable'));
    renderSheet({ initialRating: 800 });

    const btn2 = await screen.findByRole('button', { name: 'Sync Problem 800-2' });
    const btn4 = await screen.findByRole('button', { name: 'Sync Problem 800-4' });
    fireEvent.click(btn2);
    expect(await screen.findByText('No submission found on Codeforces.')).toBeVisible();

    fireEvent.click(btn4);
    expect(await screen.findByText(/still testing on Codeforces/i)).toBeVisible();
    expect(screen.getByText('No submission found on Codeforces.')).toBeVisible();

    fireEvent.click(btn2);
    expect(await screen.findByText('Could not check Codeforces. Try again.')).toBeVisible();
  });

  it('uses accurate preview wording in sample mode, scrolls into view, and supports Resume practice', async () => {
    const scrollSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollSpy;
    vi.mocked(cp31Api.getSheet).mockResolvedValue(buildMockSheet());

    renderSheet();
    expect(await screen.findByText(/Preview Progress \(Sample Catalog\)/i)).toBeVisible();
    expect(screen.queryByText(/Overall CP-31 Progress/i)).toBeNull();
    expect(screen.getByText(/Auto-syncs every 24h/i)).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: /Resume practice \(800\)/i }));
    expect(await screen.findByText('Sample preview order · Tags hidden by default')).toBeVisible();
    expect(scrollSpy).toHaveBeenCalled();
  });

  it('renders all 12 rating groups, attribution, sample badge, and progress counts', async () => {
    vi.mocked(cp31Api.getSheet).mockResolvedValueOnce(
      buildMockSheet({
        tlePrimeAffiliate: {
          url: 'https://www.tle-eliminators.com/prime?ref=devtrack',
          disclosure: 'Affiliate link: DevTrack may earn a commission.',
        },
      })
    );

    renderSheet();

    expect(await screen.findByText('Preview · Sample Data')).toBeVisible();
    expect(screen.getByText(/original selection and order/i)).toBeVisible();
    expect(screen.getByText(/CP-31 by TLE Eliminators/i)).toBeVisible();
    for (const [name, path] of [
      ['Contest Tracker', 'contest-tracker'],
      ['CP Digest', 'cp-digest'],
      ['TLE Courses', 'courses'],
    ] as const) {
      const link = screen.getByRole('link', { name });
      expect(link).toHaveAttribute('href', `https://www.tle-eliminators.com/${path}/r/VARSHITH1807`);
      expect(link.getAttribute('rel')).toContain('sponsored');
    }
    expect(screen.getByText('Newbie')).toBeVisible();
    expect(screen.getByText('Expert')).toBeVisible();
    expect(screen.getByText('Priyansh Agarwal')).toBeVisible();
    expect(screen.getByText('TLE Eliminators')).toBeVisible();
    expect(screen.getByRole('link', { name: /Official CP-31 Sheet/i })).toHaveAttribute(
      'href',
      'https://www.tle-eliminators.com/cp-sheet/r/VARSHITH1807'
    );
    expect(screen.getByRole('link', { name: /Explore TLE Eliminators & TLE Prime/i })).toHaveAttribute(
      'href',
      'https://www.tle-eliminators.com/prime?ref=devtrack'
    );
    expect(screen.getByText(/DevTrack may earn a commission/i)).toBeVisible();

    for (const rating of RATINGS) {
      expect(screen.getByText(String(rating))).toBeVisible();
    }
    expect(screen.getByText('12 / 31 solved')).toBeVisible();
  });

  it('opens a rating group showing all 31 rows in official order and preserves order across All, Solved, and To do filters', async () => {
    vi.mocked(cp31Api.getSheet).mockResolvedValueOnce(buildMockSheet());
    renderSheet();

    const card800 = (await screen.findByText('12 / 31 solved')).closest('button')!;
    fireEvent.click(card800);

    const items = await screen.findAllByRole('listitem');
    expect(items).toHaveLength(31);
    expect(items[0]).toHaveTextContent('01');
    expect(items[0]).toHaveTextContent('Problem 800-1');
    expect(items[30]).toHaveTextContent('31');
    expect(items[30]).toHaveTextContent('Problem 800-31');

    // Direct Codeforces link on problem row
    const firstCfLink = screen.getAllByRole('link', { name: /Codeforces/i })[0];
    expect(firstCfLink).toHaveAttribute(
      'href',
      'https://codeforces.com/problemset/problem/1901/A'
    );

    // Filter Solved -> 12 items in exact official order (1, 3, 5, ..., 31)
    fireEvent.click(screen.getByRole('button', { name: 'Solved (12)' }));
    const solvedItems = screen.getAllByRole('listitem');
    expect(solvedItems).toHaveLength(12);
    expect(solvedItems[0]).toHaveTextContent('Problem 800-1');
    expect(solvedItems[1]).toHaveTextContent('Problem 800-3');
    expect(solvedItems[11]).toHaveTextContent('Problem 800-31');

    // Filter To do -> 19 items in exact official order (2, 4, 7, ..., 30)
    fireEvent.click(screen.getByRole('button', { name: 'To do (19)' }));
    const todoItems = screen.getAllByRole('listitem');
    expect(todoItems).toHaveLength(19);
    expect(todoItems[0]).toHaveTextContent('Problem 800-2');
    expect(todoItems[1]).toHaveTextContent('Problem 800-4');
    expect(todoItems[18]).toHaveTextContent('Problem 800-30');
  });

  it('shows unavailable progress state for unlinked Codeforces handle while keeping problems browsable', async () => {
    const base = buildMockSheet();
    vi.mocked(cp31Api.getSheet).mockResolvedValueOnce({
      ...base,
      totalSolved: null,
      groups: base.groups.map((g) => ({ ...g, solvedCount: null })),
      syncState: {
        status: 'unlinked',
        progressAvailable: false,
        handle: null,
        lastSyncedAt: null,
        syncError: null,
        indexedSolvedCount: 0,
        reportedSolvedCount: null,
      },
    });

    renderSheet();

    expect(
      await screen.findByText(/Progress unavailable — Codeforces handle not linked/i)
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Link Codeforces handle/i })).toHaveAttribute(
      'href',
      '/profile'
    );
    expect(screen.getAllByText('— / 31')).toHaveLength(12);
  });

  it('shows first sync pending, sync error, and incomplete submission history banners', async () => {
    const onSyncNow = vi.fn();
    const base = buildMockSheet();

    vi.mocked(cp31Api.getSheet).mockResolvedValueOnce({
      ...base,
      totalSolved: null,
      groups: base.groups.map((g) => ({ ...g, solvedCount: null })),
      syncState: {
        status: 'first_sync_pending',
        progressAvailable: false,
        handle: 'new_user',
        lastSyncedAt: null,
        syncError: null,
        indexedSolvedCount: 0,
        reportedSolvedCount: null,
      },
    });

    const first = renderSheet({ onSyncNow });
    expect(await screen.findByText(/awaiting first sync/i)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Sync Codeforces Now/i }));
    expect(onSyncNow).toHaveBeenCalledTimes(1);
    first.unmount();

    vi.mocked(cp31Api.getSheet).mockResolvedValueOnce({
      ...base,
      syncState: {
        status: 'incomplete_history',
        progressAvailable: true,
        handle: 'veteran_user',
        lastSyncedAt: '2026-12-18T10:00:00.000Z',
        syncError: null,
        indexedSolvedCount: 12,
        reportedSolvedCount: 120,
      },
    });

    renderSheet({ onSyncNow });
    expect(await screen.findByText(/Partial submission history indexed/i)).toBeVisible();
    expect(screen.getByText(/12 accepted problem records/i)).toBeVisible();
    expect(screen.getByRole('button', { name: /Sync Full History/i })).toBeVisible();
  });
});
