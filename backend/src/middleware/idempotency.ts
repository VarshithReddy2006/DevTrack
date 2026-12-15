// src/middleware/idempotency.ts — HTTP Idempotency-Key request replay middleware
// Implements RFC 9440-compatible request deduplication and replay with Redis atomic locks.

import crypto from 'node:crypto';
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { getRedisClient, isRedisConfigured } from '../shared/redis/client.js';
import { logger } from '../shared/logger.js';

export interface IdempotencyOptions {
  /**
   * If true, requests without an Idempotency-Key header are rejected with 400 Bad Request.
   * Default: false (requests without the header pass through).
   */
  required?: boolean;

  /**
   * Time-to-live in seconds for completed responses stored in Redis cache.
   * Default: 86400 (24 hours).
   */
  ttlSec?: number;

  /**
   * Lock timeout in seconds for in-progress request execution before automatic expiration.
   * Default: 30 seconds.
   */
  lockTimeoutSec?: number;

  /**
   * Custom key prefix for Redis keys.
   * Default: 'idempotency'
   */
  keyPrefix?: string;

  /**
   * If true, namespaces unauthenticated requests by client IP to prevent cross-user key collision.
   * Default: false (preserves 'anonymous' for backwards compatibility).
   */
  isolateAnonymous?: boolean;
}

export interface StoredIdempotencyPayload {
  status: 'processing' | 'completed';
  statusCode: number;
  body: string;
  headers: Record<string, string | undefined>;
  payloadHash?: string;
}

function canonicalize(val: any): any {
  if (val === null || typeof val !== 'object') {
    return val;
  }
  if (Array.isArray(val)) {
    return val.map(canonicalize);
  }
  const sortedKeys = Object.keys(val).sort();
  const result: Record<string, any> = {};
  for (const key of sortedKeys) {
    result[key] = canonicalize(val[key]);
  }
  return result;
}

export function computePayloadHash(body: unknown): string {
  if (body === undefined || body === null || body === '') {
    return '';
  }
  try {
    const canonical = typeof body === 'object' ? canonicalize(body) : body;
    const serialized = typeof canonical === 'object' ? JSON.stringify(canonical) : String(canonical);
    return crypto.createHash('sha256').update(serialized).digest('hex');
  } catch {
    return crypto.createHash('sha256').update(String(body)).digest('hex');
  }
}

