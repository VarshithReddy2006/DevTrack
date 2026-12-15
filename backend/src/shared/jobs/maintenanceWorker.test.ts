// Redis availability guards and pipelined TTL repair in the maintenance worker.
// Redis, BullMQ and every service the worker imports are fakes: no network involved.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Command = [string, ...unknown[]];

const fx = vi.hoisted(() => {
  const state = {
    processor: undefined as undefined | ((job: unknown) => Promise<unknown>),
    configured: true,
    getRedisClient: vi.fn(),
    redis: null as any,
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  };
  return state;
});

vi.mock('bullmq', () => ({
  Queue: class { async add() {} async upsertJobScheduler() {} async removeJobScheduler() { return true; } async removeRepeatable() { return true; } async close() {} },
  Worker: class {},
}));
vi.mock('./dlq.service.js', () => ({
  createDlqWorker: (_queue: string, processor: (job: unknown) => Promise<unknown>) => {
    fx.processor = processor;
    return { on: vi.fn(), close: vi.fn(async () => undefined) };
  },
  dlqService: { cleanupDlq: vi.fn() },
  DLQ_QUEUE_NAMES: [],
}));
vi.mock('../../config/env.js', () => ({ env: { SYNC_ENABLED: false, NODE_ENV: 'test' } }));
vi.mock('../logger.js', () => ({ logger: fx.logger }));
vi.mock('../redis/index.js', () => ({
  getRedisClient: (...args: unknown[]) => fx.getRedisClient(...args),
  isRedisConfigured: () => fx.configured,
  withDistributedLock: async (_name: string, task: (lock: { isHeld: boolean }) => Promise<unknown>) => ({
    executed: true, result: await task({ isHeld: true }),
  }),
}));
vi.mock('../redis/syncLock.service.js', () => ({ cleanupStaleLocks: vi.fn() }));
vi.mock('../tracing/queueTelemetry.js', () => ({ getQueueTelemetry: vi.fn() }));
vi.mock('../scheduler/missionScheduler.js', () => ({ runScheduledMissionSweep: vi.fn() }));
vi.mock('../syncScheduler.js', () => ({ runScheduledSync: vi.fn() }));
vi.mock('../../db/models/index.js', () => ({ User: {}, UserAnalytics: {}, UserStreakLog: {} }));
vi.mock('../../modules/activity/focusEngine.service.js', () => ({ focusEngine: { reapStaleSessions: vi.fn() } }));
vi.mock('../../modules/profile/antiGaming.worker.js', () => ({ AntiGamingWorker: { startAuditJob: vi.fn() } }));
vi.mock('../../modules/audit/auditCheckpoint.service.js', () => ({ runDailyAuditCheckpoint: vi.fn() }));
vi.mock('../../modules/quests/questScheduler.js', () => ({ scheduleQuestGeneration: vi.fn() }));
vi.mock('../../modules/quests/questExpiration.worker.js', () => ({ scheduleQuestExpiration: vi.fn() }));
vi.mock('./queueFactory.js', () => ({ getNotificationQueue: vi.fn() }));
vi.mock('../../modules/daily-challenge/daily-challenge.service.js', () => ({ seedDailyChallengeWindow: vi.fn() }));
vi.mock('../../modules/daily-challenge/daily-challenge.time.js', () => ({
  localDateString: vi.fn(), localDayBounds: vi.fn(), resolveTimezone: vi.fn(),
}));

import { startMaintenanceWorker, stopMaintenanceWorker } from './maintenanceWorker.js';

/** In-memory stand-in for the parts of ioredis the maintenance tasks use. */
function makeRedis(keys: Record<string, number>, pageSize = 100) {
  const ttls = new Map(Object.entries(keys));
  const scanPages: string[][] = [];
  const calls = { direct: [] as string[], pipelines: [] as Command[][], scans: 0 };

  const matches = (pattern: string, key: string) => key.startsWith(pattern.replace('*', ''));
  const run = (command: Command) => {
    const [name, key, arg] = command as [string, string, number];
    if (name === 'ttl') return ttls.get(key) ?? -2;
    if (name === 'expire') { ttls.set(key, arg); return 1; }
    throw new Error(`unexpected pipelined command ${name}`);
  };

  const redis = {
    scan: vi.fn(async (cursor: string, _match: string, pattern: string) => {
      calls.scans++;
      const all = [...ttls.keys()].filter(key => matches(pattern, key));
      const start = Number(cursor);
      const page = all.slice(start, start + pageSize);
      scanPages.push(page);
      const next = start + pageSize;
      return [next >= all.length ? '0' : String(next), page] as [string, string[]];
    }),
    ttl: vi.fn(async (key: string) => { calls.direct.push(`ttl ${key}`); return run(['ttl', key]); }),
    expire: vi.fn(async (key: string, seconds: number) => { calls.direct.push(`expire ${key}`); return run(['expire', key, seconds]); }),
    pipeline: vi.fn((commands: Command[]) => {
      calls.pipelines.push(commands);
      return { exec: async () => commands.map(command => [null, run(command)] as [Error | null, unknown]) };
    }),
    xtrim: vi.fn(async () => 7),
    ping: vi.fn(async () => 'PONG'),
    info: vi.fn(async () => 'used_memory_human:1.5M\r\n'),
  };
  return { redis, ttls, calls };
}

async function run(task: string) {
  startMaintenanceWorker();
  await fx.processor!({ id: 'job-1', data: { task }, opts: {}, timestamp: Date.now() });
}

