// src/shared/sse/ticketStore.ts — Fault-Tolerant Single-Use Handshake Ticket Store
// Backed by atomic MongoDB findOneAndDelete (zero Redis dependency) with bounded memory fallback.

import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { kvSet, kvConsumeOnce } from '../mongo/kvStore.js';
import { logger } from '../logger.js';

export const MAX_MEMORY_TICKETS = 10_000;
export const DEFAULT_REDIS_OP_TIMEOUT_MS = 2_000;
const TICKET_TTL_SECONDS = 10;

const memoryTickets = new Map<string, { userId: string; expiresAt: number }>();

function setMemoryTicket(ticket: string, userId: string, now = Date.now()): void {
  for (const [key, data] of memoryTickets.entries()) {
    if (data.expiresAt < now || memoryTickets.size >= MAX_MEMORY_TICKETS) {
      memoryTickets.delete(key);
    } else {
      break;
    }
  }
  while (memoryTickets.size >= MAX_MEMORY_TICKETS) {
    const oldestKey = memoryTickets.keys().next().value;
    if (oldestKey === undefined) break;
    memoryTickets.delete(oldestKey);
  }
  memoryTickets.set(ticket, { userId, expiresAt: now + TICKET_TTL_SECONDS * 1000 });
}

const timer = setInterval(() => {
  const now = Date.now();
  for (const [ticket, data] of memoryTickets.entries()) {
    if (data.expiresAt < now) memoryTickets.delete(ticket);
  }
}, 30_000);
timer.unref?.();

export async function createHandshakeTicket(
  userId: string,
  _options: { redisTimeoutMs?: number } = {}
): Promise<string> {
  if (typeof userId !== 'string' || userId.trim().length === 0) {
    throw new Error('Invalid userId for handshake ticket');
  }
  const ticket = crypto.randomUUID();
  if (mongoose.connection?.readyState === 1) {
    try {
      await kvSet(`sse:ticket:${ticket}`, userId, TICKET_TTL_SECONDS);
      return ticket;
    } catch (err) {
      logger.warn('[sse-tickets] MongoDB ticket write failed, falling back to memory', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  setMemoryTicket(ticket, userId);
  return ticket;
}

export async function consumeHandshakeTicket(
  ticket: string,
  _options: { redisTimeoutMs?: number } = {}
): Promise<string | null> {
  if (typeof ticket !== 'string' || ticket.trim().length === 0 || ticket.length > 128) {
    return null;
  }
  if (mongoose.connection?.readyState === 1) {
    try {
      const userId = await kvConsumeOnce<string>(`sse:ticket:${ticket}`);
      if (userId) return userId;
    } catch (err) {
      logger.warn('[sse-tickets] MongoDB ticket read failed, falling back to memory', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  const data = memoryTickets.get(ticket);
  if (!data) return null;
  memoryTickets.delete(ticket);
  if (data.expiresAt < Date.now()) {
    logger.warn('[sse-tickets] Fallback ticket expired');
    return null;
  }
  return data.userId;
}
