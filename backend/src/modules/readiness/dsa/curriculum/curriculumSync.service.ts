import { isObjectIdOrHexString } from 'mongoose';
import { DsaCurriculumProgress } from '../../../../db/models/dsaCurriculumProgress.model.js';
import { DsaPatternMastery } from '../../../../db/models/dsaPatternMastery.model.js';
import { DsaAssessmentSession } from '../../../../db/models/dsaAssessmentSession.model.js';
import { DsaProblem } from '../../../../db/models/dsaProblem.model.js';
import { ALL_PROBLEMS, CURRICULUM_VERSION } from './index.js';
import { computePatternMasteryForUser } from '../scoring/PatternMasteryEngine.js';

function normalizeKey(raw: string): string {
  return raw
    .replace(/^(?:leetcode|codeforces|codechef|striver):/i, '')
    .replace(/\([^)]*\)/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const MATCH_LOOKUP = new Map<string, string>();
for (const problem of ALL_PROBLEMS) {
  MATCH_LOOKUP.set(normalizeKey(problem.id), problem.id);
  MATCH_LOOKUP.set(normalizeKey(problem.title), problem.id);
  for (const alias of problem.aliases ?? []) {
    MATCH_LOOKUP.set(normalizeKey(alias), problem.id);
  }
}

export function matchExternalProblemToCanonicalId(titleOrSlug: string): string | null {
  const norm = normalizeKey(titleOrSlug);
  if (!norm) return null;
  return MATCH_LOOKUP.get(norm) ?? null;
}

/**
 * Maps solved external platform problems (DsaProblem) into DsaCurriculumProgress
 * without duplicate counting and preserving existing manual completions.
 */
function getDuplicateRetryOps(error: unknown, bulkOps: any[]): any[] | null {
  const err = error as { code?: number; writeErrors?: Array<{ code?: number; index?: number }> };
  if (Array.isArray(err?.writeErrors) && err.writeErrors.length > 0) {
    if (!err.writeErrors.every((e) => e.code === 11000)) return null;
    const indices = err.writeErrors
      .map((e) => e.index)
      .filter((idx): idx is number => typeof idx === 'number' && idx >= 0 && idx < bulkOps.length);
    const targetOps = indices.length > 0 ? indices.map((idx) => bulkOps[idx]) : bulkOps;
    return targetOps.map((op) =>
      op?.updateOne ? { updateOne: { ...op.updateOne, upsert: false } } : op,
    );
  }
  if (err?.code === 11000) {
    return bulkOps.map((op) =>
      op?.updateOne ? { updateOne: { ...op.updateOne, upsert: false } } : op,
    );
  }
  return null;
}

async function bulkWriteWithUpsertRetry(
  model: { bulkWrite: (ops: any[], opts: { ordered: boolean }) => Promise<unknown> },
  bulkOps: any[],
): Promise<void> {
  if (bulkOps.length === 0) return;
  try {
    await model.bulkWrite(bulkOps, { ordered: false });
  } catch (err) {
    const retryOps = getDuplicateRetryOps(err, bulkOps);
    if (!retryOps || retryOps.length === 0) throw err;
    await model.bulkWrite(retryOps, { ordered: false });
  }
}

export async function syncExternalSolvesToCurriculum(userId: string): Promise<void> {
  if (!isObjectIdOrHexString(userId)) return;
  const solvedProblems = await DsaProblem.find({
    userId,
    status: 'solved',
  })
    .select('title externalId problemKey platform solvedAt lastSubmittedAt')
    .lean();

  if (solvedProblems.length === 0) return;

  const existingProgress = await DsaCurriculumProgress.find({ userId })
    .select('canonicalProblemId status source')
    .lean();
  const existingMap = new Map(existingProgress.map((p) => [p.canonicalProblemId, p]));

  const bestByCanonical = new Map<
    string,
    { ext: typeof solvedProblems[number]; practicedAtMs: number; hasExplicitDate: boolean }
  >();

  for (const ext of solvedProblems) {
    const canonicalId =
      matchExternalProblemToCanonicalId(ext.title) ??
      matchExternalProblemToCanonicalId(ext.externalId ?? '') ??
      matchExternalProblemToCanonicalId(ext.problemKey ?? '');

    if (!canonicalId) continue;

    const existing = existingMap.get(canonicalId);
    // Preserve manual / assessment completions and avoid overwriting already-solved entries
    if (existing && (existing.status === 'solved' || existing.source === 'manual' || existing.source === 'assessment')) {
      continue;
    }

    const rawDate = ext.solvedAt ?? ext.lastSubmittedAt;
    const parsedMs = rawDate ? new Date(rawDate).getTime() : Number.NaN;
    const hasExplicitDate = Number.isFinite(parsedMs);
    const practicedAtMs = hasExplicitDate ? parsedMs : 0;

    const prev = bestByCanonical.get(canonicalId);
    if (
      !prev ||
      (hasExplicitDate && (!prev.hasExplicitDate || practicedAtMs > prev.practicedAtMs))
    ) {
      bestByCanonical.set(canonicalId, { ext, practicedAtMs, hasExplicitDate });
    }
  }

  const bulkOps: any[] = [];
  for (const [canonicalId, { ext, practicedAtMs, hasExplicitDate }] of bestByCanonical.entries()) {
    const source =
      ext.platform === 'leetcode' || ext.platform === 'codeforces' || ext.platform === 'codechef'
        ? ext.platform
        : 'manual';

    bulkOps.push({
      updateOne: {
        filter: {
          userId,
          canonicalProblemId: canonicalId,
          status: { $ne: 'solved' },
          source: { $nin: ['manual', 'assessment'] },
        },
        update: {
          $setOnInsert: {
            userId,
            curriculumVersion: CURRICULUM_VERSION,
            canonicalProblemId: canonicalId,
            hintUsedCount: 0,
            solvedIndependently: false,
            attemptCount: 1,
          },
          $set: {
            status: 'solved',
            source,
            lastPracticedAt: hasExplicitDate ? new Date(practicedAtMs) : new Date(),
          },
        },
        upsert: true,
      },
    });
  }

  await bulkWriteWithUpsertRetry(DsaCurriculumProgress, bulkOps);
}

export async function recomputeAndPersistPatternMastery(userId: string) {
  if (!isObjectIdOrHexString(userId)) {
    throw Object.assign(new Error('Invalid userId for pattern mastery recompute'), { statusCode: 400 });
  }
  const [progressList, assessmentSessions] = await Promise.all([
    DsaCurriculumProgress.find({ userId }).lean(),
    DsaAssessmentSession.find({ userId }).lean(),
  ]);

  const computed = computePatternMasteryForUser(progressList, assessmentSessions);

  const bulkOps = computed.map((item) => ({
    updateOne: {
      filter: { userId, patternId: item.patternId },
      update: {
        $set: {
          userId,
          curriculumVersion: CURRICULUM_VERSION,
          ...item,
        },
      },
      upsert: true,
    },
  }));

  await bulkWriteWithUpsertRetry(DsaPatternMastery, bulkOps);

  return { progressList, assessmentSessions, computed };
}
