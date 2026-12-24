import express, { type Request, type Response, type NextFunction } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { idempotency, createIdempotencyMiddleware, computePayloadHash } from '../../middleware/idempotency.js';

interface RedisStoreEntry {
  value: string;
  expiresAt?: number;
}

const memoryStore = new Map<string, RedisStoreEntry>();
let redisConfigured = true;

const mockRedisClient = {
  async get(key: string) {
    const entry = memoryStore.get(key);
    if (entry?.expiresAt !== undefined && entry.expiresAt <= Date.now()) {
      memoryStore.delete(key);
      return null;
    }
    return entry?.value ?? null;
  },
  async set(key: string, value: string, ...args: any[]) {
    let isNx = false;
    let ttlMs: number | undefined;

    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (typeof arg === 'string' && arg.toUpperCase() === 'NX') {
        isNx = true;
      } else if (typeof arg === 'string' && arg.toUpperCase() === 'EX') {
        ttlMs = Number(args[i + 1]) * 1000;
        i++;
      } else if (typeof arg === 'string' && arg.toUpperCase() === 'PX') {
        ttlMs = Number(args[i + 1]);
        i++;
      }
    }

    if (isNx) {
      const existing = memoryStore.get(key);
      if (existing && (existing.expiresAt === undefined || existing.expiresAt > Date.now())) {
        return null; // Key already exists, NX condition fails
      }
    }

    memoryStore.set(key, {
      value,
      expiresAt: ttlMs !== undefined ? Date.now() + ttlMs : undefined,
    });
    return 'OK';
  },
  async del(...keys: string[]) {
    let count = 0;
    for (const k of keys) {
      if (memoryStore.delete(k)) count++;
    }
    return count;
  },
  async eval(script: string, numKeys: number, ...args: any[]) {
    const key = args[0] as string;
    const lockToken = args[numKeys] as string;
    const entry = memoryStore.get(key);
    if (!entry || (entry.expiresAt !== undefined && entry.expiresAt <= Date.now())) {
      memoryStore.delete(key);
      return 0;
    }
    let parsed: any;
    try {
      parsed = JSON.parse(entry.value);
    } catch {
      return 0;
    }
    if (!parsed || parsed.lockToken !== lockToken) {
      return 0;
    }
    if (script.includes("redis.call('del'")) {
      memoryStore.delete(key);
      return 1;
    }
    if (script.includes("redis.call('set'")) {
      const payloadJson = args[numKeys + 1] as string;
      const ttlSec = Number(args[numKeys + 2]);
      memoryStore.set(key, {
        value: payloadJson,
        expiresAt: Number.isFinite(ttlSec) ? Date.now() + ttlSec * 1000 : undefined,
      });
      return 'OK';
    }
    return 0;
  },
};

vi.mock('../../shared/redis/client.js', () => ({
  isRedisConfigured: () => redisConfigured,
  getRedisClient: () => mockRedisClient,
}));

