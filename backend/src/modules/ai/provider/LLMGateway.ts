// src/modules/ai/provider/LLMGateway.ts — Centralized LLM Gateway
// Implements G7 centralized gateway, G8 heuristic fallback, prompt-hash caching, and daily quotas.

import crypto from 'crypto';
import { getRedisClient, isRedisConfigured } from '../../../shared/redis/client.js';
import { logger } from '../../../shared/logger.js';
import { AIResponseAuditLog } from '../../../db/models/aiResponseAuditLog.model.js';
import { quotaService, AIQuotaExceededError } from '../quota.service.js';
import { AIProviderAdapter, type AIRequest, type AIStreamOptions } from './AIProviderAdapter.js';
import { AIStreamInterruptedError } from './AIStreamInterruptedError.js';
import { semanticCacheService } from '../../../shared/ai/semanticCache.service.js';
import { defaultInferenceProvider, inferenceModel, type AIProvider } from '../../../config/inferenceProviders.js';
import env from '../../../config/env.js';

export interface LLMCompletionRequest {
  userId: string;
  prompt: string;
  systemPrompt?: string;
  feature?: string;
  temperature?: number;
  maxTokens?: number;
  reasoningEffort?: 'none';
  model?: string;
  preferredProvider?: AIProvider;
  bypassCache?: boolean;
  cache?: boolean;
  heuristicFallback?: (prompt: string, systemPrompt?: string) => string;
}

export interface LLMCompletionResponse {
  content: string;
  model: string;
  provider: string;
  tokensUsed: number;
  latencyMs: number;
  cached: boolean;
  cacheHit: boolean;
  cost: number;
  fallbackTriggered: boolean;
  promptHash: string;
  cacheType?: 'EXACT' | 'SEMANTIC';
  headers?: Record<string, string>;
}

/** What streamCompletion yields: text deltas as they arrive, then one `done` summary. */
export type LLMStreamEvent =
  | { type: 'delta'; delta: string }
  | { type: 'done'; response: LLMCompletionResponse };

const UNAVAILABLE_REDIS_STATUSES = new Set(['wait', 'connecting', 'reconnecting', 'close', 'end']);
export const DEFAULT_PROMPT_CACHE_TIMEOUT_MS = 1_500;
const MAX_LLM_TOKENS = 16_384;

function isRedisReady(): boolean {
  if (!isRedisConfigured()) {
    return false;
  }
  try {
    const status = getRedisClient()?.status;
    return !status || !UNAVAILABLE_REDIS_STATUSES.has(status);
  } catch {
    return false;
  }
}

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

export class LLMGateway {
  private readonly defaultTtlSeconds = 24 * 60 * 60; // 24 hours
  private readonly cacheTimeoutMs: number;

  constructor(options: { cacheTimeoutMs?: number } = {}) {
    this.cacheTimeoutMs = Math.max(1, options.cacheTimeoutMs ?? DEFAULT_PROMPT_CACHE_TIMEOUT_MS);
  }

  private normalizeParams(request: LLMCompletionRequest): { prompt: string; temperature: number; maxTokens: number } {
    if (typeof request.prompt !== 'string' || request.prompt.trim().length === 0) {
      throw Object.assign(new Error('Prompt must be a non-empty string'), { statusCode: 400 });
    }
    const rawTemp = request.temperature ?? 0.7;
    const temperature = Number.isFinite(rawTemp) ? Math.min(2, Math.max(0, rawTemp)) : 0.7;
    const rawMaxTokens = request.maxTokens ?? 1000;
    const maxTokens = Number.isFinite(rawMaxTokens)
      ? Math.min(MAX_LLM_TOKENS, Math.max(1, Math.floor(rawMaxTokens)))
      : 1000;
    return { prompt: request.prompt, temperature, maxTokens };
  }

