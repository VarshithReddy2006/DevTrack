// src/__tests__/modules/privacy/privacy.routes.test.ts
import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import JSZip from 'jszip';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { User } from '../../../db/models/index.js';
import { errorHandler } from '../../../middleware/error.js';
import { mountApiRoutes } from '../../../routes/mount.js';
import { getSystemMaintenanceQueue } from '../../../shared/jobs/queueFactory.js';
import { startMaintenanceWorker, stopMaintenanceWorker } from '../../../shared/jobs/maintenanceWorker.js';
import { eventBus } from '../../../shared/sse/index.js';
import {
  getExportArchiveByToken,
  invalidateUserExportArchives,
  storeExportArchive,
} from '../../../modules/privacy/dataExport.service.js';
import { executeAccountErasure } from '../../../modules/privacy/accountErasure.worker.js';
import { privacyRoutes } from '../../../modules/privacy/privacy.routes.js';

const redisState = vi.hoisted(() => {
  const strings = new Map<string, string>();
  const sets = new Map<string, Set<string>>();

  const matchPattern = (key: string, pattern: string): boolean => {
    const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    return new RegExp(`^${escaped}$`).test(key);
  };

  return {
    strings,
    sets,
    configured: true,
    client: {
      status: 'ready',
      get: vi.fn(async (key: string) => strings.get(key) ?? null),
      mget: vi.fn(async (...keys: string[]) => keys.map((k) => strings.get(k) ?? null)),
      set: vi.fn(async (key: string, value: string) => {
        strings.set(key, value);
        return 'OK';
      }),
      multi: vi.fn(() => {
        const ops: Array<() => unknown> = [];
        const tx = {
          set: (key: string, value: string) => {
            ops.push(() => {
              strings.set(key, value);
              return 'OK';
            });
            return tx;
          },
          exec: vi.fn(async () => ops.map((fn) => [null, fn()] as [null, unknown])),
        };
        return tx;
      }),
      sadd: vi.fn(async (key: string, ...members: string[]) => {
        let bucket = sets.get(key);
        if (!bucket) {
          bucket = new Set<string>();
          sets.set(key, bucket);
        }
        let added = 0;
        for (const member of members) {
          if (!bucket.has(member)) {
            bucket.add(member);
            added++;
          }
        }
        return added;
      }),
      smembers: vi.fn(async (key: string) => Array.from(sets.get(key) ?? [])),
      expire: vi.fn(async () => 1),
      del: vi.fn(async (...keys: string[]) => {
        let deleted = 0;
        for (const key of keys) {
          if (strings.delete(key)) deleted++;
          if (sets.delete(key)) deleted++;
        }
        return deleted;
      }),
      scan: vi.fn(async (_cursor: string, _matchFlag: string, pattern: string) => {
        const allKeys = [...strings.keys(), ...sets.keys()];
        return ['0', allKeys.filter((k) => matchPattern(k, pattern))];
      }),
      zrem: vi.fn(async () => 0),
    },
  };
});

vi.mock('@clerk/backend', () => ({
  verifyToken: vi.fn(async (token: string) => ({ sub: token })),
}));

vi.mock('../../../shared/redis/client.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../shared/redis/client.js')>()),
  isRedisConfigured: () => redisState.configured,
  getRedisClient: () => redisState.client as any,
}));

