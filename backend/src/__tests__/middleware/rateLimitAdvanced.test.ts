import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RateLimitBucketModel } from '../../shared/mongo/kvStore.js';
import { checkRateLimit, createRateLimiter } from '../../middleware/rateLimitAdvanced.js';

function createReqRes(ip = '127.0.0.1') {
  const headers = new Map<string, string>();
  const jsonFn = vi.fn();
  const statusFn = vi.fn(() => ({ json: jsonFn }));
  const req = { method: 'GET', ip, socket: { remoteAddress: ip } } as unknown as Request;
  const res = {
    set: vi.fn((k: string, v: string) => headers.set(k, v)),
    status: statusFn,
  } as unknown as Response;
  const next = vi.fn() as unknown as NextFunction;
  return { req, res, next, headers, statusFn, jsonFn };
}

describe('rateLimitAdvanced (MongoDB-backed with bounded in-memory fallback)', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    if (mongoose.connection.readyState === 1) {
      await RateLimitBucketModel.deleteMany({});
    }
  });

  it('enforces limits atomically via MongoDB and sets Retry-After when exceeded', async () => {
    const mw = createRateLimiter('sse'); // maxRequests: 5, windowMs: 60s
    for (let i = 0; i < 5; i++) {
      const ctx = createReqRes('10.0.1.1');
      await mw(ctx.req, ctx.res, ctx.next);
      expect(ctx.next).toHaveBeenCalledTimes(1);
      expect(ctx.headers.get('X-RateLimit-Limit')).toBe('5');
    }

    const blocked = createReqRes('10.0.1.1');
    await mw(blocked.req, blocked.res, blocked.next);
    expect(blocked.statusFn).toHaveBeenCalledWith(429);
    expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(0);

    // Subsequent request stays blocked while blockedUntil is active
    const stillBlocked = createReqRes('10.0.1.1');
    await mw(stillBlocked.req, stillBlocked.res, stillBlocked.next);
    expect(stillBlocked.statusFn).toHaveBeenCalledWith(429);
    expect((await checkRateLimit('sse', 'ip:10.0.1.1')).success).toBe(false);
  });

  it('falls back to bounded in-memory rate limiting when MongoDB errors', async () => {
    vi.spyOn(RateLimitBucketModel, 'findById').mockImplementationOnce(() => ({
      lean: async () => { throw new Error('MongoDB temporarily unavailable'); },
    }) as any);

    const mw = createRateLimiter('ai');
    const ctx = createReqRes('10.0.1.2');
    await mw(ctx.req, ctx.res, ctx.next);
    expect(ctx.next).toHaveBeenCalledTimes(1);
    expect(ctx.headers.get('X-RateLimit-Limit')).toBe('10');
  });

  it('fails open on checkRateLimit when MongoDB query throws', async () => {
    vi.spyOn(RateLimitBucketModel, 'findById').mockImplementationOnce(() => ({
      lean: async () => { throw new Error('MongoDB timeout'); },
    }) as any);

    const check = await checkRateLimit('ai', 'user:1');
    expect(check.success).toBe(true);
    expect(check.remaining).toBe(10);
  });
});