vi.mock('../../shared/logger.js', () => ({
  logger: {
    warn: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

describe('Idempotency-Key Middleware', () => {
  beforeEach(() => {
    memoryStore.clear();
    redisConfigured = true;
    vi.clearAllMocks();
  });

  it('passes through when Idempotency-Key header is absent and not required', async () => {
    const middleware = createIdempotencyMiddleware({ required: false });
    const req = {
      header: vi.fn().mockReturnValue(undefined),
      headers: {},
      method: 'POST',
      path: '/api/v1/test',
    } as unknown as Request;

    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
      send: vi.fn(),
    } as unknown as Response;

    const next = vi.fn();

    await middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
    expect(memoryStore.size).toBe(0);
  });

  it('returns 400 Bad Request when Idempotency-Key header is absent and required: true', async () => {
    const middleware = createIdempotencyMiddleware({ required: true });
    const req = {
      header: vi.fn().mockReturnValue(undefined),
      headers: {},
      method: 'POST',
      path: '/api/v1/test',
    } as unknown as Request;

    const json = vi.fn();
    const status = vi.fn().mockReturnValue({ json });
    const res = { status, json } as unknown as Response;
    const next = vi.fn();

    await middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        code: 'IDEMPOTENCY_KEY_REQUIRED',
      })
    );
  });

  it('executes controller on first request and caches response payload in Redis', async () => {
    const app = express();
    app.use(express.json());

    let controllerRuns = 0;
    app.post(
      '/api/v1/focus/sessions/complete',
      idempotency({ ttlSec: 60 }),
      (req, res) => {
        controllerRuns++;
        res.status(200).json({ success: true, xpEarned: 50 });
      }
    );

    const server = app.listen(0);
    const port = (server.address() as any).port;

    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/v1/focus/sessions/complete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'key-session-123',
        },
        body: JSON.stringify({ sessionId: 's-1' }),
      });

      const body = await response.json();
      expect(response.status).toBe(200);
      expect(response.headers.get('idempotent-replayed')).toBeNull();
      expect(body).toEqual({ success: true, xpEarned: 50 });
      expect(controllerRuns).toBe(1);

      // Verify stored in MongoDB IdempotencyRecord store
      const { IdempotencyRecordModel } = await import('../../shared/mongo/kvStore.js');
      const doc = await IdempotencyRecordModel.findById(
        'idempotency:anonymous:POST:/api/v1/focus/sessions/complete:key-session-123'
      ).lean();
      expect(doc).not.toBeNull();
      expect(doc?.status).toBe('completed');
      expect(doc?.statusCode).toBe(200);
      expect(JSON.parse(doc?.body ?? '{}')).toEqual({ success: true, xpEarned: 50 });
    } finally {
      server.close();
    }
  });

  it('replays cached response with Idempotent-Replayed: true header without invoking controller', async () => {
    const app = express();
    app.use(express.json());

    let controllerRuns = 0;
    app.post(
      '/api/v1/revision/reviews',
      idempotency({ ttlSec: 120 }),
      (req, res) => {
        controllerRuns++;
        res.status(201).json({ success: true, reviewId: `rev-${controllerRuns}` });
      }
    );

    const server = app.listen(0);
    const port = (server.address() as any).port;

    try {
      // First Request
      const firstRes = await fetch(`http://127.0.0.1:${port}/api/v1/revision/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'idem-rev-unique-1',
        },
        body: JSON.stringify({ rating: 4 }),
      });

      const firstBody = await firstRes.json();
      expect(firstRes.status).toBe(201);
      expect(firstRes.headers.get('idempotent-replayed')).toBeNull();
      expect(firstBody).toEqual({ success: true, reviewId: 'rev-1' });
      expect(controllerRuns).toBe(1);

      // Second Request with SAME Idempotency-Key
      const secondRes = await fetch(`http://127.0.0.1:${port}/api/v1/revision/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'idem-rev-unique-1',
        },
        body: JSON.stringify({ rating: 4 }),
      });

      const secondBody = await secondRes.json();
      expect(secondRes.status).toBe(201);
      expect(secondRes.headers.get('idempotent-replayed')).toBe('true');
      expect(secondBody).toEqual({ success: true, reviewId: 'rev-1' }); // Same exact body
      expect(controllerRuns).toBe(1); // Controller was NOT re-invoked
    } finally {
      server.close();
    }
  });

  it('returns 409 Conflict IDEMPOTENCY_IN_PROGRESS on concurrent duplicate requests', async () => {
    const app = express();
    app.use(express.json());

    let releaseController!: () => void;
    const controllerWaitingPromise = new Promise<void>((resolve) => {
      releaseController = resolve;
    });

    let controllerRuns = 0;
    app.post(
      '/api/v1/slow-job',
      idempotency(),
      async (req, res) => {
        controllerRuns++;
        await controllerWaitingPromise;
        res.status(200).json({ completed: true });
      }
    );

    const server = app.listen(0);
    const port = (server.address() as any).port;

    try {
      // Request 1 starts and waits
      const req1Promise = fetch(`http://127.0.0.1:${port}/api/v1/slow-job`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'concurrent-key-999',
        },
      });

      // Give event loop a cycle so Request 1 locks the key
      await new Promise((resolve) => setTimeout(resolve, 50));

      // Request 2 arrives concurrently while Request 1 is still processing
      const req2Response = await fetch(`http://127.0.0.1:${port}/api/v1/slow-job`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'concurrent-key-999',
        },
      });

      expect(req2Response.status).toBe(409);
      const req2Body = await req2Response.json();
      expect(req2Body).toEqual(
        expect.objectContaining({
          success: false,
          code: 'IDEMPOTENCY_IN_PROGRESS',
        })
      );

      // Now release Request 1
      releaseController();
      const req1Response = await req1Promise;
      expect(req1Response.status).toBe(200);
      expect(controllerRuns).toBe(1);
    } finally {
      server.close();
    }
  });

  it('cleans up in-progress lock when controller throws an unhandled error (500)', async () => {
    const app = express();
    app.use(express.json());

    let throwError = true;
    let controllerRuns = 0;

    app.post(
      '/api/v1/flaky',
      idempotency(),
      (req, res, next) => {
        controllerRuns++;
        if (throwError) {
          return next(new Error('Database temporary connection failure'));
        }
        res.status(200).json({ ok: true, run: controllerRuns });
      }
    );

    // Error handler
    app.use((err: any, req: Request, res: Response, next: NextFunction) => {
      res.status(500).json({ success: false, message: err.message, code: 'INTERNAL_ERROR' });
    });

    const server = app.listen(0);
    const port = (server.address() as any).port;

    try {
      // First attempt fails with 500
      const firstRes = await fetch(`http://127.0.0.1:${port}/api/v1/flaky`, {
        method: 'POST',
        headers: {
          'Idempotency-Key': 'retryable-key-fail',
        },
      });

      expect(firstRes.status).toBe(500);
      expect(controllerRuns).toBe(1);

      // Lock should have been released from MongoDB
      const { IdempotencyRecordModel } = await import('../../shared/mongo/kvStore.js');
      const doc = await IdempotencyRecordModel.findById('idempotency:anonymous:POST:/api/v1/flaky:retryable-key-fail').lean();
      expect(doc).toBeNull();

      // Subsequent attempt with SAME key can succeed now without getting 409
      throwError = false;
      const retryRes = await fetch(`http://127.0.0.1:${port}/api/v1/flaky`, {
        method: 'POST',
        headers: {
          'Idempotency-Key': 'retryable-key-fail',
        },
      });

      expect(retryRes.status).toBe(200);
      const retryBody = await retryRes.json();
      expect(retryBody).toEqual({ ok: true, run: 2 });
    } finally {
      server.close();
    }
  });

  it('partitions idempotency keys by authenticated user identity', async () => {
    const app = express();
    app.use(express.json());

    // Middleware injecting user from mock token header
    app.use((req, res, next) => {
      const userHeader = req.header('X-User-Id');
      if (userHeader) {
        (req as any).user = { id: userHeader };
      }
      next();
    });

    let controllerRuns = 0;
    app.post(
      '/api/v1/user-scoped',
      idempotency(),
      (req, res) => {
        controllerRuns++;
        res.status(200).json({ user: (req as any).user?.id, run: controllerRuns });
      }
    );

    const server = app.listen(0);
    const port = (server.address() as any).port;

    try {
      // User A makes a request with key "idem-common"
      const resA = await fetch(`http://127.0.0.1:${port}/api/v1/user-scoped`, {
        method: 'POST',
        headers: {
          'X-User-Id': 'user_a',
          'Idempotency-Key': 'idem-common',
        },
      });
      const bodyA = await resA.json();
      expect(bodyA).toEqual({ user: 'user_a', run: 1 });

      // User B makes a request with the SAME key "idem-common" — must NOT collide with user A
      const resB = await fetch(`http://127.0.0.1:${port}/api/v1/user-scoped`, {
        method: 'POST',
        headers: {
          'X-User-Id': 'user_b',
          'Idempotency-Key': 'idem-common',
        },
      });
      const bodyB = await resB.json();
      expect(bodyB).toEqual({ user: 'user_b', run: 2 });
      expect(resB.headers.get('idempotent-replayed')).toBeNull();

      // User A repeats request — replayed from cache
      const resA2 = await fetch(`http://127.0.0.1:${port}/api/v1/user-scoped`, {
        method: 'POST',
        headers: {
          'X-User-Id': 'user_a',
          'Idempotency-Key': 'idem-common',
        },
      });
      expect(resA2.headers.get('idempotent-replayed')).toBe('true');
      const bodyA2 = await resA2.json();
      expect(bodyA2).toEqual({ user: 'user_a', run: 1 });
    } finally {
      server.close();
    }
  });

  it('gracefully passes through when Redis is not configured', async () => {
    redisConfigured = false;

    const middleware = createIdempotencyMiddleware({ required: false });
    const req = {
      header: vi.fn().mockReturnValue('key-no-redis'),
      headers: { 'idempotency-key': 'key-no-redis' },
      method: 'POST',
      path: '/api/v1/test',
    } as unknown as Request;

    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
      send: vi.fn(),
    } as unknown as Response;

    const next = vi.fn();

    await middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('exposes Idempotent-Replayed in CORS exposedHeaders and accepts Idempotency-Key in allowedHeaders', async () => {
    const cors = (await import('cors')).default;
    const app = express();
    app.use(cors({
      origin: 'http://localhost:3000',
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
      exposedHeaders: ['Content-Length', 'X-Request-ID', 'Retry-After', 'Idempotent-Replayed'],
    }));

    app.post('/api/v1/test-cors', idempotency(), (req, res) => {
      res.status(200).json({ ok: true });
    });

    const server = app.listen(0);
    const port = (server.address() as any).port;

    try {
      // Preflight OPTIONS check
      const preflight = await fetch(`http://127.0.0.1:${port}/api/v1/test-cors`, {
        method: 'OPTIONS',
        headers: {
          'Origin': 'http://localhost:3000',
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'Idempotency-Key',
        },
      });

      expect(preflight.status).toBe(204);
      const allowed = preflight.headers.get('access-control-allow-headers');
      expect(allowed?.toLowerCase()).toContain('idempotency-key');

      // Actual POST check
      const postRes = await fetch(`http://127.0.0.1:${port}/api/v1/test-cors`, {
        method: 'POST',
        headers: {
          'Origin': 'http://localhost:3000',
          'Content-Type': 'application/json',
          'Idempotency-Key': 'cors-key-1',
        },
      });

      const exposed = postRes.headers.get('access-control-expose-headers');
      expect(exposed?.toLowerCase()).toContain('idempotent-replayed');
    } finally {
      server.close();
    }
  });

  describe('RFC 9440 Payload Fingerprinting & Payload Mismatch Rejection', () => {
    it('computePayloadHash produces deterministic SHA-256 independent of key ordering', () => {
      const payloadA = { title: 'Test', count: 10, meta: { active: true, tag: 'v1' } };
      const payloadB = { count: 10, meta: { tag: 'v1', active: true }, title: 'Test' };

      const hashA = computePayloadHash(payloadA);
      const hashB = computePayloadHash(payloadB);

      expect(hashA).toBe(hashB);
      expect(hashA).toHaveLength(64); // SHA-256 hex length
    });

    it('computePayloadHash produces distinct hashes for differing payloads', () => {
      const hash1 = computePayloadHash({ amount: 100 });
      const hash2 = computePayloadHash({ amount: 200 });
      expect(hash1).not.toBe(hash2);
    });

    it('rejects with 422 IDEMPOTENCY_PAYLOAD_MISMATCH when same Idempotency-Key is reused with different body', async () => {
      const app = express();
      app.use(express.json());

      let controllerRuns = 0;
      app.post(
        '/api/v1/orders',
        idempotency({ ttlSec: 60 }),
        (req, res) => {
          controllerRuns++;
          res.status(201).json({ success: true, orderId: `ord-${req.body?.amount}` });
        }
      );

      const server = app.listen(0);
      const port = (server.address() as any).port;

      try {
        // Request 1: creates order with amount 100
        const firstRes = await fetch(`http://127.0.0.1:${port}/api/v1/orders`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': 'shared-order-key-001',
          },
          body: JSON.stringify({ amount: 100 }),
        });

        expect(firstRes.status).toBe(201);
        const firstBody = await firstRes.json();
        expect(firstBody).toEqual({ success: true, orderId: 'ord-100' });
        expect(controllerRuns).toBe(1);

        // Request 2: Reuses the SAME Idempotency-Key with DIFFERENT amount 500
        const secondRes = await fetch(`http://127.0.0.1:${port}/api/v1/orders`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': 'shared-order-key-001',
          },
          body: JSON.stringify({ amount: 500 }),
        });

        expect(secondRes.status).toBe(422);
        const secondBody = await secondRes.json();
        expect(secondBody).toEqual(
          expect.objectContaining({
            success: false,
            code: 'IDEMPOTENCY_PAYLOAD_MISMATCH',
            message: 'Request payload does not match the original request for this Idempotency-Key',
          })
        );
        expect(controllerRuns).toBe(1); // Controller must NOT be executed
      } finally {
        server.close();
      }
    });

    it('rejects with 422 IDEMPOTENCY_PAYLOAD_MISMATCH when payload differs during in-flight processing', async () => {
      const app = express();
      app.use(express.json());

      let releaseWait!: () => void;
      const waitPromise = new Promise<void>((r) => {
        releaseWait = r;
      });

      app.post(
        '/api/v1/slow-transfer',
        idempotency({ lockTimeoutSec: 10 }),
        async (req, res) => {
          await waitPromise;
          res.status(200).json({ ok: true });
        }
      );

      const server = app.listen(0);
      const port = (server.address() as any).port;

      try {
        // Request 1 starts with payload { transfer: 'A' }
        const req1Promise = fetch(`http://127.0.0.1:${port}/api/v1/slow-transfer`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': 'transfer-key-inflight',
          },
          body: JSON.stringify({ transfer: 'A' }),
        });

        await new Promise((r) => setTimeout(r, 40));

        // Request 2 arrives while Request 1 is processing with DIFFERENT payload { transfer: 'B' }
        const req2Res = await fetch(`http://127.0.0.1:${port}/api/v1/slow-transfer`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': 'transfer-key-inflight',
          },
          body: JSON.stringify({ transfer: 'B' }),
        });

        expect(req2Res.status).toBe(422);
        const req2Body = await req2Res.json();
        expect(req2Body.code).toBe('IDEMPOTENCY_PAYLOAD_MISMATCH');

        releaseWait();
        await req1Promise;
      } finally {
        server.close();
      }
    });
  });

  describe('Unauthenticated Anonymous Client Isolation', () => {
    it('isolates unauthenticated requests across distinct client IPs when isolateAnonymous is enabled', async () => {
      const app = express();
      app.use(express.json());

      let controllerRuns = 0;
      app.post(
        '/api/v1/public/contact',
        idempotency({ isolateAnonymous: true }),
        (req, res) => {
          controllerRuns++;
          res.status(200).json({ clientIp: req.header('X-Forwarded-For'), run: controllerRuns });
        }
      );

      const server = app.listen(0);
      const port = (server.address() as any).port;

      try {
        // Client IP 1 sends with key "public-common-key"
        const res1 = await fetch(`http://127.0.0.1:${port}/api/v1/public/contact`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Forwarded-For': '198.51.100.1',
            'Idempotency-Key': 'public-common-key',
          },
          body: JSON.stringify({ msg: 'hello from client 1' }),
        });

        const body1 = await res1.json();
        expect(res1.status).toBe(200);
        expect(body1).toEqual({ clientIp: '198.51.100.1', run: 1 });

        // Client IP 2 sends with the EXACT SAME Idempotency-Key "public-common-key"
        const res2 = await fetch(`http://127.0.0.1:${port}/api/v1/public/contact`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Forwarded-For': '203.0.113.2',
            'Idempotency-Key': 'public-common-key',
          },
          body: JSON.stringify({ msg: 'hello from client 2' }),
        });

        const body2 = await res2.json();
        expect(res2.status).toBe(200);
        expect(body2).toEqual({ clientIp: '203.0.113.2', run: 2 });
        expect(res2.headers.get('idempotent-replayed')).toBeNull(); // NOT a replay of client 1!
      } finally {
        server.close();
      }
    });
  });

  describe('MongoDB atomic lock-retry and non-res.send finalization', () => {
    it('retries atomic claim when an expiring lock disappears and executes locked', async () => {
      const app = express();
      app.use(express.json());

      let controllerRuns = 0;
      app.post('/api/v1/race-retry', idempotency({ ttlSec: 60 }), (_req, res) => {
        controllerRuns++;
        res.status(200).json({ ok: true, run: controllerRuns });
      });

      const { IdempotencyRecordModel } = await import('../../shared/mongo/kvStore.js');
      const originalFindOneAndUpdate = IdempotencyRecordModel.findOneAndUpdate.bind(IdempotencyRecordModel);
      const claimSpy = vi
        .spyOn(IdempotencyRecordModel, 'findOneAndUpdate')
        .mockRejectedValueOnce(Object.assign(new Error('E11000 dup'), { code: 11000 }))
        .mockImplementation(originalFindOneAndUpdate as any);

      const server = app.listen(0);
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/race-retry`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': 'race-retry-key',
          },
          body: JSON.stringify({ step: 1 }),
        });

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ ok: true, run: 1 });
        expect(controllerRuns).toBe(1);
        expect(claimSpy).toHaveBeenCalledTimes(2);

        const doc = await IdempotencyRecordModel.findById(
          'idempotency:anonymous:POST:/api/v1/race-retry:race-retry-key'
        ).lean();
        expect(doc?.status).toBe('completed');
      } finally {
        claimSpy.mockRestore();
        server.close();
      }
    });

    it('returns 409 IDEMPOTENCY_IN_PROGRESS instead of running unlocked if contention repeats across retries', async () => {
      const app = express();
      app.use(express.json());

      let controllerRuns = 0;
      app.post('/api/v1/race-exhausted', idempotency(), (_req, res) => {
        controllerRuns++;
        res.status(200).json({ ok: true });
      });

      const { IdempotencyRecordModel } = await import('../../shared/mongo/kvStore.js');
      const claimSpy = vi
        .spyOn(IdempotencyRecordModel, 'findOneAndUpdate')
        .mockRejectedValue(Object.assign(new Error('E11000 dup'), { code: 11000 }));
      const getSpy = vi
        .spyOn(IdempotencyRecordModel, 'findById')
        .mockReturnValue({ lean: async () => null } as any);

      const server = app.listen(0);
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/race-exhausted`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': 'race-exhausted-key',
          },
        });

        expect(res.status).toBe(409);
        const body = await res.json();
        expect(body).toEqual(
          expect.objectContaining({
            success: false,
            code: 'IDEMPOTENCY_IN_PROGRESS',
          })
        );
        expect(controllerRuns).toBe(0);
        expect(claimSpy).toHaveBeenCalledTimes(3);
        expect(getSpy).toHaveBeenCalledTimes(3);
      } finally {
        claimSpy.mockRestore();
        getSpy.mockRestore();
        server.close();
      }
    });

    it('finalizes 204 No Content res.end() responses to completed and replays them', async () => {
      const app = express();
      app.use(express.json());

      let controllerRuns = 0;
      app.delete('/api/v1/items/123', idempotency({ ttlSec: 60 }), (_req, res) => {
        controllerRuns++;
        res.status(204).end();
      });

      const server = app.listen(0);
      const port = (server.address() as any).port;

      try {
        const firstRes = await fetch(`http://127.0.0.1:${port}/api/v1/items/123`, {
          method: 'DELETE',
          headers: {
            'Idempotency-Key': 'delete-204-key',
          },
        });

        expect(firstRes.status).toBe(204);
        expect(firstRes.headers.get('idempotent-replayed')).toBeNull();
        expect(controllerRuns).toBe(1);

        const { IdempotencyRecordModel } = await import('../../shared/mongo/kvStore.js');
        const doc = await IdempotencyRecordModel.findById(
          'idempotency:anonymous:DELETE:/api/v1/items/123:delete-204-key'
        ).lean();
        expect(doc).not.toBeNull();
        expect(doc?.status).toBe('completed');
        expect(doc?.statusCode).toBe(204);

        const secondRes = await fetch(`http://127.0.0.1:${port}/api/v1/items/123`, {
          method: 'DELETE',
          headers: {
            'Idempotency-Key': 'delete-204-key',
          },
        });

        expect(secondRes.status).toBe(204);
        expect(secondRes.headers.get('idempotent-replayed')).toBe('true');
        expect(controllerRuns).toBe(1);
      } finally {
        server.close();
      }
    });

    it('finalizes res.sendStatus(204) responses to completed and replays without double-finalizing', async () => {
      const app = express();

      let controllerRuns = 0;
      app.post('/api/v1/ping-204', idempotency({ ttlSec: 60 }), (req, res) => {
        controllerRuns++;
        res.sendStatus(204);
      });

      const { IdempotencyRecordModel } = await import('../../shared/mongo/kvStore.js');
      const claimSpy = vi.spyOn(IdempotencyRecordModel, 'findOneAndUpdate');
      const finalizeSpy = vi.spyOn(IdempotencyRecordModel, 'updateOne');
      const server = app.listen(0);
      const port = (server.address() as any).port;

      try {
        const firstRes = await fetch(`http://127.0.0.1:${port}/api/v1/ping-204`, {
          method: 'POST',
          headers: {
            'Idempotency-Key': 'sendstatus-204-key',
          },
        });

        expect(firstRes.status).toBe(204);
        expect(controllerRuns).toBe(1);
        expect(claimSpy).toHaveBeenCalledTimes(1);
        expect(finalizeSpy).toHaveBeenCalledTimes(1);

        const secondRes = await fetch(`http://127.0.0.1:${port}/api/v1/ping-204`, {
          method: 'POST',
          headers: {
            'Idempotency-Key': 'sendstatus-204-key',
          },
        });

        expect(secondRes.status).toBe(204);
        expect(secondRes.headers.get('idempotent-replayed')).toBe('true');
        expect(controllerRuns).toBe(1);
      } finally {
        claimSpy.mockRestore();
        finalizeSpy.mockRestore();
        server.close();
      }
    });

    it('releases lock when a handler responds with 500 via res.end()', async () => {
      const app = express();

      let shouldFail = true;
      let controllerRuns = 0;
      app.post('/api/v1/end-500', idempotency(), (req, res) => {
        controllerRuns++;
        if (shouldFail) {
          res.status(500).end();
          return;
        }
        res.status(204).end();
      });

      const server = app.listen(0);
      const port = (server.address() as any).port;

      try {
        const firstRes = await fetch(`http://127.0.0.1:${port}/api/v1/end-500`, {
          method: 'POST',
          headers: {
            'Idempotency-Key': 'end-500-key',
          },
        });

        expect(firstRes.status).toBe(500);
        expect(controllerRuns).toBe(1);

        const keyAfter500 = await mockRedisClient.get(
          'idempotency:anonymous:POST:/api/v1/end-500:end-500-key'
        );
        expect(keyAfter500).toBeNull();

        shouldFail = false;
        const retryRes = await fetch(`http://127.0.0.1:${port}/api/v1/end-500`, {
          method: 'POST',
          headers: {
            'Idempotency-Key': 'end-500-key',
          },
        });

        expect(retryRes.status).toBe(204);
        expect(controllerRuns).toBe(2);
      } finally {
        server.close();
      }
    });

    it('serializes Uint8Array chunks and decodes res.end(chunk, encoding, cb) properly', async () => {
      const app = express();

      app.post('/api/v1/end-uint8', idempotency({ ttlSec: 60 }), (req, res) => {
        res.status(200);
        res.end(new Uint8Array(Buffer.from('uint8-payload', 'utf-8')));
      });

      let cbCalled = false;
      app.post('/api/v1/end-encoded', idempotency({ ttlSec: 60 }), (req, res) => {
        res.status(200);
        const hexBody = Buffer.from('encoded-payload', 'utf-8').toString('hex');
        res.end(hexBody, 'hex', () => {
          cbCalled = true;
        });
      });

      const server = app.listen(0);
      const port = (server.address() as any).port;

      try {
        const uint8Res = await fetch(`http://127.0.0.1:${port}/api/v1/end-uint8`, {
          method: 'POST',
          headers: { 'Idempotency-Key': 'uint8-key' },
        });
        expect(uint8Res.status).toBe(200);
        expect(await uint8Res.text()).toBe('uint8-payload');

        const uint8Replay = await fetch(`http://127.0.0.1:${port}/api/v1/end-uint8`, {
          method: 'POST',
          headers: { 'Idempotency-Key': 'uint8-key' },
        });
        expect(uint8Replay.status).toBe(200);
        expect(uint8Replay.headers.get('idempotent-replayed')).toBe('true');
        expect(await uint8Replay.text()).toBe('uint8-payload');

        const encRes = await fetch(`http://127.0.0.1:${port}/api/v1/end-encoded`, {
          method: 'POST',
          headers: { 'Idempotency-Key': 'encoded-key' },
        });
        expect(encRes.status).toBe(200);
        expect(await encRes.text()).toBe('encoded-payload');
        expect(cbCalled).toBe(true);

        const encReplay = await fetch(`http://127.0.0.1:${port}/api/v1/end-encoded`, {
          method: 'POST',
          headers: { 'Idempotency-Key': 'encoded-key' },
        });
        expect(encReplay.status).toBe(200);
        expect(encReplay.headers.get('idempotent-replayed')).toBe('true');
        expect(await encReplay.text()).toBe('encoded-payload');
      } finally {
        server.close();
      }
    });

    it('guards against duplicate res.end() and res.send() while finalize is pending', async () => {
      const { EventEmitter } = await import('node:events');
      const middleware = createIdempotencyMiddleware({ ttlSec: 60 });

      let releaseEval!: () => void;
      const evalGate = new Promise<void>((resolve) => {
        releaseEval = resolve;
      });

      const originalEval = mockRedisClient.eval.bind(mockRedisClient);
      const evalSpy = vi
        .spyOn(mockRedisClient, 'eval')
        .mockImplementationOnce(async (...args: Parameters<typeof mockRedisClient.eval>) => {
          await evalGate;
          return originalEval(...args);
        });

      const originalEndMock = vi.fn();
      const originalSendMock = vi.fn();
      const resEmitter = new EventEmitter();
      const res = Object.assign(resEmitter, {
        statusCode: 200,
        writableEnded: false,
        get: vi.fn().mockReturnValue(undefined),
        set: vi.fn(),
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
        send: originalSendMock,
        end: originalEndMock,
      }) as unknown as Response;

      const req = {
        header: vi.fn().mockReturnValue('double-end-key'),
        headers: { 'idempotency-key': 'double-end-key' },
        method: 'POST',
        path: '/api/v1/double-end',
      } as unknown as Request;

      const next = vi.fn();
      await middleware(req, res, next);
      expect(next).toHaveBeenCalledTimes(1);

      const trailingCb = vi.fn();
      // First res.end starts async finalize
      res.end('first');
      // Second res.end and a racing res.send while finalize is pending must not invoke originalEnd/originalSend early
      res.end('second', trailingCb);
      res.send('racing-send');

      expect(originalEndMock).not.toHaveBeenCalled();
      expect(originalSendMock).not.toHaveBeenCalled();

      releaseEval();
      await new Promise((r) => setTimeout(r, 20));

      expect(originalEndMock).toHaveBeenCalledTimes(1);
      expect(originalEndMock).toHaveBeenCalledWith('first');
      expect(originalSendMock).not.toHaveBeenCalled();
      expect(trailingCb).toHaveBeenCalledTimes(1);

      evalSpy.mockRestore();
    });

    it('prevents an aborted or expired request from deleting or overwriting a newer lock', async () => {
      const { EventEmitter } = await import('node:events');
      const middleware = createIdempotencyMiddleware({ ttlSec: 60, lockTimeoutSec: 30 });

      const req1 = {
        header: vi.fn().mockReturnValue('owned-lock-key'),
        headers: { 'idempotency-key': 'owned-lock-key' },
        method: 'POST',
        path: '/api/v1/owned-lock',
      } as unknown as Request;

      const res1Emitter = new EventEmitter();
      const res1End = vi.fn();
      const res1 = Object.assign(res1Emitter, {
        statusCode: 200,
        writableEnded: false,
        get: vi.fn().mockReturnValue(undefined),
        set: vi.fn(),
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
        send: vi.fn(),
        end: res1End,
      }) as unknown as Response;

      await middleware(req1, res1, vi.fn());

      // Simulate Request 1's lock expiring and Request 2 acquiring a fresh lock with a new lockToken
      const redisKey = 'idempotency:anonymous:POST:/api/v1/owned-lock:owned-lock-key';
      await mockRedisClient.set(
        redisKey,
        JSON.stringify({ status: 'processing', payloadHash: '', lockToken: 'newer-owner-token' }),
        'EX',
        30
      );

      // Request 1's client closes prematurely
      res1Emitter.emit('close');
      await new Promise((r) => setTimeout(r, 20));

      // Newer holder's lock must still be intact
      const afterClose = await mockRedisClient.get(redisKey);
      expect(afterClose).not.toBeNull();
      expect(JSON.parse(afterClose!).lockToken).toBe('newer-owner-token');

      // Even if Request 1's controller later resolves and calls res1.end(), it must not overwrite Redis
      res1.end('stale-response');
      await new Promise((r) => setTimeout(r, 20));

      const afterStaleEnd = await mockRedisClient.get(redisKey);
      expect(afterStaleEnd).not.toBeNull();
      expect(JSON.parse(afterStaleEnd!).lockToken).toBe('newer-owner-token');
      expect(JSON.parse(afterStaleEnd!).status).toBe('processing');
    });
  });
});
