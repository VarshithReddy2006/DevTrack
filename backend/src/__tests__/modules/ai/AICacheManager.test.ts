import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../../shared/logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

import { AICacheManager } from '../../../modules/ai/cache/AICacheManager';

describe('AICacheManager', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
    AICacheManager.clear();
    AICacheManager.setMaxCacheSize(100);
    AICacheManager.setDefaultTTL(5000);
  });

  afterEach(() => {
    vi.useRealTimers();
    AICacheManager.clear();
  });

  it('skips caching for zero or negative TTL while falling back to defaultTTL for omitted or non-finite TTL', () => {
    AICacheManager.set('k-zero', 'resp0', 'explain zero ttl', 'm', 'p', 'v1', 0);
    AICacheManager.set('k-neg', 'resp1', 'explain binary search', 'm', 'p', 'v1', -100);
    AICacheManager.set('k-omitted', 'resp2', 'explain merge sort', 'm', 'p', 'v1');
    AICacheManager.set('k-nan', 'resp3', 'explain quick sort', 'm', 'p', 'v1', Number.NaN);

    expect(AICacheManager.get('k-zero')).toBeNull();
    expect(AICacheManager.findSimilar('explain zero ttl')).toBeNull();
    expect(AICacheManager.get('k-neg')).toBeNull();
    expect(AICacheManager.findSimilar('explain binary search')).toBeNull();

    expect(AICacheManager.getEntry('k-omitted')?.ttl).toBe(5000);
    expect(AICacheManager.get('k-omitted')?.response).toBe('resp2');
    expect(AICacheManager.getEntry('k-nan')?.ttl).toBe(5000);
    expect(AICacheManager.findSimilar('explain quick sort')?.response).toBe('resp3');
  });

  it('skips expired entries in findSimilar, updates hits/LRU on hit, and tracks misses', () => {
    AICacheManager.setMaxCacheSize(2);
    AICacheManager.set('k1', 'resp1', 'explain binary search', 'm', 'p', 'v1', 500);
    AICacheManager.set('k2', 'resp2', 'explain merge sort', 'm', 'p', 'v1', 5000);

    // Advance past k1 TTL (500ms)
    vi.advanceTimersByTime(600);

    // k1 is expired, should not match and should be evicted
    expect(AICacheManager.findSimilar('explain binary search')).toBeNull();
    expect(AICacheManager.getEntry('k1')).toBeUndefined();
    expect(AICacheManager.getStats().missCount).toBe(1);

    // k2 is valid; findSimilar should hit and increment hitCount
    const hit = AICacheManager.findSimilar('explain merge sort');
    expect(hit?.response).toBe('resp2');
    expect(hit?.hitCount).toBe(1);
    expect(AICacheManager.getStats().hitCount).toBe(1);
  });

  it('validates maxCacheSize and defaultTTL inputs', () => {
    expect(() => AICacheManager.setMaxCacheSize(0)).toThrow(RangeError);
    expect(() => AICacheManager.setMaxCacheSize(-5)).toThrow(RangeError);
    expect(() => AICacheManager.setMaxCacheSize(Number.NaN)).toThrow(RangeError);
    expect(() => AICacheManager.setMaxCacheSize(2.5)).toThrow(RangeError);

    expect(() => AICacheManager.setDefaultTTL(0)).toThrow(RangeError);
    expect(() => AICacheManager.setDefaultTTL(-100)).toThrow(RangeError);
    expect(() => AICacheManager.setDefaultTTL(Number.NaN)).toThrow(RangeError);
  });
});
