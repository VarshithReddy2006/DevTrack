// src/middleware/idempotency.ts — HTTP Idempotency-Key request replay middleware
// Uses atomic MongoDB records (zero Redis dependency) with explicit expiration checks.

import crypto from 'node:crypto';
import mongoose from 'mongoose';
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { IdempotencyRecordModel } from '../shared/mongo/kvStore.js';
import { logger } from '../shared/logger.js';

export interface IdempotencyOptions {
  required?: boolean;
  ttlSec?: number;
  lockTimeoutSec?: number;
  keyPrefix?: string;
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
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map(canonicalize);
  const sortedKeys = Object.keys(val).sort();
  const result: Record<string, any> = {};
  for (const key of sortedKeys) result[key] = canonicalize(val[key]);
  return result;
}

export function computePayloadHash(body: unknown): string {
  if (body === undefined || body === null || body === '') return '';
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

function isDupKey(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { code?: number }).code === 11000);
}

export function createIdempotencyMiddleware(options: IdempotencyOptions = {}): RequestHandler {
  const {
    required = false,
    ttlSec = 86400,
    lockTimeoutSec = 30,
    keyPrefix = 'idempotency',
    isolateAnonymous = false,
  } = options;

  return async function idempotencyHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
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

    if (mongoose.connection?.readyState !== 1) {
      logger.warn('[idempotency] MongoDB is not ready; skipping idempotency enforcement');
      return next();
    }

    const payloadHash = computePayloadHash(req.body);
    const authUser = (req as any).user?.id || (req as any).user?._id?.toString() || (req as any).user?.clerkId;
    const userId = authUser || (isolateAnonymous ? `anon:${getClientIp(req)}` : 'anonymous');
    const method = req.method.toUpperCase();
    const path = req.baseUrl ? `${req.baseUrl}${req.path}` : (req.originalUrl?.split('?')[0] || req.path);
    const recordId = `${keyPrefix}:${userId}:${method}:${path}:${idempotencyKey}`;

    try {
      const lockToken = crypto.randomUUID();
      let lockAcquired = false;

      for (let attempt = 0; attempt < 3; attempt++) {
        const now = new Date();
        const lockExpiresAt = new Date(now.getTime() + lockTimeoutSec * 1000);
        try {
          await IdempotencyRecordModel.findOneAndUpdate(
            { _id: recordId, expiresAt: { $lte: now } },
            {
              $set: {
                status: 'processing',
                lockToken,
                payloadHash,
                statusCode: 200,
                body: '',
                headers: {},
                expiresAt: lockExpiresAt,
              },
            },
            { upsert: true }
          );
          lockAcquired = true;
          break;
        } catch (err) {
          if (!isDupKey(err)) throw err;
        }

        const existing = await IdempotencyRecordModel.findById(recordId).lean();
        if (!existing || existing.expiresAt.getTime() <= Date.now()) continue;

        if (existing.payloadHash !== undefined && existing.payloadHash !== payloadHash) {
          res.status(422).json({
            success: false,
            message: 'Request payload does not match the original request for this Idempotency-Key',
            code: 'IDEMPOTENCY_PAYLOAD_MISMATCH',
            timestamp: new Date().toISOString(),
          });
          return;
        }

        if (existing.status === 'processing') {
          res.status(409).json({
            success: false,
            message: 'A request with this Idempotency-Key is currently in progress',
            code: 'IDEMPOTENCY_IN_PROGRESS',
            timestamp: new Date().toISOString(),
          });
          return;
        }

        if (existing.status === 'completed') {
          res.set('Idempotent-Replayed', 'true');
          if (existing.headers && typeof existing.headers === 'object') {
            for (const [headerName, headerVal] of Object.entries(existing.headers)) {
              if (headerVal && headerName.toLowerCase() !== 'idempotent-replayed') {
                res.set(headerName, headerVal as string);
              }
            }
          }
          res.status(existing.statusCode || 200);
          if (existing.body) res.send(existing.body);
          else res.end();
          return;
        }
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

      let finalized = false;
      let endPending = false;
      let finalizePromise: Promise<void> | null = null;
      const originalSend = res.send.bind(res);
      const originalEnd = res.end.bind(res);

      const releaseOwnedLock = async () => {
        await IdempotencyRecordModel.deleteOne({ _id: recordId, lockToken });
      };

      const completeOwnedLock = async (payload: StoredIdempotencyPayload) => {
        await IdempotencyRecordModel.updateOne(
          { _id: recordId, lockToken },
          {
            $set: {
              status: 'completed',
              statusCode: payload.statusCode,
              body: payload.body,
              headers: payload.headers,
              payloadHash: payload.payloadHash ?? '',
              expiresAt: new Date(Date.now() + ttlSec * 1000),
            },
          }
        );
      };

      const finalize = async (body?: any, encoding?: BufferEncoding) => {
        if (finalized) return;
        finalized = true;
        try {
          if (res.statusCode >= 500) {
            await releaseOwnedLock();
          } else {
            const headersToSave: Record<string, string | undefined> = {};
            const contentType = res.get('content-type');
            if (contentType) headersToSave['content-type'] = contentType;
            let serializedBody = '';
            if (ArrayBuffer.isView(body)) {
              serializedBody = Buffer.from(body.buffer, body.byteOffset, body.byteLength).toString('utf-8');
            } else if (typeof body === 'string') {
              serializedBody = encoding ? Buffer.from(body, encoding).toString('utf-8') : body;
            } else if (typeof body === 'object' && body !== null) {
              serializedBody = JSON.stringify(body);
            } else {
              serializedBody = String(body ?? '');
            }
            await completeOwnedLock({
              status: 'completed',
              statusCode: res.statusCode,
              body: serializedBody,
              headers: headersToSave,
              payloadHash,
            });
          }
        } catch (storageErr) {
          logger.error('[idempotency] Error updating idempotency record in MongoDB', {
            error: (storageErr as Error).message,
            recordId,
          });
        }
      };

      res.send = (async function (body?: any): Promise<Response> {
        if (endPending) return res;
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
            finalizePromise.finally(() => (lastArg as () => void)());
          }
          return res;
        }
        if (finalized) return originalEnd(...args);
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
      logger.error('[idempotency] MongoDB error during lock/check execution', { error: (err as Error).message });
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
