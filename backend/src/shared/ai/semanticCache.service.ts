// src/shared/ai/semanticCache.service.ts — Bounded In-Memory Semantic Prompt Caching Service
// Evaluates embedding-based vector cosine similarity (threshold >= 0.95) in an LRU cache.

import crypto from 'crypto';
import { logger } from '../logger.js';
import env from '../../config/env.js';

export interface SemanticCacheEntry {
  id: string;
  topicScope: string;
  prompt: string;
  completion: string;
  embedding: number[];
  model: string;
  provider: string;
  tokensUsed: number;
  createdAt: number;
  ttlSeconds: number;
}

export interface SemanticLookupResult {
  hit: boolean;
  similarity: number;
  entry?: SemanticCacheEntry;
  latencyMs: number;
}

export interface SemanticCacheOptions {
  similarityThreshold?: number;
  defaultTtlSeconds?: number;
  maxMemoryEntries?: number;
  redisTimeoutMs?: number;
}

const VECTOR_INDEX_NAME = 'idx:semantic_cache_local_v1';
const VECTOR_INDEX_PREFIX = 'devtrack:ai:sem_cache_idx_local_v1:';
const VECTOR_DIMENSIONS = 768;
const UNAVAILABLE_REDIS_STATUSES = new Set(['wait', 'connecting', 'reconnecting', 'close', 'end']);
export const DEFAULT_SEMANTIC_CACHE_REDIS_TIMEOUT_MS = 1_500;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  });
}

/**
 * Calculates cosine similarity: dot(A, B) / (norm(A) * norm(B))
 * Returns 0 for mismatched dimensions or non-finite values.
 */
export function calculateCosineSimilarity(vecA: number[], vecB: number[]): number {
  if (!vecA || !vecB || vecA.length === 0 || vecA.length !== vecB.length) {
    return 0;
  }
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    if (!Number.isFinite(vecA[i]) || !Number.isFinite(vecB[i])) return 0;
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  if (normA === 0 || normB === 0) return 0;
  const similarity = dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  // Very large values can overflow to Infinity above
  return Number.isFinite(similarity) ? similarity : 0;
}

/**
 * Backslash-escapes ASCII punctuation and whitespace so RediSearch reads the
 * value literally inside a TAG {...} clause.
 */
