#!/usr/bin/env node
// scripts/doctor.mjs - Safe local environment & configuration diagnostics for DevTrack.
// Never prints secret values.

import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = process.cwd();
const require = createRequire(import.meta.url);

let failures = 0;
let warnings = 0;

function pass(label, detail = '') {
  console.log(`[PASS] ${label}${detail ? ` - ${detail}` : ''}`);
}

function warn(label, detail = '') {
  warnings++;
  console.log(`[WARN] ${label}${detail ? ` - ${detail}` : ''}`);
}

function fail(label, detail = '') {
  failures++;
  console.log(`[FAIL] ${label}${detail ? ` - ${detail}` : ''}`);
}

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const map = new Map();
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    map.set(key, value);
  }
  return map;
}

function decodeClerkPublishableDomain(pk) {
  const m = /^pk_(test|live)_(.+)$/.exec(pk || '');
  if (!m) return { mode: pk ? 'unknown' : 'missing', domain: null, duplicated: false, malformed: Boolean(pk) };
  const payload = m[2];
  if (payload.includes('pk_test_') || payload.includes('pk_live_')) {
    return { mode: m[1], domain: null, duplicated: true, malformed: true };
  }
  try {
    const decoded = Buffer.from(payload, 'base64').toString('utf8');
    if (!decoded.endsWith('$')) {
      return { mode: m[1], domain: null, duplicated: false, malformed: true };
    }
    const domain = decoded.slice(0, -1);
    const validHost = /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain);
    return {
      mode: m[1],
      domain: validHost ? domain : null,
      duplicated: false,
      malformed: !validHost,
    };
  } catch {
    return { mode: m[1], domain: null, duplicated: false, malformed: true };
  }
}

function clerkSecretMode(sk) {
  if (!sk) return 'missing';
  if (sk.startsWith('sk_test_')) return 'test';
  if (sk.startsWith('sk_live_')) return 'live';
  return 'unknown';
}

function checkTcpPort(host, port, timeoutMs = 1500) {
  return new Promise((resolve) => {
    const socket = net.connect(port, host);
    let settled = false;
    const done = (ok, err = null) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({ ok, err });
    };
    socket.setTimeout(timeoutMs);
    socket.on('connect', () => done(true));
    socket.on('error', (e) => done(false, e.code || e.message));
    socket.on('timeout', () => done(false, 'TIMEOUT'));
  });
}

function checkPortFree(host, port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', (e) => resolve({ free: false, code: e.code }));
    server.listen({ host, port }, () => server.close(() => resolve({ free: true })));
  });
}

console.log('DevTrack Local Environment Doctor\n=================================');

// 1. Node version
const [major, minor] = process.versions.node.split('.').map(Number);
if ((major === 22 && minor >= 13) || major >= 24) {
  pass('Node.js version', `v${process.versions.node}`);
} else {
  fail('Node.js version', `v${process.versions.node} (expected ^22.13.0 || >=24.0.0)`);
}

// 2. Dependencies & workspace links
for (const rel of [
  'node_modules',
  'frontend/node_modules',
  'backend/node_modules',
  'frontend/node_modules/@devtrack/ats-core',
  'frontend/node_modules/@devtrack/contracts',
  'backend/node_modules/@devtrack/ats-core',
  'backend/node_modules/@devtrack/contracts',
]) {
  if (fs.existsSync(path.join(root, rel))) {
    pass('Dependency path', rel);
  } else {
    fail('Dependency path missing', `${rel} (run: npm run install-all)`);
  }
}

// 3. Environment files
const feEnvPath = path.join(root, 'frontend', '.env');
const beEnvPath = path.join(root, 'backend', '.env');
const feEnv = parseEnvFile(feEnvPath);
const beEnv = parseEnvFile(beEnvPath);

if (feEnv) pass('frontend/.env', 'present');
else fail('frontend/.env', 'missing (copy frontend/.env.example to frontend/.env)');

