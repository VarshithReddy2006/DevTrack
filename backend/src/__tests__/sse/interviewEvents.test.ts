import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const persisted = vi.hoisted(() => [] as Array<Record<string, unknown>>);

vi.mock('../../shared/mongo/sseEventStore.js', () => ({
  SSE_EVENT_TTL_MS: 300_000,
  SSE_CURSOR_LOOKBACK_MS: 5_000,
  persistSseEvent: vi.fn(async (input: Record<string, unknown>) => {
    persisted.push(input);
  }),
  getLatestSseCursor: vi.fn(async () => ({ committedAt: new Date(), initialFloor: new Date() })),
  fetchCrossProcessSseEvents: vi.fn(async () => []),
  replayMissedSseEvents: vi.fn(async () => []),
}));

import { EventBus, type SseClient } from '../../shared/sse/eventBus.js';

// The same schemas the studio UI applies in frontend/src/features/interview/hooks/useInterviewSession.ts.
const uiDeltaSchema = z.object({
  sessionId: z.string(),
  turnIndex: z.number().int().min(0).max(4),
  stateVersion: z.number().int().nonnegative(),
  delta: z.string(),
  seq: z.number().int().nonnegative(),
});
const uiCompletedSchema = z.object({ sessionId: z.string() });

const decoder = new TextDecoder();

function connect(bus: EventBus, userId: string, clientId = `${userId}-client`) {
  const frames: string[] = [];
  const client: SseClient = {
    id: clientId,
    userId,
    connectedAt: Date.now(),
    controller: { enqueue: (chunk: Uint8Array) => frames.push(decoder.decode(chunk)) } as unknown as ReadableStreamDefaultController<Uint8Array>,
    emit: () => undefined,
    destroy: () => undefined,
  };
  bus.register(client);
  return frames;
}

/** Parse the `id:` and `data:` lines of one SSE frame. */
function parseFrame(frame: string) {
  const id = /^id: (.*)$/m.exec(frame)?.[1];
  const data = JSON.parse(/^data: (.*)$/m.exec(frame)![1]!);
  return { id, data };
}

let bus: EventBus;
beforeEach(() => {
  vi.clearAllMocks();
  persisted.length = 0;
  bus = new EventBus();
});
afterEach(() => bus.shutdown());

describe('interview.time_warning', () => {
  it('delivers the five-minute warning only to the session owner', async () => {
    const owner = connect(bus, 'owner');
    const other = connect(bus, 'other');
    await bus.publishEnvelope('owner', 'interview.time_warning', { sessionId: 's1', minutesRemaining: 5 });
    expect(other).toHaveLength(0);
    expect(owner).toHaveLength(1);
    expect(parseFrame(owner[0]!).data).toMatchObject({
      type: 'interview.time_warning', userId: 'owner', payload: { sessionId: 's1', minutesRemaining: 5 },
    });
  });
});

describe('interview.report_ready', () => {
  it('sends report identity and mode only to the candidate owner', async () => {
    const owner = connect(bus, 'candidate');
    const other = connect(bus, 'another-user');
    await bus.publishEnvelope('candidate', 'interview.report_ready', { sessionId: 's1', reportId: 'r1', mode: 'ai' });
    expect(other).toHaveLength(0);
    expect(owner).toHaveLength(1);
    expect(parseFrame(owner[0]!).data).toMatchObject({
      type: 'interview.report_ready', userId: 'candidate', payload: { sessionId: 's1', reportId: 'r1', mode: 'ai' },
    });
  });
});

describe('interview.turn.delta', () => {
  const payload = { sessionId: 's1', turnIndex: 2, stateVersion: 9, delta: 'Nice ', seq: 0 };

  it('reaches only the owner, in the shape the studio UI parses', () => {
    const owner = connect(bus, 'user-a');
    const other = connect(bus, 'user-b');

    bus.emitInterviewTurnDelta('user-a', payload);

    expect(other).toHaveLength(0);
    expect(owner).toHaveLength(1);
    const { data } = parseFrame(owner[0]!);
    expect(data).toMatchObject({ type: 'interview.turn.delta', userId: 'user-a' });
    expect(uiDeltaSchema.parse(data.payload)).toEqual(payload);
  });

  it('is sent without an SSE id and is not persisted to the replay store', () => {
    const frames = connect(bus, 'user-a');

    bus.emitInterviewTurnDelta('user-a', payload);
    bus.emitInterviewTurnDelta('user-a', { ...payload, delta: 'work', seq: 1 });

    expect(frames).toHaveLength(2);
    for (const frame of frames) {
      expect(frame).not.toMatch(/^id:/m);
      expect(parseFrame(frame).data).not.toHaveProperty('sequence');
    }
    expect(persisted).toHaveLength(0);
  });

  it('keeps deltas distinguishable for a client that de-duplicates on type, time and payload', () => {
    const frames = connect(bus, 'user-a');
    bus.emitInterviewTurnDelta('user-a', { ...payload, delta: 'ha', seq: 0 });
    bus.emitInterviewTurnDelta('user-a', { ...payload, delta: 'ha', seq: 1 });

    const seqs = frames.map(frame => parseFrame(frame).data.payload.seq);
    expect(seqs).toEqual([0, 1]);
  });
});

describe('interview.session.completed', () => {
  it('is a replayable envelope: persisted to MongoDB sse_events and delivered with its id', async () => {
    const frames = connect(bus, 'user-a');

    await bus.emitInterviewSessionCompleted('user-a', { sessionId: 's1', mode: 'basic_mode' });

    expect(persisted).toHaveLength(1);
    expect(persisted[0]).toMatchObject({
      userId: 'user-a',
      type: 'interview.session.completed',
      payload: { sessionId: 's1', mode: 'basic_mode' },
    });
    expect(frames).toHaveLength(1);
    const { id, data } = parseFrame(frames[0]!);
    expect(id).toBeTruthy();
    expect(data.type).toBe('interview.session.completed');
    expect(uiCompletedSchema.parse(data.payload)).toEqual({ sessionId: 's1' });
  });
});
