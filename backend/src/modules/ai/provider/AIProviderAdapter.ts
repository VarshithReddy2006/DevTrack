import { logger } from '../../../shared/logger.js';
import { getRedisClient } from '../../../shared/redis/index.js';
import { defaultInferenceProvider, inferenceChain, inferenceKey, inferenceModel, inferenceProviders, isInferenceProviderConfigured, type AIProvider } from '../../../config/inferenceProviders.js';
import { CircuitBreaker, CircuitOpenError } from '../../../shared/circuit-breaker/circuitBreaker.js';
import { AIResponseAuditLog } from '../audit/AIResponseAuditLog.js';
import type { AIAuditErrorCode } from '../../../db/models/aiResponseAuditLog.model.js';
import { AICacheManager } from '../cache/AICacheManager.js';
import { AIStreamInterruptedError } from './AIStreamInterruptedError.js';

export type { AIProvider } from '../../../config/inferenceProviders.js';
export interface AIRequest {
  prompt: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  reasoningEffort?: 'none';
  model?: string;
  providerPreference?: AIProvider;
  responseSchemaVersion?: string;
  tenantScope?: string;
  cache?: boolean;
}

type EffectiveAIRequest = AIRequest & { model: string; temperature: number; maxTokens: number };

export interface AIResponse {
  content: string;
  model: string;
  provider: AIProvider;
  tokensUsed: number;
  latency: number;
  cached: boolean;
  fallbackTriggered: boolean;
}

/** One increment of a streamed completion, or the final summary once the stream has ended. */
export type AIStreamEvent =
  | { type: 'delta'; delta: string }
  | { type: 'done'; response: AIResponse };

export interface AIStreamOptions {
  /** Aborts the provider call; the stream then ends with an AbortError. */
  signal?: AbortSignal;
}

export interface ProviderHealth {
  provider: AIProvider;
  status: 'healthy' | 'degraded' | 'down';
  lastCheck: Date;
  lastSuccess: Date | null;
  failureCount: number;
  avgLatency: number;
  rateLimitRemaining: number;
}

export interface TokenUsage {
  provider: AIProvider;
  model: string;
  tokens: number;
  timestamp: Date;
}

const providerTimeoutMs = 15_000;
/** A streamed reply may outlive the 15s request timeout, but never indefinitely. */
const streamMaxDurationMs = 90_000;

export class AIProvidersUnavailableError extends Error {}

class ProviderConfigurationError extends Error {}

class ProviderHttpError extends Error {
  constructor(readonly status: number) {
    super(`Provider HTTP error: ${status}`);
  }
}

function isRetryableStreamError(error: unknown): boolean {
  if (error instanceof ProviderConfigurationError) return false;
  if (error instanceof Error && error.name === 'AbortError') return false;
  // A 4xx means the request itself is wrong; only rate limits are worth another attempt.
  if (error instanceof ProviderHttpError) return error.status === 429 || error.status >= 500;
  return true;
}

function auditErrorCode(error: unknown): AIAuditErrorCode {
  if (error instanceof CircuitOpenError) return 'provider_circuit_open';
  if (error instanceof ProviderConfigurationError) return 'provider_not_configured';
  if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
    return 'provider_timeout';
  }
  if (error instanceof Error && 'status' in error && error.status === 429) {
    return 'provider_rate_limited';
  }
  return 'provider_error';
}

function providerCircuit(provider: AIProvider): CircuitBreaker {
  return new CircuitBreaker({
    name: `ai-${provider}`,
    failureThreshold: 5,
    resetTimeoutMs: 60_000,
    resetJitterMs: 5_000,
    successThreshold: 1,
  });
}

class AIProviderAdapterClass {
  private readonly circuits = { nvidia: providerCircuit('nvidia'), groq: providerCircuit('groq'), ollama: providerCircuit('ollama') };
  private providerHealth: Map<AIProvider, ProviderHealth> = new Map();
  private tokenUsage: TokenUsage[] = [];
  private currentProvider?: AIProvider;
  private maxRetries: number = 3;
  private retryDelay: number = 1000; // ms
  private cacheTTL: number = 60 * 60 * 1000; // 1 hour for general AI responses

