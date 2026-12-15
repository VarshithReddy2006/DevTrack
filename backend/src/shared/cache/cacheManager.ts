// src/shared/cache/cacheManager.ts — Cache lifecycle management
// Phase-1 Hardening: Cache invalidation guarantees

import { getRedisClient } from '../redis/client.js';
import { logger } from '../logger.js';

const DEFAULT_TTL = 300; // 5 minutes
const STALE_TTL = 60; // 1 minute for stale data
const GENERATION_TTL = 24 * 60 * 60; // 24 hours; generations fence stale in-flight fills
const MAX_FILL_LIFETIME = GENERATION_TTL * 1000 - 500; // Leave the MGET timeout as a margin before generation expiry

// Cache key patterns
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

// Bounded in-process fallback when Redis is unavailable (short TTL so multi-node staleness stays minimal).
const MEMORY_CACHE_MAX = 1_000;
const MEMORY_FALLBACK_MAX_TTL_MS = 30_000;
const MEMORY_CACHE = new Map<string, { value: unknown; expiresAt: number }>();

function getMemoryFallback<T>(key: string): { hit: true; value: T } | { hit: false } {
  const entry = MEMORY_CACHE.get(key);
  if (!entry) return { hit: false };
  if (Date.now() >= entry.expiresAt) {
    MEMORY_CACHE.delete(key);
    return { hit: false };
  }
  return { hit: true, value: entry.value as T };
}

function setMemoryFallback(key: string, value: unknown, ttlSeconds: number): void {
  const ttlMs = Math.min(ttlSeconds * 1000, MEMORY_FALLBACK_MAX_TTL_MS);
  if (ttlMs <= 0) return;
  if (MEMORY_CACHE.size >= MEMORY_CACHE_MAX) {
    const oldestKey = MEMORY_CACHE.keys().next().value;
    if (oldestKey) MEMORY_CACHE.delete(oldestKey);
  }
  MEMORY_CACHE.set(key, { value, expiresAt: Date.now() + ttlMs });
}

