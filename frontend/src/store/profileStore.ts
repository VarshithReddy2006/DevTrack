import { create } from 'zustand';
import type {
  ProfileData,
  LeetCodeStats,
  CodeforcesStats,
  CodeChefStats,
  GithubStats,
  PlatformState,
} from '../types/profile.types';
import { DEFAULT_PROFILE, EMPTY_PLATFORM_STATE } from '../types/profile.types';
import {
  connectPlatform,
  syncAllPlatforms as syncAllPlatformsApi,
  getProfile as getProfileApi,
  getPlatformStats as getPlatformStatsApi,
  getAchievements as getAchievementsApi,
  updateProfile as updateProfileApi,
  type ProfileAchievementItem,
} from '../services/profileService';
import type { ApiPlatformStats, ApiUserProfile, ApiProfileUpdatePayload } from '../types/api.types';
import { type GithubDashboardStats } from '../services/dashboardService';
import { useUserStore } from './userStore';

// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------

/**
 * Extracts a GitHub handle from either a plain username ("VarshithReddy2006"),
 * an @-prefixed handle, or a full profile URL ("https://github.com/VarshithReddy2006").
 */
export function extractGithubHandle(value: string): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return '';
  const withoutProtocol = trimmed.replace(/^https?:\/\/(www\.)?github\.com\//i, '').replace(/^github\.com\//i, '');
  const handle = withoutProtocol.split('/')[0] || '';
  return handle.replace(/^@+/, '').trim();
}

// ---------------------------------------------------------------------------
// STORE INTERFACE
// ---------------------------------------------------------------------------

type SyncState = 'idle' | 'syncing' | 'success' | 'error';

export interface ProfileAchievementsState {
  unlocked: ProfileAchievementItem[];
  available: ProfileAchievementItem[];
}

interface ProfileStore {
  // Profile data
  profile: ProfileData;

  // Platform stats
  leetcode: PlatformState<LeetCodeStats>;
  codeforces: PlatformState<CodeforcesStats>;
  codechef: PlatformState<CodeChefStats>;
  github: PlatformState<GithubStats>;
  statsLoading: boolean;

  // Achievements
  achievements: ProfileAchievementsState;
  achievementsLoading: boolean;

  // Sync lifecycle
  syncState: SyncState;
  syncMessage: string | null;
  lastSyncedAt: string | null;
  syncingPlatform: string | null;
  syncProgressPercent: number;
  syncTimeRemaining: number | null;

  // Dirty tracking
  isDirty: boolean;
  isSaving: boolean;
  saveError: string | null;
  loadError: string | null;
  isLoading: boolean;

  // Actions: Profile editing
  fetchProfile: () => Promise<void>;
  saveProfile: () => Promise<void>;
  updateField: <K extends keyof ProfileData>(field: K, value: ProfileData[K]) => void;
  addTechStack: (tag: string) => void;
  removeTechStack: (tag: string) => void;

  // Actions: Live telemetry & achievements hydration
  fetchPlatformStats: () => Promise<void>;
  fetchAchievements: () => Promise<void>;

  // Actions: Sync (triggers backend sync, refreshes stats/achievements + invalidates dashboard)
  fetchAllPlatforms: () => Promise<{ success: boolean; results?: any[] | null; message: string }>;
  clearSyncMessage: () => void;

  // Actions: Populate stats from dashboard data (called by ProfilePage)
  populateFromDashboard: (platforms: ApiPlatformStats[], githubStats?: GithubDashboardStats | null) => void;
}

// ---------------------------------------------------------------------------
// MAPPING HELPERS: API -> Frontend
// ---------------------------------------------------------------------------

function mapApiToProfileData(api: ApiUserProfile): ProfileData {
  return {
    fullName: api.displayName,
    email: api.email,
    avatarUrl: api.avatarUrl || '',
    role: api.roleTitle || 'Full Stack Developer',
    bio: api.bio || '',
    location: api.location || '',
    targetRole: api.targetRole || '',
    targetCompanies: (api.targetCompanies || []).join(', '),
    techStack: api.techStack || [],
    githubUrl: api.socialLinks?.github || '',
    linkedinUrl: api.socialLinks?.linkedin || '',
    portfolioUrl: api.socialLinks?.portfolio || '',
    leetcodeUsername: api.socialLinks?.leetcode || '',
    codeforcesUsername: api.socialLinks?.codeforces || '',
    codechefUsername: api.socialLinks?.codechef || '',
  };
}

