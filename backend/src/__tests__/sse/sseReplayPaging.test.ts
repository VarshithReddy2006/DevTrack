// Last-Event-ID replay via MongoDB sseEventStore / eventBus.replayForUser: gap cap,
// full-state fallback, timeout handling, and holdback between reading and registering.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SseEvent } from '../../shared/sse/eventBus.js';

const fixture = vi.hoisted(() => ({
  events: [] as SseEvent[],
  replayCalls: [] as Array<{ userId: string; lastEventId: string; limit: number }>,
  order: [] as string[],
  clients: [] as { controller: { enqueue(chunk: Uint8Array): void } }[],
  onRead: null as null | (() => void),
  state: null as unknown,
  freshState: null as unknown,
  readError: null as unknown,
  replayOverride: null as null | ((userId: string, lastEventId: string, limit: number) => Promise<SseEvent[]>),
}));

vi.mock('../../shared/logger.js', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));
vi.mock('../../shared/monitoring.js', () => ({
  trackSseConnectionSuccess: vi.fn(),
  trackSseConnectionFailure: vi.fn(),
  trackSseDisconnection: vi.fn(),
}));
vi.mock('../../config/env.js', () => ({ env: {} }));
vi.mock('../../shared/sse/eventBus.js', () => ({
  eventBus: {
    register: (client: (typeof fixture.clients)[number]) => {
      fixture.order.push('register');
      fixture.clients.push(client);
    },
    unregister: vi.fn(),
    replayForUser: async (userId: string, lastEventId: string, limit = 100): Promise<SseEvent[]> => {
      fixture.order.push('replay');
      fixture.replayCalls.push({ userId, lastEventId, limit });
      if (fixture.replayOverride) {
        return fixture.replayOverride(userId, lastEventId, limit);
      }
      const afterSeq = Number(lastEventId.split('-')[1] ?? NaN);
      if (!Number.isFinite(afterSeq)) return [];
      const slice = fixture.events.filter((e) => Number((e.id ?? '').split('-')[1]) > afterSeq).slice(0, limit);
      fixture.onRead?.();
      return slice;
    },
  },
}));
vi.mock('../../modules/runtime-state/unifiedRuntimeState.service.js', () => ({
  unifiedRuntimeStateService: {
    getRuntimeState: vi.fn(async () => {
      if (fixture.readError) throw fixture.readError;
      return fixture.state;
    }),
    getRuntimeStateFresh: vi.fn(async () => fixture.freshState),
  },
}));

import { unifiedRuntimeStateService } from '../../modules/runtime-state/unifiedRuntimeState.service.js';
import { createSseStream, MAX_REPLAY_EVENTS, replayMissedEvents } from '../../shared/sse/sseHandler.js';

const id = (n: number) => `1000-${n}`;
const makeEvent = (n: number): SseEvent => ({
  id: id(n),
  type: 'xp_updated',
  timestamp: 't',
  userId: 'u1',
  payload: { n },
});
const seedEvents = (count: number) => {
  fixture.events = Array.from({ length: count }, (_, i) => makeEvent(i + 1));
};

function controller() {
  const chunks: string[] = [];
  const ctl = { enqueue: (b: Uint8Array) => chunks.push(new TextDecoder().decode(b)) };
  return { ctl: ctl as unknown as ReadableStreamDefaultController<Uint8Array>, chunks };
}
const ids = (chunks: string[]) => chunks.map((c) => /^id: (.*)$/m.exec(c)![1]);
const fullStateSent = (chunks: string[]) => chunks.some((c) => c.includes('"type":"runtime_state_full"'));
const initializedState = (level = 7) => ({
  xp: 0,
  level,
  sessionContext: { isActive: false },
  lastCalculatedAt: new Date('2026-11-16T00:00:00Z'),
});

beforeEach(() => {
  vi.clearAllMocks();
  fixture.events = [];
  fixture.replayCalls = [];
  fixture.order = [];
  fixture.clients = [];
  fixture.onRead = null;
  fixture.state = { ...initializedState(), toObject: () => ({ level: 7 }) };
  fixture.freshState = initializedState();
  fixture.readError = null;
  fixture.replayOverride = null;
});

