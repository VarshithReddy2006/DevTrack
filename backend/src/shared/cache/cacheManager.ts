// src/shared/cache/cacheManager.ts — Bounded in-memory LRU cache (zero Redis dependency).
// Preserves generation-fenced in-flight request coalescing and explicit TTLs.

import { logger } from '../logger.js';

const DEFAULT_TTL = 300; // 5 minutes
const STALE_TTL = 60; // 1 minute
const MEMORY_CACHE_MAX = 1_000;
const MEMORY_MAX_TTL_MS = 10 * 60 * 1000; // cap at 10 minutes per process

export const CACHE_KEYS = {
  userAnalytics: (userId: string) => `cache:analytics:${userId}`,
  userStreak: (userId: string) => `cache:streak:${userId}`,
  userXp: (userId: string) => `cache:xp:${userId}`,
  dashboard: (userId: string) => `cache:dashboard:${userId}`,
  readinessGaps: (userId: string) => `cache:readiness-gaps:${userId}`,
  readinessSnapshot: (userId: string) => `cache:readiness-snapshot:${userId}`,
  dsaStats: (userId: string) => `cache:dsa-stats:${userId}`,
  dsaTopics: (userId: string) => `cache:dsa-topics:${userId}`,
  dsaHeatmap: (userId: string, tz: string) => `cache:dsa-heatmap:${userId}:${tz}`,
  leaderboard: (type: string) => `cache:leaderboard:${type}`,
} as const;

interface CacheEntry {
  value: unknown;
  expiresAt: number;
  generation: number;
}

const MEMORY_CACHE = new Map<string, CacheEntry>();
const GENERATIONS = new Map<string, number>();
const IN_FLIGHT_KEYS = new Map<string, { generation: number; promise: Promise<unknown> }>();
const readStats = { hits: 0, misses: 0, coalesced: 0, loads: 0, bypasses: 0, errors: 0 };

function getGeneration(key: string): number {
  return GENERATIONS.get(key) ?? 0;
}

function bumpGeneration(key: string): number {
  const next = getGeneration(key) + 1;
  if (GENERATIONS.size >= MEMORY_CACHE_MAX * 4 && !GENERATIONS.has(key)) {
    const oldest = GENERATIONS.keys().next().value;
    if (oldest !== undefined) GENERATIONS.delete(oldest);
  }
  GENERATIONS.set(key, next);
  return next;
}

function readEntry<T>(key: string): { hit: true; value: T; expiresAt: number } | { hit: false } {
  const entry = MEMORY_CACHE.get(key);
  if (!entry) return { hit: false };
  if (Date.now() >= entry.expiresAt) {
    MEMORY_CACHE.delete(key);
    return { hit: false };
  }
  // Refresh LRU recency
  MEMORY_CACHE.delete(key);
  MEMORY_CACHE.set(key, entry);
  return { hit: true, value: entry.value as T, expiresAt: entry.expiresAt };
}

function writeEntry(key: string, value: unknown, ttlSeconds: number, generation: number): void {
  if (getGeneration(key) !== generation) return;
  const ttlMs = Math.min(Math.max(0, ttlSeconds) * 1000, MEMORY_MAX_TTL_MS);
  if (ttlMs <= 0) return;
  if (MEMORY_CACHE.size >= MEMORY_CACHE_MAX && !MEMORY_CACHE.has(key)) {
    const oldestKey = MEMORY_CACHE.keys().next().value;
    if (oldestKey !== undefined) MEMORY_CACHE.delete(oldestKey);
  }
  MEMORY_CACHE.set(key, { value, expiresAt: Date.now() + ttlMs, generation });
}

async function invalidate(keys: string[]): Promise<void> {
  for (const key of keys) {
    bumpGeneration(key);
    IN_FLIGHT_KEYS.delete(key);
    MEMORY_CACHE.delete(key);
  }
}