  private async readPromptCache(
    cacheKey: string,
  ): Promise<{ content: string; model?: string; provider?: string; tokensUsed?: number } | null> {
    if (!isRedisReady()) return null;
    try {
      const cachedPayload = await withTimeout(
        getRedisClient().get(cacheKey),
        this.cacheTimeoutMs,
        'LLMGateway prompt cache read timed out',
      );
      if (!cachedPayload) return null;
      const parsed = JSON.parse(cachedPayload) as Record<string, unknown> | null;
      if (!parsed || typeof parsed !== 'object' || typeof parsed.content !== 'string' || parsed.content.length === 0) {
        return null;
      }
      return {
        content: parsed.content,
        model: typeof parsed.model === 'string' ? parsed.model : undefined,
        provider: typeof parsed.provider === 'string' ? parsed.provider : undefined,
        tokensUsed: typeof parsed.tokensUsed === 'number' && Number.isFinite(parsed.tokensUsed) ? parsed.tokensUsed : 0,
      };
    } catch (err) {
      logger.warn('[LLMGateway] Prompt cache lookup error', { error: err instanceof Error ? err.message : String(err) });
      return null;
    }
  }

  private async writePromptCache(
    cacheKey: string,
    payload: { content: string; model: string; provider: string; tokensUsed: number },
  ): Promise<void> {
    if (!isRedisReady() || !payload.content) return;
    try {
      await withTimeout(
        getRedisClient().set(cacheKey, JSON.stringify(payload), 'EX', this.defaultTtlSeconds),
        this.cacheTimeoutMs,
        'LLMGateway prompt cache write timed out',
      );
    } catch (err) {
      logger.warn('[LLMGateway] Failed to save response to prompt cache', { error: err instanceof Error ? err.message : String(err) });
    }
  }

  /**
   * Generates a deterministic SHA-256 hash for prompt deduplication caching.
   */
  computePromptHash(model: string, systemPrompt: string | undefined, prompt: string): string {
    const normalizedPrompt = prompt.trim();
    const normalizedSystem = (systemPrompt || '').trim();
    return crypto
      .createHash('sha256')
      .update(`${model}:${normalizedSystem}:${normalizedPrompt}`)
      .digest('hex');
  }

  /**
   * Calculates estimated inference cost based on model and token usage.
   */
  estimateCost(_provider: string, _tokensUsed: number): number {
    // Hosted inference costs depend on the configured model and account agreement.
    return 0;
  }