describe('replayMissedEvents (MongoDB sse_events)', () => {
  it('replays every missed event up to MAX_REPLAY_EVENTS in order', async () => {
    seedEvents(75);
    const { ctl, chunks } = controller();

    const replayed = await replayMissedEvents('u1', id(0), ctl);

    expect(ids(chunks)).toEqual(Array.from({ length: 75 }, (_, i) => id(i + 1)));
    expect(fullStateSent(chunks)).toBe(false);
    expect([...replayed]).toEqual(ids(chunks));
    expect(fixture.replayCalls).toEqual([{ userId: 'u1', lastEventId: id(0), limit: MAX_REPLAY_EVENTS + 1 }]);
  });

  it('replays small gaps cleanly', async () => {
    seedEvents(3);
    const { ctl, chunks } = controller();

    await replayMissedEvents('u1', id(0), ctl);

    expect(ids(chunks)).toEqual([id(1), id(2), id(3)]);
    expect(fullStateSent(chunks)).toBe(false);
  });

  it('replays exactly MAX_REPLAY_EVENTS events without falling back to full state', async () => {
    seedEvents(MAX_REPLAY_EVENTS);
    const { ctl, chunks } = controller();

    await replayMissedEvents('u1', id(0), ctl);

    expect(chunks).toHaveLength(MAX_REPLAY_EVENTS);
    expect(fullStateSent(chunks)).toBe(false);
  });

  it('sends full state instead of a partial replay when the gap is bigger than the cap', async () => {
    seedEvents(120);
    const { ctl, chunks } = controller();

    const replayed = await replayMissedEvents('u1', id(0), ctl);

    expect(chunks).toHaveLength(1);
    expect(fullStateSent(chunks)).toBe(true);
    expect(chunks[0]).toContain('"state":{"level":7}');
    expect(replayed.size).toBe(0);
  });

  it('does not replay events at or before Last-Event-ID', async () => {
    seedEvents(80);
    const { ctl, chunks } = controller();

    await replayMissedEvents('u1', id(60), ctl);

    expect(ids(chunks)).toEqual(Array.from({ length: 20 }, (_, i) => id(61 + i)));
  });

  it('still sends full state when there are no events after Last-Event-ID', async () => {
    seedEvents(5);
    const { ctl, chunks } = controller();

    await replayMissedEvents('u1', id(5), ctl);

    expect(fullStateSent(chunks)).toBe(true);
    expect(chunks).toHaveLength(1);
  });

  it('rebuilds missing and incomplete state before sending full state', async () => {
    for (const state of [null, { level: 1 }]) {
      fixture.state = state;
      fixture.freshState = initializedState(9);
      const { ctl, chunks } = controller();

      await replayMissedEvents('u1', id(0), ctl);

      expect(unifiedRuntimeStateService.getRuntimeStateFresh).toHaveBeenCalledWith('u1');
      expect(chunks[0]).toContain('"state":{"xp":0,"level":9');
      vi.clearAllMocks();
    }
  });

  it('serializes cached POJO state without requiring toObject', async () => {
    fixture.state = initializedState(8);
    const { ctl, chunks } = controller();

    await replayMissedEvents('u1', id(0), ctl);

    expect(chunks[0]).toContain('"state":{"xp":0,"level":8');
  });

  it('falls back to full state when Last-Event-ID is blank without querying MongoDB', async () => {
    seedEvents(5);
    const { ctl, chunks } = controller();

    await replayMissedEvents('u1', '   ', ctl);

    expect(fixture.replayCalls).toHaveLength(0);
    expect(fullStateSent(chunks)).toBe(true);
  });
});

describe('createSseStream reconnect', () => {
  const text = (chunk: Uint8Array | undefined) => new TextDecoder().decode(chunk);
  const publishLive = (liveId: string) => {
    fixture.clients[0].controller.enqueue(new TextEncoder().encode(`id: ${liveId}\ndata: {"live":"${liveId}"}\n\n`));
  };

  async function readChunks(stream: ReadableStream<Uint8Array>, count: number) {
    const reader = stream.getReader();
    const out: string[] = [];
    for (let i = 0; i < count; i++) out.push(text((await reader.read()).value));
    return { reader, out };
  }

  it('registers the client before reading the replay store', async () => {
    seedEvents(2);
    const stream = createSseStream('u1', 'c1', 'r1', id(0));
    const { reader } = await readChunks(stream, 2);
    await reader.cancel();

    expect(fixture.order).toEqual(['register', 'replay']);
  });

  it('delivers an event published during replay, after the replay and only once', async () => {
    seedEvents(3);
    fixture.onRead = () => {
      fixture.onRead = null;
      publishLive('1000-4');
    };
    const stream = createSseStream('u1', 'c1', 'r1', id(0));

    const { reader, out } = await readChunks(stream, 4);
    expect(out.map((c) => /^id: (.*)$/m.exec(c)![1])).toEqual([id(1), id(2), id(3), id(4)]);

    publishLive('1000-5');
    expect(text((await reader.read()).value)).toContain('id: 1000-5');
    await reader.cancel();
  });

  it('drops the live copy of an event the replay already sent', async () => {
    seedEvents(3);
    fixture.onRead = () => {
      fixture.onRead = null;
      publishLive(id(3));
    };
    const stream = createSseStream('u1', 'c1', 'r1', id(0));

    const { reader, out } = await readChunks(stream, 3);
    expect(out.map((c) => /^id: (.*)$/m.exec(c)![1])).toEqual([id(1), id(2), id(3)]);

    publishLive('1000-4');
    const next = text((await reader.read()).value);
    expect(next).toContain('id: 1000-4');
    await reader.cancel();
  });

  it('sends initial full state before live events when there is no Last-Event-ID', async () => {
    const stream = createSseStream('u1', 'c1', 'r1');
    const reader = stream.getReader();
    await vi.waitFor(() => expect(fixture.clients).toHaveLength(1));
    expect(text((await reader.read()).value)).toContain('"type":"runtime_state_full"');

    publishLive('1000-1');
    expect(text((await reader.read()).value)).toContain('id: 1000-1');
    expect(fixture.replayCalls).toHaveLength(0);
    await reader.cancel();
  });

  it('emits an initial-state error and keeps the stream open after lookup failure', async () => {
    fixture.readError = new Error('database unavailable');
    const stream = createSseStream('u1', 'c1', 'r1');
    const reader = stream.getReader();
    await vi.waitFor(() => expect(fixture.clients).toHaveLength(1));
    expect(text((await reader.read()).value)).toContain('"type":"INITIAL_STATE_ERROR"');

    publishLive('1000-1');
    expect(text((await reader.read()).value)).toContain('id: 1000-1');
    await reader.cancel();
  });

  it('falls back to full state when replay times out or throws', async () => {
    fixture.replayOverride = () => new Promise(() => undefined);
    const c1 = controller();
    await replayMissedEvents('u1', id(0), c1.ctl, { timeoutMs: 20 });
    expect(fullStateSent(c1.chunks)).toBe(true);

    fixture.replayOverride = async () => {
      throw new Error('mongo unavailable');
    };
    const c2 = controller();
    const replayed = await replayMissedEvents('u1', id(0), c2.ctl);
    expect(replayed.size).toBe(0);
    expect(c2.chunks).toHaveLength(1);
    expect(fullStateSent(c2.chunks)).toBe(true);
  });
});