export const cacheManager = {
  async invalidateKey(key: string): Promise<void> {
    await invalidate([key]);
  },
  async invalidateUserAnalytics(userId: string): Promise<void> {
    await invalidate([CACHE_KEYS.userAnalytics(userId)]);
  },
  async invalidateUserStreak(userId: string): Promise<void> {
    await invalidate([CACHE_KEYS.userStreak(userId)]);
  },
  async invalidateUserXp(userId: string): Promise<void> {
    await invalidate([CACHE_KEYS.userXp(userId)]);
  },
  async invalidateDashboard(userId: string): Promise<void> {
    await invalidate([CACHE_KEYS.dashboard(userId)]);
  },
  async invalidateReadinessGaps(userId: string): Promise<void> {
    await invalidate([CACHE_KEYS.readinessGaps(userId)]);
  },
  async invalidateAllUserCache(userId: string): Promise<void> {
    await invalidate([
      CACHE_KEYS.userAnalytics(userId),
      CACHE_KEYS.userStreak(userId),
      CACHE_KEYS.userXp(userId),
      CACHE_KEYS.dashboard(userId),
      CACHE_KEYS.readinessGaps(userId),
      CACHE_KEYS.readinessSnapshot(userId),
      CACHE_KEYS.dsaStats(userId),
      CACHE_KEYS.dsaTopics(userId),
    ]);
  },

  getReadStats() {
    return { ...readStats, inFlight: IN_FLIGHT_KEYS.size, entries: MEMORY_CACHE.size };
  },

  async getOrSet<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttl = DEFAULT_TTL,
    _options?: { memoryFallback?: boolean }
  ): Promise<T> {
    const cached = readEntry<T>(key);
    if (cached.hit) {
      readStats.hits++;
      return cached.value;
    }
    readStats.misses++;

    const generation = getGeneration(key);
    const inFlight = IN_FLIGHT_KEYS.get(key);
    if (inFlight && inFlight.generation === generation) {
      readStats.coalesced++;
      return (await inFlight.promise) as T;
    }

    const entry = { generation, promise: Promise.resolve() as Promise<unknown> };
    entry.promise = Promise.resolve()
      .then(async () => {
        readStats.loads++;
        const data = await fetcher();
        if (IN_FLIGHT_KEYS.get(key) === entry) {
          writeEntry(key, data, ttl, generation);
        }
        return data;
      })
      .finally(() => {
        if (IN_FLIGHT_KEYS.get(key) === entry) IN_FLIGHT_KEYS.delete(key);
      });
    IN_FLIGHT_KEYS.set(key, entry);
    return (await entry.promise) as T;
  },

  async getStale<T>(
    key: string,
    fetcher: () => Promise<T>,
    staleTtl = STALE_TTL
  ): Promise<{ data: T | null; isStale: boolean }> {
    const cached = readEntry<T>(key);
    if (cached.hit) {
      const remainingMs = cached.expiresAt - Date.now();
      if (remainingMs < Math.min(3_000, staleTtl * 1000)) {
        void this.getOrSet(key, fetcher, DEFAULT_TTL).catch((err) => {
          logger.warn('[cache] Background refresh failed', { key, error: err });
        });
      }
      return { data: cached.value, isStale: remainingMs <= 0 };
    }
    const data = await this.getOrSet(key, fetcher, DEFAULT_TTL);
    return { data, isStale: false };
  },

  async warmUserCache(userId: string, data: Record<string, unknown>): Promise<void> {
    if (data.analytics !== undefined) {
      writeEntry(CACHE_KEYS.userAnalytics(userId), data.analytics, DEFAULT_TTL, getGeneration(CACHE_KEYS.userAnalytics(userId)));
    }
    if (data.streak !== undefined) {
      writeEntry(CACHE_KEYS.userStreak(userId), data.streak, DEFAULT_TTL, getGeneration(CACHE_KEYS.userStreak(userId)));
    }
    if (data.xp !== undefined) {
      writeEntry(CACHE_KEYS.userXp(userId), data.xp, DEFAULT_TTL, getGeneration(CACHE_KEYS.userXp(userId)));
    }
  },

  async getCacheStats(pattern: string): Promise<{ keys: number; memory: string }> {
    const regex = new RegExp('^' + pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
    let keys = 0;
    for (const k of MEMORY_CACHE.keys()) {
      if (regex.test(k)) keys++;
    }
    return { keys, memory: 'in-memory-lru' };
  },

  async healthCheck(): Promise<{ status: string; keys: number }> {
    return { status: 'healthy', keys: MEMORY_CACHE.size };
  },

  async cacheHealth(): Promise<Record<string, unknown>> {
    return {
      status: 'healthy',
      backend: 'in-memory-lru',
      keys: MEMORY_CACHE.size,
      maxEntries: MEMORY_CACHE_MAX,
      ...this.getReadStats(),
    };
  },
};

export default cacheManager;
