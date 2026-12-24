// src/config/env.ts - Environment configuration
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseTrustProxy } from './trustProxy.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function getEnvVar(key: string, defaultValue?: string): string {
  const value = process.env[key];
  if (value === undefined) {
    if (defaultValue !== undefined) {
      return defaultValue;
    }
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function getEnvVarNumber(key: string, defaultValue: number): number {
  const value = process.env[key];
  if (value === undefined) {
    return defaultValue;
  }
  const num = Number(value);
  if (isNaN(num)) {
    throw new Error(`Environment variable ${key} must be a number`);
  }
  return num;
}

const isRender = process.env.RENDER === 'true';
const defaultEnv = isRender ? 'production' : 'development';
const NODE_ENV = getEnvVar('NODE_ENV', defaultEnv);

const IS_PROD = NODE_ENV === 'production';

function getCorsOrigin(): string {
  const defaultOrigin = IS_PROD ? 'https://dev-track.app' : 'http://localhost:5173';
  const origin = getEnvVar('CORS_ORIGIN', defaultOrigin);

  // In production, validate it's an HTTPS origin or a localhost / 127.0.0.1 simulation
  if (IS_PROD) {
    const isLocalhost = origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1');
    if (!origin.startsWith('https://') && !isLocalhost) {
      throw new Error(`CORS_ORIGIN must use HTTPS in production. Got: ${origin}`);
    }
  }
  return origin;
}

const DEFAULT_PRODUCTION_ORIGINS = [
  'https://dev-track.app',
  'https://*.dev-track.app',
  'https://devtrack.sh',
  'https://*.devtrack.sh',
  'https://app.devtrack.sh',
];

function expandLoopbackOrigins(origin: string): string[] {
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:') return [origin];
    if (parsed.hostname === 'localhost') {
      const alt = new URL(parsed.origin);
      alt.hostname = '127.0.0.1';
      return [parsed.origin, alt.origin];
    }
    if (parsed.hostname === '127.0.0.1') {
      const alt = new URL(parsed.origin);
      alt.hostname = 'localhost';
      return [parsed.origin, alt.origin];
    }
  } catch {
    // Keep original string if malformed
  }
  return [origin];
}

function getAllowedOrigins(): string[] {
  const corsOrigin = getCorsOrigin();
  const raw = process.env.ALLOWED_ORIGINS;
  if (raw !== undefined && raw.trim() !== '') {
    const list = raw.split(',').map((s) => s.trim()).filter(Boolean);
    if (IS_PROD) {
      for (const origin of list) {
        const star = origin.match(/^(https?):\/\/\*\.([^:/]+)(?::(\d+))?$/i);
        if (star) {
          if (star[1].toLowerCase() !== 'https') {
            throw new Error(`ALLOWED_ORIGINS wildcard must use HTTPS in production. Got: ${origin}`);
          }
        } else {
          const isLocalhost = origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1');
          if (!origin.startsWith('https://') && !isLocalhost) {
            throw new Error(`ALLOWED_ORIGINS must use HTTPS in production. Got: ${origin}`);
          }
        }
      }
      return Array.from(new Set([...list, corsOrigin]));
    }
    return Array.from(new Set([...list, ...expandLoopbackOrigins(corsOrigin)]));
  }
  return IS_PROD
    ? Array.from(new Set([corsOrigin, ...DEFAULT_PRODUCTION_ORIGINS]))
    : Array.from(new Set(expandLoopbackOrigins(corsOrigin)));
}

export interface ClerkConfigStatus {
  secretKeyMode: 'test' | 'live' | 'unknown' | 'missing';
  publishableKeyMode: 'test' | 'live' | 'unknown' | 'missing';
  publishableKeyDomain: string | null;
  publishableKeyMalformed: boolean;
  warnings: string[];
}

function inspectClerkPublishableKey(pk: string): {
  mode: 'test' | 'live' | 'unknown' | 'missing';
  domain: string | null;
  malformed: boolean;
  duplicated: boolean;
} {
  if (!pk) return { mode: 'missing', domain: null, malformed: false, duplicated: false };
  const match = /^pk_(test|live)_(.+)$/.exec(pk);
  if (!match) return { mode: 'unknown', domain: null, malformed: true, duplicated: false };
  const mode = match[1] as 'test' | 'live';
  const payload = match[2];
  const duplicated = payload.includes('pk_test_') || payload.includes('pk_live_');
  if (duplicated) return { mode, domain: null, malformed: true, duplicated: true };
  try {
    const decoded = Buffer.from(payload, 'base64').toString('utf8');
    if (!decoded.endsWith('$')) return { mode, domain: null, malformed: true, duplicated: false };
    const domain = decoded.slice(0, -1);
    const validHost = /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain);
    return { mode, domain: validHost ? domain : null, malformed: !validHost, duplicated: false };
  } catch {
    return { mode, domain: null, malformed: true, duplicated: false };
  }
}

