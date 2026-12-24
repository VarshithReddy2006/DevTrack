// src/middleware/rateLimitAdvanced.ts — Atomic MongoDB-backed rate limiting (zero Redis dependency).

import mongoose from 'mongoose';
import type { Request, Response, NextFunction } from 'express';
import { RateLimitBucketModel } from '../shared/mongo/kvStore.js';
import { logger } from '../shared/logger.js';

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

const ENDPOINT_CONFIGS: Record<string, RateLimitConfig> = {
  sse: { windowMs: 60_000, maxRequests: 5, keyPrefix: 'rl:sse', blockDurationMs: 30_000, enableBurstHandling: true },
  streak: { windowMs: 60_000, maxRequests: 30, keyPrefix: 'rl:streak', blockDurationMs: 60_000, enableBurstHandling: true },
  sync: { windowMs: 300_000, maxRequests: 10, keyPrefix: 'rl:sync', blockDurationMs: 120_000, enableBurstHandling: false },
  xp: { windowMs: 60_000, maxRequests: 60, keyPrefix: 'rl:xp', blockDurationMs: 30_000, enableBurstHandling: true },
  ai: { windowMs: 60_000, maxRequests: 10, keyPrefix: 'rl:ai', blockDurationMs: 300_000, enableBurstHandling: false },
  embedding: { windowMs: 60_000, maxRequests: 20, keyPrefix: 'rl:embedding', blockDurationMs: 180_000, enableBurstHandling: false },
  conceptPdf: { windowMs: 60_000, maxRequests: 5, keyPrefix: 'rl:concept-pdf', blockDurationMs: 60_000, enableBurstHandling: false },
  resume: { windowMs: 300_000, maxRequests: 5, keyPrefix: 'rl:resume', blockDurationMs: 600_000, enableBurstHandling: false },
  resumeRead: { windowMs: 60_000, maxRequests: 120, keyPrefix: 'rl:resume-read', blockDurationMs: 30_000, enableBurstHandling: true },
  resumeReadIngress: { windowMs: 60_000, maxRequests: 600, keyPrefix: 'rl:resume-read-ingress', blockDurationMs: 30_000, enableBurstHandling: true },
  interviewAudio: { windowMs: 60_000, maxRequests: 180, keyPrefix: 'rl:interview-audio', blockDurationMs: 30_000, enableBurstHandling: true },
  default: { windowMs: 60_000, maxRequests: 100, keyPrefix: 'rl:default', blockDurationMs: 30_000, enableBurstHandling: true },
  analytics: { windowMs: 60_000, maxRequests: 30, keyPrefix: 'rl:analytics', blockDurationMs: 60_000, enableBurstHandling: true },
};

function getIdentifier(req: Request): string {
  const userId = (req as unknown as { user?: { id?: string } }).user?.id;
  if (userId) return `user:${userId}`;
  const ip = req.ip || (req.socket as unknown as { remoteAddress?: string })?.remoteAddress || 'unknown';
  return `ip:${ip}`;
}

export function createRateLimiter(endpointType: string) {
  const config = ENDPOINT_CONFIGS[endpointType] || ENDPOINT_CONFIGS.default;

  return async function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
    if (req.method === 'OPTIONS' || process.env.NODE_ENV === 'development' || mongoose.connection?.readyState !== 1) {
      next();
      return;
    }

    try {
      const identifier = getIdentifier(req);
      const now = Date.now();
      const nowDate = new Date(now);
      const key = `${config.keyPrefix}:${identifier}`;

      const existing = await RateLimitBucketModel.findById(key).lean();
      if (existing?.blockedUntil && existing.blockedUntil.getTime() > now) {
        const retryAfterSec = Math.max(1, Math.ceil((existing.blockedUntil.getTime() - now) / 1000));
        res.set('Retry-After', String(retryAfterSec));
        res.status(429).json({
          success: false,
          message: 'Too many requests. You have been temporarily blocked.',
          code: 'RATE_LIMIT_BLOCKED',
          retryAfter: retryAfterSec,
        });
        return;
      }

      const nextWindowExpires = new Date(now + config.windowMs);
      let bucket = await RateLimitBucketModel.findOneAndUpdate(
        { _id: key, expiresAt: { $gt: nowDate } },
        { $inc: { count: 1 } },
        { new: true }
      );

      if (!bucket) {
        bucket = await RateLimitBucketModel.findOneAndUpdate(
          { _id: key },
          { $set: { count: 1, blockedUntil: null, timestamps: [], expiresAt: nextWindowExpires } },
          { upsert: true, new: true }
        );
      }

      const currentCount = bucket?.count ?? 1;
      const resetAt = bucket?.expiresAt?.getTime() ?? now + config.windowMs;

      if (currentCount > config.maxRequests) {
        const blockedUntil = new Date(now + config.blockDurationMs);
        await RateLimitBucketModel.updateOne(
          { _id: key },
          { $set: { blockedUntil, expiresAt: new Date(Math.max(resetAt, blockedUntil.getTime())) } }
        );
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

      res.set('X-RateLimit-Limit', String(config.maxRequests));
      res.set('X-RateLimit-Remaining', String(Math.max(0, config.maxRequests - currentCount)));
      res.set('X-RateLimit-Reset', String(Math.ceil(resetAt / 1000)));
      next();
    } catch (err) {
      logger.warn('[rate-limit] MongoDB error, bypassing rate limit', { error: err });
      next();
    }
  };
}