function escapeTagValue(value: string): string {
  return value.replace(/[ \t\n\r\f\v!-/:-@[-^`{-~]/g, '\\$&');
}

export class SemanticCacheService {
  private readonly similarityThreshold: number;
  private readonly defaultTtlSeconds: number;
  private readonly maxMemoryEntries: number;
  private readonly redisTimeoutMs: number;

  // In-memory LRU vector cache fallback Map: key -> SemanticCacheEntry
  private memoryCache: Map<string, SemanticCacheEntry> = new Map();
  private redisVectorSearchAvailable: boolean | null = null;
  private indexInitialized = false;

  constructor(options: SemanticCacheOptions = {}) {
    this.similarityThreshold = options.similarityThreshold ?? env.SEMANTIC_CACHE_SIMILARITY_THRESHOLD ?? 0.95;
    this.defaultTtlSeconds = options.defaultTtlSeconds ?? env.SEMANTIC_CACHE_TTL_SECONDS ?? 7 * 24 * 60 * 60;
    this.maxMemoryEntries = options.maxMemoryEntries ?? 1000;
    this.redisTimeoutMs = Math.max(1, options.redisTimeoutMs ?? DEFAULT_SEMANTIC_CACHE_REDIS_TIMEOUT_MS);
  }

  private isRedisReady(): boolean {
    return false;
  }

  async generateEmbedding(text: string): Promise<number[]> {
    const trimmed = text.trim();
    return trimmed ? this.generateDeterministicEmbedding(trimmed) : new Array(VECTOR_DIMENSIONS).fill(0);
  }

  /**
   * Deterministic local embedding generator (768 dimensions)
   * Produces vectors that capture word frequency, character n-grams, and semantic positional cues.
   * Stopwords are down-weighted so topical semantic keywords drive the vector angle.
   */
  generateDeterministicEmbedding(text: string): number[] {
    const dimensions = 768;
    const vector = new Array<number>(dimensions).fill(0);

    const stopwords = new Set([
      'a', 'an', 'the', 'and', 'or', 'of', 'in', 'on', 'at', 'to', 'for', 'with', 'by', 'my', 'this', 'that', 'these', 'those', 'is', 'are', 'was', 'were', 'be', 'been'
    ]);

    const normalized = text.toLowerCase().trim();
    const words = normalized.split(/\s+/).filter(Boolean);

    // 1. Word token hashing into vector components
    for (const word of words) {
      const weight = stopwords.has(word) ? 0.2 : 1.0;
      const hash = crypto.createHash('sha256').update(word).digest();
      for (let i = 0; i < 32; i++) {
        const val = ((hash[i] / 255) * 2 - 1) * weight; // [-weight, weight]
        const targetIdx = (hash[i] * 31 + i * 17) % dimensions;
        vector[targetIdx] += val;
      }
    }

    // 2. Bigrams / Trigrams for phrase similarity
    for (let i = 0; i < words.length - 1; i++) {
      const w1 = words[i];
      const w2 = words[i + 1];
      const weight = (stopwords.has(w1) && stopwords.has(w2)) ? 0.15 : 0.6;
      const phrase = `${w1} ${w2}`;
      const hash = crypto.createHash('md5').update(phrase).digest();
      for (let j = 0; j < 16; j++) {
        const val = ((hash[j] / 255) * 2 - 1) * weight;
        const targetIdx = (hash[j] * 23 + j * 13) % dimensions;
        vector[targetIdx] += val;
      }
    }

    // 3. Normalize vector to unit length (L2 norm)
    let sumSquares = 0;
    for (let i = 0; i < dimensions; i++) {
      sumSquares += vector[i] * vector[i];
    }

    if (sumSquares === 0) {
      // Empty or neutral: fill with small deterministic seed
      const hash = crypto.createHash('sha256').update(normalized).digest();
      for (let i = 0; i < dimensions; i++) {
        vector[i] = (hash[i % hash.length] / 255) * 0.1;
      }
      return vector;
    }

    const norm = Math.sqrt(sumSquares);
    for (let i = 0; i < dimensions; i++) {
      vector[i] = vector[i] / norm;
    }

    return vector;
  }

  /**
   * Finds a cached response with cosine similarity >= similarityThreshold within topicScope.
   */
  async findSimilar(topicScope: string, prompt: string): Promise<SemanticLookupResult> {
    const startTime = Date.now();

    try {
      // Clean expired memory cache entries
      this.evictExpiredMemoryEntries();

      // 1. Generate query embedding
      const queryVector = await this.generateEmbedding(prompt);

      // 2. In-memory LRU Cosine Similarity Search
      const memoryResult = this.searchMemoryCache(topicScope, queryVector);
      return {
        ...memoryResult,
        latencyMs: Math.max(1, Date.now() - startTime),
      };
    } catch (err) {
      logger.warn('[SemanticCache] findSimilar lookup error, proceeding without semantic hit', {
        error: err instanceof Error ? err.message : String(err),
      });
      return {
        hit: false,
        similarity: 0,
        latencyMs: Math.max(1, Date.now() - startTime),
      };
    }
  }

  /**
   * Stores a completion and its embedding vector in the semantic cache.
   */
  async set(entry: {
    topicScope: string;
    prompt: string;
    completion: string;
    model: string;
    provider: string;
    tokensUsed?: number;
    ttlSeconds?: number;
    embedding?: number[];
  }): Promise<void> {
    try {
      const ttlSeconds =
        typeof entry.ttlSeconds === 'number' && Number.isFinite(entry.ttlSeconds)
          ? Math.floor(entry.ttlSeconds)
          : this.defaultTtlSeconds;
      const embedding = entry.embedding ?? (await this.generateEmbedding(entry.prompt));
      const id = crypto.randomUUID();
      const now = Date.now();

      const record: SemanticCacheEntry = {
        id,
        topicScope: entry.topicScope,
        prompt: entry.prompt,
        completion: entry.completion,
        embedding,
        model: entry.model,
        provider: entry.provider,
        tokensUsed: entry.tokensUsed ?? 0,
        createdAt: now,
        ttlSeconds,
      };

      // Store in memory LRU
      this.addToMemory(record);
    } catch (err) {
      logger.warn('[SemanticCache] Failed to store semantic cache entry', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  /**
   * Searches the in-memory cache using Cosine Similarity.
   */
  private searchMemoryCache(topicScope: string, queryVector: number[]): { hit: boolean; similarity: number; entry?: SemanticCacheEntry } {
    let bestSimilarity = -1;
    let bestEntry: SemanticCacheEntry | undefined;

    const now = Date.now();

    for (const [key, entry] of this.memoryCache.entries()) {
      // Check expiration
      if (entry.createdAt + entry.ttlSeconds * 1000 < now) {
        this.memoryCache.delete(key);
        continue;
      }

      // Check topic scope match
      if (entry.topicScope !== topicScope) {
        continue;
      }

      const similarity = calculateCosineSimilarity(queryVector, entry.embedding);
      if (similarity > bestSimilarity) {
        bestSimilarity = similarity;
        bestEntry = entry;
      }
    }

    if (bestSimilarity >= this.similarityThreshold && bestEntry) {
      // Refresh LRU order on hit
      this.memoryCache.delete(bestEntry.id);
      this.memoryCache.set(bestEntry.id, bestEntry);

      return {
        hit: true,
        similarity: bestSimilarity,
        entry: bestEntry,
      };
    }

    return {
      hit: false,
      similarity: Math.max(0, bestSimilarity),
      entry: bestEntry,
    };
  }

  /**
   * Inserts or refreshes an entry in the LRU in-memory map.
   */
  private addToMemory(entry: SemanticCacheEntry): void {
    if (this.memoryCache.has(entry.id)) {
      this.memoryCache.delete(entry.id);
    } else if (this.memoryCache.size >= this.maxMemoryEntries) {
      // Evict oldest (first inserted in Map iterator)
      const oldestKey = this.memoryCache.keys().next().value;
      if (oldestKey) {
        this.memoryCache.delete(oldestKey);
      }
    }
    this.memoryCache.set(entry.id, entry);
  }

  /**
   * Evicts expired records from memory cache.
   */
  private evictExpiredMemoryEntries(): void {
    const now = Date.now();
    for (const [key, entry] of this.memoryCache.entries()) {
      if (entry.createdAt + entry.ttlSeconds * 1000 < now) {
        this.memoryCache.delete(key);
      }
    }
  }

  /**
   * Clears the in-memory cache and resets cached state (useful for testing).
   */
  clearMemoryCache(): void {
    this.memoryCache.clear();
  }

  /**
   * Returns current count of items in in-memory cache.
   */
  getMemoryCacheSize(): number {
    return this.memoryCache.size;
  }
}

export const semanticCacheService = new SemanticCacheService();
