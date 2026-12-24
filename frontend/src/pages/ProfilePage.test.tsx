import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProfilePage from './ProfilePage';
import { useProfileStore } from '../store/profileStore';
import { useUIStore } from '../store/uiStore';
import {
  connectPlatform,
  getAchievements,
  getPlatformStats,
  getProfile,
  syncAllPlatforms,
  updateProfile,
} from '../services/profileService';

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
  useClerk: () => ({ signOut: vi.fn().mockResolvedValue(undefined) }),
  useAuth: () => ({ isLoaded: true, isSignedIn: true }),
}));

vi.mock('../hooks/useDashboardData', () => ({
  useDashboardData: () => ({
    data: { streak: 12 },
    loading: false,
  }),
}));

vi.mock('../services/profileService', () => ({
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
  connectPlatform: vi.fn(),
  syncAllPlatforms: vi.fn(),
  getPlatformStats: vi.fn(),
  getAchievements: vi.fn(),
  getPublicProfile: vi.fn(),
}));

const mockProfile = {
  displayName: 'Varshith Reddy',
  email: 'varshith@devtrack.test',
  bio: 'Building backend and developer productivity tooling.',
  location: 'Hyderabad, India',
  role: 'Backend Engineer',
  targetCompanies: ['Google', 'Stripe'],
  techStack: ['TypeScript', 'Node.js'],
  leetcodeUsername: 'varshith_lc',
  codeforcesUsername: 'varshith_cf',
  codechefUsername: 'varshith_cc',
  socialLinks: {
    github: 'VarshithReddy2006',
    linkedin: 'https://linkedin.com/in/varshith',
    website: 'https://varshith.dev',
  },
};

const mockPlatformStatsPayload = {
  platforms: [
    {
      platformName: 'leetcode',
      username: 'varshith_lc',
      totalSolved: 400,
      easySolved: 150,
      mediumSolved: 200,
      hardSolved: 50,
      rating: 1840,
      rank: '12000',
      fetchedAt: '2026-12-01T10:00:00.000Z',
    },
    {
      platformName: 'codeforces',
      username: 'varshith_cf',
      totalSolved: 200,
      rating: 1550,
      rank: 'expert',
      fetchedAt: '2026-12-01T10:00:00.000Z',
    },
    {
      platformName: 'codechef',
      username: 'varshith_cc',
      totalSolved: 40,
      rating: 1690,
      rank: '3★',
      fetchedAt: '2026-12-01T10:00:00.000Z',
    },
    {
      platformName: 'github',
      username: 'VarshithReddy2006',
      totalSolved: 25,
      rating: null,
      rank: null,
      fetchedAt: '2026-12-01T10:00:00.000Z',
    },
  ],
  totals: { totalSolvedAllPlatforms: 665 },
};

const mockAchievementsPayload = {
  unlocked: [
    {
      id: 'streak_7',
      name: 'Week Warrior',
      description: 'Maintain a 7-day coding streak',
      category: 'consistency',
      icon: '🔥',
      rarity: 'rare',
      xpReward: 150,
      unlockedAt: '2026-12-01T10:00:00.000Z',
    },
  ],
  available: [
    {
      id: 'solved_1000',
      name: 'Grandmaster Solver',
      description: 'Solve 1000 algorithmic problems',
      category: 'dsa',
      icon: '👑',
      rarity: 'legendary',
      xpReward: 500,
    },
  ],
};

