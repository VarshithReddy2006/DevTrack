// ============================================================================
// queryClient.ts — TanStack Query Configuration
// ============================================================================
// Production-ready query client with caching, retries, and background refetch.
// ============================================================================

import { QueryClient } from '@tanstack/react-query';

export function getHttpErrorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const candidate = error as { statusCode?: unknown; status?: unknown; response?: { status?: unknown } };
  if (typeof candidate.statusCode === 'number') return candidate.statusCode;
  if (typeof candidate.status === 'number') return candidate.status;
  if (typeof candidate.response?.status === 'number') return candidate.response.status;
  return undefined;
}

/**
 * Avoid amplifying HTTP 429 rate limits or deterministic 4xx client errors via
 * automatic TanStack Query retries. Only retry transient network / 5xx failures.
 */
export function shouldRetryQuery(
  failureCount: number,
  error: unknown,
  maxRetries = 2
): boolean {
  const status = getHttpErrorStatus(error);
  if (status !== undefined && status >= 400 && status < 500) {
    return false;
  }
  return failureCount < maxRetries;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data is considered fresh for 60 seconds
      staleTime: 60_000,
      // Keep unused data in cache for 5 minutes
      gcTime: 300_000,
      // Retry transient network / 5xx failures, never 429 or other 4xx errors
      retry: (failureCount, error) => shouldRetryQuery(failureCount, error, 2),
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      // Avoid burst refetches when switching between browser tabs / DevTools
      refetchOnWindowFocus: false,
      // Refetch when component mounts (if data is stale)
      refetchOnMount: true,
    },
    mutations: {
      // Never auto-retry mutations to prevent duplicate charges/rate limits
      retry: false,
    },
  },
});

// Query keys for type-safe cache management
export const queryKeys = {
  dashboard: {
    all: ['dashboard'] as const,
    data: ['dashboard', 'data'] as const,
    stats: ['dashboard', 'stats'] as const,
    streak: ['dashboard', 'streak'] as const,
    platforms: ['dashboard', 'platforms'] as const,
    missions: ['dashboard', 'missions'] as const,
    recentActivity: (limit: number) => ['dashboard', 'recentActivity', limit] as const,
    github: ['dashboard', 'github'] as const,
    achievements: ['dashboard', 'achievements'] as const,
  },
  xp: {
    current: ['xp', 'state'] as const,
  },
  streak: {
    current: ['streak', 'state'] as const,
  },
  missions: {
    active: ['missions', 'active'] as const,
  },
  quests: {
    all: ['quests'] as const,
  },
  achievements: {
    all: ['achievements'] as const,
    detail: (id: string) => ['achievements', id] as const,
  },
  dsa: {
    all: ['dsa'] as const,
    dashboard: ['dsa', 'dashboard'] as const,
    submissions: (filters?: object) => ['dsa', 'submissions', filters] as const,
    contests: (filters?: object) => ['dsa', 'contests', filters] as const,
    topics: ['dsa', 'topics'] as const,
    platformStats: ['dsa', 'platformStats'] as const,
    syncStatus: ['dsa', 'syncStatus'] as const,
  },
  projects: {
    all: ['projects'] as const,
    detail: (id: string) => ['projects', id] as const,
    tasks: (projectId: string) => ['projects', projectId, 'tasks'] as const,
  },
  notifications: {
    list: ['notifications'] as const,
  },
  profile: {
    all: ['profile'] as const,
    stats: ['profile', 'stats'] as const,
  },
  revision: {
    all: ['revision'] as const,
    analytics: ['revision', 'analytics'] as const,
    dueSummary: ['revision', 'due-summary'] as const,
  },
} as const;
