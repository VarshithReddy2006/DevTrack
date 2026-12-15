import mongoose, { Types } from 'mongoose';
import type { Response } from 'express';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PublicProfile } from '../../../db/models/publicProfile.model.js';
import { ProfileAuditLog } from '../../../db/models/profileAuditLog.model.js';
import { User } from '../../../db/models/user.model.js';
import { UsernameReservation } from '../../../db/models/usernameReservation.model.js';
import type { AuthenticatedRequest } from '../../../middleware/auth.js';
import { getPublication, publishProfile as publishController, unpublishProfile as unpublishController } from '../../../modules/profile/publication.controller.js';
import { PublicationService } from '../../../modules/profile/publication.service.js';
import { portfolioRedis, resetPortfolioRedis } from '../../fixtures/portfolioRedis.js';

vi.mock('../../../shared/redis/client.js', async importOriginal => ({
  ...await importOriginal<typeof import('../../../shared/redis/client.js')>(),
  getRedisClient: () => portfolioRedis, isRedisConfigured: () => false,
}));
vi.mock('../../../shared/cache/cacheManager.js', () => ({ cacheManager: { invalidateDashboard: vi.fn(async () => {}) } }));
vi.mock('../../../modules/readiness/services/VerifiedProjectIngestionService.js', () => ({
  VerifiedProjectIngestionService: { ingestAfterChange: vi.fn(async () => {}), queueRefresh: vi.fn(async () => {}) },
}));

const sections = { streak: true, dsa: true, github: true, projects: true, activity: true };
const input = (slug: string) => ({ slug, sections, consentVersion: '2026-11' });
let counter = 0;

async function makeUser(username: string) {
  return User.create({ clerkId: `standalone-${counter++}`, username, email: `${username}@example.test`, displayName: username });
}

/** What a standalone mongod does: `withTransaction` rejects before the callback writes anything. */
function standaloneServer(error: Error = Object.assign(new Error('Transaction numbers are only allowed on a replica set member or mongos'), { codeName: 'IllegalOperation', code: 20 })) {
  const real = mongoose.startSession.bind(mongoose);
  return vi.spyOn(mongoose, 'startSession').mockImplementation((async (...args: Parameters<typeof mongoose.startSession>) => {
    const session = await real(...args);
    vi.spyOn(session, 'withTransaction').mockRejectedValue(error);
    return session;
  }) as typeof mongoose.startSession);
}

function fakeRes() {
  const res = { statusCode: 200, body: undefined as unknown, status(code: number) { this.statusCode = code; return this; }, json(body: unknown) { this.body = body; return this; } };
  return res;
}
const asReq = (id: unknown, body: unknown = {}) => ({ user: { id }, body }) as unknown as AuthenticatedRequest;

beforeAll(async () => {
  await Promise.all([PublicProfile.init(), UsernameReservation.init()]);
});
afterEach(() => { vi.restoreAllMocks(); resetPortfolioRedis(); });