function deferred<T>() {
  let resolve!: (val: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe('ProfilePage owner workspace', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useProfileStore.setState(useProfileStore.getInitialState(), true);

    vi.mocked(getProfile).mockResolvedValue({ data: { data: mockProfile } } as any);
    vi.mocked(getPlatformStats).mockResolvedValue({
      data: { data: mockPlatformStatsPayload },
    } as any);
    vi.mocked(getAchievements).mockResolvedValue({
      data: { data: mockAchievementsPayload },
    } as any);
    vi.mocked(connectPlatform).mockResolvedValue(undefined as any);
    vi.mocked(syncAllPlatforms).mockResolvedValue({
      data: { data: { results: [{ platform: 'leetcode', success: true }] } },
    } as any);
    vi.mocked(updateProfile).mockResolvedValue({ data: { data: mockProfile } } as any);
  });

  afterEach(() => {
    cleanup();
  });

  it('hydrates live platform telemetry and real achievements on mount, calculates coding totalSolved without GitHub repos, and replaces fake Global Rank with Active Streak', async () => {
    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(getPlatformStats).toHaveBeenCalledTimes(1);
      expect(getAchievements).toHaveBeenCalledTimes(1);
    });

    // Coding solved total = 400 + 200 + 40 = 640 (excludes 25 GitHub repos)
    expect(await screen.findByText('640')).toBeInTheDocument();
    expect(screen.queryByText('665')).not.toBeInTheDocument();

    // Active Streak replaces fake Global Rank (#360)
    expect(screen.getByText('Active Streak')).toBeInTheDocument();
    expect(screen.getByText('12d')).toBeInTheDocument();
    expect(screen.queryByText('#360')).not.toBeInTheDocument();

    // Real achievements rendered + filter works
    expect(screen.getByText('Week Warrior')).toBeInTheDocument();
    expect(screen.getByText('Grandmaster Solver')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Unlocked/i }));
    expect(screen.getByText('Week Warrior')).toBeInTheDocument();
    expect(screen.queryByText('Grandmaster Solver')).not.toBeInTheDocument();
  });

  it('keeps existing platform metrics visible while re-syncing and refreshes stats & achievements afterward', async () => {
    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    );

    expect(await screen.findByText('640')).toBeInTheDocument();

    const syncDeferred = deferred<any>();
    vi.mocked(syncAllPlatforms).mockReturnValueOnce(syncDeferred.promise);
    vi.mocked(getPlatformStats).mockResolvedValueOnce({
      data: {
        data: {
          ...mockPlatformStatsPayload,
          platforms: mockPlatformStatsPayload.platforms.map((p) =>
            p.platformName === 'leetcode' ? { ...p, totalSolved: 410 } : p
          ),
        },
      },
    } as any);

    const syncButton = screen.getByRole('button', { name: /Sync Platforms/i });
    fireEvent.click(syncButton);

    // Existing telemetry remains visible during active sync
    expect(screen.getByText('400')).toBeInTheDocument();
    expect(screen.queryByText('No coding platforms connected yet')).not.toBeInTheDocument();

    await act(async () => {
      syncDeferred.resolve({
        data: { data: { results: [{ platform: 'leetcode', success: true }] } },
      });
    });

    await waitFor(() => {
      expect(getPlatformStats).toHaveBeenCalledTimes(2);
      expect(getAchievements).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText('410')).toBeInTheDocument();
  });

  it('switches cleanly across tabs, accepts plain GitHub usernames, and shows Save Changes bar only when dirty', async () => {
    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    );

    await screen.findByText('640');

    // No Sign Out button or sticky Save Changes bar in clean Overview tab
    expect(screen.queryByRole('button', { name: 'Sign Out' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save Changes' })).not.toBeInTheDocument();

    // Switch to Platforms & Links tab
    fireEvent.click(screen.getByRole('tab', { name: /Platforms & Links/i }));
    const githubInput = await screen.findByPlaceholderText(/VarshithReddy2006 or https:\/\/github\.com/i);
    expect(githubInput).toHaveAttribute('type', 'text');
    expect(githubInput).toHaveValue('VarshithReddy2006');

    // Edit GitHub handle with plain username -> dirty sticky save bar appears
    fireEvent.change(githubInput, { target: { value: 'octocat' } });
    expect(await screen.findByRole('button', { name: 'Save Changes' })).toBeInTheDocument();
    const discardBtn = screen.getByRole('button', { name: 'Discard' });

    // Discard restores clean state and hides sticky save bar
    fireEvent.click(discardBtn);
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Save Changes' })).not.toBeInTheDocument();
    });

    // Switch to Identity, Goals & Preferences tab -> non-floating Sign Out & Appearance cards present
    fireEvent.click(screen.getByRole('tab', { name: /Identity, Goals & Preferences/i }));
    expect(await screen.findByText('Personal Identity')).toBeInTheDocument();
    expect(screen.getByText('Appearance')).toBeInTheDocument();
    expect(screen.getByText('Account & Session')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign Out' })).toBeInTheDocument();

    // Appearance controls sync theme state cleanly with useUIStore
    fireEvent.click(screen.getByRole('button', { name: 'Dark' }));
    expect(useUIStore.getState().theme).toBe('dark');
    fireEvent.click(screen.getByRole('button', { name: 'Light' }));
    expect(useUIStore.getState().theme).toBe('light');
  });

  it('opens the requested tab directly when navigated with ?tab=identity or ?tab=platforms', async () => {
    render(
      <MemoryRouter initialEntries={['/profile?tab=identity']}>
        <ProfilePage />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('tab', { name: /Identity, Goals & Preferences/i })
    ).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Appearance')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign Out' })).toBeInTheDocument();
  });

  it('surfaces an error panel with retry instead of masking failed profile loads as empty defaults', async () => {
    vi.mocked(getProfile).mockRejectedValueOnce({ statusCode: 401, message: 'Unauthorized' });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <MemoryRouter initialEntries={['/profile']}>
        <ProfilePage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByText('Unauthorized')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument();
    expect(screen.queryByText('No coding platforms connected yet')).not.toBeInTheDocument();
  });
});