describe('Privacy Routes: Export Auth, Async Deduplication, and Erasure Invalidation', () => {
  let server: Server;
  let baseUrl: string;
  let ownerUserId: string;
  let ownerClerkId: string;
  let otherUserId: string;
  let otherClerkId: string;

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    const routes = express.Router();
    routes.use('/privacy', privacyRoutes);
    mountApiRoutes(app, routes);
    app.use(errorHandler);

    server = await new Promise<Server>((resolve, reject) => {
      const listener = app.listen(0, '127.0.0.1');
      listener.once('error', reject);
      listener.once('listening', () => resolve(listener));
    });
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v2/privacy`;
  });

  beforeEach(async () => {
    vi.stubEnv('CLERK_SECRET_KEY', 'sk_test_privacy_routes');
    redisState.strings.clear();
    redisState.sets.clear();
    redisState.configured = true;
    redisState.client.status = 'ready';
    vi.clearAllMocks();

    const suffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    ownerClerkId = `clerk_owner_${suffix}`;
    otherClerkId = `clerk_other_${suffix}`;

    const owner = await User.create({
      clerkId: ownerClerkId,
      email: `owner_${suffix}@example.com`,
      username: `owner_${suffix}`,
      displayName: 'Owner User',
      role: 'user',
    });
    ownerUserId = owner._id.toString();

    const other = await User.create({
      clerkId: otherClerkId,
      email: `other_${suffix}@example.com`,
      username: `other_${suffix}`,
      displayName: 'Other User',
      role: 'user',
    });
    otherUserId = other._id.toString();
  });

  afterEach(async () => {
    await stopMaintenanceWorker().catch(() => undefined);
    await invalidateUserExportArchives(ownerUserId).catch(() => undefined);
    await invalidateUserExportArchives(otherUserId).catch(() => undefined);
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    if (server?.listening) {
      await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    }
  });

  describe('GET /api/v2/privacy/export/download/:token', () => {
    it('rejects unauthenticated requests with 401 and non-owner requests with 404, while owner succeeds', async () => {
      const archiveBytes = Buffer.from('PK\x03\x04owner-archive-payload');
      const { token } = await storeExportArchive(ownerUserId, archiveBytes);

      // 1. Unauthenticated request is rejected
      const unauthRes = await fetch(`${baseUrl}/export/download/${token}`);
      expect(unauthRes.status).toBe(401);

      // 2. Non-owner authenticated request is rejected
      const nonOwnerRes = await fetch(`${baseUrl}/export/download/${token}`, {
        headers: { Authorization: `Bearer ${otherClerkId}` },
      });
      expect(nonOwnerRes.status).toBe(404);

      // 3. Owner authenticated request succeeds
      const ownerRes = await fetch(`${baseUrl}/export/download/${token}`, {
        headers: { Authorization: `Bearer ${ownerClerkId}` },
      });
      expect(ownerRes.status).toBe(200);
      expect(ownerRes.headers.get('content-type')).toBe('application/zip');
      expect(ownerRes.headers.get('content-disposition')).toContain(`devtrack-data-export-${token.slice(0, 8)}.zip`);
      const downloaded = Buffer.from(await ownerRes.arrayBuffer());
      expect(downloaded).toEqual(archiveBytes);
    });

    it('rejects downloads after account erasure purges Redis and in-memory tokens', async () => {
      const { token: ownerToken } = await storeExportArchive(ownerUserId, Buffer.from('owner-zip'));
      const { token: otherToken } = await storeExportArchive(otherUserId, Buffer.from('other-zip'));

      expect(redisState.strings.has(`privacy:export:${ownerToken}`)).toBe(true);
      expect(redisState.strings.has(`privacy:export:user:${ownerToken}`)).toBe(true);
      expect(redisState.sets.get(`privacy:export:tokens:${ownerUserId}`)?.has(ownerToken)).toBe(true);

      await executeAccountErasure(ownerUserId, {
        deleteClerkAccount: false,
        clearRedisCache: true,
        anonymizeAuditLogs: false,
      });

      // Owner's export keys were purged, while other user's export remains intact
      expect(redisState.strings.has(`privacy:export:${ownerToken}`)).toBe(false);
      expect(redisState.strings.has(`privacy:export:user:${ownerToken}`)).toBe(false);
      expect(redisState.sets.has(`privacy:export:tokens:${ownerUserId}`)).toBe(false);
      expect(redisState.strings.has(`privacy:export:${otherToken}`)).toBe(true);

      // Even if a client still held the erased user's token, other user cannot fetch it and owner cannot fetch it
      const otherFetch = await fetch(`${baseUrl}/export/download/${ownerToken}`, {
        headers: { Authorization: `Bearer ${otherClerkId}` },
      });
      expect(otherFetch.status).toBe(404);

      // Other user can still download their own export
      const otherOwnFetch = await fetch(`${baseUrl}/export/download/${otherToken}`, {
        headers: { Authorization: `Bearer ${otherClerkId}` },
      });
      expect(otherOwnFetch.status).toBe(200);
    });

    it('stores exports only in Redis when Redis is available (without duplicating into inMemoryExportStore) and sweeps unindexed privacy:export:user:* keys on erasure', async () => {
      const { token } = await storeExportArchive(ownerUserId, Buffer.from('redis-only-zip'));

      // Simulate Redis disabled after storing — proves inMemoryExportStore was NOT populated
      redisState.configured = false;
      expect(await getExportArchiveByToken(token, ownerUserId)).toBeNull();

      // Re-enable Redis, also plant an unindexed legacy privacy:export:user:* token, and verify erasure sweeps both
      redisState.configured = true;
      const legacyToken = 'legacy-unindexed-token';
      redisState.strings.set(`privacy:export:${legacyToken}`, Buffer.from('legacy-zip').toString('base64'));
      redisState.strings.set(`privacy:export:user:${legacyToken}`, ownerUserId);

      await executeAccountErasure(ownerUserId, {
        deleteClerkAccount: false,
        clearRedisCache: true,
        anonymizeAuditLogs: false,
      });

      expect(redisState.strings.has(`privacy:export:${token}`)).toBe(false);
      expect(redisState.strings.has(`privacy:export:user:${token}`)).toBe(false);
      expect(redisState.strings.has(`privacy:export:${legacyToken}`)).toBe(false);
      expect(redisState.strings.has(`privacy:export:user:${legacyToken}`)).toBe(false);
    });

    it('cleans up archive key and falls back to in-memory store if Redis multi/owner write fails', async () => {
      // Case 1: Redis multi transaction aborts -> no orphaned keys, falls back to in-memory
      redisState.client.multi.mockImplementationOnce(() => {
        const tx = {
          set: () => tx,
          exec: vi.fn(async () => [[null, 'OK'], [new Error('READONLY'), null]] as any),
        };
        return tx;
      });

      const first = await storeExportArchive(ownerUserId, Buffer.from('fallback-1'));
      expect(redisState.strings.has(`privacy:export:${first.token}`)).toBe(false);
      expect(redisState.strings.has(`privacy:export:user:${first.token}`)).toBe(false);
      expect(await getExportArchiveByToken(first.token, ownerUserId)).toEqual(Buffer.from('fallback-1'));

      // Case 2: Non-multi client fails on owner key -> cleans up archive key and falls back to in-memory
      const origMulti = redisState.client.multi;
      (redisState.client as any).multi = undefined;
      redisState.client.set
        .mockResolvedValueOnce('OK')
        .mockRejectedValueOnce(new Error('Owner write failed'));
      try {
        const second = await storeExportArchive(ownerUserId, Buffer.from('fallback-2'));
        expect(redisState.strings.has(`privacy:export:${second.token}`)).toBe(false);
        expect(redisState.strings.has(`privacy:export:user:${second.token}`)).toBe(false);
        expect(await getExportArchiveByToken(second.token, ownerUserId)).toEqual(Buffer.from('fallback-2'));
      } finally {
        redisState.client.multi = origMulti;
      }
    });

    it('skips Redis reads/scans on download and erasure when redis.status is reconnecting', async () => {
      // Seed an active token in Redis, then simulate Redis disconnecting/reconnecting
      const { token } = await storeExportArchive(ownerUserId, Buffer.from('redis-zip'));
      // Also seed a fallback in-memory archive to confirm erasure still purges local entries
      redisState.configured = false;
      const { token: memToken } = await storeExportArchive(ownerUserId, Buffer.from('mem-zip'));

      redisState.configured = true;
      redisState.client.status = 'reconnecting';
      vi.clearAllMocks();

      // Download should immediately return 404 without calling redis.get
      const downloadRes = await fetch(`${baseUrl}/export/download/${token}`, {
        headers: { Authorization: `Bearer ${ownerClerkId}` },
      });
      expect(downloadRes.status).toBe(404);
      expect(redisState.client.get).not.toHaveBeenCalled();

      // Account erasure should complete cleanly without calling Redis scan/smembers/del/zrem
      const erasureResult = await executeAccountErasure(ownerUserId, {
        deleteClerkAccount: false,
        clearRedisCache: true,
        anonymizeAuditLogs: false,
      });
      expect(erasureResult.userId).toBe(ownerUserId);
      expect(redisState.client.smembers).not.toHaveBeenCalled();
      expect(redisState.client.scan).not.toHaveBeenCalled();
      expect(redisState.client.del).not.toHaveBeenCalled();
      expect(redisState.client.zrem).not.toHaveBeenCalled();

      // In-memory archive for the erased user was still purged
      redisState.configured = false;
      expect(await getExportArchiveByToken(memToken, ownerUserId)).toBeNull();
    });
  });

  describe('POST /api/v2/privacy/export', () => {
    it('enqueues asynchronously without executing generateAndNotifyDataExport in the API handler when enqueue succeeds', async () => {
      const publishSpy = vi.spyOn(eventBus, 'publishEnvelope').mockResolvedValue(undefined as any);
      const queue = getSystemMaintenanceQueue();
      const addSpy = vi.spyOn(queue, 'add');

      const res = await fetch(`${baseUrl}/export`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerClerkId}` },
      });

      expect(res.status).toBe(202);
      const body = await res.json();
      expect(body).toMatchObject({
        success: true,
        queued: true,
      });
      expect(body.downloadUrl).toBeUndefined();

      expect(addSpy).toHaveBeenCalledTimes(1);
      expect(addSpy).toHaveBeenCalledWith(
        'data_export',
        { task: 'data_export', userId: ownerUserId },
        expect.objectContaining({
          removeOnComplete: true,
          attempts: 2,
          deduplication: { id: `data-export:${ownerUserId}` },
        })
      );
      // Confirm API process did not synchronously generate/notify a duplicate export
      expect(publishSpy).not.toHaveBeenCalled();
      expect(redisState.strings.size).toBe(0);
    });

    it('processes queued data_export exactly once via maintenance worker and serves the download to the owner', async () => {
      const publishSpy = vi.spyOn(eventBus, 'publishEnvelope').mockResolvedValue(undefined as any);
      startMaintenanceWorker();

      const res = await fetch(`${baseUrl}/export`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerClerkId}` },
      });
      expect(res.status).toBe(202);

      await vi.waitFor(() => {
        expect(publishSpy).toHaveBeenCalledTimes(1);
      });

      const [, eventType, payload] = publishSpy.mock.calls[0] as [string, string, { downloadUrl: string }];
      expect(eventType).toBe('privacy.export_ready');
      expect(payload.downloadUrl).toMatch(/^\/api\/v2\/privacy\/export\/download\/.+/);

      const token = payload.downloadUrl.split('/').pop()!;
      const downloadRes = await fetch(`${baseUrl}/export/download/${token}`, {
        headers: { Authorization: `Bearer ${ownerClerkId}` },
      });
      expect(downloadRes.status).toBe(200);
      const zip = await JSZip.loadAsync(Buffer.from(await downloadRes.arrayBuffer()));
      expect(Object.keys(zip.files)).toContain('metadata.json');
    });

    it('falls back to synchronous generation ONLY when queue enqueueing fails', async () => {
      const publishSpy = vi.spyOn(eventBus, 'publishEnvelope').mockResolvedValue(undefined as any);
      const queue = getSystemMaintenanceQueue();
      vi.spyOn(queue, 'add').mockRejectedValueOnce(new Error('Redis connection refused'));

      const res = await fetch(`${baseUrl}/export`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerClerkId}` },
      });

      expect(res.status).toBe(202);
      const body = await res.json();
      expect(body).toMatchObject({
        success: true,
        queued: false,
      });
      expect(body.downloadUrl).toMatch(/^\/api\/v2\/privacy\/export\/download\/.+/);
      expect(body.expiresAt).toBeDefined();
      expect(publishSpy).toHaveBeenCalledTimes(1);

      const token = (body.downloadUrl as string).split('/').pop()!;
      const downloadRes = await fetch(`${baseUrl}/export/download/${token}`, {
        headers: { Authorization: `Bearer ${ownerClerkId}` },
      });
      expect(downloadRes.status).toBe(200);
    });

    it('falls back to synchronous generation when configured Redis is disconnected', async () => {
      const publishSpy = vi.spyOn(eventBus, 'publishEnvelope').mockResolvedValue(undefined as any);
      const queue = getSystemMaintenanceQueue();
      const addSpy = vi.spyOn(queue, 'add');
      redisState.client.status = 'reconnecting';

      const res = await fetch(`${baseUrl}/export`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerClerkId}` },
      });

      expect(res.status).toBe(202);
      const body = await res.json();
      expect(body).toMatchObject({
        success: true,
        queued: false,
      });
      expect(body.downloadUrl).toMatch(/^\/api\/v2\/privacy\/export\/download\/.+/);
      expect(addSpy).not.toHaveBeenCalled();
      expect(publishSpy).toHaveBeenCalledTimes(1);

      const token = (body.downloadUrl as string).split('/').pop()!;
      const downloadRes = await fetch(`${baseUrl}/export/download/${token}`, {
        headers: { Authorization: `Bearer ${ownerClerkId}` },
      });
      expect(downloadRes.status).toBe(200);
    });

    it('falls back directly to synchronous generation without calling queue.add when Redis is not configured', async () => {
      const publishSpy = vi.spyOn(eventBus, 'publishEnvelope').mockResolvedValue(undefined as any);
      const queue = getSystemMaintenanceQueue();
      const addSpy = vi.spyOn(queue, 'add');
      redisState.configured = false;

      const res = await fetch(`${baseUrl}/export`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerClerkId}` },
      });

      expect(res.status).toBe(202);
      const body = await res.json();
      expect(body).toMatchObject({
        success: true,
        queued: false,
      });
      expect(body.downloadUrl).toMatch(/^\/api\/v2\/privacy\/export\/download\/.+/);
      expect(addSpy).not.toHaveBeenCalled();
      expect(publishSpy).toHaveBeenCalledTimes(1);

      const token = (body.downloadUrl as string).split('/').pop()!;
      const downloadRes = await fetch(`${baseUrl}/export/download/${token}`, {
        headers: { Authorization: `Bearer ${ownerClerkId}` },
      });
      expect(downloadRes.status).toBe(200);
    });
  });
});
