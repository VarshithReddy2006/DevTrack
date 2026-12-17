import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pingMock = vi.fn();
const closeMock = vi.fn();

vi.mock('../../shared/redis/index.js', () => ({
  getRedisClient: () => ({ ping: (...args: unknown[]) => pingMock(...args) }),
}));

vi.mock('bullmq', () => ({
  Queue: class MockQueue {
    close = (...args: unknown[]) => closeMock(...args);
  },
}));

import { logger } from '../../shared/logger.js';
import { validateStartup } from '../../shared/startup-validation.js';

describe('validateStartup (#977)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('MONGODB_URI', 'mongodb://127.0.0.1:27017/devtrack-test');
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('REDIS_URL', 'redis://127.0.0.1:6379');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('times out a stalled redis.ping() and degrades cleanly without hanging', async () => {
    const warnSpy = vi.spyOn(logger, 'warn');
    pingMock.mockImplementation(() => new Promise(() => undefined));

    await expect(validateStartup({ redisTimeoutMs: 25 })).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledWith(
      '[StartupValidation] Redis/Queue validation failed - running without Redis',
      expect.any(Error),
    );
  });

  it('times out a stalled Queue.close() and degrades cleanly', async () => {
    const warnSpy = vi.spyOn(logger, 'warn');
    pingMock.mockResolvedValue('PONG');
    closeMock.mockImplementation(() => new Promise(() => undefined));

    await expect(validateStartup({ redisTimeoutMs: 25 })).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledWith(
      '[StartupValidation] Redis/Queue validation failed - running without Redis',
      expect.any(Error),
    );
  });

  it('verifies Redis and Queue bindings when healthy', async () => {
    const warnSpy = vi.spyOn(logger, 'warn');
    pingMock.mockResolvedValue('PONG');
    closeMock.mockResolvedValue(undefined);

    await expect(validateStartup({ redisTimeoutMs: 100 })).resolves.toBeUndefined();
    expect(pingMock).toHaveBeenCalledTimes(1);
    expect(closeMock).toHaveBeenCalledTimes(1);
    expect(warnSpy).not.toHaveBeenCalledWith(
      '[StartupValidation] Redis/Queue validation failed - running without Redis',
      expect.anything(),
    );
  });
});
