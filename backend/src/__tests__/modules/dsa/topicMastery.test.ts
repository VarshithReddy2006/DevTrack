import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import express from 'express';
import { Types } from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DsaProblem, UserTopicMastery } from '../../../db/models/index.js';
import { errorHandler } from '../../../middleware/error.js';
import dsaRoutes from '../../../modules/dsa/dsa.routes.js';
import { getMasteryByTopic, getRecommendations, recordAttempt } from '../../../modules/dsa/recommendation/topicMastery.service.js';
import { traceMastery } from '../../../modules/dsa/recommendation/bktEngine.service.js';

vi.mock('../../../middleware/index.js', async () => {
  const { validateBody } = await import('../../../middleware/validation.js');
  const { asyncHandler } = await import('../../../middleware/error.js');
  const { commonErrors } = await import('../../../shared/response.js');
  return {
    validateBody,
    asyncHandler,
    authMiddleware: [(req: express.Request, res: express.Response, next: express.NextFunction) => {
      if (req.get('authorization') !== 'Bearer test-owner') {
        commonErrors.unauthorized(res);
        return;
      }
      Object.assign(req, { user: { id: '000000000000000000000001' } });
      next();
    }],
  };
});

describe('topic mastery persistence and recommendations', () => {
  const ownerId = new Types.ObjectId('000000000000000000000001');
  const otherId = new Types.ObjectId('000000000000000000000002');
  let server: Server | undefined;
  let baseUrl: string;

  beforeAll(async () => {
    await Promise.all([DsaProblem.init(), UserTopicMastery.init()]);
    const app = express();
    app.use(express.json());
    app.use('/api/v1/dsa', dsaRoutes);
    app.use(errorHandler);
    await new Promise<void>((resolve, reject) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
      server.once('error', reject);
    });
    baseUrl = `http://127.0.0.1:${(server!.address() as AddressInfo).port}/api/v1/dsa`;
  });

  afterAll(async () => {
    const s = server;
    if (!s) return;
    await new Promise<void>((resolve, reject) => s.close((e) => (e ? reject(e) : resolve())));
  });

  beforeEach(async () => {
    await Promise.all([DsaProblem.deleteMany({}), UserTopicMastery.deleteMany({})]);
  });

  const mk = (userId: Types.ObjectId, externalId: string, category: string, difficulty: string, status = 'unsolved') => ({
    userId, externalId, title: externalId, platform: 'leetcode', difficulty, category, status,
    url: `https://leetcode.com/problems/${externalId}/`,
  });

  const get = (path: string, auth = true) =>
    fetch(`${baseUrl}${path}`, { headers: auth ? { Authorization: 'Bearer test-owner' } : {} }).then(async (r) => ({ status: r.status, body: await r.json() }));
  const patch = (id: string, body: unknown) =>
    fetch(`${baseUrl}/problems/${id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-owner' }, body: JSON.stringify(body),
    }).then((r) => r.status);

  it('creates mastery from the prior on first attempt and follows the engine afterwards', async () => {
    await recordAttempt(ownerId.toString(), 'Trees', true);
    await recordAttempt(ownerId.toString(), 'trees', false);
    const doc = await UserTopicMastery.findOne({ userId: ownerId, topic: 'trees' }).lean();
    expect(doc?.attempts).toBe(2);
    expect(doc?.correctCount).toBe(1);
    expect(doc?.pKnown).toBeCloseTo(traceMastery([true, false])[1], 10);
  });

  it('keeps one document per user and topic under concurrent attempts', async () => {
    await Promise.all(Array.from({ length: 8 }, () => recordAttempt(ownerId.toString(), 'dp', true)));
    const docs = await UserTopicMastery.find({ userId: ownerId, topic: 'dp' }).lean();
    expect(docs).toHaveLength(1);
    expect(docs[0].attempts).toBe(8);
    expect(docs[0].pKnown).toBeCloseTo(traceMastery(Array(8).fill(true))[7], 10);
  });

  it('ignores reserved platform topics', async () => {
    expect(await recordAttempt(ownerId.toString(), '   ', true)).toBeNull();
    expect(await UserTopicMastery.countDocuments()).toBe(0);
  });

  it('updates mastery when a problem is marked solved, once per transition', async () => {
    const [p] = await DsaProblem.create([mk(ownerId, 'two-sum', 'arrays', 'easy')]);
    expect(await patch(p._id.toString(), { status: 'solved' })).toBe(200);
    expect(await patch(p._id.toString(), { status: 'solved', notes: 'again' })).toBe(200);
    const doc = await UserTopicMastery.findOne({ userId: ownerId, topic: 'arrays' }).lean();
    expect(doc?.attempts).toBe(1);
    expect(doc?.pKnown).toBeCloseTo(traceMastery([true])[0], 10);
    expect(await patch(p._id.toString(), { status: 'attempted' })).toBe(200);
    const after = await UserTopicMastery.findOne({ userId: ownerId, topic: 'arrays' }).lean();
    expect(after?.attempts).toBe(2);
    expect(after!.pKnown).toBeLessThan(doc!.pKnown);
  });

  it('requires authentication', async () => {
    expect((await get('/recommendations', false)).status).toBe(401);
  });

  it('cold start returns 3 unsolved problems of the caller only', async () => {
    await DsaProblem.create([
      mk(ownerId, 'a', 'arrays', 'easy'), mk(ownerId, 'b', 'arrays', 'medium'), mk(ownerId, 'c', 'graphs', 'hard'),
      mk(ownerId, 'd', 'dp', 'medium'), mk(ownerId, 'done', 'dp', 'easy', 'solved'), mk(otherId, 'x', 'dp', 'easy'),
    ]);
    const res = await get('/recommendations');
    expect(res.status).toBe(200);
    const recs = res.body.data.recommendations as Array<{ id: string; solveProbability: number }>;
    expect(recs).toHaveLength(3);
    const ids = await DsaProblem.find({ userId: ownerId, status: { $ne: 'solved' } }).distinct('_id');
    const allowed = new Set(ids.map(String));
    expect(recs.every((r) => allowed.has(r.id))).toBe(true);
    expect(recs.every((r) => r.solveProbability > 0 && r.solveProbability < 1)).toBe(true);
  });

  it('prefers harder problems in a topic the user has mastered', async () => {
    await DsaProblem.create([mk(ownerId, 'easy1', 'arrays', 'easy'), mk(ownerId, 'hard1', 'arrays', 'hard')]);
    await UserTopicMastery.create({ userId: ownerId, topic: 'arrays', pKnown: 0.97, attempts: 10, correctCount: 10 });
    const strong = (await get('/recommendations')).body.data.recommendations;
    await UserTopicMastery.updateOne({ userId: ownerId, topic: 'arrays' }, { $set: { pKnown: 0.05 } });
    const weak = (await get('/recommendations')).body.data.recommendations;
    expect(strong[0].difficulty).toBeGreaterThan(weak[0].difficulty);
  });

  it('returns an empty list when there is nothing to practice', async () => {
    const res = await get('/recommendations');
    expect(res.body.data.recommendations).toEqual([]);
  });

  it('rejects malformed userId with 400 validation error across topicMastery helpers (#955)', async () => {
    await expect(recordAttempt('bad-id', 'arrays', true)).rejects.toMatchObject({ statusCode: 400 });
    await expect(getMasteryByTopic('bad-id')).rejects.toMatchObject({ statusCode: 400 });
    await expect(getRecommendations('bad-id')).rejects.toMatchObject({ statusCode: 400 });
  });

  it('sanitizes non-finite/negative recommendation limits and guards corrupt pKnown (#955)', async () => {
    await DsaProblem.create([
      mk(ownerId, 'p1', 'arrays', 'easy'),
      mk(ownerId, 'p2', 'arrays', 'medium'),
      mk(ownerId, 'p3', 'arrays', 'hard'),
      mk(ownerId, 'p4', 'dp', 'medium'),
    ]);
    await UserTopicMastery.collection.insertOne({
      userId: ownerId,
      topic: 'arrays',
      pKnown: Number.NaN,
      attempts: 1,
      correctCount: 0,
      lastAttemptAt: new Date(),
    });

    const recovered = await recordAttempt(ownerId.toString(), 'arrays', true);
    expect(Number.isFinite(recovered)).toBe(true);
    expect(recovered).toBeCloseTo(traceMastery([true])[0], 10);

    expect(await getRecommendations(ownerId.toString(), Number.NaN)).toHaveLength(3);
    expect(await getRecommendations(ownerId.toString(), -5)).toHaveLength(0);
  });
});
