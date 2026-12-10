// src/modules/ai/quota.service.ts — Per-user daily AI quota enforcement
// Uses atomic Redis counters with automatic midnight UTC expiration.

import { getRedisClient, isRedisConfigured } from '../../shared/redis/client.js';
import { logger } from '../../shared/logger.js';

const UNAVAILABLE_REDIS_STATUSES = new Set(['wait', 'connecting', 'reconnecting', 'close', 'end']);
export const DEFAULT_REDIS_OP_TIMEOUT_MS = 2_000;
const MAX_SCAN_ITERATIONS = 1_000;

function isRedisReady(): boolean {
  if (!isRedisConfigured()) {
    return false;
  }
  try {
    const status = getRedisClient()?.status;
    return !status || !UNAVAILABLE_REDIS_STATUSES.has(status);
  } catch {
    return false;
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  });
}

export const DEFAULT_AI_QUOTAS: Record<string, number> = {
  resume_rewrite: 20,
  interview: 10,
  explanation: 30,
  roadmap: 15,
  general: 25,
  default: 25,
};

export class AIQuotaExceededError extends Error {
  statusCode = 429;
  code = 'AI_QUOTA_EXCEEDED';
  feature: string;
  limit: number;
  used: number;
  resetAt: Date;

  constructor(feature: string, limit: number, used: number, resetAt: Date) {
    super(`Daily AI quota exceeded for feature '${feature}'. Limit: ${limit}, used: ${used}. Resets at ${resetAt.toISOString()}`);
    this.name = 'AIQuotaExceededError';
    this.feature = feature;
    this.limit = limit;
    this.used = used;
    this.resetAt = resetAt;
  }
}

/**
 * Check and consume one quota unit in a single round-trip.
 * KEYS[1] = quota key, ARGV[1] = limit, ARGV[2] = ttl seconds.
 * Returns { allowed (1/0), counter value }.
 * - Never increments once the counter has reached the limit.
 * - Sets the expiry in the same script, and re-applies it to a key left
 *   without one (TTL -1) so a stuck counter still resets.
 */
export const CONSUME_QUOTA_SCRIPT = `
local limit = tonumber(ARGV[1])
local ttl = tonumber(ARGV[2])
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
if current >= limit then
  if redis.call('TTL', KEYS[1]) == -1 then
    redis.call('EXPIRE', KEYS[1], ttl)
  end
  return {0, current}
end
local used = redis.call('INCR', KEYS[1])
if redis.call('TTL', KEYS[1]) == -1 then
  redis.call('EXPIRE', KEYS[1], ttl)
end
return {1, used}
`;

export interface QuotaCheckResult {
  allowed: boolean;
  used: number;
  remaining: number;
  limit: number;
  resetAt: Date;
}

/**
 * Give one unit back. KEYS[1] = quota key.
 * Never goes below zero and never creates the key (so it keeps its TTL or stays absent).
 */
export const REFUND_QUOTA_SCRIPT = `
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
if current > 0 then
  return redis.call('DECR', KEYS[1])
end
return 0
`;

export class QuotaService {
  private quotas: Record<string, number>;
  private readonly redisTimeoutMs: number;

  constructor(customQuotas?: Record<string, number>, options: { redisTimeoutMs?: number } = {}) {
    this.quotas = { ...DEFAULT_AI_QUOTAS, ...(customQuotas || {}) };
    this.redisTimeoutMs = Math.max(1, options.redisTimeoutMs ?? DEFAULT_REDIS_OP_TIMEOUT_MS);
  }

  /**
   * Calculates the UTC reset timestamp and remaining seconds in the current UTC day.
   */
  getUtcDayBounds(now: Date = new Date()): { yyyymmdd: string; resetAt: Date; ttlSeconds: number } {
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    const day = String(now.getUTCDate()).padStart(2, '0');
    const yyyymmdd = `${year}${month}${day}`;

    const resetAt = new Date(Date.UTC(year, now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0));
    const ttlSeconds = Math.max(60, Math.floor((resetAt.getTime() - now.getTime()) / 1000));

    return { yyyymmdd, resetAt, ttlSeconds };
  }

  /**
   * Builds the Redis quota counter key according to v2 specification:
   * devtrack:ai:quota:<userId>:<feature>:<yyyymmdd>
   */
  getQuotaKey(userId: string, feature: string, yyyymmdd: string): string {
    return `devtrack:ai:quota:${userId}:${feature}:${yyyymmdd}`;
  }

