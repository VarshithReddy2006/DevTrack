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

    it('rejects downloads after account erasure purges in-memory export tokens', async () => {
      const { token: ownerToken } = await storeExportArchive(ownerUserId, Buffer.from('owner-zip'));
      const { token: otherToken } = await storeExportArchive(otherUserId, Buffer.from('other-zip'));

      await executeAccountErasure(ownerUserId, {
        deleteClerkAccount: false,
        clearRedisCache: true,
        anonymizeAuditLogs: false,
      });

      // Owner's export was purged; other user cannot fetch it either
      expect(await getExportArchiveByToken(ownerToken, ownerUserId)).toBeNull();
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

    it('isolates export archives by owner and rejects cross-user downloads', async () => {
      const { token } = await storeExportArchive(ownerUserId, Buffer.from('owner-only-zip'));
      expect(await getExportArchiveByToken(token, ownerUserId)).toEqual(Buffer.from('owner-only-zip'));
      expect(await getExportArchiveByToken(token, otherUserId)).toBeNull();

      await executeAccountErasure(ownerUserId, {
        deleteClerkAccount: false,
        clearRedisCache: true,
        anonymizeAuditLogs: false,
      });

      expect(await getExportArchiveByToken(token, ownerUserId)).toBeNull();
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
  });
});