function mapProfileDataToApi(data: ProfileData): ApiProfileUpdatePayload {
  return {
    displayName: data.fullName,
    bio: data.bio,
    avatarUrl: (data.avatarUrl || '').trim() || null,
    roleTitle: data.role,
    location: data.location,
    techStack: data.techStack,
    targetRole: data.targetRole,
    targetCompanies: data.targetCompanies.split(',').map((s) => s.trim()).filter(Boolean),
    socialLinks: {
      github: data.githubUrl.trim() || null,
      linkedin: data.linkedinUrl.trim() || null,
      portfolio: data.portfolioUrl.trim() || null,
      leetcode: data.leetcodeUsername.trim() || null,
      codeforces: data.codeforcesUsername.trim() || null,
      codechef: data.codechefUsername.trim() || null,
      twitter: null,
    },
  };
}

function mergePlatformsIntoStates(
  platforms: ApiPlatformStats[],
  prevState: Pick<ProfileStore, 'leetcode' | 'codeforces' | 'codechef' | 'github'>,
  githubStats?: GithubDashboardStats | null
) {
  const now = Date.now();
  const nextLc: PlatformState<LeetCodeStats> = { ...prevState.leetcode, loading: false };
  const nextCf: PlatformState<CodeforcesStats> = { ...prevState.codeforces, loading: false };
  const nextCc: PlatformState<CodeChefStats> = { ...prevState.codechef, loading: false };
  const nextGh: PlatformState<GithubStats> = { ...prevState.github, loading: false };

  let latestFetchedAt: string | null = null;

  for (const p of platforms) {
    const name = p.platformName.toLowerCase();
    const fetchedIso = (p as { fetchedAt?: string; lastSyncedAt?: string }).fetchedAt || p.lastSyncedAt;
    if (fetchedIso && (!latestFetchedAt || fetchedIso > latestFetchedAt)) {
      latestFetchedAt = fetchedIso;
    }

    if (name === 'leetcode') {
      const mapped = mapToLeetCodeStats(p);
      const prev = prevState.leetcode.data;
      nextLc.data = prev
        ? {
            ...prev,
            ...mapped,
            contestGlobalRanking: mapped.contestGlobalRanking || prev.contestGlobalRanking,
            contestTopPercentage: mapped.contestTopPercentage || prev.contestTopPercentage,
          }
        : mapped;
      nextLc.lastFetchedAt = now;
      nextLc.error = null;
    } else if (name === 'codeforces') {
      const mapped = mapToCodeforcesStats(p);
      nextCf.data = prevState.codeforces.data ? { ...prevState.codeforces.data, ...mapped } : mapped;
      nextCf.lastFetchedAt = now;
      nextCf.error = null;
    } else if (name === 'codechef') {
      const mapped = mapToCodeChefStats(p);
      const prev = prevState.codechef.data;
      nextCc.data = prev
        ? {
            ...prev,
            ...mapped,
            highestRating: mapped.highestRating || prev.highestRating,
            stars: mapped.stars !== '0★' ? mapped.stars : prev.stars,
            globalRank: mapped.globalRank || prev.globalRank,
            countryRank: mapped.countryRank || prev.countryRank,
            totalProblemsSolved: mapped.totalProblemsSolved || prev.totalProblemsSolved,
          }
        : mapped;
      nextCc.lastFetchedAt = now;
      nextCc.error = null;
    } else if (name === 'github') {
      const prev = prevState.github.data;
      const mapped = githubStats
        ? {
            username: p.username,
            publicRepos: githubStats.repos,
            followers: githubStats.followers,
            following: githubStats.following,
            totalStars: githubStats.totalStars,
            topLanguages: githubStats.topLanguages,
            createdAt: githubStats.lastSyncedAt,
            updatedAt: githubStats.lastSyncedAt,
          }
        : mapToGithubStats(p);

      nextGh.data = prev
        ? {
            ...prev,
            username: mapped.username || prev.username,
            publicRepos: mapped.publicRepos || prev.publicRepos,
            followers: mapped.followers || prev.followers,
            following: mapped.following || prev.following,
            totalStars: mapped.totalStars || prev.totalStars,
            topLanguages: mapped.topLanguages.length > 0 ? mapped.topLanguages : prev.topLanguages,
            createdAt: mapped.createdAt || prev.createdAt,
            updatedAt: mapped.updatedAt || prev.updatedAt,
          }
        : mapped;
      nextGh.lastFetchedAt = now;
      nextGh.error = null;
    }
  }

  return { nextLc, nextCf, nextCc, nextGh, latestFetchedAt };
}