  constructor() {
    this.initializeProviderHealth();
  }

  /**
   * Initialize provider health tracking
   */
  private initializeProviderHealth(): void {
    const now = new Date();
    
    for (const provider of Object.keys(inferenceProviders) as AIProvider[]) {
      this.providerHealth.set(provider, {
        provider,
        status: 'healthy',
        lastCheck: now,
        lastSuccess: null,
        failureCount: 0,
        avgLatency: 0,
        rateLimitRemaining: 100000,
      });
    }
  }

  /**
   * Generate AI response with provider abstraction
   */
  async generateResponse(request: AIRequest): Promise<AIResponse> {
    if (!request || typeof request.prompt !== 'string' || !request.prompt.trim()) {
      throw Object.assign(new Error('AI request prompt must be a non-empty string'), { statusCode: 400 });
    }
    const primary = request.providerPreference ?? this.getCurrentProvider();
    const chain = inferenceChain(primary);
    const startTime = Date.now();
    let lastFailure: { provider: AIProvider; model: string; errorCode: AIAuditErrorCode } | undefined;
    const audit = (outcome: {
      provider: AIProvider; model: string; tokensUsed: number; cached: boolean; success: boolean; errorCode?: AIAuditErrorCode;
    }) => {
      void AIResponseAuditLog.log({
        ...outcome,
        userId: request.tenantScope || 'unscoped',
        requestType: 'provider-generation',
        latency: Date.now() - startTime,
        contextVersion: request.responseSchemaVersion ?? '',
        responseConfidence: 0,
        moderationFlags: [],
        hallucinationFlags: [],
        safetyViolations: [],
      });
    };

    for (const provider of chain) {
      const fallbackTriggered = provider !== primary;
      const effectiveRequest = {
        ...request,
        model: (!fallbackTriggered && request.model) || inferenceModel(provider),
        temperature: request.temperature ?? 0.7,
        maxTokens: request.maxTokens ?? 1000,
      };
      const cacheKey = request.cache === false ? null : AICacheManager.generatePromptKey({
        ...effectiveRequest,
        provider,
        userPrompt: request.prompt,
        responseFormat: 'text/plain',
      });
      const cached = cacheKey && await this.getFromCache(cacheKey);
      if (cached) {
        audit({ provider, model: cached.model, tokensUsed: 0, cached: true, success: true });
        return { ...cached, cached: true, fallbackTriggered };
      }

      try {
        const response = await this.generateWithRetry(provider, effectiveRequest);
        const latency = Date.now() - startTime;
        this.updateProviderHealth(provider, true, latency);
        this.trackTokenUsage(provider, response.model, response.tokensUsed);
        if (cacheKey) await this.setCache(cacheKey, { ...response, latency, cached: true, fallbackTriggered });
        audit({ provider, model: response.model, tokensUsed: response.tokensUsed, cached: false, success: true });
        return { ...response, latency, cached: false, fallbackTriggered };
      } catch (error) {
        const errorCode = auditErrorCode(error);
        lastFailure = { provider, model: effectiveRequest.model, errorCode };
        if (!(error instanceof CircuitOpenError)) {
          this.updateProviderHealth(provider, false, 0);
          logger.error('[AIProviderAdapter] Provider failed', {
            provider, model: effectiveRequest.model, errorCode,
            status: error instanceof ProviderHttpError ? error.status : undefined,
          });
        }
      }
    }

    // All providers failed
    if (lastFailure) audit({ ...lastFailure, tokensUsed: 0, cached: false, success: false });
    logger.error('[AIProviderAdapter] All providers failed', { errorCode: lastFailure?.errorCode });
    throw new AIProvidersUnavailableError(`All AI providers failed. Last error: ${lastFailure?.errorCode ?? 'provider_error'}`);
  }

