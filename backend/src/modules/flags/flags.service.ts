import { createHash } from 'node:crypto';
import { FeatureFlag, type FeatureFlagSettings, type IFeatureFlag } from '../../db/models/featureFlag.model.js';
import {
  AUDITED_FLAG_FIELDS,
  FeatureFlagAudit,
  type FeatureFlagChange,
} from '../../db/models/featureFlagAudit.model.js';
import { logger } from '../../shared/logger.js';

export function evaluateFlag(flag: IFeatureFlag, userId: string): boolean {
  if (!flag.enabled) return false;
  if (flag.allowedUserIds.includes(userId)) return true;
  const bucket = createHash('sha256').update(userId).update(':').update(flag.key).digest().readUInt32BE(0) % 100;
  return bucket < flag.rolloutPercent;
}

export async function isFlagEnabled(key: string, userId: string): Promise<boolean> {
  const flag = (await listFlags()).find(flag => flag.key === key);
  return flag ? evaluateFlag(flag, userId) : false;
}

export async function activeFlagKeys(userId: string): Promise<string[]> {
  const flags = await listFlags();
  return flags.filter(flag => evaluateFlag(flag, userId)).map(flag => flag.key);
}

export function listFlags() {
  return FeatureFlag.find().select('-_id -__v').sort({ key: 1 }).lean().exec();
}

export interface FlagActor {
  id: string;
  username: string;
}

/** Values a flag has before its first update, matching the model defaults. */
function newFlagDefaults(key: string): FeatureFlagSettings {
  return { name: key, description: '', enabled: false, rolloutPercent: 0, allowedUserIds: [] };
}

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Field-level differences between the stored flag and this update. */
export function diffFlagChanges(
  before: FeatureFlagSettings,
  changes: Partial<FeatureFlagSettings>,
): FeatureFlagChange[] {
  return AUDITED_FLAG_FIELDS
    .filter(field => changes[field] !== undefined && !sameValue(before[field], changes[field]))
    .map(field => ({ field, from: before[field], to: changes[field] }));
}

async function recordFlagAudit(key: string, version: number, created: boolean, changes: FeatureFlagChange[], actor: FlagActor) {
  if (changes.length === 0 && !created) return;
  try {
    await FeatureFlagAudit.create({ flagKey: key, version, created, changes, actorId: actor.id, actorUsername: actor.username });
  } catch (error) {
    // The flag change already took effect; losing its audit entry must be visible in logs.
    logger.error('[flags] Failed to record feature flag audit entry', { key, version, error });
  }
}

export async function updateFlag(key: string, changes: Partial<FeatureFlagSettings>, actor?: FlagActor) {
  // The pre-image is atomic with the write, so concurrent admins each get an exact "from".
  const before = await FeatureFlag.findOneAndUpdate({ key }, {
    $set: changes,
    $setOnInsert: changes.name === undefined ? { name: key } : {},
    $inc: { version: 1 },
  }, { returnDocument: 'before', upsert: true, runValidators: true }).select('-_id -__v').lean().exec();

  if (actor) {
    const previous = before ?? newFlagDefaults(key);
    await recordFlagAudit(key, (before?.version ?? 0) + 1, !before, diffFlagChanges(previous, changes), actor);
  }

  return FeatureFlag.findOne({ key }).select('-_id -__v').lean().exec();
}

export interface FlagAuditQuery {
  limit: number;
  key?: string;
}

/** Newest audit entries first, optionally for one flag. */
export function listFlagAudit({ limit, key }: FlagAuditQuery) {
  return FeatureFlagAudit.find(key ? { flagKey: key } : {})
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .select('-__v')
    .lean()
    .exec();
}