beforeEach(() => {
  vi.clearAllMocks();
  fx.configured = true;
  fx.processor = undefined;
  fx.getRedisClient.mockImplementation(() => fx.redis ?? { status: 'ready' });
  fx.redis = null;
});
afterEach(() => stopMaintenanceWorker());

describe('Redis unconfigured', () => {
  it.each(['prune_old_events', 'health_check'])('%s returns cleanly without touching Redis', async task => {
    startMaintenanceWorker(); // resolves its own client at startup; only the task is under test
    fx.configured = false;
    const calls: unknown[] = [];
    fx.getRedisClient.mockImplementation((...args: unknown[]) => { calls.push(args); throw new Error('Redis is not configured'); });
    await expect(fx.processor!({ id: 'j', data: { task }, opts: {}, timestamp: Date.now() })).resolves.not.toThrow();
    expect(calls).toHaveLength(0);
    expect(fx.logger.error).not.toHaveBeenCalled();
  });
});

describe('Redis client failures', () => {
  it.each(['prune_old_events', 'health_check'])('%s logs instead of throwing when getRedisClient throws', async task => {
    startMaintenanceWorker();
    fx.getRedisClient.mockImplementation(() => { throw new Error('sentinel unavailable'); });
    await expect(fx.processor!({ id: 'j', data: { task }, opts: {}, timestamp: Date.now() })).resolves.not.toThrow();
    expect(fx.logger.error).toHaveBeenCalled();
  });
});

describe('runHealthCheck', () => {
  it('pings and reports memory when Redis is configured', async () => {
    const { redis } = makeRedis({});
    fx.redis = redis;
    await run('health_check');
    expect(redis.ping).toHaveBeenCalledOnce();
    expect(fx.logger.info).toHaveBeenCalledWith('[maintenance] Health check passed', expect.objectContaining({ redisMemory: '1.5M' }));
  });
});

describe('runPruneOldEvents pipelined TTL repair', () => {
  it('repairs 100 TTL-less sse:stream keys with two pipelines instead of 200 round-trips', async () => {
    const keys = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`sse:stream:u${i}`, -1]));
    const { redis, ttls, calls } = makeRedis(keys);
    fx.redis = redis;

    await run('prune_old_events');

    expect(calls.direct).toEqual([]); // no per-key ttl / expire calls
    const streamPipelines = calls.pipelines.filter(batch => String(batch[0][1]).startsWith('sse:stream:'));
    expect(streamPipelines).toHaveLength(2);
    expect(streamPipelines[0]).toHaveLength(100);
    expect(streamPipelines[0].every(([name]) => name === 'ttl')).toBe(true);
    expect(streamPipelines[1]).toHaveLength(100);
    expect(streamPipelines[1].every(([name, , seconds]) => name === 'expire' && seconds === 600)).toBe(true);
    expect([...ttls.values()].every(ttl => ttl === 600)).toBe(true);
    expect(fx.logger.info).toHaveBeenCalledWith('[maintenance] Prune completed', { pruned: 100, streamTrimmed: 7 });
  });

  it('only repairs keys that have lost their TTL and uses 300s for sse:seq keys', async () => {
    const { redis, ttls, calls } = makeRedis({
      'sse:stream:a': 120, 'sse:stream:b': -1, 'sse:seq:a': -1, 'sse:seq:b': 50,
    });
    fx.redis = redis;

    await run('prune_old_events');

    expect(ttls.get('sse:stream:a')).toBe(120);
    expect(ttls.get('sse:stream:b')).toBe(600);
    expect(ttls.get('sse:seq:a')).toBe(300);
    expect(ttls.get('sse:seq:b')).toBe(50);
    const expires = calls.pipelines.flat().filter(([name]) => name === 'expire');
    expect(expires).toEqual([['expire', 'sse:stream:b', 600], ['expire', 'sse:seq:a', 300]]);
  });

  it('issues no repair pipeline when every key still has a TTL, and none for an empty scan page', async () => {
    const { redis, calls } = makeRedis({ 'sse:stream:a': 30 });
    fx.redis = redis;

    await run('prune_old_events');

    expect(calls.pipelines.flat().some(([name]) => name === 'expire')).toBe(false);
    // sse:seq:* matched nothing: the empty page must not produce an empty pipeline.
    expect(calls.pipelines.every(batch => batch.length > 0)).toBe(true);
    expect(redis.xtrim).toHaveBeenCalledWith('devtrack:events:stream', 'MAXLEN', '~', 50000);
  });

  it('pipelines per SCAN page across several pages', async () => {
    const keys = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`sse:stream:k${i}`, -1]));
    const { redis, calls } = makeRedis(keys, 2);
    fx.redis = redis;

    await run('prune_old_events');

    const ttlBatches = calls.pipelines.filter(batch => batch[0][0] === 'ttl' && String(batch[0][1]).startsWith('sse:stream:'));
    expect(ttlBatches.map(batch => batch.length)).toEqual([2, 2, 1]);
  });

  it('keeps going and logs when a pipeline fails', async () => {
    const { redis } = makeRedis({ 'sse:stream:a': -1 });
    redis.pipeline.mockImplementation(() => ({ exec: async () => { throw new Error('connection lost'); } }));
    fx.redis = redis;

    await expect(run('prune_old_events')).resolves.toBeUndefined();
    expect(fx.logger.error).toHaveBeenCalledWith('[maintenance] Prune failed', expect.any(Error));
  });
});
