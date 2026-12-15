import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UpcomingContestsPanel } from './UpcomingContestsPanel';
import {
  getUpcomingContests,
  updateContestRegistration,
} from '../../services/contestsService';

vi.mock('../../services/contestsService', () => ({
  getUpcomingContests: vi.fn(),
  updateContestRegistration: vi.fn(),
}));

const futureIso = (hoursFromNow: number) =>
  new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();

function renderPanel() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <UpcomingContestsPanel />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('UpcomingContestsPanel', () => {
  it('displays exact contest links, Yes / Not registered badges, and toggles registration', async () => {
    vi.mocked(getUpcomingContests).mockResolvedValue([
      {
        platform: 'leetcode',
        externalId: 'weekly-contest-430',
        contestName: 'LeetCode Weekly Contest 430',
        startTime: futureIso(10),
        endTime: futureIso(11.5),
        durationSeconds: 5400,
        url: 'https://leetcode.com/contest/weekly-contest-430',
        phase: 'BEFORE',
        kind: 'scheduled',
        registered: true,
      },
      {
        platform: 'codeforces',
        externalId: '2055',
        contestName: 'Codeforces Round 999',
        startTime: futureIso(30),
        endTime: futureIso(32),
        durationSeconds: 7200,
        url: 'https://codeforces.com/contest/2055',
        phase: 'BEFORE',
        kind: 'scheduled',
        registered: false,
      },
    ]);
    vi.mocked(updateContestRegistration).mockResolvedValue({
      platform: 'codeforces',
      externalId: '2055',
      registered: true,
    });

    renderPanel();

    expect(await screen.findByText('LeetCode Weekly Contest 430')).toBeInTheDocument();
    expect(screen.getByText('Codeforces Round 999')).toBeInTheDocument();

    const links = screen.getAllByRole('link', { name: /Open Contest/i });
    expect(links[0]).toHaveAttribute('href', 'https://leetcode.com/contest/weekly-contest-430');
    expect(links[1]).toHaveAttribute('href', 'https://codeforces.com/contest/2055');

    expect(screen.getByText('Registered: Yes')).toBeInTheDocument();
    const notRegBtn = screen.getByRole('button', {
      name: /Registration status for Codeforces Round 999: Not registered/i,
    });
    expect(notRegBtn).toHaveTextContent('Not registered');

    fireEvent.click(notRegBtn);
    await waitFor(() =>
      expect(updateContestRegistration).toHaveBeenCalledWith('codeforces', '2055', true)
    );
  });

  it('switches pre-contest reminder timing between 2h and 1h before start', async () => {
    vi.mocked(getUpcomingContests).mockResolvedValue([]);
    renderPanel();

    const twoHrBtn = await screen.findByRole('button', { name: '2h before' });
    const oneHrBtn = screen.getByRole('button', { name: '1h before' });
    expect(twoHrBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(oneHrBtn);
    expect(oneHrBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/1 hour before start/i)).toBeInTheDocument();
  });
});
