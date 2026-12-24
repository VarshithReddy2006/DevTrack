// src/middleware/auth.ts
import type { Request, Response, NextFunction } from 'express';
import { createHash } from 'node:crypto';
import { verifyToken } from '@clerk/backend';
import { commonErrors } from '../shared/response.js';
import { User } from '../db/models/index.js';
import { syncClerkUser } from '../services/auth/ClerkUserSyncService.js';
import { logger } from '../shared/logger.js';

export interface AuthUser {
  id: string; // Mongo ID
  clerkId: string;
  email: string;
  username: string;
  role: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

const AUTH_USER_CACHE_TTL_MS = 60_000;
const AUTH_USER_CACHE_MAX = 2_000;
const authUserCache = new Map<string, { user: AuthUser; expiresAt: number }>();

const VERIFIED_TOKEN_CACHE_TTL_MS = 30_000;
const VERIFIED_TOKEN_CACHE_MAX = 5_000;
const verifiedTokenCache = new Map<string, { userId: string; expiresAt: number }>();
const inFlightUserSyncs = new Map<string, Promise<AuthUser | null>>();

export function extractBearerToken(authHeader: unknown): string | null {
  if (typeof authHeader !== 'string') return null;
  const match = /^\s*Bearer\s+(\S+)\s*$/i.exec(authHeader);
  return match ? match[1] : null;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function getCachedTokenUserId(token: string): string | null {
  const key = hashToken(token);
  const entry = verifiedTokenCache.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    verifiedTokenCache.delete(key);
    return null;
  }
  return entry.userId;
}

function setCachedTokenUserId(token: string, userId: string, expSeconds?: number): void {
  const now = Date.now();
  const expMs = typeof expSeconds === 'number' ? expSeconds * 1000 : now + VERIFIED_TOKEN_CACHE_TTL_MS;
  const expiresAt = Math.min(now + VERIFIED_TOKEN_CACHE_TTL_MS, expMs);
  if (expiresAt <= now) return;
  if (verifiedTokenCache.size >= VERIFIED_TOKEN_CACHE_MAX) {
    const oldestKey = verifiedTokenCache.keys().next().value;
    if (oldestKey) verifiedTokenCache.delete(oldestKey);
  }
  verifiedTokenCache.set(hashToken(token), { userId, expiresAt });
}

function getCachedAuthUser(clerkId: string): AuthUser | null {
  const entry = authUserCache.get(clerkId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    authUserCache.delete(clerkId);
    return null;
  }
  return entry.user;
}

function setCachedAuthUser(clerkId: string, user: AuthUser): void {
  if (authUserCache.size >= AUTH_USER_CACHE_MAX) {
    const oldestKey = authUserCache.keys().next().value;
    if (oldestKey) authUserCache.delete(oldestKey);
  }
  authUserCache.set(clerkId, { user, expiresAt: Date.now() + AUTH_USER_CACHE_TTL_MS });
}

export function clearAuthUserCache(): void {
  authUserCache.clear();
  verifiedTokenCache.clear();
  inFlightUserSyncs.clear();
}

async function resolveAuthUser(clerkId: string): Promise<AuthUser | null> {
  const cached = getCachedAuthUser(clerkId);
  if (cached) return cached;

  const existing = inFlightUserSyncs.get(clerkId);
  if (existing) return existing;

  const task = (async (): Promise<AuthUser | null> => {
    const userQuery = User.findOne({ clerkId }) as unknown as {
      select?: (fields: string) => { lean: () => Promise<any> };
    };
    const user =
      userQuery && typeof userQuery.select === 'function'
        ? await userQuery.select('_id clerkId email username role').lean()
        : await userQuery;

    if (!user) {
      const syncRes = await syncClerkUser(clerkId);
      if (!syncRes || !syncRes.id) {
        return null;
      }
      const authUser: AuthUser = {
        id: String(syncRes.id),
        clerkId,
        email: syncRes.email,
        username: syncRes.username,
        role: syncRes.role,
      };
      setCachedAuthUser(clerkId, authUser);
      return authUser;
    }

    const authUser: AuthUser = {
      id: user._id.toString(),
      clerkId: user.clerkId,
      email: user.email,
      username: user.username,
      role: user.role,
    };
    setCachedAuthUser(clerkId, authUser);
    return authUser;
  })().finally(() => {
    inFlightUserSyncs.delete(clerkId);
  });

  inFlightUserSyncs.set(clerkId, task);
  return task;
}

function detectClerkInstanceMismatch(token: string, secretKey: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payloadJson = Buffer.from(parts[1], 'base64url').toString('utf8');
    const payload = JSON.parse(payloadJson) as { iss?: unknown };
    if (typeof payload.iss !== 'string') return null;
    const issuerHost = new URL(payload.iss).hostname.toLowerCase();
    const tokenIsTest = issuerHost.endsWith('.clerk.accounts.dev') || issuerHost.endsWith('.accounts.dev');
    const secretIsTest = secretKey.startsWith('sk_test_');
    const secretIsLive = secretKey.startsWith('sk_live_');
    if (tokenIsTest && secretIsLive) {
      return `token issuer "${issuerHost}" is a Clerk test/development instance, but CLERK_SECRET_KEY uses "sk_live_"`;
    }
    if (!tokenIsTest && secretIsTest) {
      return `token issuer "${issuerHost}" does not look like a Clerk test/development instance, but CLERK_SECRET_KEY uses "sk_test_"`;
    }
  } catch {
    return null;
  }
  return null;
}