  /**
   * Retrieves the configured quota limit for a given feature.
   */
  getLimit(feature: string): number {
    const raw = this.quotas[feature];
    if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
      return Math.floor(raw);
    }
    const fallback = this.quotas.default;
    if (typeof fallback === 'number' && Number.isFinite(fallback) && fallback >= 0) {
      return Math.floor(fallback);
    }
    return DEFAULT_AI_QUOTAS.default;
  }

  /**
   * Checks and atomically increments the user's daily usage quota.
   * Once the limit is reached it returns allowed=false without touching the counter.
   */
  async checkAndConsumeQuota(
    userId: string,
    feature: string = 'default',
    now: Date = new Date()
  ): Promise<QuotaCheckResult> {
    const limit = this.getLimit(feature);
    const { yyyymmdd, resetAt, ttlSeconds } = this.getUtcDayBounds(now);
    const key = this.getQuotaKey(userId, feature, yyyymmdd);

    if (!isRedisReady()) {
      logger.debug('[QuotaService] Redis not ready, permitting request open');
      return { allowed: true, used: 1, remaining: Math.max(0, limit - 1), limit, resetAt };
    }

    try {
      const redis = getRedisClient();
      const reply = await withTimeout(
        redis.eval(CONSUME_QUOTA_SCRIPT, 1, key, limit, ttlSeconds),
        this.redisTimeoutMs,
        'Redis quota check timed out',
      );
      if (!Array.isArray(reply) || reply.length < 2) {
        throw new Error('Unexpected quota script reply');
      }
      const allowed = Number(reply[0]) === 1;
      const used = Number(reply[1]);

      if (!allowed) {
        logger.warn('[QuotaService] User exceeded daily AI quota', {
          userId,
          feature,
          used: limit,
          limit,
          resetAt: resetAt.toISOString(),
        });
        return {
          allowed: false,
          used: limit,
          remaining: 0,
          limit,
          resetAt,
        };
      }

      return {
        allowed: true,
        used,
        remaining: Math.max(0, limit - used),
        limit,
        resetAt,
      };
    } catch (err) {
      logger.warn('[QuotaService] Redis quota check failed; failing open', {
        error: err instanceof Error ? err.message : String(err),
      });
      return { allowed: true, used: 0, remaining: limit, limit, resetAt };
    }
  }

  /**
   * Returns current quota usage and remaining allowance for all features for a user.
   */
  async getQuotaStatus(
    userId: string,
    features: string[] = ['resume_rewrite', 'interview', 'explanation', 'roadmap', 'general'],
    now: Date = new Date()
  ): Promise<Record<string, { used: number; limit: number; remaining: number; resetAt: Date }>> {
    const { yyyymmdd, resetAt } = this.getUtcDayBounds(now);
    const result: Record<string, { used: number; limit: number; remaining: number; resetAt: Date }> = {};

    if (!isRedisReady()) {
      for (const feature of features) {
        const limit = this.getLimit(feature);
        result[feature] = { used: 0, limit, remaining: limit, resetAt };
      }
      return result;
    }

    const redis = getRedisClient();
    const keys = features.map((feature) => this.getQuotaKey(userId, feature, yyyymmdd));
    let rawValues: Array<string | null> = [];
    try {
      const fetchValues = typeof redis.mget === 'function'
        ? redis.mget(...keys)
        : Promise.all(keys.map((key) => redis.get(key)));
      rawValues = await withTimeout(fetchValues, this.redisTimeoutMs, 'Redis quota status timed out');
    } catch {
      rawValues = features.map(() => null);
    }

    for (let i = 0; i < features.length; i++) {
      const feature = features[i];
      const limit = this.getLimit(feature);
      const val = rawValues[i];
      const parsed = val ? Number.parseInt(val, 10) : 0;
      const used = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
      result[feature] = {
        used,
        limit,
        remaining: Math.max(0, limit - used),
        resetAt,
      };
    }

    return result;
  }

  /**
   * Gives back a unit taken by checkAndConsumeQuota when the request ended without a
   * provider answer (e.g. the heuristic fallback ran). Pass the same `now` that was used
   * to consume so the refund lands on the same day's counter. Never throws.
   */
  async refundQuota(userId: string, feature: string = 'default', now: Date = new Date()): Promise<void> {
    if (!isRedisReady()) return;
    const { yyyymmdd } = this.getUtcDayBounds(now);
    const key = this.getQuotaKey(userId, feature, yyyymmdd);

    try {
      await withTimeout(
        getRedisClient().eval(REFUND_QUOTA_SCRIPT, 1, key),
        this.redisTimeoutMs,
        'Redis quota refund timed out',
      );
    } catch (err) {
      logger.warn('[QuotaService] Redis quota refund failed', {
        userId,
        feature,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  /**
   * Resets quota counters for a user (primarily for testing and administration).
   */
  async resetQuota(userId: string, feature?: string, now: Date = new Date()): Promise<void> {
    if (!isRedisReady()) return;
    const { yyyymmdd } = this.getUtcDayBounds(now);
    const redis = getRedisClient();

    try {
      if (feature) {
        const key = this.getQuotaKey(userId, feature, yyyymmdd);
        await withTimeout(redis.del(key), this.redisTimeoutMs, 'Redis quota reset timed out');
      } else if (typeof redis.scan === 'function') {
        const pattern = `devtrack:ai:quota:${userId}:*:${yyyymmdd}`;
        let cursor = '0';
        let iterations = 0;
        do {
          iterations++;
          const scanReply = await withTimeout(
            redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100),
            this.redisTimeoutMs,
            'Redis quota scan timed out',
          );
          if (!Array.isArray(scanReply) || scanReply.length < 2) break;
          const [nextCursor, keys] = scanReply;
          cursor = typeof nextCursor === 'string' ? nextCursor : String(nextCursor ?? '0');
          if (Array.isArray(keys) && keys.length > 0) {
            await withTimeout(redis.del(...keys), this.redisTimeoutMs, 'Redis quota del timed out');
          }
        } while (cursor !== '0' && iterations < MAX_SCAN_ITERATIONS);
      } else {
        const knownKeys = Object.keys(this.quotas).map((f) => this.getQuotaKey(userId, f, yyyymmdd));
        if (knownKeys.length > 0) {
          await withTimeout(redis.del(...knownKeys), this.redisTimeoutMs, 'Redis quota del timed out');
        }
      }
    } catch (err) {
      logger.warn('[QuotaService] Redis quota reset failed', {
        userId,
        feature,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
}

export const quotaService = new QuotaService();
