// src/shared/locks/distributedLock.ts
// MongoDB-backed distributed lock with atomic ownership & monotonic fencing tokens.
// Preserves the existing DistributedLock API while completely removing Redis dependency.

import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { acquireMongoLock, renewMongoLock, releaseMongoLock } from '../mongo/distributedLock.js';
import { type FencingToken } from './fencingToken.js';
import { logger } from '../logger.js';

export type { FencingToken };

export const DEFAULT_LOCK_TTL_MS = 60_000;
export const DEFAULT_LOCK_PREFIX = 'devtrack:lock:job:';
export const DEFAULT_FENCE_PREFIX = 'lock:fence:';
export const DEFAULT_CLOCK_DRIFT_FACTOR = 0.01;

// Retained as empty strings only for legacy test/module imports during migration.
export const ACQUIRE_WITH_FENCE_LUA_SCRIPT = '';
export const RELEASE_LOCK_LUA_SCRIPT = '';
export const EXTEND_LOCK_LUA_SCRIPT = '';

export interface DistributedLockOptions {
  ttlMs?: number;
  lockKey?: string;
  fenceKey?: string;
  ownerToken?: string;
  redisClient?: unknown;
  redisClients?: unknown[];
  clockDriftFactor?: number;
  autoRenew?: boolean;
  renewIntervalMs?: number;
  fallbackOnRedisUnavailable?: boolean;
}

export interface DistributedLockRetryOptions extends DistributedLockOptions {
  maxAttempts?: number;
  retryDelayMs?: number;
  maxDelayMs?: number;
  backoffFactor?: number;
  jitter?: number;
  timeoutMs?: number;
  abortSignal?: AbortSignal;
}

export interface DistributedLockHandle {
  readonly lockKey: string;
  readonly fenceKey: string;
  readonly ownerToken: string;
  readonly ttlMs: number;
  readonly isHeld: boolean;
  readonly fencingToken: FencingToken | null;
  release(): Promise<boolean>;
  extend(additionalTtlMs?: number): Promise<boolean>;
  startAutoRenew(intervalMs?: number): void;
  stopAutoRenew(): void;
}

export interface DistributedLockResult<T> {
  executed: boolean;
  result?: T;
  reason?: 'lock_held' | 'redis_unavailable' | 'redis_error' | 'timeout' | 'aborted';
}

export type DistributedLockUnavailableReason = 'redis_not_ready' | 'redis_unavailable' | 'redis_error';
export type LockAcquireFailureReason = 'lock_held' | 'redis_not_ready' | 'redis_error' | null;

export class DistributedLockUnavailableError extends Error {
  public readonly lockKey: string;
  public readonly reason: DistributedLockUnavailableReason;

  constructor(
    lockKey: string,
    reason: DistributedLockUnavailableReason,
    message?: string,
    cause?: unknown
  ) {
    super(message || `Distributed lock unavailable for key "${lockKey}": ${reason}`, cause !== undefined ? { cause } : undefined);
    this.name = 'DistributedLockUnavailableError';
    this.lockKey = lockKey;
    this.reason = reason;
    Object.setPrototypeOf(this, DistributedLockUnavailableError.prototype);
  }
}

const fallbackLocks = new Map<string, { ownerToken: string; fencingToken: number; expiresAt: number }>();
let fallbackFence = 0;

export function clearTestFallbackLocks(): void {
  fallbackLocks.clear();
}

export function formatJobLockKey(nameOrKey: string): string {
  return nameOrKey.startsWith(DEFAULT_LOCK_PREFIX) || nameOrKey.includes(':')
    ? nameOrKey
    : `${DEFAULT_LOCK_PREFIX}${nameOrKey}`;
}

export function formatFenceKey(nameOrKey: string): string {
  const base = nameOrKey.startsWith(DEFAULT_LOCK_PREFIX) ? nameOrKey.slice(DEFAULT_LOCK_PREFIX.length) : nameOrKey;
  return base.startsWith(DEFAULT_FENCE_PREFIX) ? base : `${DEFAULT_FENCE_PREFIX}${base}`;
}

function acquireInMemoryFallback(lockKey: string, ownerToken: string, ttlMs: number): { acquired: boolean; fencingToken: number | null } {
  const now = Date.now();
  const existing = fallbackLocks.get(lockKey);
  if (existing && existing.expiresAt > now && existing.ownerToken !== ownerToken) {
    return { acquired: false, fencingToken: null };
  }
  const token = ++fallbackFence;
  fallbackLocks.set(lockKey, { ownerToken, fencingToken: token, expiresAt: now + ttlMs });
  return { acquired: true, fencingToken: token };
}

export class DistributedLock implements DistributedLockHandle {
  public readonly lockKey: string;
  public readonly fenceKey: string;
  public readonly ownerToken: string;
  public readonly ttlMs: number;
  private held = false;
  private fence: FencingToken | null = null;
  private renewTimer: NodeJS.Timeout | null = null;
  private usingFallback = false;
  public lastFailureReason: LockAcquireFailureReason = null;

  constructor(nameOrKey: string, private readonly options: DistributedLockOptions = {}) {
    this.lockKey = options.lockKey ? formatJobLockKey(options.lockKey) : formatJobLockKey(nameOrKey);
    this.fenceKey = options.fenceKey || formatFenceKey(nameOrKey);
    this.ownerToken = options.ownerToken || crypto.randomUUID();
    this.ttlMs = Math.max(100, options.ttlMs ?? DEFAULT_LOCK_TTL_MS);
  }

