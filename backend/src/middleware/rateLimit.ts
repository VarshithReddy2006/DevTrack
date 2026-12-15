// ============================================================================
// rateLimit.ts - Simple in-memory rate limiter
// ============================================================================
// No external dependencies. Uses a Map of timestamps per key.
// Suitable for single-process deployments.
// ============================================================================

import type { Request, Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from './auth.js';

interface RateLimitOptions {
  windowMs: number;     // Time window in ms
  maxRequests: number;  // Max requests per window
  message?: string;
  keyPrefix?: string;
}

const requestCounts = new Map<string, { count: number; resetAt: number }>();

// Cleanup stale entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, val] of requestCounts) {
    if (now > val.resetAt) requestCounts.delete(key);
  }
}, 5 * 60 * 1000);

export function rateLimit(options: RateLimitOptions) {
  const { windowMs, maxRequests, message = 'Too many requests. Please try again later.', keyPrefix } = options;

  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method === 'OPTIONS' || process.env.NODE_ENV === 'development') {
      next();
      return;
    }

    const authReq = req as AuthenticatedRequest;
    const identifier = authReq.user?.id || req.ip || 'anonymous';
    const key = keyPrefix ? `${keyPrefix}:${identifier}` : identifier;
    const now = Date.now();

    const entry = requestCounts.get(key);

    if (!entry || now > entry.resetAt) {
      // New window
      const resetAt = now + windowMs;
      requestCounts.set(key, { count: 1, resetAt });
      res.set('X-RateLimit-Limit', String(maxRequests));
      res.set('X-RateLimit-Remaining', String(Math.max(0, maxRequests - 1)));
      res.set('X-RateLimit-Reset', String(Math.ceil(resetAt / 1000)));
      next();
      return;
    }

    if (entry.count >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.set('Retry-After', String(retryAfterSec));
      res.set('X-RateLimit-Limit', String(maxRequests));
      res.set('X-RateLimit-Remaining', '0');
      res.set('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));
      res.status(429).json({
        success: false,
        error: message,
        message,
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfter: retryAfterSec,
      });
      return;
    }

    entry.count++;
    res.set('X-RateLimit-Limit', String(maxRequests));
    res.set('X-RateLimit-Remaining', String(Math.max(0, maxRequests - entry.count)));
    res.set('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));
    next();
  };
}
