import type { NextFunction, Request, Response } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearRateLimitStore,
  getRateLimitStoreSize,
  rateLimit,
} from '../../middleware/rateLimit.js';

function mockReqRes(ip = '127.0.0.1', userId?: string) {
  const headers = new Map<string, string>();
  const statusFn = vi.fn();
  const jsonFn = vi.fn();
  statusFn.mockReturnValue({ json: jsonFn });

  const req = {
    method: 'GET',
    ip,
    ...(userId ? { user: { id: userId } } : {}),
  } as unknown as Request;

  const res = {
    set: vi.fn((k: string, v: string) => {
      headers.set(k, v);
    }),
    status: statusFn,
  } as unknown as Response;

  const next = vi.fn() as unknown as NextFunction;
  return { req, res, next, headers, statusFn, jsonFn };
}

describe('rateLimit middleware (#969)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    clearRateLimitStore();
  });

  afterEach(() => {
    clearRateLimitStore();
    vi.useRealTimers();
  });

  it('rejects invalid windowMs, maxRequests, or maxEntries options upfront', () => {
    expect(() => rateLimit({ windowMs: 0, maxRequests: 5 })).toThrow(/windowMs/);
    expect(() => rateLimit({ windowMs: -100, maxRequests: 5 })).toThrow(/windowMs/);
    expect(() => rateLimit({ windowMs: Number.NaN, maxRequests: 5 })).toThrow(/windowMs/);
    expect(() => rateLimit({ windowMs: 1000, maxRequests: 0 })).toThrow(/maxRequests/);
    expect(() => rateLimit({ windowMs: 1000, maxRequests: Number.NaN })).toThrow(/maxRequests/);
    expect(() => rateLimit({ windowMs: 1000, maxRequests: 5, maxEntries: 0 })).toThrow(/maxEntries/);
  });

  it('enforces maxRequests within the window, sets rate limit headers, and resets after windowMs', () => {
    const mw = rateLimit({ windowMs: 10_000, maxRequests: 2, keyPrefix: 'test' });

    const r1 = mockReqRes('10.0.0.1');
    mw(r1.req, r1.res, r1.next);
    expect(r1.next).toHaveBeenCalledTimes(1);
    expect(r1.headers.get('X-RateLimit-Remaining')).toBe('1');

    const r2 = mockReqRes('10.0.0.1');
    mw(r2.req, r2.res, r2.next);
    expect(r2.next).toHaveBeenCalledTimes(1);
    expect(r2.headers.get('X-RateLimit-Remaining')).toBe('0');

    const r3 = mockReqRes('10.0.0.1');
    mw(r3.req, r3.res, r3.next);
    expect(r3.next).not.toHaveBeenCalled();
    expect(r3.statusFn).toHaveBeenCalledWith(429);
    expect(r3.headers.get('Retry-After')).toBe('10');

    vi.advanceTimersByTime(10_001);
    const r4 = mockReqRes('10.0.0.1');
    mw(r4.req, r4.res, r4.next);
    expect(r4.next).toHaveBeenCalledTimes(1);
    expect(r4.headers.get('X-RateLimit-Remaining')).toBe('1');
  });

  it('bounds the in-memory store to maxEntries and evicts expired/oldest keys', () => {
    const mw = rateLimit({ windowMs: 60_000, maxRequests: 5, maxEntries: 3 });

    for (let i = 1; i <= 5; i++) {
      const { req, res, next } = mockReqRes(`10.0.0.${i}`);
      mw(req, res, next);
      expect(next).toHaveBeenCalledTimes(1);
    }

    expect(getRateLimitStoreSize()).toBe(3);
  });
});
