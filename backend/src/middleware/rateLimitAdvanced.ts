// src/middleware/rateLimitAdvanced.ts — Advanced rate limiting with Redis backend
// Phase-1 Hardening: Rate limiting layer

import type { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { getRedisClient, isRedisConfigured } from '../shared/redis/client.js';
import { logger } from '../shared/logger.js';

const UNAVAILABLE_REDIS_STATUSES = new Set(['wait', 'connecting', 'reconnecting', 'close', 'end']);
export const DEFAULT_RATE_LIMIT_REDIS_TIMEOUT_MS = 1_500;

function getReadyRedisClient() {
  if (!isRedisConfigured()) return null;
  try {
    const redis = getRedisClient();
    const status = (redis as { status?: string } | null | undefined)?.status;
    if (!redis || (status && UNAVAILABLE_REDIS_STATUSES.has(status))) {
      return null;
    }
    return redis;
  } catch {
    return null;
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

const INCR_WITH_EXPIRY_SCRIPT = `
local current = redis.call('INCR', KEYS[1])
local pttl = redis.call('PTTL', KEYS[1])
if pttl == -1 then
  redis.call('PEXPIRE', KEYS[1], tonumber(ARGV[1]))
  pttl = tonumber(ARGV[1])
end
return {current, pttl}
`;

const ENSURE_EXPIRY_IF_MISSING_SCRIPT = `
local pttl = redis.call('PTTL', KEYS[1])
if pttl == -1 then
  redis.call('PEXPIRE', KEYS[1], tonumber(ARGV[1]))
  return tonumber(ARGV[1])
end
return pttl
`;

const pendingExpiryRepairs = new Map<string, Promise<void>>();

async function ensureWindowExpiry(
  redis: ReturnType<typeof getRedisClient>,
  key: string,
  windowMs: number,
  timeoutMs: number,
): Promise<void> {
  if (typeof redis.eval === 'function') {
    await withTimeout(
      redis.eval(ENSURE_EXPIRY_IF_MISSING_SCRIPT, 1, key, String(windowMs)),
      timeoutMs,
      'Redis conditional expiry repair timed out',
    );
    return;
  }

  const existing = pendingExpiryRepairs.get(key);
  if (existing) {
    await existing;
    return;
  }

  const repairPromise = (async () => {
    if (typeof redis.pexpire === 'function') {
      await withTimeout(redis.pexpire(key, windowMs), timeoutMs, 'Redis pexpire timed out');
    } else if (typeof redis.expire === 'function') {
      await withTimeout(redis.expire(key, Math.ceil(windowMs / 1000)), timeoutMs, 'Redis expire timed out');
    }
  })().finally(() => {
    pendingExpiryRepairs.delete(key);
  });

  pendingExpiryRepairs.set(key, repairPromise);
  await repairPromise;
}

async function incrementWithWindowExpiry(
  redis: ReturnType<typeof getRedisClient>,
  key: string,
  windowMs: number,
  timeoutMs: number,
): Promise<{ currentCount: number; ttlMs: number }> {
  if (typeof redis.eval === 'function') {
    const result = await withTimeout(
      redis.eval(INCR_WITH_EXPIRY_SCRIPT, 1, key, String(windowMs)),
      timeoutMs,
      'Redis atomic incr+expiry timed out',
    );
    if (Array.isArray(result) && result.length >= 2) {
      const currentCount = Number(result[0]);
      const pttl = Number(result[1]);
      if (Number.isFinite(currentCount) && Number.isFinite(pttl)) {
        return { currentCount, ttlMs: pttl > 0 ? pttl : windowMs };
      }
    }
  }

  const currentCount = await withTimeout(redis.incr(key), timeoutMs, 'Redis incr timed out');
  const ttlSec = await withTimeout(redis.ttl(key), timeoutMs, 'Redis ttl timed out');
  if (ttlSec === -1) {
    await ensureWindowExpiry(redis, key, windowMs, timeoutMs);
    return { currentCount, ttlMs: windowMs };
  }
  return { currentCount, ttlMs: ttlSec > 0 ? ttlSec * 1000 : windowMs };
}

interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  blockDurationMs: number;
  enableBurstHandling: boolean;
}

interface RateLimitResult {
  success: boolean;
  remaining: number;
  resetAt: number;
  retryAfterMs?: number;
}

interface MemoryRateLimitEntry {
  count: number;
  resetAt: number;
  blockedUntil?: number;
}

const MEMORY_RATE_LIMIT_MAX_ENTRIES = 10_000;
const memoryRateLimits = new Map<string, MemoryRateLimitEntry>();

function applyMemoryRateLimit(key: string, config: RateLimitConfig, res: Response, next: NextFunction): void {
  const now = Date.now();
  let entry = memoryRateLimits.get(key);

  if (entry?.blockedUntil !== undefined && entry.blockedUntil > now) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.blockedUntil - now) / 1000));
    res.set('Retry-After', String(retryAfterSec));
    res.status(429).json({
      success: false,
      message: 'Too many requests. You have been temporarily blocked.',
      code: 'RATE_LIMIT_BLOCKED',
      retryAfter: retryAfterSec,
    });
    return;
  }

  if (!entry || now >= entry.resetAt || (entry.blockedUntil !== undefined && now >= entry.blockedUntil)) {
    if (memoryRateLimits.size >= MEMORY_RATE_LIMIT_MAX_ENTRIES) {
      for (const [k, v] of memoryRateLimits) {
        if (now >= v.resetAt && (v.blockedUntil === undefined || now >= v.blockedUntil)) {
          memoryRateLimits.delete(k);
        }
      }
      if (memoryRateLimits.size >= MEMORY_RATE_LIMIT_MAX_ENTRIES) {
        const oldestKey = memoryRateLimits.keys().next().value;
        if (oldestKey !== undefined) memoryRateLimits.delete(oldestKey);
      }
    }
    entry = { count: 0, resetAt: now + config.windowMs };
    memoryRateLimits.set(key, entry);
  }

  entry.count += 1;

  if (entry.count > config.maxRequests) {
    entry.blockedUntil = now + config.blockDurationMs;
    const retryAfterSec = Math.max(1, Math.ceil(config.blockDurationMs / 1000));
    res.set('Retry-After', String(retryAfterSec));
    res.status(429).json({
      success: false,
      message: 'Rate limit exceeded',
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfter: retryAfterSec,
    });
    return;
  }

  const remaining = Math.max(0, config.maxRequests - entry.count);
  res.set('X-RateLimit-Limit', String(config.maxRequests));
  res.set('X-RateLimit-Remaining', String(remaining));
  res.set('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));
  next();
}