  /**
   * Main completion entry point enforcing quota, cache, and provider fallback chain.
   */
  async generateCompletion(request: LLMCompletionRequest): Promise<LLMCompletionResponse> {
    const startTime = Date.now();
    const {
      userId,
      systemPrompt,
      feature = 'general',
      bypassCache = false,
      heuristicFallback,
    } = request;
    const { prompt, temperature, maxTokens } = this.normalizeParams(request);

    const preferredProvider = request.preferredProvider ?? defaultInferenceProvider();
    const targetModel = request.model ?? inferenceModel(preferredProvider);
    const promptHash = this.computePromptHash(targetModel, systemPrompt, prompt);
    const cacheKey = `devtrack:ai:prompt_cache:${promptHash}`;

    // 1. Redis Prompt-Hash Cache Check
    if (request.cache !== false && !bypassCache) {
      const parsed = await this.readPromptCache(cacheKey);
      if (parsed) {
        const latencyMs = Math.max(1, Date.now() - startTime);

        // Audit cached response
        await this.auditLog({
          userId,
          promptHash,
          requestType: feature,
          model: parsed.model || targetModel,
          provider: parsed.provider || preferredProvider,
          latencyMs,
          tokensUsed: parsed.tokensUsed || 0,
          cost: 0,
          cached: true,
          cacheHit: true,
          fallbackTriggered: false,
          success: true,
        });

        return {
          content: parsed.content,
          model: parsed.model || targetModel,
          provider: parsed.provider || preferredProvider,
          tokensUsed: parsed.tokensUsed || 0,
          latencyMs,
          cached: true,
          cacheHit: true,
          cost: 0,
          fallbackTriggered: false,
          promptHash,
          cacheType: 'EXACT',
          headers: { 'X-Cache': 'HIT-EXACT' },
        };
      }
    }

    // 2. Semantic Cache Check (Vector Cosine Similarity >= 0.95 within topicScope/feature)
    if (request.cache !== false && !bypassCache && env.SEMANTIC_CACHE_ENABLED) {
      try {
        const semanticRes = await semanticCacheService.findSimilar(feature, prompt);
        if (semanticRes.hit && semanticRes.entry) {
          const latencyMs = Math.max(1, Date.now() - startTime);
          const entry = semanticRes.entry;

          await this.auditLog({
            userId,
            promptHash,
            requestType: feature,
            model: entry.model || targetModel,
            provider: entry.provider || preferredProvider,
            latencyMs,
            tokensUsed: entry.tokensUsed || 0,
            cost: 0,
            cached: true,
            cacheHit: true,
            fallbackTriggered: false,
            success: true,
          });

          return {
            content: entry.completion,
            model: entry.model || targetModel,
            provider: entry.provider || preferredProvider,
            tokensUsed: entry.tokensUsed || 0,
            latencyMs,
            cached: true,
            cacheHit: true,
            cost: 0,
            fallbackTriggered: false,
            promptHash,
            cacheType: 'SEMANTIC',
            headers: { 'X-Cache': 'HIT-SEMANTIC' },
          };
        }
      } catch (semErr) {
        logger.warn('[LLMGateway] Semantic cache lookup error', {
          error: semErr instanceof Error ? semErr.message : String(semErr),
        });
      }
    }

    // 3. Quota: only a request that is about to call a provider uses a unit
    const refundQuota = await this.reserveQuota(userId, feature);

    // 4. Provider Chain Execution: Primary -> Fallback -> Heuristic
    let content = '';
    let selectedModel = targetModel;
    let selectedProvider: string = preferredProvider;
    let tokensUsed = 0;
    let fallbackTriggered = false;

    try {
      const adapterReq: AIRequest = {
        prompt,
        systemPrompt,
        temperature,
        maxTokens,
        reasoningEffort: request.reasoningEffort,
        providerPreference: preferredProvider,
        model: request.model,
        tenantScope: userId,
        cache: false,
      };

      const res = await AIProviderAdapter.generateResponse(adapterReq);
      content = res.content;
      selectedModel = res.model;
      selectedProvider = res.provider;
      tokensUsed = res.tokensUsed;
      fallbackTriggered = res.fallbackTriggered;
    } catch (error) {
      logger.warn('[LLMGateway] AI providers unavailable', {
        error: error instanceof Error ? error.message : String(error),
      });
      await refundQuota();
      content = heuristicFallback
        ? heuristicFallback(prompt, systemPrompt)
        : this.defaultHeuristicFallback(prompt);
      selectedModel = 'heuristic-rule-engine';
      selectedProvider = 'heuristic';
      fallbackTriggered = true;
    }

    const latencyMs = Math.max(1, Date.now() - startTime);
    const cost = this.estimateCost(selectedProvider, tokensUsed);

    // 5. Cache Response in Redis (Exact Hash Cache and Semantic Vector Cache)
    if (request.cache !== false && content) {
      await this.writePromptCache(cacheKey, {
        content,
        model: selectedModel,
        provider: selectedProvider,
        tokensUsed,
      });
    }

    if (request.cache !== false && env.SEMANTIC_CACHE_ENABLED && content && selectedProvider !== 'heuristic') {
      try {
        await semanticCacheService.set({
          topicScope: feature,
          prompt,
          completion: content,
          model: selectedModel,
          provider: selectedProvider,
          tokensUsed,
          ttlSeconds: env.SEMANTIC_CACHE_TTL_SECONDS,
        });
      } catch (semStoreErr) {
        logger.warn('[LLMGateway] Failed to save response to semantic cache', {
          error: semStoreErr instanceof Error ? semStoreErr.message : String(semStoreErr),
        });
      }
    }

    // 6. Audit Logging
    await this.auditLog({
      userId,
      promptHash,
      requestType: feature,
      model: selectedModel,
      provider: selectedProvider,
      latencyMs,
      tokensUsed,
      cost,
      cached: false,
      cacheHit: false,
      fallbackTriggered,
      success: true,
    });

    return {
      content,
      model: selectedModel,
      provider: selectedProvider,
      tokensUsed,
      latencyMs,
      cached: false,
      cacheHit: false,
      cost,
      fallbackTriggered,
      promptHash,
    };
  }

