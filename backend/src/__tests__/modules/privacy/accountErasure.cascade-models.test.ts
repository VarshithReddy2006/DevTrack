import { beforeEach, describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { User, VerifiedClaimProof, VerifiedProject, FeedbackReportModel } from '../../../db/models/index.js';
import { UserConceptProgress } from '../../../db/models/userConceptProgress.model.js';
import { PushSubscriptionRecord } from '../../../db/models/pushSubscription.model.js';
import { ReadinessCore } from '../../../db/models/readinessCore.model.js';
import { ReadinessDsa } from '../../../db/models/readinessDsa.model.js';
import { ReadinessSkills } from '../../../db/models/readinessSkills.model.js';
import { ReadinessProjects } from '../../../db/models/readinessProjects.model.js';
import { ReadinessRoadmap } from '../../../db/models/readinessRoadmap.model.js';
import { ReadinessBenchmarks } from '../../../db/models/readinessBenchmarks.model.js';
import { ReadinessInput } from '../../../db/models/readinessInput.model.js';
import { ReadinessSnapshot } from '../../../db/models/readinessSnapshot.model.js';
import { ReadinessSnapshotRecord } from '../../../db/models/readinessSnapshotRecord.model.js';
import { executeAccountErasure } from '../../../modules/privacy/accountErasure.worker.js';

type Owner = 'string' | 'objectId';

// Raw inserts: these tests are about ownership and deletion, not model validation.
const COLLECTIONS: Array<{ name: string; model: { collection: any; countDocuments: (f: any) => Promise<number> }; owner: Owner }> = [
  { name: 'UserConceptProgress', model: UserConceptProgress, owner: 'string' },
  { name: 'VerifiedClaimProof', model: VerifiedClaimProof, owner: 'string' },
  { name: 'VerifiedProject', model: VerifiedProject, owner: 'objectId' },
  { name: 'PushSubscription', model: PushSubscriptionRecord, owner: 'string' },
  { name: 'FeedbackReport', model: FeedbackReportModel, owner: 'string' },
  { name: 'ReadinessCore', model: ReadinessCore, owner: 'string' },
  { name: 'ReadinessDsa', model: ReadinessDsa, owner: 'string' },
  { name: 'ReadinessSkills', model: ReadinessSkills, owner: 'string' },
  { name: 'ReadinessProjects', model: ReadinessProjects, owner: 'string' },
  { name: 'ReadinessRoadmap', model: ReadinessRoadmap, owner: 'string' },
  { name: 'ReadinessBenchmarks', model: ReadinessBenchmarks, owner: 'string' },
  { name: 'ReadinessInput', model: ReadinessInput, owner: 'objectId' },
  { name: 'ReadinessSnapshot', model: ReadinessSnapshot, owner: 'objectId' },
];

let seq = 0;
function ownerValue(owner: Owner, userId: string) {
  return owner === 'objectId' ? new Types.ObjectId(userId) : userId;
}

async function seedUser(userId: string) {
  seq += 1;
  for (const { model, owner } of COLLECTIONS) {
    const doc: Record<string, unknown> = {
      userId: ownerValue(owner, userId),
      // Unique-indexed fields must differ per document.
      reportId: `report-${seq}-${userId}`,
      proofId: `proof-${seq}-${userId}`,
      endpoint: `https://push.example.test/${seq}/${userId}`,
      sessionNonce: `nonce-${seq}-${userId}`,
      claimType: 'dsa',
      githubRepoId: seq,
    };
    if (model === ReadinessSnapshot) doc._id = `v1:${userId}:2026-12-07`;
    if (model === ReadinessSnapshot) { doc.weekStart = new Date('2026-12-07'); doc.scoringVersion = 'v1'; }
    await model.collection.insertOne(doc).catch((e: Error) => { throw new Error(`seed ${model.collection.collectionName}: ${e.message}`); });
  }
  await UserConceptProgress.collection.insertOne({ userId, domain: 'cs-concepts', conceptId: 'second', completed: true });
  await ReadinessSnapshotRecord.collection.insertOne({
    metadata: { snapshotId: `snap-${seq}-${userId}`, userId, modelType: 'readiness', createdAt: new Date() },
    data: {},
  });
}

async function remaining(userId: string) {
  const counts: Record<string, number> = {};
  for (const { name, model, owner } of COLLECTIONS) {
    counts[name] = await model.countDocuments({ userId: ownerValue(owner, userId) });
  }
  counts.ReadinessSnapshotRecord = await ReadinessSnapshotRecord.countDocuments({ 'metadata.userId': userId });
  return counts;
}

describe('executeAccountErasure cascades the newer user-scoped collections', () => {
  let userId: string;
  let otherId: string;

  beforeEach(async () => {
    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
    const make = (suffix: string) =>
      User.create({ clerkId: `clerk_${suffix}_${stamp}`, email: `${suffix}_${stamp}@example.com`, username: `${suffix}_${stamp}`, displayName: suffix, role: 'user' });
    userId = String((await make('erased'))._id);
    otherId = String((await make('kept'))._id);
    await seedUser(userId);
    await seedUser(otherId);
  });

  it('deletes concept progress, proofs, verified projects, push subscriptions, feedback and readiness data for the user', async () => {
    const before = await remaining(userId);
    for (const [name, count] of Object.entries(before)) expect(count, name).toBeGreaterThanOrEqual(1);

    const result = await executeAccountErasure(userId, { deleteClerkAccount: false, clearRedisCache: false, anonymizeAuditLogs: false });

    const after = await remaining(userId);
    for (const [name, count] of Object.entries(after)) expect(count, name).toBe(0);
    expect(await UserConceptProgress.countDocuments({ userId })).toBe(0);
    expect(result.deletedCounts.UserConceptProgress).toBe(2);
    for (const name of [...COLLECTIONS.map((c) => c.name), 'ReadinessSnapshotRecord']) {
      expect(result.deletedCounts[name], name).toBeGreaterThanOrEqual(1);
    }
  });

  it('leaves every document of other users untouched', async () => {
    const otherBefore = await remaining(otherId);

    await executeAccountErasure(userId, { deleteClerkAccount: false, clearRedisCache: false, anonymizeAuditLogs: false });

    expect(await remaining(otherId)).toEqual(otherBefore);
    expect(await UserConceptProgress.countDocuments({ userId: otherId })).toBe(2);
  });

  it('is safe to run twice', async () => {
    const opts = { deleteClerkAccount: false, clearRedisCache: false, anonymizeAuditLogs: false };
    await executeAccountErasure(userId, opts);
    const second = await executeAccountErasure(userId, opts);

    expect(second.deletedCounts.UserConceptProgress).toBe(0);
    expect(second.deletedCounts.ReadinessSnapshotRecord).toBe(0);
    expect(Object.values(await remaining(userId)).every((n) => n === 0)).toBe(true);
  });
});
