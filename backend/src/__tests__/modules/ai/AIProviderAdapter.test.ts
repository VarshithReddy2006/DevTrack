import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.unmock('../../../modules/ai/provider/AIProviderAdapter');

const redisMock = {
  status: 'ready',
  get: vi.fn(),
  set: vi.fn(),
  keys: vi.fn().mockResolvedValue([]),
  del: vi.fn(),
};

vi.mock('../../../shared/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('../../../shared/redis/index', () => ({
  getRedisClient: () => redisMock,
}));

vi.mock('../../../modules/ai/audit/AIResponseAuditLog', () => ({
  AIResponseAuditLog: { log: vi.fn().mockResolvedValue(undefined) },
}));

import { AIProviderAdapter } from '../../../modules/ai/provider/AIProviderAdapter';

describe('AIProviderAdapter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    redisMock.status = 'ready';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('rejects empty or non-string prompts with 400 in generateResponse and streamResponse', async () => {
    await expect(AIProviderAdapter.generateResponse({ prompt: '   ' })).rejects.toMatchObject({ statusCode: 400 });
    await expect(AIProviderAdapter.generateResponse({ prompt: '' })).rejects.toMatchObject({ statusCode: 400 });

    const stream = AIProviderAdapter.streamResponse({ prompt: '  ' });
    await expect(stream.next()).rejects.toMatchObject({ statusCode: 400 });
  });

  it('ignores cached payloads with empty content or missing required metadata and accepts valid entries', async () => {
    redisMock.get.mockResolvedValueOnce(JSON.stringify({ content: '   ', model: 'gpt-4o', provider: 'groq', tokensUsed: 10, latency: 5 }));
    expect(await (AIProviderAdapter as any).getFromCache('k-empty')).toBeNull();

    redisMock.get.mockResolvedValueOnce(JSON.stringify({ content: 'ok', tokensUsed: 10 }));
    expect(await (AIProviderAdapter as any).getFromCache('k-missing-meta')).toBeNull();

    redisMock.get.mockResolvedValueOnce(JSON.stringify({
      content: 'valid answer',
      model: 'llama-3.3-70b',
      provider: 'groq',
      tokensUsed: 42,
      latency: 120,
      cached: true,
      fallbackTriggered: false,
    }));
    const valid = await (AIProviderAdapter as any).getFromCache('k-valid');
    expect(valid).toMatchObject({
      content: 'valid answer',
      model: 'llama-3.3-70b',
      provider: 'groq',
      tokensUsed: 42,
      latency: 120,
    });
  });

  it('caps tracked token usage history at 1000 entries', async () => {
    await AIProviderAdapter.clear();
    for (let i = 0; i < 1050; i++) {
      (AIProviderAdapter as any).trackTokenUsage('groq', 'llama-3.3-70b', 1);
    }
    const stats = AIProviderAdapter.getTokenUsageStats();
    expect(stats.totalTokens).toBe(1000);
  });

  it('times out stalled Redis get/set operations instead of hanging', async () => {
    vi.useFakeTimers();
    redisMock.get.mockImplementation(() => new Promise(() => {}));
    redisMock.set.mockImplementation(() => new Promise(() => {}));

    const getPromise = (AIProviderAdapter as any).getFromCache('k-hang');
    await vi.advanceTimersByTimeAsync(1600);
    await expect(getPromise).resolves.toBeNull();

    const setPromise = (AIProviderAdapter as any).setCache('k-hang', {
      content: 'ok',
      model: 'm',
      provider: 'groq',
      tokensUsed: 1,
      latency: 1,
      cached: false,
      fallbackTriggered: false,
    });
    await vi.advanceTimersByTimeAsync(1600);
    await expect(setPromise).resolves.toBeUndefined();
  });
});