// Default configurations per endpoint type
const ENDPOINT_CONFIGS: Record<string, RateLimitConfig> = {
  sse: {
    windowMs: 60_000, // 1 minute
    maxRequests: 5, // Allow reconnects
    keyPrefix: 'rl:sse',
    blockDurationMs: 30_000,
    enableBurstHandling: true,
  },
  streak: {
    windowMs: 60_000,
    maxRequests: 30,
    keyPrefix: 'rl:streak',
    blockDurationMs: 60_000,
    enableBurstHandling: true,
  },
  sync: {
    windowMs: 300_000, // 5 minutes
    maxRequests: 10,
    keyPrefix: 'rl:sync',
    blockDurationMs: 120_000,
    enableBurstHandling: false,
  },
  xp: {
    windowMs: 60_000,
    maxRequests: 60,
    keyPrefix: 'rl:xp',
    blockDurationMs: 30_000,
    enableBurstHandling: true,
  },
  // AI/ML endpoints - stricter rate limiting to protect API costs
  ai: {
    windowMs: 60_000, // 1 minute
    maxRequests: 10, // 10 AI requests per minute per user
    keyPrefix: 'rl:ai',
    blockDurationMs: 300_000, // 5 minute block on abuse
    enableBurstHandling: false,
  },
  embedding: {
    windowMs: 60_000,
    maxRequests: 20, // 20 embedding requests per minute
    keyPrefix: 'rl:embedding',
    blockDurationMs: 180_000, // 3 minute block
    enableBurstHandling: false,
  },
  conceptPdf: {
    windowMs: 60_000,
    maxRequests: 5,
    keyPrefix: 'rl:concept-pdf',
    blockDurationMs: 60_000,
    enableBurstHandling: false,
  },
  resume: {
    windowMs: 300_000, // 5 minutes
    maxRequests: 5, // 5 resume generations per 5 minutes
    keyPrefix: 'rl:resume',
    blockDurationMs: 600_000, // 10 minute block
    enableBurstHandling: false,
  },
  resumeRead: {
    windowMs: 60_000,
    maxRequests: 120, // 1.5s polling (40/min), with room for report reads and tabs
    keyPrefix: 'rl:resume-read',
    blockDurationMs: 30_000,
    enableBurstHandling: true,
  },
  resumeReadIngress: {
    windowMs: 60_000,
    maxRequests: 600, // Coarse IP protection before authentication; separate from user budgets
    keyPrefix: 'rl:resume-read-ingress',
    blockDurationMs: 30_000,
    enableBurstHandling: true,
  },
  interviewAudio: {
    windowMs: 60_000,
    maxRequests: 180, // frequent 1-2s audio slices during real-time speech
    keyPrefix: 'rl:interview-audio',
    blockDurationMs: 30_000,
    enableBurstHandling: true,
  },
  default: {
    windowMs: 60_000,
    maxRequests: 100,
    keyPrefix: 'rl:default',
    blockDurationMs: 30_000,
    enableBurstHandling: true,
  },
  analytics: {
    windowMs: 60_000, // 1 minute
    maxRequests: 30, // 30 analytics events per user/ip per min
    keyPrefix: 'rl:analytics',
    blockDurationMs: 60_000,
    enableBurstHandling: true,
  },
};

