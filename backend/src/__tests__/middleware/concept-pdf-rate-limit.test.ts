import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const redis = vi.hoisted(() => ({ counts: new Map<string, number>() }));
vi.mock('../../shared/redis/client.js', () => ({
  isRedisConfigured: () => true,
  getRedisClient: () => ({
    get: async (key: string) => (redis.counts.has(key) ? String(redis.counts.get(key)) : null),
    ttl: async () => 60,
    incr: async (key: string) => {
      const count = (redis.counts.get(key) ?? 0) + 1;
      redis.counts.set(key, count);
      return count;
    },
    pexpire: async () => 1,
    set: async () => 'OK',
  }),
}));
vi.mock('../../shared/logger.js', () => ({ logger: { info() {}, warn() {}, error() {}, debug() {} } }));

import { rateLimiters } from '../../middleware/rateLimitAdvanced.js';

describe('concept PDF rate limiter', () => {
  let server: Server | undefined;
  let origin: string;

  beforeEach(() => redis.counts.clear());
  afterAll(async () => {
    await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  });

  it('allows five downloads per user in a minute, then returns 429', async () => {
    const app = express();
    app.use((req, _res, next) => {
      Object.assign(req, { user: { id: 'concept-pdf-rate-test' } });
      next();
    });
    app.get('/pdf', rateLimiters.conceptPdf, (_req, res) => res.sendStatus(200));
    server = await new Promise<Server>((resolve) => {
      const running = app.listen(0, '127.0.0.1', () => resolve(running));
    });
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await fetch(`${origin}/pdf`);
      expect(response.status).toBe(200);
    }
    const blocked = await fetch(`${origin}/pdf`);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toBe('60');
  });
});
