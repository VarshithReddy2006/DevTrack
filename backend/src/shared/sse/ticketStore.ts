// src/shared/sse/ticketStore.ts — Fault-Tolerant Handshake Ticket Store
import crypto from 'crypto';
import { getRedisClient } from '../redis/client.js';
import { logger } from '../logger.js';

// Atomic GET + DEL for Redis servers without GETDEL (added in Redis 6.2).
const GET_AND_DELETE_SCRIPT =
  "local v = redis.call('GET', KEYS[1]); if v then redis.call('DEL', KEYS[1]); end; return v";

export const MAX_MEMORY_TICKETS = 10_000;
export const DEFAULT_REDIS_OP_TIMEOUT_MS = 2_000;

const memoryTickets = new Map<string, { userId: string; expiresAt: number }>();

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

function setMemoryTicket(ticket: string, userId: string, now = Date.now()): void {
  for (const [key, data] of memoryTickets.entries()) {
    if (data.expiresAt < now || memoryTickets.size >= MAX_MEMORY_TICKETS) {
      memoryTickets.delete(key);
    }
    if (memoryTickets.size < MAX_MEMORY_TICKETS && data.expiresAt >= now) {
      break;
    }
  }
  while (memoryTickets.size >= MAX_MEMORY_TICKETS) {
    const oldestKey = memoryTickets.keys().next().value;
    if (oldestKey === undefined) break;
    memoryTickets.delete(oldestKey);
  }
  memoryTickets.set(ticket, {
    userId,
    expiresAt: now + 10_000, // 10s expiry
  });
}

// Periodic cleanup of expired memory tickets (unref prevents blocking process exit in tests)
const timer = setInterval(() => {
  const now = Date.now();
  for (const [ticket, data] of memoryTickets.entries()) {
    if (data.expiresAt < now) {
      memoryTickets.delete(ticket);
    }
  }
}, 30_000);
if (timer && typeof timer.unref === 'function') {
  timer.unref();
}

/**
 * Creates a secure, short-lived handshake ticket for a user.
 * Falls back to in-memory store if Redis is unavailable.
 */
export async function createHandshakeTicket(
  userId: string,
  options: { redisTimeoutMs?: number } = {},
): Promise<string> {
  if (typeof userId !== 'string' || userId.trim().length === 0) {
    throw new Error('Invalid userId for handshake ticket');
  }

  const ticket = crypto.randomUUID();
  const redis = getRedisClient();
  const redisTimeoutMs = Math.max(1, options.redisTimeoutMs ?? DEFAULT_REDIS_OP_TIMEOUT_MS);

  if (redis.status === 'ready') {
    try {
      await withTimeout(
        redis.setex(`sse:ticket:${ticket}`, 10, userId),
        redisTimeoutMs,
        'Redis ticket write timed out',
      );
      return ticket;
    } catch (err) {
      logger.warn('[sse-tickets] Redis write failed, falling back to memory', { error: err instanceof Error ? err.message : String(err) });
    }
  }

  // Graceful degradation fallback
  setMemoryTicket(ticket, userId);
  return ticket;
}

/**
 * Reads and deletes a Redis key in one atomic step, so two concurrent callers
 * can never both see the value. Uses GETDEL, or a Lua script on older servers.
 */
async function getAndDelete(redis: ReturnType<typeof getRedisClient>, key: string): Promise<string | null> {
  try {
    return await redis.getdel(key);
  } catch (err) {
    if (!(err instanceof Error) || !/unknown command/i.test(err.message)) throw err;
    return (await redis.eval(GET_AND_DELETE_SCRIPT, 1, key)) as string | null;
  }
}

/**
 * Consumes a handshake ticket and returns the userId if valid.
 * Strictly single-use (read and deleted atomically).
 */
export async function consumeHandshakeTicket(
  ticket: string,
  options: { redisTimeoutMs?: number } = {},
): Promise<string | null> {
  if (typeof ticket !== 'string' || ticket.trim().length === 0 || ticket.length > 128) {
    return null;
  }

  const redis = getRedisClient();
  const redisTimeoutMs = Math.max(1, options.redisTimeoutMs ?? DEFAULT_REDIS_OP_TIMEOUT_MS);

  if (redis.status === 'ready') {
    try {
      const userId = await withTimeout(
        getAndDelete(redis, `sse:ticket:${ticket}`),
        redisTimeoutMs,
        'Redis ticket read timed out',
      );
      if (userId) return userId;
    } catch (err) {
      logger.warn('[sse-tickets] Redis read failed, falling back to memory check', { error: err instanceof Error ? err.message : String(err) });
    }
  }

  // Memory fallback check
  const data = memoryTickets.get(ticket);
  if (!data) return null;

  memoryTickets.delete(ticket);

  if (data.expiresAt < Date.now()) {
    logger.warn('[sse-tickets] Fallback ticket expired');
    return null;
  }

  return data.userId;
}