  /**
   * Streaming counterpart of generateCompletion. Yields text deltas as the provider produces
   * them, then a final `done` event shaped like a generateCompletion result.
   *
   * Same quota feature accounting, prompt-hash cache and heuristic (G8) fallback as
   * generateCompletion:
   * - A cache hit is replayed as a single delta followed by `done` with cached: true. It uses
   *   no quota and is served even when the daily quota is spent.
   * - Provider failover lives in AIProviderAdapter.streamResponse and only happens before the
   *   first delta; if every provider fails before any text, `heuristicFallback` supplies the
   *   content (an empty string yields no delta), `done.provider` is 'heuristic' and the quota
   *   unit is given back.
   * - If a provider drops after text was already yielded, AIStreamInterruptedError is thrown
   *   rather than splicing in a different answer.
   * On a cache miss, throws AIQuotaExceededError before anything is yielded when the daily
   * quota is spent.
   */
  async *streamCompletion(request: LLMCompletionRequest, options: AIStreamOptions = {}): AsyncGenerator<LLMStreamEvent> {
    const startTime = Date.now();
    const {
      userId,
      systemPrompt,
      feature = 'general',
      bypassCache = false,
      heuristicFallback,
    } = request;
    const { prompt, temperature, maxTokens } = this.normalizeParams(request);

    const preferredProvider = request.preferredProvider ?? defaultInferenceProvider();
    const targetModel = request.model ?? inferenceModel(preferredProvider);
    const promptHash = this.computePromptHash(targetModel, systemPrompt, prompt);
    const cacheKey = `devtrack:ai:prompt_cache:${promptHash}`;

    if (request.cache !== false && !bypassCache) {
      const parsed = await this.readPromptCache(cacheKey);
      if (parsed) {
        const latencyMs = Math.max(1, Date.now() - startTime);
        const model = parsed.model || targetModel;
        const provider = parsed.provider || preferredProvider;
        await this.auditLog({
          userId, promptHash, requestType: feature, model, provider, latencyMs,
          tokensUsed: parsed.tokensUsed || 0, cost: 0, cached: true, cacheHit: true,
          fallbackTriggered: false, success: true,
        });
        yield { type: 'delta', delta: parsed.content };
        yield {
          type: 'done',
          response: {
            content: parsed.content, model, provider, tokensUsed: parsed.tokensUsed || 0, latencyMs,
            cached: true, cacheHit: true, cost: 0, fallbackTriggered: false, promptHash,
            cacheType: 'EXACT', headers: { 'X-Cache': 'HIT-EXACT' },
          },
        };
        return;
      }
    }

    if (request.cache !== false && !bypassCache && env.SEMANTIC_CACHE_ENABLED) {
      try {
        const semanticRes = await semanticCacheService.findSimilar(feature, prompt);
        if (semanticRes.hit && semanticRes.entry) {
          const entry = semanticRes.entry;
          const latencyMs = Math.max(1, Date.now() - startTime);
          const model = entry.model || targetModel;
          const provider = entry.provider || preferredProvider;
          await this.auditLog({
            userId, promptHash, requestType: feature, model, provider, latencyMs,
            tokensUsed: entry.tokensUsed || 0, cost: 0, cached: true, cacheHit: true,
            fallbackTriggered: false, success: true,
          });
          if (entry.completion) yield { type: 'delta', delta: entry.completion };
          yield {
            type: 'done',
            response: {
              content: entry.completion, model, provider, tokensUsed: entry.tokensUsed || 0, latencyMs,
              cached: true, cacheHit: true, cost: 0, fallbackTriggered: false, promptHash,
              cacheType: 'SEMANTIC', headers: { 'X-Cache': 'HIT-SEMANTIC' },
            },
          };
          return;
        }
      } catch (semErr) {
        logger.warn('[LLMGateway] Semantic cache lookup error in streaming', {
          error: semErr instanceof Error ? semErr.message : String(semErr),
        });
      }
    }

    const refundQuota = await this.reserveQuota(userId, feature);

    const adapterReq: AIRequest = {
      prompt, systemPrompt, temperature, maxTokens,
      model: request.model,
      providerPreference: preferredProvider,
      tenantScope: userId,
      cache: false,
    };

    let content = '';
    let selectedModel = targetModel;
    let selectedProvider: string = preferredProvider;
    let tokensUsed = 0;
    let fallbackTriggered = false;
    let delivered = false;

    try {
      for await (const event of AIProviderAdapter.streamResponse(adapterReq, options)) {
        if (event.type === 'delta') {
          delivered = true;
          yield { type: 'delta', delta: event.delta };
        } else {
          content = event.response.content;
          selectedModel = event.response.model;
          selectedProvider = event.response.provider;
          tokensUsed = event.response.tokensUsed;
          fallbackTriggered = event.response.fallbackTriggered;
        }
      }
    } catch (err) {
      if (delivered || options.signal?.aborted) {
        if (err instanceof AIStreamInterruptedError) {
          await this.auditLog({
            userId, promptHash, requestType: feature, model: selectedModel, provider: err.provider,
            latencyMs: Math.max(1, Date.now() - startTime), tokensUsed: 0, cost: 0, cached: false,
            cacheHit: false, fallbackTriggered: false, success: false,
          });
        }
        throw err;
      }
      logger.error('[LLMGateway] All streaming providers failed, triggering heuristic fallback', {
        error: err instanceof Error ? err.message : String(err),
      });
      await refundQuota();
      content = heuristicFallback ? heuristicFallback(prompt, systemPrompt) : this.defaultHeuristicFallback(prompt);
      selectedModel = 'heuristic-rule-engine';
      selectedProvider = 'heuristic';
      tokensUsed = 0;
      fallbackTriggered = true;
      if (content) yield { type: 'delta', delta: content };
    }

    const latencyMs = Math.max(1, Date.now() - startTime);
    const cost = this.estimateCost(selectedProvider, tokensUsed);

    if (request.cache !== false && content && selectedProvider !== 'heuristic') {
      await this.writePromptCache(cacheKey, {
        content,
        model: selectedModel,
        provider: selectedProvider,
        tokensUsed,
      });
    }

    if (request.cache !== false && env.SEMANTIC_CACHE_ENABLED && content && selectedProvider !== 'heuristic') {
      try {
        await semanticCacheService.set({
          topicScope: feature,
          prompt,
          completion: content,
          model: selectedModel,
          provider: selectedProvider,
          tokensUsed,
          ttlSeconds: env.SEMANTIC_CACHE_TTL_SECONDS,
        });
      } catch (semStoreErr) {
        logger.warn('[LLMGateway] Failed to save streaming response to semantic cache', {
          error: semStoreErr instanceof Error ? semStoreErr.message : String(semStoreErr),
        });
      }
    }

    await this.auditLog({
      userId, promptHash, requestType: feature, model: selectedModel, provider: selectedProvider,
      latencyMs, tokensUsed, cost, cached: false, cacheHit: false, fallbackTriggered, success: true,
    });

    yield {
      type: 'done',
      response: {
        content, model: selectedModel, provider: selectedProvider, tokensUsed, latencyMs,
        cached: false, cacheHit: false, cost, fallbackTriggered, promptHash,
      },
    };
  }