  /**
   * Stream an AI response as text deltas, then a final `done` event with the usual AIResponse.
   *
   * Uses the same primary -> secondary provider order, models, API keys and circuit breakers
   * as generateResponse. Differences that come from streaming itself:
   * - Failover and retries only happen before the first delta. After that the caller already
   *   holds part of the text, so a failure surfaces as AIStreamInterruptedError.
   * - The circuit breaker guards opening the stream and receiving its first delta; a drop later
   *   in the stream is not counted against the provider.
   * - There is no response cache here (the LLMGateway owns prompt-hash caching).
   */
  async *streamResponse(request: AIRequest, options: AIStreamOptions = {}): AsyncGenerator<AIStreamEvent> {
    if (!request || typeof request.prompt !== 'string' || !request.prompt.trim()) {
      throw Object.assign(new Error('AI request prompt must be a non-empty string'), { statusCode: 400 });
    }
    const primary = request.providerPreference ?? this.getCurrentProvider();
    const chain = inferenceChain(primary);
    const startTime = Date.now();
    let lastFailure: { provider: AIProvider; model: string; errorCode: AIAuditErrorCode } | undefined;
    const audit = (outcome: {
      provider: AIProvider; model: string; tokensUsed: number; success: boolean; errorCode?: AIAuditErrorCode;
    }) => {
      void AIResponseAuditLog.log({
        ...outcome,
        cached: false,
        userId: request.tenantScope || 'unscoped',
        requestType: 'provider-stream',
        latency: Date.now() - startTime,
        contextVersion: request.responseSchemaVersion ?? '',
        responseConfidence: 0,
        moderationFlags: [],
        hallucinationFlags: [],
        safetyViolations: [],
      });
    };

    for (const provider of chain) {
      const fallbackTriggered = provider !== primary;
      const effectiveRequest: EffectiveAIRequest = {
        ...request,
        model: (!fallbackTriggered && request.model) || inferenceModel(provider),
        temperature: request.temperature ?? 0.7,
        maxTokens: request.maxTokens ?? 1000,
      };
      let content = '';
      try {
        const stream = this.streamWithRetry(provider, effectiveRequest, options.signal);
        let step = await stream.next();
        while (!step.done) {
          content += step.value;
          yield { type: 'delta', delta: step.value };
          step = await stream.next();
        }
        const latency = Date.now() - startTime;
        const tokensUsed = step.value;
        this.updateProviderHealth(provider, true, latency);
        this.trackTokenUsage(provider, effectiveRequest.model, tokensUsed);
        audit({ provider, model: effectiveRequest.model, tokensUsed, success: true });
        yield {
          type: 'done',
          response: {
            content, model: effectiveRequest.model, provider, tokensUsed, latency, cached: false, fallbackTriggered,
          },
        };
        return;
      } catch (error) {
        const errorCode = auditErrorCode(error);
        if (!(error instanceof CircuitOpenError)) {
          this.updateProviderHealth(provider, false, 0);
          logger.error('[AIProviderAdapter] Provider stream failed', { provider, errorCode });
        }
        if (content) {
          audit({ provider, model: effectiveRequest.model, tokensUsed: 0, success: false, errorCode });
          throw new AIStreamInterruptedError(provider, content, error);
        }
        if (options.signal?.aborted) throw error;
        lastFailure = { provider, model: effectiveRequest.model, errorCode };
      }
    }

    if (lastFailure) audit({ ...lastFailure, tokensUsed: 0, success: false });
    logger.error('[AIProviderAdapter] All providers failed to stream', { errorCode: lastFailure?.errorCode });
    throw new AIProvidersUnavailableError(`All AI providers failed. Last error: ${lastFailure?.errorCode ?? 'provider_error'}`);
  }

