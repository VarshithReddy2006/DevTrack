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

  it('rejects empty or non-string prompts in generateResponse and streamResponse', async () => {
    await expect(AIProviderAdapter.generateResponse({ prompt: '   ' })).rejects.toThrow('non-empty string');
    await expect(AIProviderAdapter.generateResponse({ prompt: '' })).rejects.toThrow('non-empty string');

    const stream = AIProviderAdapter.streamResponse({ prompt: '  ' });
    await expect(stream.next()).rejects.toThrow('non-empty string');
  });

  it('ignores malformed cached payloads lacking a string content field', async () => {
    redisMock.get.mockResolvedValueOnce(JSON.stringify({ model: 'gpt-4o', tokensUsed: 10 }));

    const result = await (AIProviderAdapter as any).getFromCache('k1');
    expect(result).toBeNull();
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
