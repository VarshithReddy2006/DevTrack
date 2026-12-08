import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  TokenPoolManager,
  parseRateLimitHeaders,
  QuotaExhaustedError,
  hashToken,
  isLeaseRefreshable,
  countActiveLeases,
  MAX_TIMEOUT_MS,
} from '../../../modules/sync/tokenPoolManager.service.js';

const redisMocks = vi.hoisted(() => ({
  isRedisConfigured: vi.fn(() => false),
  getRedisClient: vi.fn(),
}));

vi.mock('../../../shared/redis/client.js', () => ({
  isRedisConfigured: redisMocks.isRedisConfigured,
  getRedisClient: redisMocks.getRedisClient,
}));

describe('TokenPoolManager', () => {
  let manager: TokenPoolManager;
  let mockQueue: {
    pause: ReturnType<typeof vi.fn>;
    resume: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    manager = new TokenPoolManager();
    manager.reset();

    mockQueue = {
      pause: vi.fn().mockResolvedValue(undefined),
      resume: vi.fn().mockResolvedValue(undefined),
    };
    manager.setQueue(mockQueue as any);
  });

  afterEach(async () => {
    await manager.close();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('parseRateLimitHeaders', () => {
    it('extracts standard rate-limit headers correctly', () => {
      const headers = {
        'x-ratelimit-remaining': '4950',
        'x-ratelimit-limit': '5000',
        'x-ratelimit-reset': '1732200000',
      };

      const result = parseRateLimitHeaders(headers);
      expect(result.remaining).toBe(4950);
      expect(result.limit).toBe(5000);
      expect(result.resetEpochMs).toBe(1732200000 * 1000);
    });

    it('extracts retry-after integer seconds and computes reset timestamp', () => {
      const now = 1000000;
      vi.setSystemTime(now);

      const headers = {
        'retry-after': '120',
      };

      const result = parseRateLimitHeaders(headers);
      expect(result.resetEpochMs).toBe(now + 120000);
    });

    it('handles Fetch Headers object instance and case-insensitivity', () => {
      const headers = new Headers();
      headers.set('X-RateLimit-Remaining', '1234');
      headers.set('X-RateLimit-Limit', '5000');
      headers.set('X-RateLimit-Reset', '1800000000');

      const result = parseRateLimitHeaders(headers);
      expect(result.remaining).toBe(1234);
      expect(result.limit).toBe(5000);
      expect(result.resetEpochMs).toBe(1800000000 * 1000);
    });

    it('returns empty object when headers are missing or undefined', () => {
      expect(parseRateLimitHeaders(undefined)).toEqual({});
    });
  });

  describe('Token Rotation & Quota-Weighted Leasing', () => {
    it('leases the token with the highest remaining quota', async () => {
      manager.registerTokens('github', ['token-high', 'token-medium', 'token-low']);

      // Simulate different quota states
      await manager.recordResponse('github', 'token-high', { 'x-ratelimit-remaining': '4500' }, 200);
      await manager.recordResponse('github', 'token-medium', { 'x-ratelimit-remaining': '2000' }, 200);
      await manager.recordResponse('github', 'token-low', { 'x-ratelimit-remaining': '500' }, 200);

      const lease1 = await manager.leaseToken('github');
      expect(lease1?.token).toBe('token-high');
      await lease1?.release();

      // Lower token-high below token-medium
      await manager.recordResponse('github', 'token-high', { 'x-ratelimit-remaining': '1000' }, 200);

      const lease2 = await manager.leaseToken('github');
      expect(lease2?.token).toBe('token-medium');
      await lease2?.release();
    });

    it('rotates across tokens with equal or similar quota', async () => {
      manager.registerTokens('github', ['token-a', 'token-b', 'token-c']);

      await manager.recordResponse('github', 'token-a', { 'x-ratelimit-remaining': '5000' }, 200);
      await manager.recordResponse('github', 'token-b', { 'x-ratelimit-remaining': '5000' }, 200);
      await manager.recordResponse('github', 'token-c', { 'x-ratelimit-remaining': '5000' }, 200);

      const tokensSeen: string[] = [];
      for (let i = 0; i < 3; i++) {
        const lease = await manager.leaseToken('github');
        tokensSeen.push(lease!.token);
        await lease?.release();
      }

      // Should have rotated across different tokens
      const uniqueTokens = new Set(tokensSeen);
      expect(uniqueTokens.size).toBeGreaterThan(1);
    });

    it('skips exhausted tokens and leases the remaining valid token', async () => {
      manager.registerTokens('github', ['token-exhausted', 'token-active']);

      // Exhaust token-exhausted
      await manager.recordResponse(
        'github',
        'token-exhausted',
        { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor((Date.now() + 60000) / 1000)) },
        429
      );

      const lease = await manager.leaseToken('github');
      expect(lease?.token).toBe('token-active');
      await lease?.release();
    });
  });

  describe('Queue Backpressure & Delayed Resumption', () => {
    it('pauses queue when all tokens are exhausted and schedules delayed resume', async () => {
      const now = Date.now();
      const resetTime = now + 45000;
      manager.registerTokens('github', ['token-1', 'token-2']);

      // Exhaust token 1
      await manager.recordResponse('github', 'token-1', { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor(resetTime / 1000)) }, 429);
      expect(mockQueue.pause).not.toHaveBeenCalled();

      // Exhaust token 2 (now all tokens are exhausted)
      await manager.recordResponse('github', 'token-2', { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor(resetTime / 1000)) }, 429);

      expect(mockQueue.pause).toHaveBeenCalledTimes(1);
      expect(manager.isQueuePaused('github')).toBe(true);

      // Attempting to lease throws QuotaExhaustedError
      await expect(manager.leaseToken('github')).rejects.toThrow(QuotaExhaustedError);

      // Advance clock past reset time
      await vi.advanceTimersByTimeAsync(46000);

      // Queue should have resumed automatically
      expect(mockQueue.resume).toHaveBeenCalledTimes(1);
      expect(manager.isQueuePaused('github')).toBe(false);

      // Tokens should now be available again after reset
      const lease = await manager.leaseToken('github');
      expect(lease).not.toBeNull();
      await lease?.release();
    });

    it('correctly handles 429 HTTP status with default backoff when headers are missing', async () => {
      manager.registerTokens('github', ['token-solo']);

      // 429 without rate-limit headers
      await manager.recordResponse('github', 'token-solo', {}, 429);

      expect(mockQueue.pause).toHaveBeenCalled();
      const status = manager.getTokenStatuses('github')[0];
      expect(status.remaining).toBe(0);
      expect(status.resetEpochMs).toBeGreaterThan(Date.now());
    });

    it('prevents premature queue resumption when another platform is still rate-limited', async () => {
      const now = Date.now();
      manager.registerTokens('github', ['gh-tok']);
      manager.registerTokens('leetcode', ['lc-tok']);

      // GitHub rate limited for 1 hour
      await manager.triggerQueueBackpressure('github', now + 3600000);
      // LeetCode rate limited for 60 seconds
      await manager.triggerQueueBackpressure('leetcode', now + 60000);

      expect(mockQueue.pause).toHaveBeenCalled();
      expect(manager.isQueuePaused('github')).toBe(true);
      expect(manager.isQueuePaused('leetcode')).toBe(true);
      expect(manager.isQueuePaused()).toBe(true);

      // Advance time by 61 seconds so LeetCode resumes
      await vi.advanceTimersByTimeAsync(61000);

      // LeetCode should be unpaused, but GitHub still paused -> queue should NOT resume
      expect(manager.isQueuePaused('leetcode')).toBe(false);
      expect(manager.isQueuePaused('github')).toBe(true);
      expect(mockQueue.resume).not.toHaveBeenCalled();

      // Advance time by another hour so GitHub resumes
      await vi.advanceTimersByTimeAsync(3600000);

      // Now all platforms are clear -> queue should resume
      expect(manager.isQueuePaused('github')).toBe(false);
      expect(manager.isQueuePaused()).toBe(false);
      expect(mockQueue.resume).toHaveBeenCalledTimes(1);
    });
  });

  describe('Concurrency & Lease Release', () => {
    it('tracks inFlight count and decrements properly upon release', async () => {
      manager.registerTokens('github', ['token-conc']);

      const lease1 = await manager.leaseToken('github');
      const statusesDuring = manager.getTokenStatuses('github');
      expect(statusesDuring[0].inFlight).toBe(1);

      await lease1?.release();
      const statusesAfter = manager.getTokenStatuses('github');
      expect(statusesAfter[0].inFlight).toBe(0);

      // Re-releasing is safe and idempotent
      await lease1?.release();
      expect(manager.getTokenStatuses('github')[0].inFlight).toBe(0);
    });

    it('returns null if no tokens are configured for platform', async () => {
      const lease = await manager.leaseToken('unknown-platform');
      expect(lease).toBeNull();
    });

    it('does not refresh an expired lease or a lease with an invalid expiry', () => {
      expect(isLeaseRefreshable(10_001, 10_000)).toBe(true);
      expect(isLeaseRefreshable(10_000, 10_000)).toBe(false);
      expect(isLeaseRefreshable(Number.NaN, 10_000)).toBe(false);
      expect(countActiveLeases([9_999, 10_001, 10_000], 10_000)).toBe(1);
      expect(countActiveLeases([10_001, 10_001], 10_000)).toBe(2);
    });

    it('produces safe masked token hashes', () => {
      const hash1 = hashToken('ghp_secret_token_123');
      const hash2 = hashToken('ghp_secret_token_123');
      const hash3 = hashToken('ghp_secret_token_456');

      expect(hash1).toBe(hash2);
      expect(hash1).not.toBe(hash3);
      expect(hash1.length).toBe(12);
      expect(hash1).not.toContain('secret');
    });
  });

  describe('Distributed Redis Sync & Post-Sync Quota Restoration', () => {
    it('batches Redis reads and falls back safely for malformed values', async () => {
      const hmget = vi.fn();
      const pipelineExec = vi.fn()
        .mockResolvedValueOnce([
          [null, ['not-a-number', '-1', 'NaN', '0']],
          [null, ['2500', '0', '3', '0']],
        ])
        .mockResolvedValueOnce([[null, 0], [null, 3]]);
      const evalMock = vi.fn()
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(0);
      const mockRedis = {
        pipeline: vi.fn(() => ({ hmget, eval: vi.fn(), exec: pipelineExec })),
        eval: evalMock,
        hincrby: vi.fn().mockResolvedValue(1),
        hset: vi.fn().mockResolvedValue(1),
      };

      redisMocks.isRedisConfigured.mockReturnValue(true);
      redisMocks.getRedisClient.mockReturnValue(mockRedis as any);
      manager.registerTokens('github', ['token-malformed', 'token-valid']);

      const lease = await manager.leaseToken('github');

      expect(lease).not.toBeNull();
      expect(mockRedis.pipeline).toHaveBeenCalledTimes(2);
      expect(hmget).toHaveBeenCalledTimes(2);
      expect(manager.getTokenStatuses('github')).toEqual(expect.arrayContaining([
        expect.objectContaining({ token: 'token-malformed', remaining: 5000, resetEpochMs: 0, inFlight: 1 }),
        expect.objectContaining({ token: 'token-valid', remaining: 2500, resetEpochMs: 0, inFlight: 3 }),
      ]));
      await lease?.release();
      redisMocks.isRedisConfigured.mockReturnValue(false);
    });

    it('recovers expired lease ownership without resetting a newer lease', async () => {
      const pipelineExec = vi.fn()
        .mockResolvedValueOnce([[null, ['5000', '0', '4', '0']]])
        .mockResolvedValueOnce([[null, 0]]);
      const evalMock = vi.fn()
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(0);
      const mockRedis = {
        pipeline: vi.fn(() => ({ hmget: vi.fn(), eval: vi.fn(), exec: pipelineExec })),
        eval: evalMock,
      };

      redisMocks.isRedisConfigured.mockReturnValue(true);
      redisMocks.getRedisClient.mockReturnValue(mockRedis as any);
      manager.registerTokens('github', ['token-stale']);

      const lease = await manager.leaseToken('github');

      expect(lease).not.toBeNull();
      expect(manager.getTokenStatuses('github')[0].inFlight).toBe(1);

      const newerLease = await manager.leaseToken('github');
      expect(newerLease).not.toBeNull();
      await lease?.release();
      expect(manager.getTokenStatuses('github')[0].inFlight).toBe(1);
      await newerLease?.release();
      expect(manager.getTokenStatuses('github')[0].inFlight).toBe(0);
      redisMocks.isRedisConfigured.mockReturnValue(false);
    });

    it('restores expired token quotas after Redis hmget sync and persists restored quota to Redis', async () => {
      const now = Date.now();
      const expiredReset = now - 5000;
      const pipelineExec = vi.fn()
        .mockResolvedValueOnce([[null, ['0', String(expiredReset), '0', '0']]])
        .mockResolvedValueOnce([[null, 0]]);
      const mockRedis = {
        pipeline: vi.fn(() => ({
          hmget: vi.fn(),
          eval: vi.fn(),
          exec: pipelineExec,
        })),
        eval: vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(0),
        hmset: vi.fn().mockResolvedValue('OK'),
        hincrby: vi.fn().mockResolvedValue(1),
        hset: vi.fn().mockResolvedValue(1),
        expire: vi.fn().mockResolvedValue(1),
      };

      redisMocks.isRedisConfigured.mockReturnValue(true);
      redisMocks.getRedisClient.mockReturnValue(mockRedis as any);

      manager.registerTokens('github', ['token-expired-in-redis']);

      const lease = await manager.leaseToken('github');
      expect(lease).not.toBeNull();
      expect(lease?.token).toBe('token-expired-in-redis');
      expect(mockQueue.pause).not.toHaveBeenCalled();
      expect(mockRedis.hmset).toHaveBeenCalledWith(
        expect.stringContaining('token_pool:github:'),
        { remaining: '5000', resetEpochMs: '0' },
      );

      await lease?.release();
      redisMocks.isRedisConfigured.mockReturnValue(false);
    });

    it('skips Redis when client status is disconnected or reconnecting (#924)', async () => {
      const pipeline = vi.fn();
      redisMocks.isRedisConfigured.mockReturnValue(true);
      redisMocks.getRedisClient.mockReturnValue({ status: 'reconnecting', pipeline } as any);

      manager.registerTokens('github', ['token-local-fallback']);
      const lease = await manager.leaseToken('github');

      expect(lease?.token).toBe('token-local-fallback');
      expect(pipeline).not.toHaveBeenCalled();
      await lease?.release();
      redisMocks.isRedisConfigured.mockReturnValue(false);
    });

    it('clamps backpressure timers exceeding 32-bit max and re-arms until resetEpochMs (#924)', async () => {
      const now = 1_000_000;
      vi.setSystemTime(now);
      const farReset = now + MAX_TIMEOUT_MS + 60_000;

      manager.registerTokens('github', ['token-far-reset']);
      await manager.triggerQueueBackpressure('github', farReset);

      expect(manager.isQueuePaused('github')).toBe(true);
      expect(mockQueue.resume).not.toHaveBeenCalled();

      // Advance past first clamped MAX_TIMEOUT_MS chunk; should re-arm, not resume yet
      await vi.advanceTimersByTimeAsync(MAX_TIMEOUT_MS);
      expect(manager.isQueuePaused('github')).toBe(true);
      expect(mockQueue.resume).not.toHaveBeenCalled();

      // Advance remaining 60_000 ms; now resetEpochMs is reached and queue resumes
      await vi.advanceTimersByTimeAsync(60_000);
      expect(manager.isQueuePaused('github')).toBe(false);
      expect(mockQueue.resume).toHaveBeenCalledTimes(1);
    });

    it('catches errors when resumeQueue rejects inside backpressure timer (#924)', async () => {
      const now = 1_000_000;
      vi.setSystemTime(now);
      const resumeSpy = vi.spyOn(manager, 'resumeQueue').mockRejectedValueOnce(new Error('resume failed'));

      manager.registerTokens('github', ['token-resume-err']);
      await manager.triggerQueueBackpressure('github', now + 5_000);

      await expect(vi.advanceTimersByTimeAsync(5_000)).resolves.not.toThrow();
      expect(resumeSpy).toHaveBeenCalledWith('github');
    });
  });
});