if (beEnv) pass('backend/.env', 'present');
else fail('backend/.env', 'missing (copy backend/.env.example to backend/.env)');

// 4. NODE_ENV & API base URL
const beNodeEnv = beEnv?.get('NODE_ENV') || 'development';
if (beNodeEnv === 'development') pass('Backend NODE_ENV', 'development');
else warn('Backend NODE_ENV', `"${beNodeEnv}" (local dev normally expects "development")`);

const feApiUrl = feEnv?.get('VITE_API_BASE_URL') || '';
if (!feApiUrl) {
  warn('Frontend VITE_API_BASE_URL', 'empty (Vite proxy defaults to /api via npm run dev)');
} else if (feApiUrl.includes('onrender.com') || feApiUrl.includes('dev-track.app')) {
  fail('Frontend VITE_API_BASE_URL', `points to production host (${feApiUrl}); use http://localhost:3001/api or /api locally`);
} else if (/\/api\/api(\/|$)/.test(feApiUrl)) {
  fail('Frontend VITE_API_BASE_URL', `contains duplicate /api/api segment (${feApiUrl})`);
} else {
  pass('Frontend VITE_API_BASE_URL', feApiUrl);
}

// 5. Clerk key consistency (NEVER prints secret values!)
const feClerk = decodeClerkPublishableDomain(feEnv?.get('VITE_CLERK_PUBLISHABLE_KEY') || '');
const bePk = decodeClerkPublishableDomain(beEnv?.get('CLERK_PUBLISHABLE_KEY') || '');
const beSkMode = clerkSecretMode(beEnv?.get('CLERK_SECRET_KEY') || '');

if (bePk.duplicated) {
  fail('Backend Clerk publishable key', 'CLERK_PUBLISHABLE_KEY in backend/.env appears duplicated (contains a second pk_test_/pk_live_ prefix). Replace with a single key value.');
} else if (bePk.malformed) {
  fail('Backend Clerk publishable key', 'CLERK_PUBLISHABLE_KEY in backend/.env is malformed or does not decode to a valid Clerk domain.');
}

if (feClerk.duplicated) {
  fail('Frontend Clerk key', 'VITE_CLERK_PUBLISHABLE_KEY in frontend/.env appears duplicated (contains a second pk_test_/pk_live_ prefix).');
} else if (feClerk.mode === 'missing') {
  fail('Frontend Clerk key', 'VITE_CLERK_PUBLISHABLE_KEY is missing in frontend/.env');
} else if (feClerk.mode === 'unknown' || feClerk.malformed) {
  fail('Frontend Clerk key', 'VITE_CLERK_PUBLISHABLE_KEY must be a valid pk_test_ or pk_live_ key');
} else {
  pass('Frontend Clerk key', `mode=${feClerk.mode}${feClerk.domain ? `, domain=${feClerk.domain}` : ''}`);
}

if (beSkMode === 'missing') {
  fail('Backend Clerk secret', 'CLERK_SECRET_KEY is missing in backend/.env');
} else if (beSkMode === 'unknown') {
  fail('Backend Clerk secret', 'CLERK_SECRET_KEY must start with sk_test_ or sk_live_');
} else {
  pass('Backend Clerk secret', `mode=${beSkMode}`);
}

if (feClerk.mode !== 'missing' && beSkMode !== 'missing' && feClerk.mode !== beSkMode) {
  fail(
    'Clerk instance parity',
    `MISMATCH: frontend uses "${feClerk.mode}" (${feClerk.domain || 'unknown domain'}) while backend CLERK_SECRET_KEY uses "${beSkMode}"${bePk.domain ? ` (${bePk.domain})` : bePk.duplicated ? ' (CLERK_PUBLISHABLE_KEY is duplicated)' : ''}. All authenticated API calls will fail with 401! Use matching test keys locally.`
  );
} else if (bePk.mode !== 'missing' && feClerk.domain && bePk.domain && feClerk.domain !== bePk.domain) {
  fail(
    'Clerk instance parity',
    `DOMAIN MISMATCH: frontend (${feClerk.domain}) != backend (${bePk.domain}).`
  );
} else if (feClerk.mode !== 'missing' && beSkMode !== 'missing') {
  pass('Clerk instance parity', `both use "${feClerk.mode}" instance`);
}

