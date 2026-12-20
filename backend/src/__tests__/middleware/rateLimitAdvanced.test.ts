import type { NextFunction, Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const redisState = vi.hoisted(() => ({
  configured: true,
  client: null as Record<string, unknown> | null,
}));

vi.mock('../../shared/redis/client.js', () => ({
  isRedisConfigured: () => redisState.configured,
  getRedisClient: () => redisState.client,
}));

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

describe('rateLimitAdvanced (#989)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    redisState.configured = true;
  });

  it('fails open when Redis is reconnecting or stalled without hanging', async () => {
    const get = vi.fn(() => new Promise(() => undefined));
    redisState.client = { status: 'reconnecting', get, incr: vi.fn(), ttl: vi.fn() };

    const mw = createRateLimiter('ai', { redisTimeoutMs: 20 });
    const ctx1 = createReqRes();
    await mw(ctx1.req, ctx1.res, ctx1.next);
    expect(ctx1.next).toHaveBeenCalledTimes(1);
    expect(get).not.toHaveBeenCalled();

    redisState.client = { status: 'ready', get, incr: vi.fn(), ttl: vi.fn() };
    const ctx2 = createReqRes();
    await mw(ctx2.req, ctx2.res, ctx2.next);
    expect(ctx2.next).toHaveBeenCalledTimes(1);

    const check = await checkRateLimit('ai', 'user:1', { redisTimeoutMs: 20 });
    expect(check.success).toBe(true);
  });

  it('repairs keys with ttl === -1 and clamps negative Retry-After on expired/unexpiring blockKeys', async () => {
    const pexpire = vi.fn().mockResolvedValue(1);
    redisState.client = {
      status: 'ready',
      get: vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce('1'),
      incr: vi.fn().mockResolvedValue(2),
      ttl: vi.fn().mockResolvedValueOnce(-1).mockResolvedValueOnce(-2),
      pexpire,
      set: vi.fn().mockResolvedValue('OK'),
    };

    const mw = createRateLimiter('ai', { redisTimeoutMs: 50 });

    // First call: ttl === -1 on rate-limit key triggers pexpire repair
    const ctx1 = createReqRes('10.0.0.5');
    await mw(ctx1.req, ctx1.res, ctx1.next);
    expect(pexpire).toHaveBeenCalledWith('rl:ai:ip:10.0.0.5', 60_000);
    expect(ctx1.next).toHaveBeenCalledTimes(1);

    // Second call: blockKey ttl === -2 clamps Retry-After to positive fallback
    const ctx2 = createReqRes('10.0.0.5');
    await mw(ctx2.req, ctx2.res, ctx2.next);
    expect(ctx2.statusFn).toHaveBeenCalledWith(429);
    expect(Number(ctx2.headers.get('Retry-After'))).toBeGreaterThan(0);
  });

  it('uses atomic Lua eval when available and coalesces concurrent TTL repairs without resetting active windows', async () => {
    const evalMock = vi.fn().mockResolvedValue([1, 60_000]);
    redisState.client = {
      status: 'ready',
      get: vi.fn().mockResolvedValue(null),
      incr: vi.fn(),
      ttl: vi.fn(),
      eval: evalMock,
    };

    const mw = createRateLimiter('ai', { redisTimeoutMs: 50 });
    const ctxEval = createReqRes('10.0.0.6');
    await mw(ctxEval.req, ctxEval.res, ctxEval.next);
    expect(evalMock).toHaveBeenCalledTimes(1);
    expect(redisState.client.incr).not.toHaveBeenCalled();
    expect(ctxEval.next).toHaveBeenCalledTimes(1);

    // Concurrent requests without eval when key initially has ttl === -1: pexpire must run at most once
    let ttlCalls = 0;
    const pexpireConcurrent = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 15));
      return 1;
    });
    redisState.client = {
      status: 'ready',
      get: vi.fn().mockResolvedValue(null),
      incr: vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2),
      ttl: vi.fn().mockImplementation(async () => {
        ttlCalls += 1;
        return ttlCalls <= 3 ? -1 : 45;
      }),
      pexpire: pexpireConcurrent,
      set: vi.fn().mockResolvedValue('OK'),
    };

    const c1 = createReqRes('10.0.0.7');
    const c2 = createReqRes('10.0.0.7');
    await Promise.all([mw(c1.req, c1.res, c1.next), mw(c2.req, c2.res, c2.next)]);
    expect(pexpireConcurrent).toHaveBeenCalledTimes(1);
    expect(c1.next).toHaveBeenCalledTimes(1);
    expect(c2.next).toHaveBeenCalledTimes(1);

    // Active window with positive TTL (even if currentCount === 1) must not call pexpire
    const pexpireActive = vi.fn();
    redisState.client = {
      status: 'ready',
      get: vi.fn().mockResolvedValue(null),
      incr: vi.fn().mockResolvedValue(1),
      ttl: vi.fn().mockResolvedValue(42),
      pexpire: pexpireActive,
    };
    const c3 = createReqRes('10.0.0.8');
    await mw(c3.req, c3.res, c3.next);
    expect(pexpireActive).not.toHaveBeenCalled();
  });
});