function getClientIp(req: Request): string {
  const forwarded = req.header('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0].trim();
    if (first) return first;
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

const RELEASE_LOCK_LUA = `
local val = redis.call('get', KEYS[1])
if not val then return 0 end
local ok, parsed = pcall(cjson.decode, val)
if ok and parsed and parsed.lockToken == ARGV[1] then
  return redis.call('del', KEYS[1])
end
return 0
`;

const COMPLETE_LOCK_LUA = `
local val = redis.call('get', KEYS[1])
if not val then return 0 end
local ok, parsed = pcall(cjson.decode, val)
if ok and parsed and parsed.lockToken == ARGV[1] then
  return redis.call('set', KEYS[1], ARGV[2], 'EX', tonumber(ARGV[3]))
end
return 0
`;

export function createIdempotencyMiddleware(options: IdempotencyOptions = {}): RequestHandler {
  const {
    required = false,
    ttlSec = 86400,
    lockTimeoutSec = 30,
    keyPrefix = 'idempotency',
    isolateAnonymous = false,
  } = options;

  return async function idempotencyHandler(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    const rawHeader = req.header('idempotency-key') || req.header('Idempotency-Key');
    const idempotencyKey = (rawHeader || '').trim();

    if (!idempotencyKey) {
      if (required) {
        res.status(400).json({
          success: false,
          message: 'Idempotency-Key header is required for this endpoint',
          code: 'IDEMPOTENCY_KEY_REQUIRED',
          timestamp: new Date().toISOString(),
        });
        return;
      }
      return next();
    }

    if (!isRedisConfigured()) {
      logger.warn('[idempotency] Redis is not configured; skipping idempotency enforcement');
      return next();
    }

    const redis = getRedisClient();
    const payloadHash = computePayloadHash(req.body);
    const authUser = (req as any).user?.id || (req as any).user?._id?.toString() || (req as any).user?.clerkId;
    const userId = authUser || (isolateAnonymous ? `anon:${getClientIp(req)}` : 'anonymous');
    const method = req.method.toUpperCase();
    const path = req.baseUrl ? `${req.baseUrl}${req.path}` : (req.originalUrl?.split('?')[0] || req.path);
    const redisKey = `${keyPrefix}:${userId}:${method}:${path}:${idempotencyKey}`;

    try {
      // 1. Attempt atomic lock acquisition with in-progress marker.
      // Retry if SET NX fails and GET returns null (lock expired/deleted in between)
      // so we never fall through and execute the handler unlocked.
      const lockToken = crypto.randomUUID();
      const lockValue = JSON.stringify({ status: 'processing', payloadHash, lockToken });
      let lockAcquired: string | null = null;
      const maxLockAttempts = 3;

      for (let attempt = 0; attempt < maxLockAttempts; attempt++) {
        lockAcquired = await redis.set(
          redisKey,
          lockValue,
          'EX',
          lockTimeoutSec,
          'NX'
        );

        if (lockAcquired) {
          break;
        }

        // Key exists (or just expired): inspect current state
        const rawExisting = await redis.get(redisKey);
        if (!rawExisting) {
          continue;
        }

        let existingRecord: any = null;
        try {
          existingRecord = JSON.parse(rawExisting);
        } catch {
          if (rawExisting === 'processing') {
            existingRecord = { status: 'processing' };
          }
        }

        // RFC 9440: Payload mismatch check
        if (
          existingRecord &&
          existingRecord.payloadHash !== undefined &&
          existingRecord.payloadHash !== payloadHash
        ) {
          res.status(422).json({
            success: false,
            message: 'Request payload does not match the original request for this Idempotency-Key',
            code: 'IDEMPOTENCY_PAYLOAD_MISMATCH',
            timestamp: new Date().toISOString(),
          });
          return;
        }

        if (existingRecord?.status === 'processing') {
          res.status(409).json({
            success: false,
            message: 'A request with this Idempotency-Key is currently in progress',
            code: 'IDEMPOTENCY_IN_PROGRESS',
            timestamp: new Date().toISOString(),
          });
          return;
        }

        if (existingRecord?.status === 'completed') {
          // Replay the cached response
          res.set('Idempotent-Replayed', 'true');
          if (existingRecord.headers && typeof existingRecord.headers === 'object') {
            for (const [headerName, headerVal] of Object.entries(existingRecord.headers)) {
              if (headerVal && headerName.toLowerCase() !== 'idempotent-replayed') {
                res.set(headerName, headerVal as string);
              }
            }
          }
          res.status(existingRecord.statusCode || 200);
          if (
            existingRecord.body !== undefined &&
            existingRecord.body !== null &&
            existingRecord.body !== ''
          ) {
            res.send(existingRecord.body);
          } else {
            res.end();
          }
          return;
        }

        // Unrecognized record state: fail closed with 409 instead of running unlocked
        res.status(409).json({
          success: false,
          message: 'A request with this Idempotency-Key is currently in progress',
          code: 'IDEMPOTENCY_IN_PROGRESS',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (!lockAcquired) {
        res.status(409).json({
          success: false,
          message: 'A request with this Idempotency-Key is currently in progress',
          code: 'IDEMPOTENCY_IN_PROGRESS',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // Lock acquired — intercept response completion
      let finalized = false;
      let endPending = false;
      let finalizePromise: Promise<void> | null = null;
      const originalSend = res.send.bind(res);
      const originalEnd = res.end.bind(res);

      const releaseOwnedLock = async () => {
        if (typeof (redis as any).eval === 'function') {
          await (redis as any).eval(RELEASE_LOCK_LUA, 1, redisKey, lockToken);
          return;
        }
        const currentRaw = await redis.get(redisKey);
        if (!currentRaw) return;
        try {
          const current = JSON.parse(currentRaw);
          if (current?.lockToken === lockToken) {
            await redis.del(redisKey);
          }
        } catch {
          // Do not delete unowned/unparseable record
        }
      };

      const completeOwnedLock = async (payloadJson: string) => {
        if (typeof (redis as any).eval === 'function') {
          await (redis as any).eval(
            COMPLETE_LOCK_LUA,
            1,
            redisKey,
            lockToken,
            payloadJson,
            String(ttlSec)
          );
          return;
        }
        const currentRaw = await redis.get(redisKey);
        if (!currentRaw) return;
        try {
          const current = JSON.parse(currentRaw);
          if (current?.lockToken === lockToken) {
            await redis.set(redisKey, payloadJson, 'EX', ttlSec);
          }
        } catch {
          // Do not overwrite unowned/unparseable record
        }
      };

      const finalize = async (body?: any, encoding?: BufferEncoding) => {
        if (finalized) return;
        finalized = true;

        try {
          if (res.statusCode >= 500) {
            // Release lock on server errors so client can retry
            await releaseOwnedLock();
          } else {
            const headersToSave: Record<string, string | undefined> = {};
            const contentType = res.get('content-type');
            if (contentType) {
              headersToSave['content-type'] = contentType;
            }

            let serializedBody = '';
            if (ArrayBuffer.isView(body)) {
              serializedBody = Buffer.from(
                body.buffer,
                body.byteOffset,
                body.byteLength
              ).toString('utf-8');
            } else if (typeof body === 'string') {
              serializedBody = encoding ? Buffer.from(body, encoding).toString('utf-8') : body;
            } else if (typeof body === 'object' && body !== null) {
              serializedBody = JSON.stringify(body);
            } else {
              serializedBody = String(body ?? '');
            }

            const payload: StoredIdempotencyPayload = {
              status: 'completed',
              statusCode: res.statusCode,
              body: serializedBody,
              headers: headersToSave,
              payloadHash,
            };

            await completeOwnedLock(JSON.stringify(payload));
          }
        } catch (storageErr) {
          logger.error('[idempotency] Error updating idempotency record in Redis', {
            error: (storageErr as Error).message,
            redisKey,
          });
        }
      };

      res.send = (async function (body?: any): Promise<Response> {
        if (endPending) {
          return res;
        }
        if (!finalized) {
          finalizePromise = finalize(body);
          await finalizePromise;
        }
        return originalSend(body);
      }) as unknown as typeof res.send;

      res.end = function (...args: any[]): Response {
        if (endPending && !res.writableEnded) {
          const lastArg = args[args.length - 1];
          if (typeof lastArg === 'function' && finalizePromise) {
            finalizePromise.finally(() => {
              (lastArg as () => void)();
            });
          }
          return res;
        }
        if (finalized) {
          return originalEnd(...args);
        }
        const chunk = typeof args[0] === 'function' ? undefined : args[0];
        const encoding = typeof args[1] === 'string' ? (args[1] as BufferEncoding) : undefined;
        endPending = true;
        finalizePromise = finalize(chunk, encoding).finally(() => {
          endPending = false;
          originalEnd(...args);
        });
        return res;
      } as unknown as typeof res.end;

      res.on('close', () => {
        if (!finalized && !endPending && !res.writableEnded) {
          finalized = true;
          releaseOwnedLock().catch(() => {});
        }
      });

      return next();
    } catch (err) {
      logger.error('[idempotency] Redis error during lock/check execution', { error: (err as Error).message });
      return next();
    }
  };
}

export function idempotency(
  optionsOrReq?: IdempotencyOptions | Request,
  res?: Response,
  next?: NextFunction
): any {
  if (res && next && optionsOrReq && 'headers' in (optionsOrReq as Request)) {
    return createIdempotencyMiddleware({})(optionsOrReq as Request, res, next);
  }
  return createIdempotencyMiddleware((optionsOrReq as IdempotencyOptions) || {});
}

export const idempotencyMiddleware = idempotency;
