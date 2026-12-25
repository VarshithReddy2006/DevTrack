import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import express from 'express';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import mongoose from 'mongoose';
import { setupHealthEndpoints } from '../../../server.js';
import {
  BackgroundJobModel,
  MongoQueue,
  getAllQueueJobCounts,
  pingBackgroundJobsCollection,
} from '../../../shared/mongo/jobQueue.js';
import { runReadiness } from '../../../shared/runtime/healthProbes.js';
import {
  getInfrastructureState,
  resetInfrastructureStoreForTesting,
  setApiStatus,
  setMongoStatus,
  setQueuesStatus,
} from '../../../shared/runtime/infrastructureRegistry.js';

describe('queue readiness and batched job counts', () => {
  let server: Server | undefined;
  let baseUrl = '';

  const mockGetOrCreateQueue = vi.fn(() => ({
    getJobCounts: vi.fn(async () => ({ active: 0, waiting: 0, failed: 0, completed: 0, delayed: 0 })),
  }));
  const mockQueueNames = {
    PLATFORM_SYNC: 'platform-sync',
    SYSTEM_MAINTENANCE: 'system-maintenance',
    XP_PROCESSING: 'xp-processing',
    STREAK_RECALC: 'streak-recalc',
    NOTIFICATIONS: 'notifications',
  };

  beforeEach(async () => {
    resetInfrastructureStoreForTesting();
    mockGetOrCreateQueue.mockClear();
    vi.stubEnv('METRICS_BEARER_TOKEN', 'test-metrics-token');

    const app = express();
    setupHealthEndpoints(
      app,
      () => ({ status: 'disconnected', host: 'disabled', port: 0, lastError: null, reconnectAttempts: 0 }),
      () => ({ running: true }),
      () => ({ running: true }),
      mockGetOrCreateQueue,
      mockQueueNames,
      {
        getMetrics: () => ({
          activeConnections: 0,
          totalConnections: 0,
          totalDisconnects: 0,
          totalReconnects: 0,
          heartbeatFailures: 0,
          eventsPublished: 0,
          uptimeSeconds: 10,
        }),
      },
      {
        getSnapshot: () => ({
          status: 'idle',
          lastSyncStartedAt: null,
          lastSyncCompletedAt: null,
          lastSyncStatus: null,
          lastSyncDurationMs: null,
          totalSyncs: 0,
          failedSyncs: 0,
        }),
      },
      getInfrastructureState,
    );

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://127.0.0.1:${(server!.address() as AddressInfo).port}`;
        resolve();
      });
    });
  });

  afterEach(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
      server = undefined;
    }
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it.each(['initializing', 'degraded', 'failed'] as const)(
    'returns 503 with queues down while queues status is %s, without running aggregations',
    async (status) => {
      setApiStatus('healthy');
      setMongoStatus('healthy');
      setQueuesStatus(status);

      const aggregateSpy = vi.spyOn(BackgroundJobModel, 'aggregate');
      const findOneSpy = vi.spyOn(BackgroundJobModel, 'findOne');
      vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
      vi.spyOn(mongoose.connection, 'db', 'get').mockReturnValue({
        admin: () => ({ command: async () => ({ ok: 1 }) }),
      } as unknown as typeof mongoose.connection.db);

      const res = await fetch(`${baseUrl}/readyz`);
      const body = await res.json();

      expect(res.status).toBe(503);
      expect(body.status).toBe('unavailable');
      expect(body.checks.queues).toBe('down');
      expect(aggregateSpy).not.toHaveBeenCalled();
      expect(findOneSpy).not.toHaveBeenCalled();
      expect(mockGetOrCreateQueue).not.toHaveBeenCalled();
    },
  );

  it('transitions /readyz from 503 to 200 once queues become healthy on an empty background_jobs collection', async () => {
    setApiStatus('healthy');
    setMongoStatus('healthy');
    setQueuesStatus('initializing');

    const exec = vi.fn().mockResolvedValue(null); // empty collection
    const lean = vi.fn(() => ({ exec }));
    const maxTimeMS = vi.fn(() => ({ lean }));
    const limit = vi.fn(() => ({ maxTimeMS }));
    const select = vi.fn(() => ({ limit }));
    const findOneSpy = vi.spyOn(BackgroundJobModel, 'findOne').mockReturnValue({ select } as unknown as ReturnType<typeof BackgroundJobModel.findOne>);
    const aggregateSpy = vi.spyOn(BackgroundJobModel, 'aggregate');
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
    vi.spyOn(mongoose.connection, 'db', 'get').mockReturnValue({
      admin: () => ({ command: async () => ({ ok: 1 }) }),
    } as unknown as typeof mongoose.connection.db);

    const beforeRes = await fetch(`${baseUrl}/readyz`);
    expect(beforeRes.status).toBe(503);
    expect((await beforeRes.json()).checks.queues).toBe('down');

    setQueuesStatus('healthy');
    const res = await fetch(`${baseUrl}/readyz`);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.status).toBe('ready');
    expect(body.checks.mongodb).toBe('up');
    expect(body.checks.queues).toBe('up');
    expect(findOneSpy).toHaveBeenCalledTimes(1);
    expect(select).toHaveBeenCalledWith('_id');
    expect(limit).toHaveBeenCalledWith(1);
    expect(maxTimeMS).toHaveBeenCalledWith(2000);
    expect(aggregateSpy).not.toHaveBeenCalled();
    expect(mockGetOrCreateQueue).not.toHaveBeenCalled();
  });

  it('returns 503 on /readyz when MongoDB is disconnected even if queues were previously healthy', async () => {
    setApiStatus('healthy');
    setMongoStatus('healthy');
    setQueuesStatus('healthy');

    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0);
    vi.spyOn(mongoose.connection, 'db', 'get').mockReturnValue(undefined as unknown as typeof mongoose.connection.db);
    const findOneSpy = vi.spyOn(BackgroundJobModel, 'findOne');

    const res = await fetch(`${baseUrl}/readyz`);
    const body = await res.json();

    expect(res.status).toBe(503);
    expect(body.status).toBe('unavailable');
    expect(body.checks.mongodb).toBe('down');
    expect(body.checks.queues).toBe('down');
    expect(findOneSpy).not.toHaveBeenCalled();
  });

  it('pingBackgroundJobsCollection fails closed when MongoDB is disconnected', async () => {
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0);
    await expect(pingBackgroundJobsCollection()).rejects.toThrow(/not connected/i);
  });

  it('marks queues down once a stalled MongoDB probe exceeds the readiness timeout', async () => {
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
    const exec = vi.fn(() => new Promise(() => undefined));
    const lean = vi.fn(() => ({ exec }));
    const maxTimeMS = vi.fn(() => ({ lean }));
    const limit = vi.fn(() => ({ maxTimeMS }));
    const select = vi.fn(() => ({ limit }));
    vi.spyOn(BackgroundJobModel, 'findOne').mockReturnValue({ select } as unknown as ReturnType<typeof BackgroundJobModel.findOne>);

    const started = Date.now();
    const { ready, checks } = await runReadiness({
      pingMongo: async () => ({ ok: 1 }),
      checkQueues: () => pingBackgroundJobsCollection(40),
      timeoutMs: 40,
      readRuntime: () => ({ eventLoopP99Ms: 5, heapUsedBytes: 10, heapTotalBytes: 100 }),
    });
    const elapsedMs = Date.now() - started;

    expect(ready).toBe(false);
    expect(checks.mongodb).toBe('up');
    expect(checks.queues).toBe('down');
    expect(maxTimeMS).toHaveBeenCalledWith(40);
    expect(elapsedMs).toBeLessThan(500);
  });

  it('getAllQueueJobCounts matches MongoQueue.getJobCounts semantics in a single aggregation', async () => {
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
    const sampleRows = [
      { _id: { queue: 'platform-sync', status: 'pending' }, count: 4 },
      { _id: { queue: 'platform-sync', status: 'running' }, count: 2 },
      { _id: { queue: 'platform-sync', status: 'failed' }, count: 1 },
      { _id: { queue: 'platform-sync', status: 'dead' }, count: 3 },
      { _id: { queue: 'xp-processing', status: 'delayed' }, count: 5 },
      { _id: { queue: 'xp-processing', status: 'completed' }, count: 9 },
    ];
    const aggregateSpy = vi.spyOn(BackgroundJobModel, 'aggregate').mockResolvedValueOnce(sampleRows);

    const counts = await getAllQueueJobCounts(['platform-sync', 'xp-processing', 'notifications']);

    expect(aggregateSpy).toHaveBeenCalledTimes(1);
    expect(counts['platform-sync']).toEqual({ waiting: 4, active: 2, completed: 0, failed: 4, delayed: 0, paused: 0 });
    expect(counts['xp-processing']).toEqual({ waiting: 0, active: 0, completed: 9, failed: 0, delayed: 5, paused: 0 });
    expect(counts['notifications']).toEqual({ waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0, paused: 0 });

    // Confirm exact parity with per-queue MongoQueue.getJobCounts()
    aggregateSpy.mockResolvedValueOnce(
      sampleRows
        .filter((r) => r._id.queue === 'platform-sync')
        .map((r) => ({ _id: r._id.status, count: r.count })),
    );
    const singleQueue = new MongoQueue('platform-sync');
    expect(await singleQueue.getJobCounts()).toEqual(counts['platform-sync']);
  });

  it('/metrics fetches queue counts via a single aggregation and preserves zero/non-zero gauges', async () => {
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
    const aggregateSpy = vi.spyOn(BackgroundJobModel, 'aggregate').mockResolvedValue([
      { _id: { queue: 'platform-sync', status: 'pending' }, count: 7 },
      { _id: { queue: 'platform-sync', status: 'running' }, count: 1 },
      { _id: { queue: 'xp-processing', status: 'pending' }, count: 3 },
      { _id: { queue: 'xp-processing', status: 'running' }, count: 2 },
    ]);

    const res = await fetch(`${baseUrl}/metrics`, {
      headers: { Authorization: 'Bearer test-metrics-token' },
    });
    const text = await res.text();

    expect(res.status).toBe(200);
    expect(aggregateSpy).toHaveBeenCalledTimes(1);
    expect(mockGetOrCreateQueue).not.toHaveBeenCalled();
    expect(text).toContain('bullmq_queue_waiting_jobs{queue="platform-sync"} 7');
    expect(text).toContain('bullmq_queue_active_jobs{queue="platform-sync"} 1');
    expect(text).toContain('bullmq_queue_waiting_jobs{queue="xp-processing"} 3');
    expect(text).toContain('bullmq_queue_active_jobs{queue="xp-processing"} 2');
    expect(text).toContain('bullmq_queue_waiting_jobs{queue="notifications"} 0');
    expect(text).toContain('bullmq_queue_active_jobs{queue="notifications"} 0');
  });
});
