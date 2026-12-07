import { createHash } from 'node:crypto';
import { Types } from 'mongoose';
import { ProfileAuditLog } from '../../db/models/profileAuditLog.model.js';
import { PublicProfile } from '../../db/models/publicProfile.model.js';
import { User } from '../../db/models/user.model.js';
import { subtractDays } from '../../shared/date.js';
import { createDomainEvent, type ProfileFlaggedPayload } from '../../shared/events/eventContract.js';
import { runConsumersForEvent } from '../../shared/events/runConsumer.js';
import { logger } from '../../shared/logger.js';
import { isRedisConfigured } from '../../shared/redis/client.js';
import { withDistributedLock } from '../../shared/redis/distributedLock.js';
import { appendChainedAuditEvent, auditRowsFor, decryptChainedAuditEvent } from '../audit/auditLedger.service.js';
import { PublicProfileService } from './publicProfile.service.js';
import { SUSPICION_FLAG_THRESHOLD } from './verification.engine.js';

/** Entries that record the flag state a later sweep compares against. */
const BASELINE_EVENTS = ['anti_gaming_check', 'anti_gaming_pardoned', 'anti_gaming_penalized'];

export const ANTI_GAMING_AUDIT_BATCH_SIZE = 50;
export const ANTI_GAMING_AUDIT_CONCURRENCY = 5;
export const ANTI_GAMING_AUDIT_LOCK_KEY = 'profile:anti-gaming:audit';

const AUDIT_LOCK_TTL_MS = 60_000;
const AUDIT_LOCK_RENEW_INTERVAL_MS = 30_000;

type AuditOutcome = 'audited' | 'skipped' | 'failed';

/** Runs `worker` over `items` with at most `concurrency` calls in flight. */
async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(items.length, Math.max(1, concurrency));
  await Promise.all(Array.from({ length: workerCount }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await worker(items[index]);
    }
  }));
  return results;
}

function isDuplicateKeyError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  if (code === 11000) return true;
  const message = (error as { message?: unknown }).message;
  return typeof message === 'string' && message.includes('E11000');
}

function auditIdFor(kind: string, day: string, userId: Types.ObjectId): Types.ObjectId {
  return new Types.ObjectId(createHash('sha256').update(`${kind}:${day}:${userId}`).digest('hex').slice(0, 24));
}

export class AntiGamingWorker {
  static async startAuditJob(scheduledAt: Date): Promise<void> {
    const day = scheduledAt.toISOString().slice(0, 10);

    if (!isRedisConfigured()) {
      await this.runAuditSweep(scheduledAt, day);
      return;
    }

    const lockResult = await withDistributedLock(
      'anti-gaming-audit',
      async () => this.runAuditSweep(scheduledAt, day),
      {
        lockKey: ANTI_GAMING_AUDIT_LOCK_KEY,
        ttlMs: AUDIT_LOCK_TTL_MS,
        autoRenew: true,
        renewIntervalMs: AUDIT_LOCK_RENEW_INTERVAL_MS,
      },
    );

    if (lockResult.executed) return;
    if (lockResult.reason === 'lock_held') {
      logger.info('[AntiGamingWorker] Audit sweep skipped; another replica is running it', { day });
      return;
    }

    // Redis is configured but unavailable, so no cross-replica exclusion is possible.
    // The deterministic audit ids keep concurrent sweeps idempotent.
    logger.warn('[AntiGamingWorker] Distributed lock unavailable; running audit without it', {
      day,
      reason: lockResult.reason,
    });
    await this.runAuditSweep(scheduledAt, day);
  }

  private static async runAuditSweep(scheduledAt: Date, day: string): Promise<void> {
    const activeSince = subtractDays(scheduledAt, 90);
    let after: Types.ObjectId | undefined;
    let audited = 0;
    let failed = 0;

    while (true) {
      const users = await User.find({
        lastActiveAt: { $gte: activeSince },
        ...(after && { _id: { $gt: after } }),
      }).sort({ _id: 1 }).limit(ANTI_GAMING_AUDIT_BATCH_SIZE).select('_id').lean();

      if (!users.length) break;

      const outcomes = await mapWithConcurrency(users, ANTI_GAMING_AUDIT_CONCURRENCY, async ({ _id }) => {
        try {
          return await this.auditUser(_id, day, scheduledAt);
        } catch (error) {
          logger.error('[AntiGamingWorker] Profile audit failed', { userId: String(_id), error });
          return 'failed';
        }
      });
      for (const outcome of outcomes) {
        if (outcome === 'audited') audited++;
        else if (outcome === 'failed') failed++;
      }

      after = users[users.length - 1]._id;
    }

    logger.info('[AntiGamingWorker] Audit sweep finished', { audited, failed, day });
    if (failed) throw new Error(`Anti-gaming audit failed for ${failed} profiles`);
  }

