import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';

const store = vi.hoisted(() => new Map<string, { value: unknown; expiresAt: number }>());
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

const kvMocks = vi.hoisted(() => ({
  kvSet: vi.fn(async (key: string, value: unknown, ttlSeconds: number) => {
    store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }),
  kvConsumeOnce: vi.fn(async (key: string) => {
    await tick();
    const entry = store.get(key);
    store.delete(key);
    if (!entry || entry.expiresAt <= Date.now()) return null;
    return entry.value;
  }),
  kvGet: vi.fn(async () => null),
  kvDelete: vi.fn(async () => undefined),
}));

vi.mock('../../shared/mongo/kvStore.js', () => kvMocks);
vi.mock('../../services/auth/ClerkUserSyncService.js', () => ({
  syncClerkUser: vi.fn(),
}));

import { createHandshakeTicket, consumeHandshakeTicket, MAX_MEMORY_TICKETS } from '../../shared/sse/ticketStore.js';
import { logger } from '../../shared/logger.js';
import { sseHandshake } from '../../modules/auth/auth.controller.js';
import type { AuthenticatedRequest } from '../../middleware/auth.js';
import type { Response } from 'express';

function spyOnLogger() {
  return [
    vi.spyOn(logger, 'info'),
    vi.spyOn(logger, 'warn'),
    vi.spyOn(logger, 'error'),
    vi.spyOn(logger, 'debug'),
  ];
}

function loggedText(spies: ReturnType<typeof spyOnLogger>): string {
  return JSON.stringify(spies.flatMap((s) => s.mock.calls));
}

describe('handshake ticket store, MongoDB path', () => {
  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
  });
  afterEach(() => vi.restoreAllMocks());

  it('returns the userId for a valid ticket and then null', async () => {
    const ticket = await createHandshakeTicket('user-1');
    expect(await consumeHandshakeTicket(ticket)).toBe('user-1');
    expect(await consumeHandshakeTicket(ticket)).toBe(null);
  });

  it('consumes atomically with kvConsumeOnce (findOneAndDelete)', async () => {
    const ticket = await createHandshakeTicket('user-1');
    await consumeHandshakeTicket(ticket);
    expect(kvMocks.kvConsumeOnce).toHaveBeenCalledTimes(1);
    expect(kvMocks.kvGet).not.toHaveBeenCalled();
    expect(kvMocks.kvDelete).not.toHaveBeenCalled();
  });

  it('lets exactly one of many concurrent redeems win', async () => {
    const ticket = await createHandshakeTicket('user-1');
    const results = await Promise.all(Array.from({ length: 20 }, () => consumeHandshakeTicket(ticket)));
    expect(results.filter((r) => r === 'user-1')).toHaveLength(1);
    expect(results.filter((r) => r === null)).toHaveLength(19);
  });

  it('returns null for an unknown ticket', async () => {
    expect(await consumeHandshakeTicket('does-not-exist')).toBe(null);
  });
});

describe('handshake ticket store, memory fallback (MongoDB disconnected)', () => {
  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('is single-use, including under concurrent redeems', async () => {
    const ticket = await createHandshakeTicket('user-3');
    const results = await Promise.all(Array.from({ length: 10 }, () => consumeHandshakeTicket(ticket)));
    expect(results.filter((r) => r === 'user-3')).toHaveLength(1);
    expect(await consumeHandshakeTicket(ticket)).toBe(null);
  });

  it('rejects an expired ticket without logging it', async () => {
    vi.useFakeTimers();
    const spies = spyOnLogger();
    const ticket = await createHandshakeTicket('user-4');
    vi.advanceTimersByTime(11_000);
    expect(await consumeHandshakeTicket(ticket)).toBe(null);
    expect(spies[1]).toHaveBeenCalled();
    expect(loggedText(spies)).not.toContain(ticket);
  });

  it('bounds the in-memory fallback cache to MAX_MEMORY_TICKETS', async () => {
    const first = await createHandshakeTicket('user-oldest');
    for (let i = 0; i < MAX_MEMORY_TICKETS; i++) {
      await createHandshakeTicket(`user-${i}`);
    }
    expect(await consumeHandshakeTicket(first)).toBeNull();
    const newest = await createHandshakeTicket('user-newest');
    expect(await consumeHandshakeTicket(newest)).toBe('user-newest');
  });
});

describe('ticketStore hardening (#908)', () => {
  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
  });
  afterEach(() => vi.restoreAllMocks());

  it('validates userId on createHandshakeTicket and ticket on consumeHandshakeTicket', async () => {
    await expect(createHandshakeTicket('')).rejects.toThrow('Invalid userId');
    await expect(createHandshakeTicket('   ')).rejects.toThrow('Invalid userId');
    expect(await consumeHandshakeTicket('')).toBeNull();
    expect(await consumeHandshakeTicket('   ')).toBeNull();
    expect(await consumeHandshakeTicket('x'.repeat(129))).toBeNull();
    expect(kvMocks.kvConsumeOnce).not.toHaveBeenCalled();
  });

  it('falls back to memory cleanly when MongoDB throws during create or consume', async () => {
    const spies = spyOnLogger();
    kvMocks.kvSet.mockRejectedValueOnce(new Error('mongo write error'));
    const ticket = await createHandshakeTicket('user-fb');
    expect(ticket).toBeTruthy();

    kvMocks.kvConsumeOnce.mockRejectedValueOnce(new Error('mongo read error'));
    expect(await consumeHandshakeTicket(ticket)).toBe('user-fb');
    expect(spies[1]).toHaveBeenCalled();
    expect(loggedText(spies)).not.toContain(ticket);
  });
});

describe('ticket log redaction', () => {
  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
  });
  afterEach(() => vi.restoreAllMocks());

  it('sseHandshake does not log the ticket it returns', async () => {
    const spies = spyOnLogger();
    const json = vi.fn();
    const res = { status: vi.fn(() => ({ json })) } as unknown as Response;
    await sseHandshake({ user: { id: 'user-5' } } as unknown as AuthenticatedRequest, res);

    const body = json.mock.calls[0][0] as { data: { ticket: string } };
    const ticket = body.data.ticket;
    expect(ticket).toBeTruthy();
    expect(loggedText(spies)).not.toContain(ticket);
    expect(spies[0]).toHaveBeenCalledWith(expect.any(String), { userId: 'user-5' });
  });
});