  /**
   * Uses one quota unit right before a provider call. Cache hits return before this, so
   * they cost nothing and still work once the quota is spent.
   * Returns a callback that gives the unit back when no provider produced the answer.
   */
  private async reserveQuota(userId: string, feature: string): Promise<() => Promise<void>> {
    const takenAt = new Date();
    const quota = await quotaService.checkAndConsumeQuota(userId, feature, takenAt);
    if (!quota.allowed) {
      throw new AIQuotaExceededError(feature, quota.limit, quota.used, quota.resetAt);
    }
    // used is 0 when the quota check failed open, so nothing was taken.
    if (quota.used <= 0) return async () => {};
    return () => quotaService.refundQuota(userId, feature, takenAt);
  }

  /**
   * Deterministic rule-based heuristic output when all providers are unavailable.
   */
  private defaultHeuristicFallback(prompt: string): string {
    return `[Heuristic Fallback]: Analysis completed using offline rules for query: "${prompt.slice(0, 80)}..."`;
  }

  /**
   * Records execution details into AIResponseAuditLog.
   */
  private async auditLog(data: {
    userId: string;
    promptHash: string;
    requestType: string;
    model: string;
    provider: string;
    latencyMs: number;
    tokensUsed: number;
    cost: number;
    cached: boolean;
    cacheHit: boolean;
    fallbackTriggered: boolean;
    success: boolean;
  }): Promise<void> {
    try {
      await AIResponseAuditLog.create({
        userId: data.userId,
        promptHash: data.promptHash,
        requestType: data.requestType,
        model: data.model,
        provider: data.provider,
        latencyMs: data.latencyMs,
        tokensUsed: data.tokensUsed,
        cost: data.cost,
        cached: data.cached,
        cacheHit: data.cacheHit,
        fallbackTriggered: data.fallbackTriggered,
        success: data.success,
        moderationFlags: [],
        hallucinationFlags: [],
        safetyViolations: [],
      });
    } catch (err) {
      logger.warn('[LLMGateway] Failed to record AIResponseAuditLog', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
}

export const llmGateway = new LLMGateway();
