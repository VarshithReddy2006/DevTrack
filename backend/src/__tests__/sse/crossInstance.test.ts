import { describe, expect, it, vi, beforeEach } from 'vitest';

type Row = { _id: string; eventId: string; seq: number; origin: string; userId: string; type: string; timestamp: string; committedAt: Date; payload?: Record<string, unknown>; expiresAt: Date };
const relayStore = vi.hoisted(() => ({ rows: [] as Row[], seq: 0 }));

vi.mock('../../shared/mongo/sseEventStore.js', () => ({
  SSE_EVENT_TTL_MS: 300_000,
  SSE_CURSOR_LOOKBACK_MS: 5_000,
  persistSseEvent: vi.fn(async (input: Omit<Row, '_id' | 'seq' | 'committedAt' | 'expiresAt'>) => {
    if (relayStore.rows.some((r) => r.eventId === input.eventId)) return;
    relayStore.rows.push({
      _id: `oid-${++relayStore.seq}`,
      seq: relayStore.seq,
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
    const floor = cursor ? Math.max(cursor.initialFloor.getTime(), cursor.committedAt.getTime() - 5_000) : 0;
    return relayStore.rows
      .filter((r) => userIds.includes(r.userId) && r.origin !== excludeOrigin && r.committedAt.getTime() > floor)
      .sort((a, b) => a.committedAt.getTime() - b.committedAt.getTime() || a.seq - b.seq);
  }),
  replayMissedSseEvents: vi.fn(async () => []),
}));

import { EventBus, type SseClient, type SseEvent } from '../../shared/sse/eventBus.js';

function client(bus: EventBus, userId: string) {
  const frames: string[] = [];
  const c = {
    id: `${userId}-${Math.random()}`,
    userId,
    connectedAt: Date.now(),
    controller: { enqueue: (b: Uint8Array) => frames.push(new TextDecoder().decode(b)) },
    emit: () => undefined,
    destroy: () => undefined,
  } as unknown as SseClient;
  bus.register(c);
  return frames;
}

const event = (userId: string, id = '1-0'): SseEvent =>
  ({ id, type: 'runtime_state_patch', timestamp: 't', userId, payload: { x: 1 } }) as unknown as SseEvent;

describe('SSE delivery across event bus instances (MongoDB relay)', () => {
  beforeEach(() => {
    relayStore.rows.length = 0;
    relayStore.seq = 0;
    vi.clearAllMocks();
  });

  it('delivers an event published on instance A to a client on instance B', async () => {
    const a = new EventBus();
    const b = new EventBus();
    const onB = client(b, 'user-1');

    a.publish(event('user-1'), 'user-1');
    await b.pollCrossProcessOnce();

    expect(onB).toHaveLength(1);
    expect(onB[0]).toContain('"type":"runtime_state_patch"');
    a.shutdown();
    b.shutdown();
  });

  it('does not deliver the same event twice on the publishing instance', async () => {
    const a = new EventBus();
    const onA = client(a, 'user-1');

    a.publish(event('user-1'), 'user-1');
    await a.pollCrossProcessOnce();

    expect(onA).toHaveLength(1);
    a.shutdown();
  });

  it('keeps events scoped to their user on the remote instance', async () => {
    const a = new EventBus();
    const b = new EventBus();
    const other = client(b, 'user-2');

    a.publish(event('user-1'), 'user-1');
    await b.pollCrossProcessOnce();

    expect(other).toHaveLength(0);
    a.shutdown();
    b.shutdown();
  });

  it('suppresses duplicate eventIds emitted by multiple workers', async () => {
    const a = new EventBus();
    const b = new EventBus();
    const onB = client(b, 'user-1');

    a.publish(event('user-1', 'evt-same'), 'user-1');
    a.publish(event('user-1', 'evt-same'), 'user-1');
    await b.pollCrossProcessOnce();
    await b.pollCrossProcessOnce();

    expect(onB).toHaveLength(1);
    a.shutdown();
    b.shutdown();
  });
});
