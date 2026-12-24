import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { logger } from '../../shared/logger.js';
import { validateStartup } from '../../shared/startup-validation.js';

describe('validateStartup (zero-Redis MongoDB architecture)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('MONGODB_URI', 'mongodb://127.0.0.1:27017/devtrack-test');
    vi.stubEnv('NODE_ENV', 'test');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('succeeds without REDIS_URL or REDIS_HOST configured', async () => {
    const warnSpy = vi.spyOn(logger, 'warn');
    vi.stubEnv('REDIS_URL', '');
    vi.stubEnv('REDIS_HOST', '');

    await expect(validateStartup()).resolves.toBeUndefined();
    expect(warnSpy).not.toHaveBeenCalledWith(
      expect.stringContaining('Redis'),
      expect.anything(),
    );
  });

  it('ignores leftover REDIS_URL without attempting any Redis connection', async () => {
    const warnSpy = vi.spyOn(logger, 'warn');
    vi.stubEnv('REDIS_URL', 'redis://127.0.0.1:6379');

    await expect(validateStartup({ redisTimeoutMs: 25 })).resolves.toBeUndefined();
    expect(warnSpy).not.toHaveBeenCalledWith(
      expect.stringContaining('Redis/Queue validation failed'),
      expect.anything(),
    );
  });

  it('does not require Redis in production mode', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('CORS_ORIGIN', 'https://dev-track.app');
    vi.stubEnv('CLERK_SECRET_KEY', 'sk_test_dummy');
    vi.stubEnv('CLERK_PUBLISHABLE_KEY', 'pk_test_dummy');
    vi.stubEnv('METRICS_TOKEN', 'dummy-metrics-token-value');
    vi.stubEnv('REDIS_URL', '');
    vi.stubEnv('REDIS_HOST', '');

    await expect(validateStartup()).resolves.toBeUndefined();
  });
});