// Coalescing is per API process. Redis generations fence stale fills against
// invalidations made by any API or worker process.
const IN_FLIGHT_KEYS = new Map<string, { generation: string | null; promise: Promise<unknown> }>();
const readStats = { hits: 0, misses: 0, coalesced: 0, loads: 0, bypasses: 0, errors: 0 };
const generationKey = (key: string) => `${key}:generation`;
// The shared Redis connection also serves blocking queues and retries forever.
// Dashboard cache I/O must be bounded if a ready connection loses connectivity.
async function cacheCommand<T>(operation: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Cache command timed out')), 500);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
const INVALIDATE = `
  for i = 1, #KEYS, 2 do
    redis.call('INCR', KEYS[i + 1])
    redis.call('EXPIRE', KEYS[i + 1], ARGV[1])
    redis.call('DEL', KEYS[i])
  end
  return 1
`;
const PUBLISH = `
  if (redis.call('GET', KEYS[2]) or '0') ~= ARGV[1] then return 0 end
  redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
  return 1
`;

async function invalidate(keys: string[], requireSuccess = false): Promise<void> {
  for (const key of keys) {
    IN_FLIGHT_KEYS.delete(key);
    MEMORY_CACHE.delete(key);
  }
  try {
    const redis = getRedisClient();
    if (redis.status !== 'ready') {
      if (requireSuccess) throw new Error('Redis unavailable for cache invalidation');
      return;
    }
    const scriptKeys = keys.flatMap(key => [key, generationKey(key)]);
    await cacheCommand(redis.eval(INVALIDATE, scriptKeys.length, ...scriptKeys, GENERATION_TTL));
  } catch (error) {
    readStats.errors++;
    logger.warn(requireSuccess ? '[cache] Invalidation failed; caller must retry' : '[cache] Invalidation failed (non-fatal)', { error });
    if (requireSuccess) throw error;
  }
}

export const cacheManager = {
  async invalidateKey(key: string): Promise<void> {
    await invalidate([key]);
  },
  // DB writes commit first. Cache failures must not reject a committed write.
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
    // An outbox consumer retries this post-commit projection instead of acknowledging stale gaps.
    await invalidate([CACHE_KEYS.readinessGaps(userId)], true);
  },

  async invalidateAllUserCache(userId: string): Promise<void> {
    await invalidate([
      CACHE_KEYS.userAnalytics(userId), CACHE_KEYS.userStreak(userId),
      CACHE_KEYS.userXp(userId), CACHE_KEYS.dashboard(userId),
      CACHE_KEYS.readinessGaps(userId), CACHE_KEYS.readinessSnapshot(userId),
      CACHE_KEYS.dsaStats(userId), CACHE_KEYS.dsaTopics(userId),
    ]);
  },

  getReadStats() {
    return { ...readStats, inFlight: IN_FLIGHT_KEYS.size };
  },

  async getOrSet<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttl = DEFAULT_TTL,
    options?: { memoryFallback?: boolean },
  ): Promise<T> {
    const startedAt = Date.now();
    let redis: ReturnType<typeof getRedisClient> | undefined;
    let generation: string | null = null;
    try {
      const client = getRedisClient();
      if (client.status === 'ready') {
        // Read the cached value and its invalidation generation atomically.
        const [cached, version] = await cacheCommand(client.mget(key, generationKey(key)));
        redis = client;
        generation = version ?? '0';
        if (cached !== null) {
          try {
            const value = JSON.parse(cached) as T;
            readStats.hits++;
            return value;
          } catch {
            // Corrupt entries are ordinary misses and will be replaced.
          }
        }
      }
    } catch (error) {
      readStats.errors++;
      logger.warn('[cache] Read failed, fetching from DB', { key, error });
    }
    if (redis) readStats.misses++;
    else {
      if (options?.memoryFallback) {
        const mem = getMemoryFallback<T>(key);
        if (mem.hit) {
          readStats.hits++;
          return mem.value;
        }
      }
      readStats.bypasses++;
    }

    const inFlight = IN_FLIGHT_KEYS.get(key);
    if (inFlight && inFlight.generation === generation) {
      readStats.coalesced++;
      return await inFlight.promise as T;
    }

    // Register before invoking the fetcher (including synchronous throws).
    const entry = { generation, startedAt, promise: Promise.resolve() as Promise<unknown> };
    entry.promise = Promise.resolve().then(async () => {
      readStats.loads++;
      const data = await fetcher();
      if (redis && IN_FLIGHT_KEYS.get(key) === entry && Date.now() - entry.startedAt < MAX_FILL_LIFETIME) {
        try {
          // A worker may have invalidated while the API was reading the DB.
          await cacheCommand(redis.eval(PUBLISH, 2, key, generationKey(key), generation!, JSON.stringify(data), ttl));
        } catch (error) {
          readStats.errors++;
          logger.warn('[cache] Fill failed (non-fatal)', { key, error });
        }
      } else if (!redis && options?.memoryFallback && IN_FLIGHT_KEYS.get(key) === entry) {
        setMemoryFallback(key, data, ttl);
      }
      return data;
    }).finally(() => {
      if (IN_FLIGHT_KEYS.get(key) === entry) IN_FLIGHT_KEYS.delete(key);
    });
    IN_FLIGHT_KEYS.set(key, entry);
    return await entry.promise as T;
  },

  async getStale<T>(
    key: string,
    fetcher: () => Promise<T>,
    staleTtl = STALE_TTL
  ): Promise<{ data: T | null; isStale: boolean }> {
    const redis = getRedisClient();
    if (redis.status !== 'ready') {
      logger.warn('[cache] Redis not ready, fetching fresh stale data', { key });
      const data = await fetcher();
      return { data, isStale: false };
    }

    try {
      const cached = await cacheCommand(redis.get(key));
      if (cached) {
        try {
          const data = JSON.parse(cached) as T;
          const ttl = await cacheCommand(redis.ttl(key));

          // If TTL is very low, trigger background refresh
          if (ttl < 3 && ttl > 0) {
            // Fire and forget refresh
            this.getOrSet(key, fetcher, DEFAULT_TTL).catch((err) => {
              logger.warn('[cache] Background refresh failed', { key, error: err });
            });
          }

          return { data, isStale: ttl <= 0 };
        } catch (err) {
          logger.debug('[cache] Invalid cache entry in SWR, fetching fresh', { key, error: err instanceof Error ? err.message : String(err) });
        }
      }
    } catch (err) {
      readStats.errors++;
      logger.warn('[cache] getStale read timed out or failed, fetching fresh', { key, error: err instanceof Error ? err.message : String(err) });
      const data = await fetcher();
      return { data, isStale: false };
    }

    // No cache, fetch and cache
    const data = await this.getOrSet(key, fetcher, DEFAULT_TTL);
    return { data, isStale: false };
  },

  // ─── Cache warming ──────────────────────────────────────────────────────
  // Pre-populate cache for known users

  async warmUserCache(userId: string, data: Record<string, unknown>): Promise<void> {
    const redis = getRedisClient();
    if (redis.status !== 'ready') {
      logger.warn('[cache] Redis not ready, skip cache warm', { userId });
      return;
    }

    const pipeline = redis.pipeline();
    pipeline.set(CACHE_KEYS.userAnalytics(userId), JSON.stringify(data.analytics), 'EX', DEFAULT_TTL);
    pipeline.set(CACHE_KEYS.userStreak(userId), JSON.stringify(data.streak), 'EX', DEFAULT_TTL);
    pipeline.set(CACHE_KEYS.userXp(userId), JSON.stringify(data.xp), 'EX', DEFAULT_TTL);

    try {
      await cacheCommand(pipeline.exec());
      logger.debug('[cache] Warmed user cache', { userId });
    } catch (err) {
      readStats.errors++;
      logger.warn('[cache] Failed to warm user cache (non-fatal)', {
        userId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  // ─── Cache statistics ───────────────────────────────────────────────────

  async getCacheStats(pattern: string): Promise<{ keys: number; memory: string }> {
    const redis = getRedisClient();
    if (redis.status !== 'ready') {
      return { keys: 0, memory: 'N/A' };
    }
    try {
      let cursor = '0';
      let count = 0;
      do {
        const [nextCursor, batch] = await cacheCommand(redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100));
        cursor = nextCursor;
        count += batch.length;
      } while (cursor !== '0');

      return {
        keys: count,
        memory: 'N/A', // Requires DEBUG OBJECT for memory estimation
      };
    } catch (err) {
      readStats.errors++;
      logger.warn('[cache] getCacheStats failed', {
        pattern,
        error: err instanceof Error ? err.message : String(err),
      });
      return { keys: 0, memory: 'N/A' };
    }
  },

  // ─── Health check ───────────────────────────────────────────────────────

  async healthCheck(): Promise<{ status: string; keys: number }> {
    const redis = getRedisClient();
    if (redis.status !== 'ready') {
      return { status: 'unhealthy', keys: 0 };
    }

    try {
      await redis.ping();
      const keys = (await redis.dbsize()) || 0;
      return { status: 'healthy', keys };
    } catch (err) {
      logger.warn('[cache] Health check failed', { error: err instanceof Error ? err.message : String(err) });
      return { status: 'unhealthy', keys: 0 };
    }
  },

  async cacheHealth(): Promise<any> {
    const redis = getRedisClient();
    if (redis.status !== 'ready') {
      return { status: 'unhealthy', error: 'Redis connection is not ready' };
    }
    try {
      const info = await redis.info();
      const dbSize = await redis.dbsize();
      
      const parseInfo = (str: string) => {
        const lines = str.split('\r\n');
        const parsed: Record<string, string> = {};
        for (const line of lines) {
          if (line.includes(':')) {
            const [key, value] = line.split(':');
            parsed[key] = value;
          }
        }
        return parsed;
      };

      const parsedInfo = parseInfo(info);
      const publicKeysCount = (await redis.keys('public_profile:*')).length;

      return {
        status: 'healthy',
        keys: dbSize,
        publicProfileKeys: publicKeysCount,
        memoryUsed: parsedInfo.used_memory_human,
        memoryFragmentationRatio: parsedInfo.mem_fragmentation_ratio,
        hitRate: 'N/A (Requires Redis monitoring)',
        uptime: parsedInfo.uptime_in_seconds,
        connectedClients: parsedInfo.connected_clients
      };
    } catch (e) {
      return { status: 'unhealthy', error: String(e) };
    }
  }
};

export default cacheManager;