export function createRateLimiter(
  endpointType: string,
  options: { redisTimeoutMs?: number } = {},
) {
  const config = ENDPOINT_CONFIGS[endpointType] || ENDPOINT_CONFIGS.default;
  const timeoutMs = Math.max(1, options.redisTimeoutMs ?? DEFAULT_RATE_LIMIT_REDIS_TIMEOUT_MS);

  return async function rateLimitMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    if (req.method === 'OPTIONS' || process.env.NODE_ENV === 'development') {
      next();
      return;
    }

    const redis = getReadyRedisClient();
    if (
      !redis ||
      typeof redis.get !== 'function' ||
      typeof redis.incr !== 'function' ||
      typeof redis.ttl !== 'function'
    ) {
      const identifier = getIdentifier(req);
      applyMemoryRateLimit(`${config.keyPrefix}:${identifier}`, config, res, next);
      return;
    }

    try {
      const identifier = getIdentifier(req);
      const now = Date.now();

      // Build rate limit key
      const key = `${config.keyPrefix}:${identifier}`;
      const blockKey = `${key}:blocked`;

      // Check if currently blocked
      const isBlocked = await withTimeout(redis.get(blockKey), timeoutMs, 'Redis block check timed out');
      if (isBlocked) {
        let ttl = await withTimeout(redis.ttl(blockKey), timeoutMs, 'Redis block ttl timed out');
        if (ttl === -1) {
          await ensureWindowExpiry(redis, blockKey, config.blockDurationMs, timeoutMs);
          ttl = Math.ceil(config.blockDurationMs / 1000);
        }
        const retryAfterSec = ttl > 0 ? Math.max(1, Math.ceil(ttl)) : Math.max(1, Math.ceil(config.blockDurationMs / 1000));
        logger.warn('[rate-limit] Request blocked', {
          endpointType,
          identifier,
          blockTtlSeconds: retryAfterSec,
        });

        res.set('Retry-After', String(retryAfterSec));
        res.status(429).json({
          success: false,
          message: 'Too many requests. You have been temporarily blocked.',
          code: 'RATE_LIMIT_BLOCKED',
          retryAfter: retryAfterSec,
        });
        return;
      }

      // Increment request count and atomically initialize/repair missing TTL
      const { currentCount, ttlMs } = await incrementWithWindowExpiry(redis, key, config.windowMs, timeoutMs);
      const resetAt = now + ttlMs;

      // Check if over limit
      if (currentCount > config.maxRequests) {
        // Block the user
        if (typeof redis.set === 'function') {
          await withTimeout(redis.set(blockKey, '1', 'PX', config.blockDurationMs), timeoutMs, 'Redis block set timed out');
        }

        const retryAfterSec = Math.max(1, Math.ceil(config.blockDurationMs / 1000));
        logger.warn('[rate-limit] Rate limit exceeded, blocking', {
          endpointType,
          identifier,
          currentCount,
          maxRequests: config.maxRequests,
          windowMs: config.windowMs,
        });

        res.set('Retry-After', String(retryAfterSec));
        res.status(429).json({
          success: false,
          message: 'Rate limit exceeded',
          code: 'RATE_LIMIT_EXCEEDED',
          retryAfter: retryAfterSec,
        });
        return;
      }

      // Add rate limit headers
      const remaining = Math.max(0, config.maxRequests - currentCount);
      res.set('X-RateLimit-Limit', String(config.maxRequests));
      res.set('X-RateLimit-Remaining', String(remaining));
      res.set('X-RateLimit-Reset', String(Math.ceil(resetAt / 1000)));

      // Log burst detection if enabled
      if (config.enableBurstHandling && currentCount > config.maxRequests * 0.8) {
        logger.info('[rate-limit] High request rate detected', {
          endpointType,
          identifier,
          currentCount,
          maxRequests: config.maxRequests,
          percentUsed: Math.round((currentCount / config.maxRequests) * 100),
        });
      }

      next();
    } catch (err) {
      logger.warn('[rate-limit] Redis error, bypassing rate limit', { error: err });
      next();
    }
  };
}

// Get identifier from request (IP + userId if authenticated)
function getIdentifier(req: Request): string {
  // Try to get user ID if authenticated
  const user = (req as unknown as { user?: { id?: string } }).user;
  const userId = user?.id;

  if (userId) {
    return `user:${userId}`;
  }

  // Fall back to IP address
  const ip = req.ip || (req.socket as unknown as { remoteAddress?: string })?.remoteAddress || 'unknown';
  return `ip:${ip}`;
}