  get isHeld(): boolean {
    return this.held;
  }

  get fencingToken(): FencingToken | null {
    return this.fence;
  }

  async acquire(): Promise<boolean> {
    if (mongoose.connection?.readyState !== 1) {
      if (this.options.fallbackOnRedisUnavailable) {
        const res = acquireInMemoryFallback(this.lockKey, this.ownerToken, this.ttlMs);
        this.held = res.acquired;
        this.fence = res.fencingToken;
        this.usingFallback = res.acquired;
        this.lastFailureReason = res.acquired ? null : 'lock_held';
        return res.acquired;
      }
      this.lastFailureReason = 'redis_not_ready';
      return false;
    }

    try {
      const res = await acquireMongoLock(this.lockKey, this.ownerToken, this.ttlMs);
      this.held = res.acquired;
      this.fence = res.fencingToken;
      this.usingFallback = false;
      this.lastFailureReason = res.acquired ? null : 'lock_held';
      if (res.acquired && this.options.autoRenew) {
        this.startAutoRenew(this.options.renewIntervalMs);
      }
      return res.acquired;
    } catch (err) {
      logger.warn('[distributedLock] MongoDB lock acquisition failed', {
        lockKey: this.lockKey,
        error: err instanceof Error ? err.message : String(err),
      });
      this.lastFailureReason = 'redis_error';
      return false;
    }
  }

  async extend(additionalTtlMs: number = this.ttlMs): Promise<boolean> {
    if (!this.held) return false;
    if (this.usingFallback) {
      const existing = fallbackLocks.get(this.lockKey);
      if (existing && existing.ownerToken === this.ownerToken) {
        existing.expiresAt = Date.now() + additionalTtlMs;
        return true;
      }
      this.held = false;
      return false;
    }
    const ok = await renewMongoLock(this.lockKey, this.ownerToken, additionalTtlMs);
    if (!ok) {
      this.held = false;
      this.stopAutoRenew();
    }
    return ok;
  }

  async release(): Promise<boolean> {
    this.stopAutoRenew();
    if (!this.held) return false;
    this.held = false;
    if (this.usingFallback) {
      const existing = fallbackLocks.get(this.lockKey);
      if (existing && existing.ownerToken === this.ownerToken) {
        fallbackLocks.delete(this.lockKey);
        return true;
      }
      return false;
    }
    return releaseMongoLock(this.lockKey, this.ownerToken);
  }

  startAutoRenew(intervalMs?: number): void {
    this.stopAutoRenew();
    const every = Math.max(500, intervalMs ?? Math.floor(this.ttlMs / 3));
    this.renewTimer = setInterval(() => {
      void this.extend(this.ttlMs).catch(() => {});
    }, every);
    this.renewTimer.unref?.();
  }

  stopAutoRenew(): void {
    if (this.renewTimer) {
      clearInterval(this.renewTimer);
      this.renewTimer = null;
    }
  }
}

export async function acquireDistributedLock(
  nameOrKey: string,
  options: DistributedLockOptions = {}
): Promise<DistributedLockHandle | null> {
  const lock = new DistributedLock(nameOrKey, options);
  const acquired = await lock.acquire();
  return acquired ? lock : null;
}

export async function releaseDistributedLock(handle: DistributedLockHandle): Promise<boolean> {
  return handle.release();
}

export async function extendDistributedLock(
  handle: DistributedLockHandle,
  additionalTtlMs?: number
): Promise<boolean> {
  return handle.extend(additionalTtlMs);
}

export async function acquireWithRetry(
  nameOrKey: string,
  options: DistributedLockRetryOptions = {}
): Promise<DistributedLockHandle | null> {
  const maxAttempts = Math.max(1, options.maxAttempts ?? 5);
  const baseDelay = Math.max(10, options.retryDelayMs ?? 100);
  const maxDelay = Math.max(baseDelay, options.maxDelayMs ?? 2_000);
  const factor = options.backoffFactor ?? 2;
  const startedAt = Date.now();

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (options.abortSignal?.aborted) return null;
    if (options.timeoutMs && Date.now() - startedAt > options.timeoutMs) return null;
    const handle = await acquireDistributedLock(nameOrKey, options);
    if (handle) return handle;
    if (attempt + 1 < maxAttempts) {
      const delay = Math.min(baseDelay * factor ** attempt, maxDelay);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  return null;
}

export async function withDistributedLock<T>(
  nameOrKey: string,
  fn: (handle: DistributedLockHandle) => Promise<T>,
  options: DistributedLockOptions = {}
): Promise<DistributedLockResult<T>> {
  const handle = await acquireDistributedLock(nameOrKey, options);
  if (!handle) {
    return { executed: false, reason: mongoose.connection?.readyState !== 1 ? 'redis_unavailable' : 'lock_held' };
  }
  try {
    const result = await fn(handle);
    return { executed: true, result };
  } finally {
    await handle.release().catch(() => {});
  }
}

export async function withDistributedLockRetry<T>(
  nameOrKey: string,
  fn: (handle: DistributedLockHandle) => Promise<T>,
  options: DistributedLockRetryOptions = {}
): Promise<DistributedLockResult<T>> {
  const handle = await acquireWithRetry(nameOrKey, options);
  if (!handle) {
    return { executed: false, reason: options.abortSignal?.aborted ? 'aborted' : 'lock_held' };
  }
  try {
    const result = await fn(handle);
    return { executed: true, result };
  } finally {
    await handle.release().catch(() => {});
  }
}