describe('PublicationService on a standalone MongoDB', () => {
  it('publishes without a transaction when the server rejects transactions', async () => {
    const user = await makeUser('standalone-pub');
    const start = standaloneServer();

    const status = await PublicationService.publishProfile(user._id, input('standalone-handle'));

    expect(start).toHaveBeenCalled();
    expect(status).toMatchObject({ published: true, slug: 'standalone-handle', publicationVersion: 1 });
    expect(await PublicProfile.findOne({ userId: user._id }).lean()).toMatchObject({ published: true, slug: 'standalone-handle', visibility: 'public' });
    expect(await UsernameReservation.findOne({ slug: 'standalone-handle' }).lean()).toMatchObject({ status: 'active' });
    expect(await ProfileAuditLog.countDocuments({ eventType: 'visibility_changed' })).toBe(1);
  });

  it.each([
    ['CommandNotSupportedOnStandalone code name', Object.assign(new Error('nope'), { codeName: 'CommandNotSupportedOnStandalone' })],
    ['unsupported deployment message', new Error('This MongoDB deployment does not support transactions')],
  ])('treats the %s as standalone', async (_label, error) => {
    const user = await makeUser(`standalone-kind-${counter}`);
    standaloneServer(error);
    const status = await PublicationService.publishProfile(user._id, input(`kind-handle-${counter}`));
    expect(status.published).toBe(true);
  });

  it('unpublishes without a transaction and records the audit entry', async () => {
    const user = await makeUser('standalone-unpub');
    await PublicationService.publishProfile(user._id, input('standalone-unpub'));
    const before = await ProfileAuditLog.countDocuments({ eventType: 'visibility_changed' });
    standaloneServer();

    const status = await PublicationService.unpublishProfile(user._id);

    expect(status).toMatchObject({ published: false, slug: null, publicationVersion: 2 });
    expect(await ProfileAuditLog.countDocuments({ eventType: 'visibility_changed' })).toBe(before + 1);
  });

  it('keeps the current handle when the new one is taken (no rollback on standalone)', async () => {
    const owner = await makeUser('standalone-owner');
    const other = await makeUser('standalone-other');
    await PublicationService.publishProfile(owner._id, input('owners-handle'));
    await PublicationService.publishProfile(other._id, input('mine-first'));
    standaloneServer();

    await expect(PublicationService.publishProfile(other._id, input('owners-handle'))).rejects.toMatchObject({ code: 'SLUG_TAKEN' });

    expect(await UsernameReservation.findOne({ slug: 'mine-first' }).lean()).toMatchObject({ status: 'active', userId: other._id });
    expect(await PublicProfile.findOne({ userId: other._id }).lean()).toMatchObject({ slug: 'mine-first', published: true });
    expect(await UsernameReservation.findOne({ slug: 'owners-handle' }).lean()).toMatchObject({ userId: owner._id });
  });

  it('releases the previous handle when the user moves to a new one', async () => {
    const user = await makeUser('standalone-move');
    await PublicationService.publishProfile(user._id, input('first-handle'));
    standaloneServer();
    await PublicationService.publishProfile(user._id, input('second-handle'));
    expect(await UsernameReservation.findOne({ slug: 'first-handle' }).lean()).toMatchObject({ status: 'released' });
    expect(await UsernameReservation.findOne({ slug: 'second-handle' }).lean()).toMatchObject({ status: 'active' });
  });

  it('does not swallow unrelated transaction failures', async () => {
    const user = await makeUser('standalone-fail');
    standaloneServer(new Error('connection reset by peer'));
    await expect(PublicationService.publishProfile(user._id, input('fail-handle'))).rejects.toThrow('connection reset by peer');
    expect(await PublicProfile.findOne({ userId: user._id, published: true }).lean()).toBeNull();
  });

  it('still publishes atomically on a replica set (no fallback taken)', async () => {
    const user = await makeUser('replica-pub');
    const warn = vi.spyOn((await import('../../../shared/logger.js')).logger, 'warn');
    const status = await PublicationService.publishProfile(user._id, input('replica-handle'));
    expect(status.published).toBe(true);
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('Transactions unavailable'), expect.anything());
  });
});

describe('publication controller user id validation', () => {
  it.each([undefined, '', 'not-an-object-id', '123', 42, { toString: () => 'x' }])('answers 400 for %j without touching the service', async (id) => {
    const publish = vi.spyOn(PublicationService, 'publishProfile');
    const unpublish = vi.spyOn(PublicationService, 'unpublishProfile');
    const status = vi.spyOn(PublicationService, 'getStatus');
    for (const handler of [getPublication, publishController, unpublishController]) {
      const res = fakeRes();
      await handler(asReq(id, input('some-handle')), res as unknown as Response);
      expect(res.statusCode).toBe(400);
      expect(res.body).toMatchObject({ success: false });
    }
    expect(publish).not.toHaveBeenCalled();
    expect(unpublish).not.toHaveBeenCalled();
    expect(status).not.toHaveBeenCalled();
  });

  it('passes a valid ObjectId through as an ObjectId', async () => {
    const id = new Types.ObjectId();
    const publish = vi.spyOn(PublicationService, 'publishProfile').mockResolvedValue({ published: true } as never);
    const res = fakeRes();
    await publishController(asReq(String(id), input('ok-handle')), res as unknown as Response);
    expect(res.statusCode).toBe(200);
    expect(publish.mock.calls[0][0]).toBeInstanceOf(Types.ObjectId);
    expect(String(publish.mock.calls[0][0])).toBe(String(id));
  });
});