// ---------------------------------------------------------------------------
// STORE
// ---------------------------------------------------------------------------

export const useProfileStore = create<ProfileStore>((set, get) => ({
  profile: { ...DEFAULT_PROFILE },

  leetcode: EMPTY_PLATFORM_STATE<LeetCodeStats>(),
  codeforces: EMPTY_PLATFORM_STATE<CodeforcesStats>(),
  codechef: EMPTY_PLATFORM_STATE<CodeChefStats>(),
  github: EMPTY_PLATFORM_STATE<GithubStats>(),
  statsLoading: false,

  achievements: { unlocked: [], available: [] },
  achievementsLoading: false,

  syncState: 'idle',
  syncMessage: null,
  lastSyncedAt: null,
  syncingPlatform: null,
  syncProgressPercent: 0,
  syncTimeRemaining: null,

  isDirty: false,
  isSaving: false,
  saveError: null,
  loadError: null,
  isLoading: false,

  // ─── Fetch profile from API ──────────────────────────────────────────
  fetchProfile: async () => {
    const startedWith = get().profile;
    set({ isLoading: true, loadError: null });
    try {
      const response = await getProfileApi();
      const apiProfile = response.data.data as ApiUserProfile;
      const mapped = mapApiToProfileData(apiProfile);
      // A delayed load must not discard edits made after it started.
      set((state) =>
        state.profile === startedWith
          ? {
              profile: mapped,
              isDirty: false,
              saveError: null,
              loadError: null,
              isLoading: false,
            }
          : { loadError: null, isLoading: false }
      );
      useUserStore.getState().updateUser({
        avatarUrl: mapped.avatarUrl || null,
        displayName: mapped.fullName || undefined,
      });
    } catch (error) {
      console.error('Failed to fetch profile:', error);
      const message =
        error && typeof error === 'object' && 'message' in error && typeof (error as { message?: unknown }).message === 'string'
          ? (error as { message: string }).message
          : 'Failed to load profile';
      set({ isLoading: false, loadError: message });
    }
  },

  // ─── Fetch live platform stats directly from GET /profile/platforms/stats
  fetchPlatformStats: async () => {
    if (typeof getPlatformStatsApi !== 'function') return;
    set({ statsLoading: true });
    try {
      const response = await getPlatformStatsApi();
      const payload = response?.data?.data;
      const platforms = Array.isArray(payload?.platforms) ? payload.platforms : [];
      set((state) => {
        const { nextLc, nextCf, nextCc, nextGh, latestFetchedAt } = mergePlatformsIntoStates(
          platforms,
          state
        );
        return {
          leetcode: nextLc,
          codeforces: nextCf,
          codechef: nextCc,
          github: nextGh,
          lastSyncedAt: latestFetchedAt ?? state.lastSyncedAt,
          statsLoading: false,
        };
      });
    } catch (error) {
      console.error('Failed to fetch platform stats:', error);
      set({ statsLoading: false });
    }
  },

  // ─── Fetch live achievements directly from GET /profile/achievements ───
  fetchAchievements: async () => {
    if (typeof getAchievementsApi !== 'function') return;
    set({ achievementsLoading: true });
    try {
      const response = await getAchievementsApi();
      const payload = response?.data?.data;
      const unlocked = Array.isArray(payload?.unlocked) ? payload.unlocked : [];
      const available = Array.isArray(payload?.available) ? payload.available : [];
      set({
        achievements: { unlocked, available },
        achievementsLoading: false,
      });
    } catch (error) {
      console.error('Failed to fetch achievements:', error);
      set({ achievementsLoading: false });
    }
  },

  // ─── Save profile to API ────────────────────────────────────────────
  saveProfile: async () => {
    if (get().isSaving) return;
    const { profile } = get();
    set({ isSaving: true, saveError: null });
    try {
      const payload = mapProfileDataToApi(profile);
      const response = await updateProfileApi(payload);
      const savedProfile = response?.data?.data
        ? mapApiToProfileData(response.data.data as ApiUserProfile)
        : profile;
      set((state) => ({
        profile: state.profile === profile ? savedProfile : state.profile,
        isDirty: state.profile === profile ? false : state.isDirty,
        isSaving: false,
        saveError: null,
      }));
      useUserStore.getState().updateUser({
        avatarUrl: (savedProfile.avatarUrl || '').trim() || null,
        displayName: savedProfile.fullName || undefined,
      });
      // A saved or cleared handle changes which platforms are connected.
      const { useDashboardStore } = await import('./dashboardStore');
      useDashboardStore.getState().invalidate();
    } catch (error) {
      console.error('Failed to save profile:', error);
      set({
        isSaving: false,
        saveError: 'Could not save profile. Your changes are still unsaved. Please check the fields and try again.',
      });
    }
  },

  // ─── Update single field ────────────────────────────────────────────
  updateField: (field, value) => {
    set((state) => ({
      profile: { ...state.profile, [field]: value },
      isDirty: true,
    }));
    if (field === 'avatarUrl') {
      useUserStore.getState().updateUser({
        avatarUrl: typeof value === 'string' && value.trim() ? value.trim() : null,
      });
    } else if (field === 'fullName' && typeof value === 'string' && value.trim()) {
      useUserStore.getState().updateUser({ displayName: value.trim() });
    }
  },

  // ─── Tech stack tags ────────────────────────────────────────────────
  addTechStack: (tag) => {
    const trimmed = tag.trim();
    if (!trimmed) return;
    set((state) => {
      if (state.profile.techStack.includes(trimmed)) return state;
      return {
        profile: {
          ...state.profile,
          techStack: [...state.profile.techStack, trimmed],
        },
        isDirty: true,
      };
    });
  },

  removeTechStack: (tag) => {
    set((state) => ({
      profile: {
        ...state.profile,
        techStack: state.profile.techStack.filter((t) => t !== tag),
      },
      isDirty: true,
    }));
  },

  // ─── Clear sync feedback message ────────────────────────────────────
  clearSyncMessage: () => set({ syncMessage: null }),

  // ─── Populate platform stats from dashboard data (non-destructive) ──
  populateFromDashboard: (platforms: ApiPlatformStats[], githubStats?: GithubDashboardStats | null) => {
    set((state) => {
      const { nextLc, nextCf, nextCc, nextGh, latestFetchedAt } = mergePlatformsIntoStates(
        platforms,
        state,
        githubStats
      );
      return {
        leetcode: nextLc,
        codeforces: nextCf,
        codechef: nextCc,
        github: nextGh,
        lastSyncedAt: latestFetchedAt ?? state.lastSyncedAt,
      };
    });
  },

  // ─── Sync All Platforms ─────────────────────────────────────────────
  fetchAllPlatforms: async () => {
    // If there are unsaved profile edits, save them first
    if (get().isDirty) {
      try {
        await get().saveProfile();
      } catch (err) {
        console.warn('Auto-save profile before sync failed:', err);
      }
    }

    const { profile } = get();

    // Reset gamification session XP totals before starting sync
    try {
      const { useGamificationStore } = await import('./gamificationStore');
      useGamificationStore.getState().resetSessionXpTotal();
    } catch (e) {
      console.error('Failed to reset gamification session total:', e);
    }

    const platformMap: [string, string][] = [
      ['leetcode', (profile.leetcodeUsername || '').trim()],
      ['codeforces', (profile.codeforcesUsername || '').trim()],
      ['codechef', (profile.codechefUsername || '').trim()],
      ['github', extractGithubHandle(profile.githubUrl || '')],
    ];

    const platformsToConnect = platformMap.filter(([, username]) => username.length > 0);
    const activePlatforms = platformsToConnect.map(([name]) => name);

    if (activePlatforms.length === 0) {
      set({
        syncState: 'error',
        syncMessage: 'Please enter at least one platform username to sync.',
      });
      return {
        success: false,
        results: null,
        message: 'Please enter at least one platform username to sync.',
      };
    }

    let progressPercent = 5;
    let timeRemaining = Math.max(4, activePlatforms.length * 2);

    // Keep existing data intact during sync (non-destructive background refresh)
    set((state) => ({
      syncState: 'syncing',
      syncMessage: null,
      syncingPlatform: activePlatforms[0] || null,
      syncProgressPercent: progressPercent,
      syncTimeRemaining: timeRemaining,
      leetcode: activePlatforms.includes('leetcode')
        ? { ...state.leetcode, loading: true, error: null }
        : { ...state.leetcode, loading: false },
      codeforces: activePlatforms.includes('codeforces')
        ? { ...state.codeforces, loading: true, error: null }
        : { ...state.codeforces, loading: false },
      codechef: activePlatforms.includes('codechef')
        ? { ...state.codechef, loading: true, error: null }
        : { ...state.codechef, loading: false },
      github: activePlatforms.includes('github')
        ? { ...state.github, loading: true, error: null }
        : { ...state.github, loading: false },
    }));

    const progressInterval = setInterval(() => {
      const currentStoreState = get();
      if (currentStoreState.syncState !== 'syncing') {
        clearInterval(progressInterval);
        return;
      }

      progressPercent = Math.min(95, progressPercent + Math.floor(Math.random() * 8) + 4);
      if (timeRemaining > 1) {
        timeRemaining -= 1;
      }

      const platformStep = 95 / Math.max(1, activePlatforms.length);
      const index = Math.min(activePlatforms.length - 1, Math.floor(progressPercent / platformStep));
      const currentPlatform = activePlatforms[index] || null;

      set({
        syncProgressPercent: progressPercent,
        syncTimeRemaining: timeRemaining,
        syncingPlatform: currentPlatform,
      });
    }, 1000);

    const connectResults = await Promise.allSettled(
      platformsToConnect.map(([name, username]) =>
        connectPlatform(name, username).catch((err) => {
          console.error(`Failed to connect ${name}:`, err);
          throw err;
        })
      )
    );

    const failedConnections = connectResults
      .map((r, i) => (r.status === 'rejected' ? platformsToConnect[i]![0] : null))
      .filter((name): name is string => Boolean(name));

    let syncSucceeded = false;
    let syncMessage = '';
    let apiResults: any[] | null = null;

    if (failedConnections.length > 0) {
      syncMessage = `Connection failed for: ${failedConnections.join(', ')}. `;
    }

    try {
      const response = await syncAllPlatformsApi();
      const data = response?.data?.data;
      if (data?.results) {
        apiResults = data.results;
        const results = data.results as Array<{ platform: string; success: boolean; error?: string | null }>;
        const succeeded = results.filter((r) => r.success).length;
        const failed = results.filter((r) => !r.success);

        if (failed.length === 0) {
          syncMessage += `All ${succeeded} platform(s) synced successfully`;
          syncSucceeded = failedConnections.length === 0;
        } else if (succeeded > 0) {
          syncMessage += `${succeeded}/${results.length} synced. Failed: ${failed.map((f) => `${f.platform}${f.error ? ` (${f.error})` : ''}`).join(', ')}`;
          syncSucceeded = true;
        } else {
          syncMessage += `Sync failed: ${failed.map((f) => `${f.platform}: ${f.error || 'unknown'}`).join('; ')}`;
          syncSucceeded = false;
        }
      } else {
        syncMessage += 'Sync completed';
        syncSucceeded = failedConnections.length === 0;
      }
    } catch (err: any) {
      const data = err?.response?.data?.data || err?.details?.data || err?.rawData?.data;
      if (data?.results && Array.isArray(data.results)) {
        apiResults = data.results;
        const results = data.results as Array<{ platform: string; success: boolean; error?: string | null }>;
        const succeeded = results.filter((r) => r.success).length;
        const failed = results.filter((r) => !r.success);

        if (succeeded > 0) {
          syncMessage += `${succeeded}/${results.length} synced. Failed: ${failed.map((f) => `${f.platform}${f.error ? ` (${f.error})` : ''}`).join(', ')}`;
          syncSucceeded = true;
        } else {
          syncMessage += `Sync failed: ${failed.map((f) => `${f.platform}: ${f.error || 'unknown'}`).join('; ')}`;
          syncSucceeded = false;
        }
      } else {
        const errMsg =
          err?.response?.data?.message ||
          err?.message ||
          (err instanceof Error ? err.message : 'Platform sync failed');
        syncMessage += errMsg;
        syncSucceeded = false;
      }
    }

    clearInterval(progressInterval);

    const currentLc = get().leetcode;
    const currentCf = get().codeforces;
    const currentCc = get().codechef;
    const currentGh = get().github;

    const nextLc = { ...currentLc, loading: false };
    const nextCf = { ...currentCf, loading: false };
    const nextCc = { ...currentCc, loading: false };
    const nextGh = { ...currentGh, loading: false };

    if (failedConnections.includes('leetcode')) nextLc.error = 'Connection failed';
    if (failedConnections.includes('codeforces')) nextCf.error = 'Connection failed';
    if (failedConnections.includes('codechef')) nextCc.error = 'Connection failed';
    if (failedConnections.includes('github')) nextGh.error = 'Connection failed';

    if (apiResults && Array.isArray(apiResults)) {
      for (const r of apiResults) {
        if (r.platform === 'leetcode' && !r.success) {
          nextLc.error = r.error || 'Sync failed';
        } else if (r.platform === 'codeforces' && !r.success) {
          nextCf.error = r.error || 'Sync failed';
        } else if (r.platform === 'codechef' && !r.success) {
          nextCc.error = r.error || 'Sync failed';
        } else if (r.platform === 'github' && !r.success) {
          nextGh.error = r.error || 'Sync failed';
        }
      }
    }

    set({
      syncState: syncSucceeded ? 'success' : 'error',
      syncMessage: syncMessage.trim() || (syncSucceeded ? 'Platform sync completed' : 'Platform sync failed'),
      syncingPlatform: null,
      syncProgressPercent: 100,
      syncTimeRemaining: 0,
      lastSyncedAt: syncSucceeded ? new Date().toISOString() : get().lastSyncedAt,
      leetcode: nextLc,
      codeforces: nextCf,
      codechef: nextCc,
      github: nextGh,
    });

    // Refresh live stats & achievements immediately after sync, and invalidate dashboard cache
    await Promise.allSettled([get().fetchPlatformStats(), get().fetchAchievements()]);

    const { useDashboardStore } = await import('./dashboardStore');
    useDashboardStore.getState().invalidate();

    window.dispatchEvent(new CustomEvent('devtrack:activity-invalidate'));

    if (syncSucceeded) {
      setTimeout(() => {
        if (get().syncState === 'success') {
          set({ syncMessage: null });
        }
      }, 5000);
    }

    return {
      success: syncSucceeded,
      results: apiResults,
      message: syncMessage,
    };
  },
}));