// Atomic sliding-window limiter for expensive, user-triggered regeneration.
// Redis stores one timestamp per accepted request and expires the key after one window.
const EXPENSIVE_ACTION_SCRIPT = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
redis.call('ZREMRANGEBYSCORE', key, '-inf', now - window)
local count = redis.call('ZCARD', key)
if count >= limit then
  local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
  return {0, math.max(1, tonumber(oldest[2]) + window - now)}
end
redis.call('ZADD', key, now, ARGV[4])
redis.call('PEXPIRE', key, window)
return {1, limit - count - 1}
`;

export function createSlidingWindowRateLimiter(windowMs: number, maxRequests: number) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const userId = (req as Request & { user?: { id?: string } }).user?.id;
    if (!userId) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }
    try {
      const result = await getRedisClient().eval(
        EXPENSIVE_ACTION_SCRIPT, 1, `rl:expensive-action:user:${userId}`,
        String(Date.now()), String(windowMs), String(maxRequests), randomUUID(),
      );
      if (!Array.isArray(result) || result.length !== 2) throw new Error('Invalid rate limit response');
      const [allowed, value] = result.map(Number);
      if ((allowed !== 0 && allowed !== 1) || !Number.isFinite(value) || value < 0) {
        throw new Error('Invalid rate limit response');
      }
      if (!allowed) {
        res.set('Retry-After', String(Math.ceil(value / 1000)));
        res.status(429).json({ success: false, message: 'Recommendation refresh limit exceeded', code: 'RATE_LIMIT_EXCEEDED' });
        return;
      }
      res.set('X-RateLimit-Limit', String(maxRequests));
      res.set('X-RateLimit-Remaining', String(value));
      next();
    } catch (error) {
      // Fail closed when Redis is unavailable: an unbounded LLM operation is unsafe.
      next(error);
    }
  };
}

// Pre-configured rate limiters for common endpoints
export const rateLimiters = {
  sse: createRateLimiter('sse'),
  streak: createRateLimiter('streak'),
  sync: createRateLimiter('sync'),
  xp: createRateLimiter('xp'),
  ai: createRateLimiter('ai'),
  embedding: createRateLimiter('embedding'),
  conceptPdf: createRateLimiter('conceptPdf'),
  resume: createRateLimiter('resume'),
  resumeRead: createRateLimiter('resumeRead'),
  resumeReadIngress: createRateLimiter('resumeReadIngress'),
  interviewAudio: createRateLimiter('interviewAudio'),
  analytics: createRateLimiter('analytics'),
  expensiveAction: createSlidingWindowRateLimiter(3_600_000, 5),
  default: createRateLimiter('default'),
};

// Helper to check rate limit without middleware
export async function checkRateLimit(
  endpointType: string,
  identifier: string,
  options: { redisTimeoutMs?: number } = {},
): Promise<RateLimitResult> {
  const config = ENDPOINT_CONFIGS[endpointType] || ENDPOINT_CONFIGS.default;
  const redis = getReadyRedisClient();
  if (!redis) {
    return { success: true, remaining: config.maxRequests, resetAt: Date.now() + config.windowMs };
  }
  const timeoutMs = Math.max(1, options.redisTimeoutMs ?? DEFAULT_RATE_LIMIT_REDIS_TIMEOUT_MS);

  try {
    const key = `${config.keyPrefix}:${identifier}`;
    const blockKey = `${key}:blocked`;

    const isBlocked = await withTimeout(redis.get(blockKey), timeoutMs, 'Redis checkRateLimit get timed out');
    if (isBlocked) {
      const ttl = await withTimeout(redis.ttl(blockKey), timeoutMs, 'Redis checkRateLimit ttl timed out');
      const retryMs = ttl > 0 ? ttl * 1000 : config.blockDurationMs;
      return {
        success: false,
        remaining: 0,
        resetAt: Date.now() + retryMs,
        retryAfterMs: retryMs,
      };
    }

    const currentCount = parseInt(
      (await withTimeout(redis.get(key), timeoutMs, 'Redis checkRateLimit count timed out')) || '0',
      10,
    );
    const ttl = await withTimeout(redis.ttl(key), timeoutMs, 'Redis checkRateLimit key ttl timed out');

    return {
      success: currentCount < config.maxRequests,
      remaining: Math.max(0, config.maxRequests - currentCount),
      resetAt: Date.now() + (ttl > 0 ? ttl * 1000 : config.windowMs),
    };
  } catch (err) {
    logger.warn('[rate-limit] checkRateLimit failed, failing open', { error: err });
    return { success: true, remaining: config.maxRequests, resetAt: Date.now() + config.windowMs };
  }
}
