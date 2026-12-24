import { describe, it, expect, beforeEach, vi } from 'vitest';

type StoredRow = {
  _id: any;
  eventId: string;
  seq: number;
  origin: string;
  userId: string;
  type: string;
  timestamp: string;
  committedAt: Date;
  payload?: Record<string, unknown>;
  stats?: Record<string, unknown>;
  expiresAt: Date;
};

const busStore = vi.hoisted(() => ({ rows: [] as StoredRow[], seq: 0 }));

vi.mock('../../../shared/mongo/sseEventStore.js', () => ({
  SSE_EVENT_TTL_MS: 300_000,
  SSE_CURSOR_LOOKBACK_MS: 5_000,
  persistSseEvent: vi.fn(async (input: Omit<StoredRow, '_id' | 'seq' | 'committedAt' | 'expiresAt'>) => {
    if (busStore.rows.some((r) => r.eventId === input.eventId)) return;
    busStore.rows.push({
      _id: `oid-${++busStore.seq}`,
      seq: busStore.seq,
      ...input,
      committedAt: new Date(),
      expiresAt: new Date(Date.now() + 300_000),
    });
  }),
  getLatestSseCursor: vi.fn(async () => {
    const now = new Date();
    return { committedAt: now, initialFloor: now };
  }),
  fetchCrossProcessSseEvents: vi.fn(async (cursor: { committedAt: Date; initialFloor: Date } | null, userIds: string[], excludeOrigin: string) => {
    const minTs = cursor ? Math.max(cursor.initialFloor.getTime(), cursor.committedAt.getTime() - 5_000) : 0;
    return busStore.rows
      .filter((r) => userIds.includes(r.userId) && r.origin !== excludeOrigin && r.committedAt.getTime() >= minTs)
      .sort((a, b) => a.committedAt.getTime() - b.committedAt.getTime() || a.seq - b.seq);
  }),
  replayMissedSseEvents: vi.fn(async (userId: string, lastEventId: string) => {
    const anchor = busStore.rows.find((r) => r.userId === userId && r.eventId === lastEventId);
    if (!anchor) return [];
    return busStore.rows.filter((r) => r.userId === userId && r.seq > anchor.seq).sort((a, b) => a.seq - b.seq);
  }),
}));

import { EventBus, type SseClient, type SseEvent } from '../../../shared/sse/eventBus.js';

function makeClient(id: string, userId: string): { client: SseClient; chunks: string[] } {
  const chunks: string[] = [];
  const decoder = new TextDecoder();
  const client: SseClient = {
    id,
    userId,
    connectedAt: Date.now(),
    controller: {
      desiredSize: 1,
      close: vi.fn(),
      error: vi.fn(),
      enqueue: vi.fn((chunk: Uint8Array) => {
        chunks.push(decoder.decode(chunk));
      }),
    } as unknown as ReadableStreamDefaultController<Uint8Array>,
    emit: vi.fn(),
    destroy: vi.fn(),
  };
  return { client, chunks };
}

describe('EventBus cross-instance delivery via MongoDB sseEventStore', () => {
  beforeEach(() => {
    busStore.rows.length = 0;
    busStore.seq = 0;
    vi.clearAllMocks();
  });

  it('reports hasRedisPubSub() === false after Redis removal', () => {
    const bus = new EventBus();
    expect(bus.hasRedisPubSub()).toBe(false);
    bus.shutdown();
  });

  it('delivers an event published on instance A to a client on instance B via MongoDB polling', async () => {
    const a = new EventBus();
    const b = new EventBus();
    const { client, chunks } = makeClient('c-b', 'user-1');
    b.register(client);

    a.publish({ id: 'evt-1', type: 'xp_updated', timestamp: '2026-12-24T00:00:00Z', userId: 'user-1', payload: { delta: 10 } } as SseEvent, 'user-1');
    await b.pollCrossProcessOnce();

    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toContain('evt-1');
    expect(chunks[0]).toContain('xp_updated');
    a.shutdown();
    b.shutdown();
  });

  it('does not deliver the same event twice on the publishing instance or across overlapping polls', async () => {
    const a = new EventBus();
    const b = new EventBus();
    const onA = makeClient('c-a', 'user-1');
    const onB = makeClient('c-b', 'user-1');
    a.register(onA.client);
    b.register(onB.client);

    a.publish({ id: 'evt-dup', type: 'xp_updated', timestamp: '2026-12-24T00:00:00Z', userId: 'user-1', payload: { delta: 5 } } as SseEvent, 'user-1');
    await a.pollCrossProcessOnce();
    await b.pollCrossProcessOnce();
    await b.pollCrossProcessOnce();

    expect(onA.chunks).toHaveLength(1);
    expect(onB.chunks).toHaveLength(1);
    a.shutdown();
    b.shutdown();
  });

  it('isolates events per user across instances', async () => {
    const a = new EventBus();
    const b = new EventBus();
    const onOther = makeClient('c-other', 'user-2');
    b.register(onOther.client);

    a.publish({ id: 'evt-iso', type: 'sync_completed', timestamp: '2026-12-24T00:00:00Z', userId: 'user-1', payload: {} } as SseEvent, 'user-1');
    await b.pollCrossProcessOnce();

    expect(onOther.chunks).toHaveLength(0);
    a.shutdown();
    b.shutdown();
  });
});
