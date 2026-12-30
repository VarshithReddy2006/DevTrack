import mongoose, { Types, type ClientSession } from 'mongoose';
import { z } from 'zod';
import { DsaSubmission } from '../../db/models/dsaSubmission.model.js';
import { DsaProblem } from '../../db/models/dsaProblem.model.js';
import { RevisionCard } from '../../db/models/revisionCard.model.js';
import { writeOutboxEvent, writeStandaloneOutboxEvent } from '../../shared/events/outbox.js';
import { DAY_IN_MS, INITIAL_EASE_FACTOR } from './sm2.js';
import { dsaProblemIdentity } from '../dsa/dsa-problem-identity.js';
import { RevisionAnalyticsService } from './revisionAnalytics.service.js';

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/);
export const submissionEvaluationSchema = z.object({ submissionId: objectId }).strict();
export const revisionCardCreatedSchema = z.object({
  cardId: objectId, problemKey: z.string().min(1), title: z.string(),
  reasons: z.array(z.enum(['failed_attempts', 'low_runtime_percentile', 'time_limit_exceeded'])).min(1),
});

function assertObjectId(value: unknown, label: string): Types.ObjectId {
  if (typeof value !== 'string' || !objectId.safeParse(value).success) {
    throw Object.assign(new Error(`Invalid ${label}`), { statusCode: 400 });
  }
  return new Types.ObjectId(value);
}

async function runTransactionWithStandaloneFallback<T>(
  work: (session?: ClientSession) => Promise<T>,
): Promise<T> {
  if (mongoose.connection?.readyState === 1 && typeof mongoose.connection.transaction === 'function') {
    try {
      return await mongoose.connection.transaction(async (session) => work(session));
    } catch (txError: any) {
      if (
        txError?.message?.includes('Transactions are not supported') ||
        txError?.message?.includes('replica set')
      ) {
        return work(undefined);
      }
      throw txError;
    }
  }
  return work(undefined);
}

/** Replayed syncs repair an interrupted submission -> outbox handoff. */
export async function enqueueSubmissionEvaluation(userId: string, submissionId: string): Promise<void> {
  const userObjId = assertObjectId(userId, 'userId');
  const submissionObjId = assertObjectId(submissionId, 'submissionId');
  await runTransactionWithStandaloneFallback(async (session) => {
    const submission = await DsaSubmission.findOneAndUpdate(
      { _id: submissionObjId, userId: userObjId, revisionEvaluationQueued: { $ne: true } },
      { $set: { revisionEvaluationQueued: true } },
      { ...(session ? { session } : {}), new: true },
    );
    if (!submission) {
      if (session) return;
      const existing = await DsaSubmission.findOne({ _id: submissionObjId, userId: userObjId }).lean();
      if (!existing) return;
    }
    const event = {
      type: 'dsa.submission.evaluated',
      aggregateType: 'DsaSubmission',
      aggregateId: submissionId,
      userId,
      payload: { submissionId },
    };
    if (session) {
      await writeOutboxEvent(session, event);
    } else {
      await writeStandaloneOutboxEvent(`dsa-submission-evaluated_${submissionId}`, event);
    }
  });
}

/** Reads authoritative owned records; event producers cannot supply a failure count. */
export async function generateStruggleCard(userId: string, input: unknown) {
  const { submissionId } = submissionEvaluationSchema.parse(input);
  objectId.parse(userId);
  const userObjId = new Types.ObjectId(userId);
  const now = new Date();
  await RevisionCard.init();
  for (let attempt = 0; ; attempt++) {
    try {
      const outcome = await runTransactionWithStandaloneFallback(async (session) => {
        const submission = await DsaSubmission.findOne({ _id: submissionId, userId: userObjId }).session(session ?? null).lean();
        if (!submission) return { created: false, cardId: null };
        const problem = await DsaProblem.findOne({ _id: submission.problemId, userId: userObjId, platform: submission.platform }).session(session ?? null).lean();
        if (!problem) return { created: false, cardId: null };
        const previousAcceptance = await DsaSubmission.findOne({
          userId: userObjId, problemId: problem._id, platform: submission.platform, status: 'accepted', submittedAt: { $lt: submission.submittedAt },
        }).sort({ submittedAt: -1 }).session(session ?? null).lean();
        const failures = await DsaSubmission.countDocuments({
          userId: userObjId, problemId: problem._id, platform: submission.platform, status: { $ne: 'accepted' },
          submittedAt: { $lte: submission.submittedAt, ...(previousAcceptance ? { $gt: previousAcceptance.submittedAt } : {}) },
        }).session(session ?? null);
        const reasons: z.infer<typeof revisionCardCreatedSchema>['reasons'] = [];
        if (failures >= 3) reasons.push('failed_attempts');
        if (submission.status === 'accepted' && typeof submission.runtimePercentile === 'number' &&
          Number.isFinite(submission.runtimePercentile) && submission.runtimePercentile >= 0 && submission.runtimePercentile < 25) reasons.push('low_runtime_percentile');
        if (submission.status === 'time_limit_exceeded') reasons.push('time_limit_exceeded');
        if (!reasons.length) return { created: false, cardId: null };

        const canonical = problem.problemKey || dsaProblemIdentity(problem).key || `${problem.platform}:${problem.externalId.trim() || problem._id}`;
        const aliases = [...new Set([canonical, `${problem.platform}:${problem.externalId.trim()}`, `${problem.platform}:${problem._id}`])];
        const existing = await RevisionCard.findOne({ userId: userObjId, problemKey: { $in: aliases } }).session(session ?? null).lean();
        const problemKey = existing?.problemKey ?? canonical;
        const cardId = new Types.ObjectId();
        const tags = [...new Set([...(problem.tags ?? []), ...(submission.topicTags ?? []), 'struggle_topic'])];
        const before = await RevisionCard.findOneAndUpdate({ userId: userObjId, problemKey }, {
          $setOnInsert: { _id: cardId, userId: userObjId, problemKey, title: problem.title, difficulty: problem.difficulty,
            reviewSeq: 0, repetitions: 0, easeFactor: INITIAL_EASE_FACTOR, intervalDays: 1,
            dueAt: new Date(now.getTime() + DAY_IN_MS), snoozedUntil: null, lastReviewedAt: null, notes: '',
            createdEventPublished: Boolean(session) },
          $addToSet: { tags: { $each: tags } }, $max: { tagWeight: 2 },
        }, { ...(session ? { session } : {}), upsert: true, returnDocument: 'before', setDefaultsOnInsert: false });
        if (before && (session || before.createdEventPublished !== false)) {
          return { created: false, cardId: before._id.toString() };
        }
        const targetCardId = (before ? before._id : cardId).toString();
        const createdEvent = {
          type: 'revision.card_created', aggregateType: 'RevisionCard', aggregateId: targetCardId, userId,
          payload: { cardId: targetCardId, problemKey, title: problem.title, reasons },
        };
        if (session) {
          await writeOutboxEvent(session, createdEvent);
        } else {
          await writeStandaloneOutboxEvent(`revision-card-created_${targetCardId}`, createdEvent);
          await RevisionCard.updateOne({ _id: targetCardId }, { $set: { createdEventPublished: true } });
        }
        return { created: true, cardId: targetCardId };
      });
      if (outcome.cardId) {
        await RevisionAnalyticsService.invalidateAnalyticsCache(userId, now).catch(() => undefined);
      }
      return outcome;
    } catch (error) {
      // A concurrent solve/struggle insert can win the unique card key.
      if ((error as { code?: number }).code !== 11000 || attempt >= 1) throw error;
    }
  }
}