if (beNodeEnv === 'development' && beSkMode === 'live') {
  warn('Clerk key safety', 'backend/.env uses a LIVE Clerk key (sk_live_) while NODE_ENV=development. Prefer sk_test_/pk_test_ for local dev.');
}

// 6. Optional AI keys format check (no secrets printed)
const gemKey = beEnv?.get('GEMINI_API_KEY') || '';
if (gemKey && !gemKey.startsWith('AIza')) {
  warn('GEMINI_API_KEY format', `unexpected format (len=${gemKey.length}, does not start with AIza)`);
}
const nvKey = beEnv?.get('NVIDIA_API_KEY') || '';
const gqKey = beEnv?.get('GROQ_API_KEY') || '';
if (nvKey) pass('NVIDIA_API_KEY', `present (startsWith nvapi-=${nvKey.startsWith('nvapi-')})`);
if (gqKey) pass('GROQ_API_KEY', `present (startsWith gsk_=${gqKey.startsWith('gsk_')})`);
if (!nvKey && !gqKey && beEnv?.get('OLLAMA_ENABLED') !== 'true') {
  warn('AI chat providers', 'no NVIDIA_API_KEY, GROQ_API_KEY, or OLLAMA_ENABLED=true set (AI features use deterministic fallback)');
}

// 7. Ports (check TCP connect on both loopback families so 0.0.0.0 / :: listeners on Windows are detected)
async function isPortInUse(port) {
  const [v4, v6] = await Promise.all([checkTcpPort('127.0.0.1', port, 400), checkTcpPort('::1', port, 400)]);
  if (v4.ok || v6.ok) return true;
  const bind = await checkPortFree('127.0.0.1', port);
  return !bind.free;
}

const [feInUse, beInUse] = await Promise.all([isPortInUse(5173), isPortInUse(3001)]);
if (!feInUse) pass('Port 5173 (frontend)', 'available');
else warn('Port 5173 (frontend)', 'in use - frontend dev server is already running or port is occupied');
if (!beInUse) pass('Port 3001 (backend)', 'available');
else warn('Port 3001 (backend)', 'in use - backend server is already running or port is occupied');

// 8. MongoDB connectivity & replica set status
const mongoUri = beEnv?.get('MONGODB_URI') || '';
if (!mongoUri) {
  fail('MongoDB URI', 'MONGODB_URI is missing in backend/.env');
} else {
  const mongoDriverPath = path.join(root, 'backend', 'node_modules', 'mongodb');
  if (!fs.existsSync(mongoDriverPath)) {
    warn('MongoDB check', 'backend/node_modules/mongodb not installed yet');
  } else {
    const { MongoClient } = require(mongoDriverPath);
    const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 3000 });
    try {
      await client.connect();
      const hello = await client.db().admin().command({ hello: 1 });
      if (hello.setName) {
        pass('MongoDB connection', `reachable, replicaSet=${hello.setName}`);
      } else {
        warn('MongoDB topology', 'reachable as STANDALONE (no replica set). Transactions fall back to non-atomic mode; use Docker rs0 for full parity.');
      }
    } catch (err) {
      fail('MongoDB connection', err instanceof Error ? err.message.replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://***:***@') : String(err));
    } finally {
      await client.close().catch(() => {});
    }
  }
}

// 9. Redis / BullMQ (removed from architecture)
pass('Redis / BullMQ', 'removed - background jobs, locks, quotas, and rate limits use MongoDB');

console.log(`\nSummary: ${failures} failure(s), ${warnings} warning(s)`);
process.exitCode = failures > 0 ? 1 : 0;
