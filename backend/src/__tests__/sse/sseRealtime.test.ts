import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sseStoreMocks = vi.hoisted(() => ({
  persistSseEvent: vi.fn(async () => undefined),
  getLatestSseCursor: vi.fn(async () => ({ committedAt: new Date(), initialFloor: new Date() })),
  fetchCrossProcessSseEvents: vi.fn(async () => []),
  replayMissedSseEvents: vi.fn(async (): Promise<any[]> => []),
}));

vi.mock('../../shared/mongo/sseEventStore.js', () => ({
  SSE_EVENT_TTL_MS: 300_000,
  SSE_CURSOR_LOOKBACK_MS: 5_000,
  ...sseStoreMocks,
}));

vi.mock('../../modules/runtime-state/unifiedRuntimeState.service.js', () => ({
  unifiedRuntimeStateService: {
    getRuntimeState: vi.fn(async () => null),
    getRuntimeStateFresh: vi.fn(async () => null),
  },
}));

import { EventBus, type SseClient } from '../../shared/sse/eventBus.js';
import { parseStreamId, replayMissedEvents } from '../../shared/sse/sseHandler.js';

function published(bus: EventBus) {
  return vi.spyOn(bus, 'publishEnvelope').mockResolvedValue(undefined);
}

beforeEach(() => vi.clearAllMocks());

it('delivers replayable contest rating updates only to the owning user', async () => {
  const bus = new EventBus();
  const owner: string[] = []; const other: string[] = [];
  const decoder = new TextDecoder();
  for (const [userId, frames] of [['owner', owner], ['other', other]] as const) {
    bus.register({ id: `${userId}-client`, userId, connectedAt: Date.now(),
      controller: { enqueue: (value: Uint8Array) => frames.push(decoder.decode(value)) },
      emit: () => undefined, destroy: () => undefined } as unknown as SseClient);
  }
  try {
    const payload = { contestId: 'contest-123', platform: 'codeforces', rank: 12, ratingChange: -12 };
    await bus.publishEnvelope('owner', 'contest.rating_updated', payload);
    expect(owner).toHaveLength(1);
    expect(owner[0]).toContain('contest.rating_updated');
    expect(other).toHaveLength(0);
    expect(sseStoreMocks.persistSseEvent).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'owner',
      type: 'contest.rating_updated',
      payload,
    }));
  } finally { bus.shutdown(); }
});

describe('runtime_state_patch coalescing', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('keeps one buffer per user, so concurrent users do not overwrite each other', async () => {
    const bus = new EventBus();
    const spy = published(bus);

    await bus.emitRuntimeStatePatch('user-a', { a: 1 });
    await bus.emitRuntimeStatePatch('user-b', { b: 2 });
    await bus.emitRuntimeStatePatch('user-a', { a2: 3 });
    await vi.advanceTimersByTimeAsync(3000);

    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenCalledWith('user-a', 'runtime_state_patch', { a: 1, a2: 3 });
    expect(spy).toHaveBeenCalledWith('user-b', 'runtime_state_patch', { b: 2 });
    bus.shutdown();
  });

  it('starts a fresh window after a flush', async () => {
    const bus = new EventBus();
    const spy = published(bus);

    await bus.emitRuntimeStatePatch('user-a', { n: 1 });
    await vi.advanceTimersByTimeAsync(3000);
    await bus.emitRuntimeStatePatch('user-a', { n: 2 });
    await vi.advanceTimersByTimeAsync(3000);

    expect(spy.mock.calls.map((c) => c[2])).toEqual([{ n: 1 }, { n: 2 }]);
    bus.shutdown();
  });

  it('shutdown clears pending timers so nothing publishes afterwards', async () => {
    const bus = new EventBus();
    const spy = published(bus);

    await bus.emitRuntimeStatePatch('user-a', { a: 1 });
    await bus.emitRuntimeStatePatch('user-b', { b: 1 });
    bus.shutdown();
    await vi.advanceTimersByTimeAsync(10000);

    expect(spy).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('parseStreamId', () => {
  it.each([
    ['1700000000000-0', '1700000000000-0'],
    ['1700000000000-1', '1700000000000-1'],
    ['1700000000000-2', '1700000000000-2'],
    [' 5-7 ', '5-7'],
  ])('accepts %s', (input, expected) => {
    expect(parseStreamId(input)).toBe(expected);
  });

  it.each(['', undefined, 'abc', 'user-1-2', 'user-with-dash-5-1700', '123', '123-', '-5', '1-2-3', '1.5-2'])(
    'rejects %s',
    (input) => {
      expect(parseStreamId(input as string | undefined)).toBeNull();
    },
  );
});

describe('replayMissedEvents (MongoDB sse_events)', () => {
  function controller() {
    const chunks: string[] = [];
    const ctl = { enqueue: (b: Uint8Array) => chunks.push(new TextDecoder().decode(b)) };
    return { ctl: ctl as unknown as ReadableStreamDefaultController<Uint8Array>, chunks };
  }

  it('replays missed events ordered by seq from MongoDB', async () => {
    sseStoreMocks.replayMissedSseEvents.mockResolvedValueOnce([
      { eventId: 'evt-2', seq: 2, userId: 'u', type: 'xp_updated', timestamp: 't2', payload: { x: 2 } },
      { eventId: 'evt-3', seq: 3, userId: 'u', type: 'xp_updated', timestamp: 't3', payload: { x: 3 } },
    ]);
    const { ctl, chunks } = controller();

    const replayed = await replayMissedEvents('u', 'evt-1', ctl);

    expect(sseStoreMocks.replayMissedSseEvents).toHaveBeenCalledWith('u', 'evt-1', 101);
    expect(chunks.map((c) => c.split('\n')[0])).toEqual(['id: evt-2', 'id: evt-3']);
    expect(Array.from(replayed)).toEqual(['evt-2', 'evt-3']);
  });

  it('falls back to full state when no anchor or missed events are found', async () => {
    sseStoreMocks.replayMissedSseEvents.mockResolvedValueOnce([]);
    const { ctl, chunks } = controller();

    await replayMissedEvents('u', 'unknown-id', ctl);

    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toContain('INITIAL_STATE_ERROR');
  });
});