// Intercept the clerk requireAuth to also inject our Mongo user
export const authMiddleware = [
  async (req: Request, res: Response, next: NextFunction) => {
    const token = extractBearerToken(req.headers.authorization);
    try {
      if (!token) {
        return commonErrors.unauthorized(res);
      }

      if (!process.env.CLERK_SECRET_KEY) {
        logger.error('auth_config_missing', new Error('CLERK_SECRET_KEY is not configured'));
        return commonErrors.unauthorized(res);
      }

      let userId = getCachedTokenUserId(token);
      if (!userId) {
        const payload = await verifyToken(token, {
          secretKey: process.env.CLERK_SECRET_KEY,
        });
        userId = payload.sub ?? null;
        if (!userId) {
          return commonErrors.unauthorized(res);
        }
        setCachedTokenUserId(token, userId, typeof payload.exp === 'number' ? payload.exp : undefined);
      }

      const authUser = await resolveAuthUser(userId);
      if (!authUser) {
        return commonErrors.unauthorized(res);
      }
      (req as AuthenticatedRequest).user = authUser;
      next();
    } catch (err) {
      const mismatch =
        token && process.env.CLERK_SECRET_KEY
          ? detectClerkInstanceMismatch(token, process.env.CLERK_SECRET_KEY)
          : null;
      if (mismatch) {
        logger.warn('auth_clerk_instance_mismatch', {
          error: mismatch,
          hint: 'Ensure backend CLERK_SECRET_KEY and frontend VITE_CLERK_PUBLISHABLE_KEY belong to the same Clerk instance.',
        });
      } else {
        logger.warn('auth_verification_failed', { error: err instanceof Error ? err.message : String(err) });
      }
      return commonErrors.unauthorized(res);
    }
  }
];

export const optionalAuthMiddleware = [
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = extractBearerToken(req.headers.authorization);
      if (token && process.env.CLERK_SECRET_KEY) {
        try {
          const payload = await verifyToken(token, {
            secretKey: process.env.CLERK_SECRET_KEY,
          });
          const userId = payload.sub;
          
          if (userId) {
            let user = await User.findOne({ clerkId: userId });
            if (!user) {
               // We might not want to proactively sync on optional auth, but let's do it to be safe
               const syncRes = await syncClerkUser(userId);
               (req as AuthenticatedRequest).user = {
                 id: syncRes.id,
                 clerkId: userId,
                 email: syncRes.email,
                 username: syncRes.username,
                 role: syncRes.role,
               };
            } else {
              (req as AuthenticatedRequest).user = {
                id: user._id.toString(),
                clerkId: user.clerkId,
                email: user.email,
                username: user.username,
                role: user.role,
              };
            }
          }
        } catch (err) {
          // It's optional auth, ignore invalid token and proceed without user
          logger.debug('optional_auth_skipped', { error: err instanceof Error ? err.message : String(err) });
        }
      }
      next();
    } catch (err) {
      next(err);
    }
  }
];

export async function adminMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  if (!req.user) {
    commonErrors.unauthorized(res);
    return;
  }
  
  if (req.user.role !== 'admin') {
    commonErrors.forbidden(res);
    return;
  }
  next();
}

export async function opsAuditorMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  if (!req.user) {
    commonErrors.unauthorized(res);
    return;
  }
  
  const opsRoles = ['admin', 'moderator', 'trust_operator', 'readonly_auditor'];
  if (!opsRoles.includes(req.user.role)) {
    commonErrors.forbidden(res);
    return;
  }
  next();
}