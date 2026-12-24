import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.unmock('../../../modules/ai/provider/AIProviderAdapter');

vi.mock('../../../shared/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('../../../modules/ai/audit/AIResponseAuditLog', () => ({
  AIResponseAuditLog: { log: vi.fn().mockResolvedValue(undefined) },
}));

import { AIProviderAdapter } from '../../../modules/ai/provider/AIProviderAdapter';

describe('AIProviderAdapter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects empty or non-string prompts with 400 in generateResponse and streamResponse', async () => {
    await expect(AIProviderAdapter.generateResponse({ prompt: '   ' })).rejects.toMatchObject({ statusCode: 400 });
    await expect(AIProviderAdapter.generateResponse({ prompt: '' })).rejects.toMatchObject({ statusCode: 400 });

    const stream = AIProviderAdapter.streamResponse({ prompt: '  ' });
    await expect(stream.next()).rejects.toMatchObject({ statusCode: 400 });
  });

  it('returns null from getFromCache and resolves cleanly from setCache without Redis', async () => {
    await expect((AIProviderAdapter as any).getFromCache('k-any')).resolves.toBeNull();
    await expect((AIProviderAdapter as any).setCache('k-any', {
      content: 'ok',
      model: 'm',
      provider: 'groq',
      tokensUsed: 1,
      latency: 1,
      cached: false,
      fallbackTriggered: false,
    })).resolves.toBeUndefined();
  });

  it('caps tracked token usage history at 1000 entries', async () => {
    await AIProviderAdapter.clear();
    for (let i = 0; i < 1050; i++) {
      (AIProviderAdapter as any).trackTokenUsage('groq', 'llama-3.3-70b', 1);
    }
    const stats = AIProviderAdapter.getTokenUsageStats();
    expect(stats.totalTokens).toBe(1000);
  });
});