// ---------------------------------------------------------------------------
// MAPPING HELPERS: ApiPlatformStats → Profile-specific types
// ---------------------------------------------------------------------------

function mapToLeetCodeStats(p: ApiPlatformStats): LeetCodeStats {
  const contestData = (p.rawData?.userContestRanking as Record<string, unknown>) || {};
  return {
    username: p.username,
    solvedProblem: p.totalSolved ?? 0,
    easySolved: p.easySolved ?? 0,
    mediumSolved: p.mediumSolved ?? 0,
    hardSolved: p.hardSolved ?? 0,
    totalEasy: 850,
    totalMedium: 1800,
    totalHard: 800,
    acceptanceRate: 0,
    ranking: 0,
    contributionPoints: 0,
    reputation: 0,
    contestRating: typeof p.rating === 'number' ? p.rating : 0,
    contestGlobalRanking: (contestData.globalRanking as number) || 0,
    totalContests: p.totalContests ?? 0,
    contestTopPercentage: (contestData.topPercentage as number) || 0,
  };
}

function mapToCodeforcesStats(p: ApiPlatformStats): CodeforcesStats {
  return {
    handle: p.username,
    rating: typeof p.rating === 'number' ? p.rating : 0,
    maxRating: typeof p.rating === 'number' ? p.rating : 0,
    rank: p.rank ?? 'unrated',
    maxRank: p.rank ?? 'unrated',
    avatar: '',
    contribution: 0,
    friendOfCount: 0,
    organization: '',
    registrationTimeSeconds: 0,
    totalSolved: p.totalSolved ?? 0,
    totalContests: p.totalContests ?? 0,
  };
}

function mapToCodeChefStats(p: ApiPlatformStats): CodeChefStats {
  const raw = p.rawData || {};
  return {
    name: p.username,
    currentRating: typeof p.rating === 'number' ? p.rating : 0,
    highestRating: (raw.highestRating as number) ?? (typeof p.rating === 'number' ? p.rating : 0),
    stars: (raw.stars as string) ?? '0★',
    globalRank: parseInt(String(raw.globalRank || '0'), 10),
    countryRank: parseInt(String(raw.countryRank || '0'), 10),
    countryName: '',
    totalProblemsSolved: (raw.totalSolved as number) || p.totalSolved || 0,
  };
}

function mapToGithubStats(p: ApiPlatformStats): GithubStats {
  const raw = p.rawData || {};
  return {
    username: p.username,
    publicRepos: (raw.public_repos as number) ?? p.totalSolved ?? 0,
    followers: (raw.followers as number) ?? 0,
    following: (raw.following as number) ?? 0,
    totalStars: (raw.total_stars as number) ?? 0,
    topLanguages: (raw.top_languages as string[]) ?? [],
    createdAt: (raw.created_at as string) ?? '',
    updatedAt: (raw.updated_at as string) ?? '',
  };
}