  private static async auditUser(
    userId: Types.ObjectId,
    day: string,
    scheduledAt: Date,
  ): Promise<AuditOutcome> {
    const auditId = auditIdFor('anti-gaming', day, userId);
    if (await ProfileAuditLog.exists({ _id: auditId })) return 'skipped';

    // The previous audit (or maintainer decision) is the baseline, not the profile document:
    // profile rebuilds overwrite the score between sweeps and would hide a flag from the audit trail.
    // Focus and league checks reuse the event type without a score, so they are not a baseline.
    const previous = await ProfileAuditLog
      .findOne({ ...await auditRowsFor(userId), eventType: { $in: BASELINE_EVENTS }, suspicionScoreAfter: { $ne: null } })
      .sort({ createdAt: -1 }).select('suspicionScoreAfter details encryptedDetails subjectHash').lean();
    const before = previous?.suspicionScoreAfter ?? null;

    const score = await PublicProfileService.computeProfile(userId);
    const profile = await PublicProfile.findOneAndUpdate(
      { userId },
      { $max: { 'antiGaming.lastAuditedAt': scheduledAt } },
      { new: true, projection: { 'antiGaming.isFlagged': 1 } },
    ).lean();

    // Entries written before reviews existed only have the score.
    const details = previous?.encryptedDetails ? await decryptChainedAuditEvent(previous, userId) : previous?.details;
    const recorded = details?.isFlagged;
    const wasFlagged = typeof recorded === 'boolean' ? recorded : before !== null && before > SUSPICION_FLAG_THRESHOLD;
    // The profile holds the effective state, which includes a pardon or a confirmed penalty.
    const isFlagged = profile?.antiGaming?.isFlagged ?? score.suspicionScore > SUSPICION_FLAG_THRESHOLD;
    if (isFlagged !== wasFlagged) {
      await this.recordFlagChange(userId, day, isFlagged, before, score);
    }

    // Written last: it marks the user as done for this day, so a crash above is retried.
    try {
      await appendChainedAuditEvent({
        _id: auditId,
        userId,
        eventType: 'anti_gaming_check',
        triggeredBy: 'system',
        details: { ...score, isFlagged },
        suspicionScoreBefore: before,
        suspicionScoreAfter: score.suspicionScore,
      });
    } catch (error) {
      // Another replica may have inserted the same deterministic id after the existence check.
      if (!isDuplicateKeyError(error) || !(await ProfileAuditLog.exists({ _id: auditId }))) throw error;
    }
    return 'audited';
  }

  private static async recordFlagChange(
    userId: Types.ObjectId,
    day: string,
    isFlagged: boolean,
    before: number | null,
    score: { suspicionScore: number; flags: string[] },
  ): Promise<void> {
    const entryId = auditIdFor(isFlagged ? 'flag-raised' : 'flag-cleared', day, userId);
    // Fixed id, so a retried sweep finds the entry instead of logging it twice.
    await appendChainedAuditEvent({
      _id: entryId,
      userId,
      eventType: isFlagged ? 'flag_raised' : 'flag_cleared',
      triggeredBy: 'system',
      details: { flags: score.flags },
      suspicionScoreBefore: before,
      suspicionScoreAfter: score.suspicionScore,
    });
    if (!isFlagged) return;

    const payload: ProfileFlaggedPayload = {
      suspicionScore: score.suspicionScore,
      previousSuspicionScore: before,
      flags: score.flags,
    };
    // Same id on a retry, so inbox-deduplicated consumers see one event.
    const event = { ...createDomainEvent('profile.flagged', payload, { userId: String(userId) }), id: String(entryId) };
    await runConsumersForEvent(event);
  }
}
