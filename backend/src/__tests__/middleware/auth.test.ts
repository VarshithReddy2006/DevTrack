import type { NextFunction, Request, Response } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const verifyTokenMock = vi.fn();
const findOneMock = vi.fn();
const syncClerkUserMock = vi.fn();
const loggerWarnMock = vi.fn();

vi.mock('@clerk/backend', () => ({
  verifyToken: (...args: unknown[]) => verifyTokenMock(...args),
}));

vi.mock('../../db/models/index.js', () => ({
  User: {
    findOne: (...args: unknown[]) => findOneMock(...args),
  },
}));

vi.mock('../../services/auth/ClerkUserSyncService.js', () => ({
  syncClerkUser: (...args: unknown[]) => syncClerkUserMock(...args),
}));

vi.mock('../../shared/logger.js', () => ({
  logger: {
    warn: (...args: unknown[]) => loggerWarnMock(...args),
    error: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  },
}));

import { authMiddleware, clearAuthUserCache, extractBearerToken } from '../../middleware/auth.js';

function createReqRes(authorization?: string) {
  const statusFn = vi.fn();
  const jsonFn = vi.fn();
  statusFn.mockReturnValue({ json: jsonFn });
  const req = {
    headers: authorization !== undefined ? { authorization } : {},
  } as unknown as Request;
  const res = {
    status: statusFn,
    json: jsonFn,
  } as unknown as Response;
  const next = vi.fn() as unknown as NextFunction;
  return { req, res, next, statusFn };
}

describe('authMiddleware (#970)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearAuthUserCache();
    vi.stubEnv('CLERK_SECRET_KEY', 'sk_test_fixture');
  });

  afterEach(() => {
    clearAuthUserCache();
    vi.unstubAllEnvs();
  });

  it('extracts Bearer tokens with case-insensitive scheme and extra whitespace', () => {
    expect(extractBearerToken('Bearer tok_123')).toBe('tok_123');
    expect(extractBearerToken('bearer   tok_456  ')).toBe('tok_456');
    expect(extractBearerToken('Basic abc')).toBeNull();
    expect(extractBearerToken('Bearer ')).toBeNull();
    expect(extractBearerToken(undefined)).toBeNull();
  });

  it('coalesces concurrent User.findOne and syncClerkUser calls for the same clerkId', async () => {
    verifyTokenMock.mockResolvedValue({ sub: 'clerk_concurrent', exp: Math.floor(Date.now() / 1000) + 300 });
    findOneMock.mockReturnValue({
      select: () => ({ lean: async () => null }),
    });
    syncClerkUserMock.mockImplementation(async () => {
      await new Promise(resolve => setTimeout(resolve, 25));
      return {
        id: 'mongo_1',
        email: 'a@example.com',
        username: 'user1',
        role: 'user',
      };
    });

    const runs = Array.from({ length: 8 }, () => {
      const ctx = createReqRes('bearer   valid-token');
      return authMiddleware[0](ctx.req, ctx.res, ctx.next).then(() => ctx);
    });

    const results = await Promise.all(runs);
    expect(syncClerkUserMock).toHaveBeenCalledTimes(1);
    expect(findOneMock).toHaveBeenCalledTimes(1);
    for (const ctx of results) {
      expect(ctx.next).toHaveBeenCalledTimes(1);
      expect((ctx.req as Request & { user?: { id: string } }).user?.id).toBe('mongo_1');
    }
  });

  it('returns 401 unauthorized when syncClerkUser returns null or missing id', async () => {
    verifyTokenMock.mockResolvedValue({ sub: 'clerk_missing', exp: Math.floor(Date.now() / 1000) + 300 });
    findOneMock.mockReturnValue({
      select: () => ({ lean: async () => null }),
    });
    syncClerkUserMock.mockResolvedValue(null);

    const ctx = createReqRes('Bearer valid-token');
    await authMiddleware[0](ctx.req, ctx.res, ctx.next);

    expect(ctx.next).not.toHaveBeenCalled();
    expect(ctx.statusFn).toHaveBeenCalledWith(401);
  });

  it('logs an actionable warning when a Clerk test token hits a live secret key', async () => {
    vi.stubEnv('CLERK_SECRET_KEY', 'sk_live_fixture');
    verifyTokenMock.mockRejectedValue(new Error('Invalid JWT signature'));
    const header = Buffer.from(JSON.stringify({ alg: 'RS256' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({ iss: 'https://nice-crayfish-32.clerk.accounts.dev', sub: 'user_test' })
    ).toString('base64url');
    const ctx = createReqRes(`Bearer ${header}.${payload}.sig`);

    await authMiddleware[0](ctx.req, ctx.res, ctx.next);

    expect(ctx.next).not.toHaveBeenCalled();
    expect(ctx.statusFn).toHaveBeenCalledWith(401);
    expect(loggerWarnMock).toHaveBeenCalledWith(
      'auth_clerk_instance_mismatch',
      expect.objectContaining({
        error: expect.stringContaining('nice-crayfish-32.clerk.accounts.dev'),
      })
    );
  });
});