export function createSlidingWindowRateLimiter(windowMs: number, maxRequests: number) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const userId = (req as Request & { user?: { id?: string } }).user?.id;
    if (!userId) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }
    try {
      const now = Date.now();
      const cutoff = now - windowMs;
      const key = `rl:expensive-action:user:${userId}`;
      const expiresAt = new Date(now + windowMs);

      // Atomic sliding-window trim + conditional append inside one findOneAndUpdate pipeline
      const doc = await RateLimitBucketModel.findOneAndUpdate(
        { _id: key },
        [
          {
            $set: {
              timestamps: {
                $filter: {
                  input: { $ifNull: ['$timestamps', []] },
                  as: 'ts',
                  cond: { $gt: ['$$ts', cutoff] },
                },
              },
              expiresAt,
            },
          },
        ] as any,
        { upsert: true, new: true }
      );
      const timestamps = doc?.timestamps ?? [];
      if (timestamps.length >= maxRequests) {
        const oldest = Math.min(...timestamps);
        const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
        res.set('Retry-After', String(retryAfterSec));
        res.status(429).json({
          success: false,
          message: 'Recommendation refresh limit exceeded',
          code: 'RATE_LIMIT_EXCEEDED',
        });
        return;
      }

      const pushed = await RateLimitBucketModel.findOneAndUpdate(
        { _id: key, [`timestamps.${maxRequests - 1}`]: { $exists: false } },
        { $push: { timestamps: now }, $set: { expiresAt } },
        { new: true }
      );
      if (!pushed) {
        res.set('Retry-After', String(Math.ceil(windowMs / 1000)));
        res.status(429).json({
          success: false,
          message: 'Recommendation refresh limit exceeded',
          code: 'RATE_LIMIT_EXCEEDED',
        });
        return;
      }
      res.set('X-RateLimit-Limit', String(maxRequests));
      res.set('X-RateLimit-Remaining', String(Math.max(0, maxRequests - pushed.timestamps.length)));
      next();
    } catch (error) {
      // Fail closed for expensive unbounded LLM operations
      next(error);
    }
  };
}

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

export async function checkRateLimit(endpointType: string, identifier: string): Promise<RateLimitResult> {
  if (mongoose.connection?.readyState !== 1) {
    return { success: true, remaining: 100, resetAt: Date.now() + 60_000 };
  }
  const config = ENDPOINT_CONFIGS[endpointType] || ENDPOINT_CONFIGS.default;
  const key = `${config.keyPrefix}:${identifier}`;
  const now = Date.now();
  const doc = await RateLimitBucketModel.findById(key).lean();
  if (doc?.blockedUntil && doc.blockedUntil.getTime() > now) {
    return {
      success: false,
      remaining: 0,
      resetAt: doc.blockedUntil.getTime(),
      retryAfterMs: doc.blockedUntil.getTime() - now,
    };
  }
  const active = doc && doc.expiresAt.getTime() > now;
  const count = active ? doc.count : 0;
  return {
    success: count < config.maxRequests,
    remaining: Math.max(0, config.maxRequests - count),
    resetAt: active ? doc.expiresAt.getTime() : now + config.windowMs,
  };
}
