import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { ProfileAuditLog } from '../../db/models/profileAuditLog.model.js';
import { User } from '../../db/models/user.model.js';
import { auditRowsFor } from '../audit/auditLedger.service.js';
import {
  ANTI_GAMING_AUDIT_CONCURRENCY,
  ANTI_GAMING_AUDIT_LOCK_KEY,
  AntiGamingWorker,
} from './antiGaming.worker.js';
import { PublicProfileService } from './publicProfile.service.js';
import {
  withDistributedLock,
  type DistributedLockHandle,
} from '../../shared/redis/distributedLock.js';

vi.mock('../../shared/redis/distributedLock.js', () => ({
  withDistributedLock: vi.fn(),
}));

const lock = vi.mocked(withDistributedLock);

async function makeUser() {
  const _id = new Types.ObjectId();
  return User.create({
    _id,
    displayName: 'Audit user',
    clerkId: String(_id),
    username: 'u' + _id,
    email: _id + '@example.test',
  });
}

beforeEach(() => {
  lock.mockImplementation(async (_name, task) => {
    const result = await task({ isHeld: true } as DistributedLockHandle);
    return { executed: true, result };
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it('skips the sweep when another replica holds the audit lock', async () => {
  vi.stubEnv('REDIS_URL', 'redis://127.0.0.1:6379');
  const user = await makeUser();
  lock.mockResolvedValue({ executed: false, reason: 'lock_held' });

  await AntiGamingWorker.startAuditJob(new Date());

  expect(lock).toHaveBeenCalledWith(
    'anti-gaming-audit',
    expect.any(Function),
    expect.objectContaining({
      lockKey: ANTI_GAMING_AUDIT_LOCK_KEY,
      autoRenew: true,
      ttlMs: expect.any(Number),
      renewIntervalMs: expect.any(Number),
    }),
  );
  expect(await ProfileAuditLog.countDocuments({ ...await auditRowsFor(user._id) })).toBe(0);
});

it('processes each batch with bounded concurrency', async () => {
  const users = await Promise.all(Array.from({ length: 12 }, () => makeUser()));
  let inFlight = 0;
  let maxInFlight = 0;
  const compute = vi.spyOn(PublicProfileService, 'computeProfile').mockImplementation(async () => {
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    try {
      await new Promise(resolve => setTimeout(resolve, 20));
      return { trustScore: 1000, suspicionScore: 0, flags: [] };
    } finally {
      inFlight--;
    }
  });

  await AntiGamingWorker.startAuditJob(new Date());

  expect(compute).toHaveBeenCalledTimes(users.length);
  expect(maxInFlight).toBeGreaterThan(1);
  expect(maxInFlight).toBeLessThanOrEqual(ANTI_GAMING_AUDIT_CONCURRENCY);
});

it('isolates a failed user audit while the rest of the batch completes', async () => {
  const [first, failing, last] = await Promise.all([makeUser(), makeUser(), makeUser()]);
  const compute = vi.spyOn(PublicProfileService, 'computeProfile').mockImplementation(async userId => {
    if (String(userId) === String(failing._id)) throw new Error('compute failed');
    return { trustScore: 1000, suspicionScore: 0, flags: [] };
  });

  await expect(AntiGamingWorker.startAuditJob(new Date())).rejects.toThrow('1 profiles');

  expect(compute).toHaveBeenCalledTimes(3);
  for (const user of [first, last]) {
    expect(await ProfileAuditLog.countDocuments({
      ...await auditRowsFor(user._id),
      eventType: 'anti_gaming_check',
    })).toBe(1);
  }
  expect(await ProfileAuditLog.countDocuments({
    ...await auditRowsFor(failing._id),
    eventType: 'anti_gaming_check',
  })).toBe(0);
});