/**
 * Inspects Clerk key prefixes and publishable key structure without ever exposing key material.
 */
export function checkClerkKeyConfiguration(): ClerkConfigStatus {
  const sk = process.env.CLERK_SECRET_KEY?.trim() || '';
  const pk = process.env.CLERK_PUBLISHABLE_KEY?.trim() || '';
  const secretKeyMode = !sk ? 'missing' : sk.startsWith('sk_test_') ? 'test' : sk.startsWith('sk_live_') ? 'live' : 'unknown';
  const pkInfo = inspectClerkPublishableKey(pk);
  const publishableKeyMode = pkInfo.mode;
  const warnings: string[] = [];

  if (secretKeyMode === 'missing') {
    warnings.push('CLERK_SECRET_KEY is not set; authenticated endpoints will return 401.');
  } else if (secretKeyMode === 'unknown') {
    warnings.push('CLERK_SECRET_KEY does not start with sk_test_ or sk_live_.');
  }
  if (pkInfo.duplicated) {
    warnings.push('CLERK_PUBLISHABLE_KEY appears duplicated (contains a second pk_test_/pk_live_ prefix). Replace it with a single key value.');
  } else if (publishableKeyMode === 'unknown' || pkInfo.malformed) {
    warnings.push('CLERK_PUBLISHABLE_KEY is malformed or does not decode to a valid Clerk domain.');
  }
  if ((secretKeyMode === 'test' || secretKeyMode === 'live') && (publishableKeyMode === 'test' || publishableKeyMode === 'live') && secretKeyMode !== publishableKeyMode) {
    warnings.push(`Clerk key mode mismatch in backend env: CLERK_SECRET_KEY is "${secretKeyMode}" while CLERK_PUBLISHABLE_KEY is "${publishableKeyMode}".`);
  }
  if (!IS_PROD && secretKeyMode === 'live') {
    warnings.push('Backend is running in non-production mode with a LIVE Clerk secret key (sk_live_). If the frontend uses a test key (pk_test_), all authenticated requests will fail with 401.');
  }
  if (IS_PROD && secretKeyMode === 'test') {
    warnings.push('Backend is running in production mode with a TEST Clerk secret key (sk_test_).');
  }

  return {
    secretKeyMode,
    publishableKeyMode,
    publishableKeyDomain: pkInfo.domain,
    publishableKeyMalformed: pkInfo.malformed,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// In production, critical secrets MUST be explicitly provided.
// Dev defaults are only used in development/test environments.
// ---------------------------------------------------------------------------
function requireInProd(key: string, devDefault: string): string {
  if (IS_PROD) {
    return getEnvVar(key); // no default → throws if missing
  }
  return getEnvVar(key, devDefault);
}

export const env = {
  // Server
  PORT: getEnvVarNumber('PORT', 3001),
  NODE_ENV,
  IS_PROD,
  IS_DEV: NODE_ENV === 'development',

  // Database — required in production
  MONGODB_URI: requireInProd('MONGODB_URI', 'mongodb://localhost:27017/devtrack'),



  // Slow query log: queries at or over the threshold are logged with their winning plan
  // (IXSCAN or COLLSCAN). On by default outside production; set to true to use it in staging.
  SLOW_QUERY_PROFILING: getEnvVar('SLOW_QUERY_PROFILING', IS_PROD ? 'false' : 'true') === 'true',
  SLOW_QUERY_THRESHOLD_MS: getEnvVarNumber('SLOW_QUERY_THRESHOLD_MS', 100),

  // Platform Tokens
  GITHUB_TOKEN: getEnvVar('GITHUB_TOKEN', ''),
  GITHUB_TOKENS: (process.env.GITHUB_TOKENS || process.env.GITHUB_TOKEN || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean),
  LEETCODE_TOKENS: (process.env.LEETCODE_TOKENS || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean),

  // CORS
  CORS_ORIGIN: getCorsOrigin(),
  ALLOWED_ORIGINS: getAllowedOrigins(),

  // Public origin of this API, used for absolute og:image links in shared portfolio previews.
  // Unset in production means previews keep the static image.
  PUBLIC_API_URL: getEnvVar('PUBLIC_API_URL', IS_PROD ? '' : `http://localhost:${getEnvVarNumber('PORT', 3001)}`),

  // Custom portfolio domains must be a CNAME for this edge hostname.
  CUSTOM_DOMAIN_CNAME_TARGET: getEnvVar('CUSTOM_DOMAIN_CNAME_TARGET', 'cname.devtrack.sh'),

  // Reverse proxy hops (Render / nginx = 1). Automatically uses 1 on Render if TRUST_PROXY is unset.
  TRUST_PROXY:
    process.env.TRUST_PROXY !== undefined && process.env.TRUST_PROXY.trim() !== ''
      ? parseTrustProxy(process.env.TRUST_PROXY)
      : process.env.RENDER === 'true'
        ? 1
        : undefined,

  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: getEnvVarNumber('RATE_LIMIT_WINDOW_MS', 900000), // 15 minutes
  RATE_LIMIT_MAX_REQUESTS: getEnvVarNumber('RATE_LIMIT_MAX_REQUESTS', 1000),

  // Auth-specific rate limiting (stricter for auth endpoints)
  AUTH_RATE_LIMIT_WINDOW_MS: getEnvVarNumber('AUTH_RATE_LIMIT_WINDOW_MS', 900000), // 15 min
  AUTH_RATE_LIMIT_MAX_REQUESTS: getEnvVarNumber('AUTH_RATE_LIMIT_MAX_REQUESTS', 5), // 5 attempts
  AUTH_RATE_LIMIT_MAX_REQUESTS_WINDOW_1H: getEnvVarNumber('AUTH_RATE_LIMIT_MAX_REQUESTS_WINDOW_1H', 20),

  // Platform Sync Scheduler
  SYNC_ENABLED: getEnvVar('SYNC_ENABLED', 'true') === 'true',
  SYNC_INTERVAL_MINUTES: getEnvVarNumber('SYNC_INTERVAL_MINUTES', NODE_ENV === 'development' ? 5 : 15),
  CODEFORCES_SYNC_INTERVAL_HOURS: getEnvVarNumber('CODEFORCES_SYNC_INTERVAL_HOURS', 24),
  SYNC_MAX_RETRIES: getEnvVarNumber('SYNC_MAX_RETRIES', 3),
  SYNC_COOLDOWN_MS: getEnvVarNumber('SYNC_COOLDOWN_MS', NODE_ENV === 'development' ? 15_000 : 5 * 60 * 1000),

  // Redis — required in production (BullMQ backend)
  REDIS_HOST: getEnvVar('REDIS_HOST', 'localhost'),
  REDIS_PORT: getEnvVarNumber('REDIS_PORT', 6379),
  REDIS_PASSWORD: getEnvVar('REDIS_PASSWORD', ''),
  REDIS_URL: getEnvVar('REDIS_URL', ''),

  // Redis Sentinel for high availability
  REDIS_SENTINEL_HOSTS: getEnvVar('REDIS_SENTINEL_HOSTS', ''), // Comma-separated host:port pairs
  REDIS_SENTINEL_MASTER_NAME: getEnvVar('REDIS_SENTINEL_MASTER_NAME', 'mymaster'),
  REDIS_SENTINEL_PASSWORD: getEnvVar('REDIS_SENTINEL_PASSWORD', ''),

  // Beta Controls
  CLOSED_BETA: getEnvVar('CLOSED_BETA', 'false') === 'true',

  // AI/ML API Keys - REQUIRED for production intelligence
  // In development, warn but allow startup with degraded mode

  // WebRTC TURN shared HMAC secret (required in production for multi-replica credential validation)
  TURN_SECRET: getEnvVar('TURN_SECRET', ''),

  // Semantic Cache Configuration
  SEMANTIC_CACHE_ENABLED: getEnvVar('SEMANTIC_CACHE_ENABLED', 'true') === 'true',
  SEMANTIC_CACHE_SIMILARITY_THRESHOLD: Number(process.env.SEMANTIC_CACHE_SIMILARITY_THRESHOLD ?? 0.95),
  SEMANTIC_CACHE_TTL_SECONDS: getEnvVarNumber('SEMANTIC_CACHE_TTL_SECONDS', 7 * 24 * 60 * 60), // 7 days default

  // Optional approved TLE Prime affiliate URL for CP-31 sheet attribution card
  TLE_PRIME_AFFILIATE_URL: getEnvVar('TLE_PRIME_AFFILIATE_URL', ''),
};

export default env;
