import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EmbeddingProviderAdapter } from './EmbeddingProviderAdapter.js';

vi.unmock('./EmbeddingProviderAdapter.js');

const { openai, gemini } = vi.hoisted(() => ({
  openai: vi.fn(async ({ input }: { input: string[] }) => ({
    data: input.map((text, index) => ({
      index,
      embedding: Array(1536).fill(text.charCodeAt(text.length - 1)),
    })).reverse(),
  })),
  gemini: vi.fn(async () => ({ embedding: { values: Array(3072).fill(2) } })),
}));

vi.mock('openai', () => ({ default: class { embeddings = { create: openai }; } }));
vi.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: class { getGenerativeModel() { return { embedContent: gemini }; } },
}));

const owner = { scope: 'user', userId: '000000000000000000000001' } as const;
const otherOwner = { scope: 'user', userId: '000000000000000000000002' } as const;

beforeEach(() => {
  vi.stubEnv('OPENAI_API_KEY', 'synthetic-test-key');
  vi.stubEnv('GEMINI_API_KEY', '');
  vi.clearAllMocks();
});
afterEach(() => vi.unstubAllEnvs());

describe('embedding cache identity (bounded in-memory LRU)', () => {
  it('separates full text, tenant and model in the bounded LRU cache', async () => {
    const adapter = new EmbeddingProviderAdapter();
    const prefix = 'x'.repeat(500);
    const texts = [prefix + 'a', prefix + 'b'];

    // First batch call misses cache and hits OpenAI once.
    const vectors = await adapter.generateEmbeddingBatch(texts, owner);
    expect(vectors.map(result => result.vector[0])).toEqual([97, 98]);
    expect(openai).toHaveBeenCalledTimes(1);

    // Repeating with the same owner, texts, and model hits the LRU cache (no extra API call).
    expect(await adapter.generateEmbeddingBatch(texts, owner)).toEqual(vectors);
    expect(openai).toHaveBeenCalledTimes(1);

    // A different tenant does NOT share cached vectors.
    await adapter.generateEmbedding(texts[0], otherOwner);
    expect(openai).toHaveBeenCalledTimes(2);

    // A different provider/model does NOT share cached vectors.
    vi.stubEnv('OPENAI_API_KEY', '');
    vi.stubEnv('GEMINI_API_KEY', 'synthetic-gemini-key');
    expect(await adapter.generateEmbedding(texts[0], owner)).toMatchObject({
      provider: 'gemini', model: 'gemini-embedding-2', dimensions: 3072,
    });
    expect(gemini).toHaveBeenCalledOnce();
    // Repeating with Gemini hits the cache for that model.
    expect(await adapter.generateEmbedding(texts[0], owner)).toMatchObject({
      provider: 'gemini', model: 'gemini-embedding-2', dimensions: 3072,
    });
    expect(gemini).toHaveBeenCalledOnce();
  });

  it('rejects wrong-dimension provider responses and falls back without caching placeholders', async () => {
    openai.mockResolvedValueOnce({
      data: [{ index: 0, embedding: [5] }],
    } as any);
    openai.mockResolvedValueOnce({
      data: [{ index: 0, embedding: [5] }],
    } as any);
    openai.mockResolvedValueOnce({
      data: [{ index: 0, embedding: [5] }],
    } as any);

    const adapter = new EmbeddingProviderAdapter();
    const fallback = await adapter.generateEmbedding('bad-dim-input', owner);
    expect(fallback.model).toBe('deterministic-fallback-v1');
    expect(fallback.vector).toHaveLength(1536);

    // Placeholder must NOT have been cached: next valid call hits OpenAI again and returns real vector.
    const recovered = await adapter.generateEmbedding('bad-dim-input', owner);
    expect(recovered.provider).toBe('openai');
    expect(recovered.vector).toHaveLength(1536);
    expect(openai).toHaveBeenCalledTimes(4);
  });

  it('keeps inputs without a scope and placeholder results out of cache', async () => {
    const adapter = new EmbeddingProviderAdapter();
    await adapter.generateEmbedding('transient-unscoped');
    await adapter.generateEmbedding('transient-unscoped');
    expect(openai).toHaveBeenCalledTimes(2);

    vi.stubEnv('OPENAI_API_KEY', '');
    const vectors = await adapter.generateEmbeddingBatch(['same length A', 'same length B'], owner);
    expect(vectors[0].vector).not.toEqual(vectors[1].vector);
    expect(openai).toHaveBeenCalledTimes(2);
  });
});