  /**
   * Open a provider stream behind the circuit breaker and retry the connection (not the body).
   * Returns the token count once the stream has been fully relayed.
   */
  private async *streamWithRetry(
    provider: AIProvider, request: EffectiveAIRequest, signal?: AbortSignal,
  ): AsyncGenerator<string, number> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      let probing = false;
      let opened: { iterator: AsyncGenerator<string, number>; first: IteratorResult<string, number> };
      try {
        opened = await this.circuits[provider].execute(async state => {
          probing = state === 'half_open';
          const iterator = this.streamProvider(provider, request, signal);
          const first = await iterator.next();
          if (first.done) throw new Error('Provider stream ended without content');
          return { iterator, first };
        });
      } catch (error) {
        if (probing || error instanceof CircuitOpenError || !isRetryableStreamError(error)) throw error;
        lastError = error instanceof Error ? error : new Error(String(error));
        if (this.circuits[provider].getState() === 'open') throw lastError;

        if (attempt < this.maxRetries) {
          const delay = this.retryDelay * attempt;
          logger.info('[AIProviderAdapter] Retrying stream', { provider, attempt, delay });
          await new Promise(resolve => setTimeout(resolve, delay));
        }
        continue;
      }

      let step = opened.first;
      while (!step.done) {
        yield step.value;
        step = await opened.iterator.next();
      }
      return step.value;
    }

    throw lastError || new Error('Unknown error in streamWithRetry');
  }

  /** Call one provider's streaming endpoint. Yields text deltas, returns the total token count. */
  private async *streamProvider(
    provider: AIProvider, request: EffectiveAIRequest, signal?: AbortSignal,
  ): AsyncGenerator<string, number> {
    const apiKey = inferenceKey(provider);
    if (!isInferenceProviderConfigured(provider)) throw new ProviderConfigurationError(`${provider} is not configured`);

    const messages = [];
    if (request.systemPrompt) messages.push({ role: 'system', content: request.systemPrompt });
    messages.push({ role: 'user', content: request.prompt });

    // The request timeout only covers getting a response; the whole stream has its own cap.
    const controller = new AbortController();
    const forwardAbort = () => controller.abort(signal?.reason);
    if (signal?.aborted) forwardAbort();
    signal?.addEventListener('abort', forwardAbort, { once: true });
    const connectTimer = setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), providerTimeoutMs);
    const maxTimer = setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), streamMaxDurationMs);
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;

    try {
      const res = await fetch(inferenceProviders[provider].endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
        body: JSON.stringify({
          model: request.model,
          messages,
          temperature: request.temperature,
          max_tokens: request.maxTokens,
          stream: true,
        }),
      });
      clearTimeout(connectTimer);

      if (!res.ok || !res.body) {
        await res.body?.cancel().catch(() => {});
        throw res.ok ? new Error('Provider returned an empty stream body') : new ProviderHttpError(res.status);
      }

      reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let content = '';
      let totalTokens = 0;

      // Each SSE event is a `data: {json}` line; blank lines and comments are skipped.
      const readLine = (line: string): string | undefined => {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) return undefined;
        const data = trimmed.slice(5).trim();
        if (!data || data === '[DONE]') return undefined;
        let parsed: {
          choices?: { delta?: { content?: unknown } }[];
          usage?: { total_tokens?: number };
          x_groq?: { usage?: { total_tokens?: number } };
        };
        try { parsed = JSON.parse(data); } catch { return undefined; }
        totalTokens = parsed.usage?.total_tokens ?? parsed.x_groq?.usage?.total_tokens ?? totalTokens;
        const delta = parsed.choices?.[0]?.delta?.content;
        return typeof delta === 'string' && delta ? delta : undefined;
      };

      for (;;) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split('\n');
        buffer = done ? '' : lines.pop() ?? '';
        for (const line of lines) {
          const delta = readLine(line);
          if (delta) { content += delta; yield delta; }
        }
        if (done) break;
      }

      return totalTokens || this.estimateTokens(request.prompt + content);
    } finally {
      clearTimeout(connectTimer);
      clearTimeout(maxTimer);
      signal?.removeEventListener('abort', forwardAbort);
      await reader?.cancel().catch(() => {});
    }
  }

  /**
   * Generate with retry logic
   */
  private async generateWithRetry(provider: AIProvider, request: EffectiveAIRequest): Promise<Omit<AIResponse, 'latency' | 'cached' | 'fallbackTriggered'>> {
    let lastError: Error | null = null;
    
    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      let probing = false;
      try {
        return await this.circuits[provider].execute(state => {
          probing = state === 'half_open';
          return this.callProvider(provider, request);
        });
      } catch (error) {
        if (probing || error instanceof CircuitOpenError || !isRetryableStreamError(error)) throw error;
        lastError = error instanceof Error ? error : new Error(String(error));
        if (this.circuits[provider].getState() === 'open') throw lastError;
        
        if (attempt < this.maxRetries) {
          const delay = this.retryDelay * attempt;
          logger.info('[AIProviderAdapter] Retrying', { provider, attempt, delay });
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    throw lastError || new Error('Unknown error in generateWithRetry');
  }

  /**
   * Call specific provider
   */
  private async callProvider(
    provider: AIProvider, request: EffectiveAIRequest,
  ): Promise<Omit<AIResponse, 'latency' | 'cached' | 'fallbackTriggered'>> {
    const model = request.model;
    const apiKey = inferenceKey(provider);
    if (!isInferenceProviderConfigured(provider)) throw new ProviderConfigurationError(`${provider} is not configured`);

    const messages = [];
    if (request.systemPrompt) {
      messages.push({ role: 'system', content: request.systemPrompt });
    }
    messages.push({ role: 'user', content: request.prompt });

    const res = await fetch(inferenceProviders[provider].endpoint, {
      method: 'POST',
      signal: AbortSignal.timeout(providerTimeoutMs),
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {})
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: request.temperature,
        max_tokens: request.maxTokens,
        ...(request.reasoningEffort && (
          (provider === 'ollama' && model.startsWith('qwen3:'))
          || (provider === 'groq' && model.startsWith('qwen/qwen3.8-'))
        ) ? { reasoning_effort: request.reasoningEffort } : {}),
      })
    });

    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      throw new ProviderHttpError(res.status);
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) throw new Error('Provider returned an empty reply');
    const tokensUsed = data.usage?.total_tokens || this.estimateTokens(request.prompt + content);
    
    return {
      content,
      model,
      provider,
      tokensUsed,
    };
  }

  /**
   * Estimate token count (rough approximation)
   */
  private estimateTokens(text: string): number {
    // Rough approximation: ~4 characters per token
    return Math.ceil(text.length / 4);
  }

  /**
   * Update provider health
   */
  private updateProviderHealth(provider: AIProvider, success: boolean, latency: number): void {
    const health = this.providerHealth.get(provider);
    if (!health) return;

    health.lastCheck = new Date();
    
    if (success) {
      health.lastSuccess = new Date();
      health.avgLatency = (health.avgLatency * 0.9) + (latency * 0.1);
    }
  }

  /**
   * Track token usage
   */
  private trackTokenUsage(provider: AIProvider, model: string, tokens: number): void {
    const usage: TokenUsage = {
      provider,
      model,
      tokens,
      timestamp: new Date(),
    };

    this.tokenUsage.push(usage);
    
    // Keep only last 1000 entries
    if (this.tokenUsage.length > 1000) {
      this.tokenUsage = this.tokenUsage.slice(-1000);
    }
  }

  /**
   * Get provider health
   */
  getProviderHealth(provider: AIProvider): ProviderHealth | undefined {
    const health = this.providerHealth.get(provider);
    if (!health) return undefined;
    const { state, failureCount } = this.circuits[provider].getMetrics();
    const status = state === 'open' ? 'down' : state === 'half_open' || failureCount >= 3 ? 'degraded' : 'healthy';
    return { ...health, failureCount, status };
  }

  /**
   * Get all provider health
   */
  getAllProviderHealth(): ProviderHealth[] {
    return Array.from(this.providerHealth.keys(), provider => this.getProviderHealth(provider)!);
  }

  /**
   * Get current provider
   */
  getCurrentProvider(): AIProvider {
    return this.currentProvider ?? defaultInferenceProvider();
  }

  /**
   * Set current provider
   */
  setCurrentProvider(provider: AIProvider): void {
    this.currentProvider = provider;
    logger.info('[AIProviderAdapter] Current provider changed', { provider });
  }

  /**
   * Get token usage statistics
   */
  getTokenUsageStats(): {
    totalTokens: number;
    byProvider: Record<string, number>;
    byModel: Record<string, number>;
  } {
    const totalTokens = this.tokenUsage.reduce((sum, u) => sum + u.tokens, 0);
    
    const byProvider: Record<string, number> = {};
    const byModel: Record<string, number> = {};
    
    this.tokenUsage.forEach(usage => {
      byProvider[usage.provider] = (byProvider[usage.provider] || 0) + usage.tokens;
      byModel[usage.model] = (byModel[usage.model] || 0) + usage.tokens;
    });
    
    return {
      totalTokens,
      byProvider,
      byModel,
    };
  }

  /**
   * Cache operations
   */
  private async withRedisTimeout<T>(promise: Promise<T>, label: string, timeoutMs: number = 1500): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        promise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(`Redis ${label} timed out after ${timeoutMs}ms`)), timeoutMs);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private async getFromCache(key: string): Promise<AIResponse | null> {
    try {
      const redis = getRedisClient();
      if (redis.status !== 'ready') {
        logger.warn('[AIProviderAdapter] Redis not ready, skipping cache get');
        return null;
      }
      const cached = await this.withRedisTimeout(redis.get(`ai:cache:v2:${key}`), 'get');
      if (!cached) return null;
      const parsed = JSON.parse(cached) as Partial<AIResponse> | null;
      const isValidCached =
        Boolean(parsed) &&
        typeof parsed === 'object' &&
        typeof parsed!.content === 'string' &&
        parsed!.content.trim().length > 0 &&
        typeof parsed!.model === 'string' &&
        parsed!.model.trim().length > 0 &&
        typeof parsed!.provider === 'string' &&
        parsed!.provider.trim().length > 0 &&
        typeof parsed!.tokensUsed === 'number' &&
        Number.isFinite(parsed!.tokensUsed) &&
        parsed!.tokensUsed >= 0 &&
        typeof parsed!.latency === 'number' &&
        Number.isFinite(parsed!.latency) &&
        parsed!.latency >= 0;
      if (!isValidCached) {
        logger.warn('[AIProviderAdapter] Ignoring malformed cached AIResponse', { key });
        return null;
      }
      return {
        ...(parsed as AIResponse),
        cached: Boolean(parsed!.cached),
        fallbackTriggered: Boolean(parsed!.fallbackTriggered),
      };
    } catch (err) {
      logger.warn('[AIProviderAdapter] Redis cache get failed', { err });
      return null;
    }
  }

  private async setCache(key: string, response: AIResponse): Promise<void> {
    try {
      const redis = getRedisClient();
      if (redis.status !== 'ready') {
        return;
      }
      await this.withRedisTimeout(
        redis.set(`ai:cache:v2:${key}`, JSON.stringify(response), 'EX', Math.floor(this.cacheTTL / 1000)),
        'set'
      );
    } catch (err) {
      logger.warn('[AIProviderAdapter] Redis cache set failed', { err });
    }
  }

  /**
   * Clear cache
   */
  async clearCache(): Promise<void> {
    try {
      const redis = getRedisClient();
      if (redis.status !== 'ready') {
        return;
      }
      const keys = await redis.keys('ai:cache:*');
      if (keys.length > 0) {
        await redis.del(...keys);
      }
      logger.info('[AIProviderAdapter] Cache cleared');
    } catch (err) {
      logger.warn('[AIProviderAdapter] Redis cache clear failed', { err });
    }
  }

  /**
   * Clear all data (for testing)
   */
  async clear(): Promise<void> {
    await this.clearCache();
    this.tokenUsage = [];
    for (const circuit of Object.values(this.circuits)) circuit.reset();
    this.initializeProviderHealth();
    logger.info('[AIProviderAdapter] All data cleared');
  }
}

export const AIProviderAdapter = new AIProviderAdapterClass();
