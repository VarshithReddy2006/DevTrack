import { Router, type Request, type Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authMiddleware } from '../../middleware/auth.js';
import { JobTarget, type IJobTarget } from '../../db/models/jobTarget.model.js';
import {
  deleteJobTarget,
  JobTargetLimitError,
  JobTargetNotFoundError,
  JobTargetValidationError,
  submitJobTarget,
} from './jobTargets.service.js';
import type { JdParseResult, JdScoreResult } from './jobTarget.port.js';

const router = Router();
router.use(authMiddleware);

function getRequestUserId(req: Request): string | undefined {
  const r = req as Request & { userId?: string; user?: { id?: unknown } };
  if (typeof r.userId === 'string' && r.userId) return r.userId;
  if (r.user?.id) return String(r.user.id);
  return undefined;
}

const submitBodySchema = z.object({
  resumeProfileId: z.string().optional(),
  jdText: z.string().optional(),
  jdUrl: z.string().optional(),
  text: z.string().optional(),
  url: z.string().optional(),
  title: z.string().optional(),
});

const acceptRewriteSchema = z.object({
  rewriteId: z.string().min(1),
});

function normalizeStatus(status: IJobTarget['status']): 'submitted' | 'parsing' | 'scoring' | 'ready' | 'failed' {
  if (status === 'fetching') return 'parsing';
  if (status === 'completed') return 'ready';
  return status;
}

function serializeSummary(doc: Pick<IJobTarget, '_id' | 'status' | 'role' | 'title' | 'company' | 'createdAt' | 'matchScore' | 'parse'>) {
  const parse = doc.parse as Partial<JdParseResult> | null | undefined;
  return {
    id: String(doc._id),
    status: normalizeStatus(doc.status),
    role: doc.role ?? doc.title ?? parse?.role ?? null,
    company: doc.company ?? parse?.company ?? null,
    createdAt: (doc.createdAt instanceof Date ? doc.createdAt : new Date()).toISOString(),
    matchScore: typeof doc.matchScore === 'number' ? doc.matchScore : null,
  };
}

function serializeDetail(doc: IJobTarget) {
  const summary = serializeSummary(doc);
  const parse = doc.parse as Partial<JdParseResult> | null | undefined;
  const scoreResult = doc.scoreResult as Partial<JdScoreResult> | null | undefined;
  const acceptedSet = new Set(doc.acceptedRewriteIds ?? []);

  const match =
    summary.status === 'ready' && scoreResult && typeof scoreResult.score === 'number'
      ? {
          score: scoreResult.score,
          dimensions: {
            hardRequirements: scoreResult.dimensions?.hardRequirements ?? null,
            techStack: scoreResult.dimensions?.techStack ?? null,
            verifiedEvidence: scoreResult.dimensions?.verifiedEvidence ?? null,
            experience: scoreResult.dimensions?.experience ?? null,
          },
        }
      : summary.status === 'ready' && typeof doc.matchScore === 'number'
        ? {
            score: doc.matchScore,
            dimensions: {
              hardRequirements: null,
              techStack: null,
              verifiedEvidence: null,
              experience: null,
            },
          }
        : null;

  const missingKeywords = (doc.missingSkills ?? []).map((keyword) => ({
    category: 'Skill',
    keyword,
  }));

  const gaps = (doc.missingSkills ?? []).map((skill, idx) => ({
    id: `gap-${idx}`,
    description: `Missing target requirement: ${skill}`,
  }));

  const rewriteSuggestions = (scoreResult?.starRewrites ?? []).map((r, idx) => {
    const id = `${r.bulletId}-${idx}`;
    return {
      id,
      originalText: r.bulletId,
      rewrittenText: r.rewritten,
      accepted: acceptedSet.has(id),
    };
  });

  return {
    ...summary,
    match,
    analysisMode: scoreResult?.analysisMode ?? parse?.analysisMode,
    missingKeywords,
    gaps,
    rewriteSuggestions,
    errorMessage: doc.failureReason ?? null,
  };
}

router.get('/', async (req: Request, res: Response): Promise<void> => {
  const userId = getRequestUserId(req);
  if (!userId || !Types.ObjectId.isValid(userId)) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }
  const targets = await JobTarget.find({ userId: new Types.ObjectId(userId) })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.json({
    success: true,
    data: targets.map((t) => serializeSummary(t as unknown as IJobTarget)),
  });
});

router.post('/', async (req: Request, res: Response): Promise<void> => {
  const userId = getRequestUserId(req);
  if (!userId || !Types.ObjectId.isValid(userId)) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  const body = submitBodySchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ success: false, message: 'Invalid job target payload.' });
    return;
  }

  try {
    const target = await submitJobTarget(userId, {
      text: body.data.jdText ?? body.data.text,
      url: body.data.jdUrl ?? body.data.url,
      title: body.data.title,
    });
    res.status(201).json({
      success: true,
      data: {
        id: String(target._id),
        status: normalizeStatus(target.status),
      },
    });
  } catch (err) {
    if (err instanceof JobTargetValidationError || err instanceof JobTargetLimitError) {
      res.status(err.status).json({ success: false, message: err.message, code: err.code });
      return;
    }
    throw err;
  }
});

router.get('/:id', async (req: Request, res: Response): Promise<void> => {
  const userId = getRequestUserId(req);
  const id = String(req.params.id ?? '');
  if (!userId || !Types.ObjectId.isValid(userId)) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }
  if (!Types.ObjectId.isValid(id)) {
    res.status(404).json({ success: false, message: 'Job target not found' });
    return;
  }

  const target = await JobTarget.findOne({
    _id: new Types.ObjectId(id),
    userId: new Types.ObjectId(userId),
  }).lean();

  if (!target) {
    res.status(404).json({ success: false, message: 'Job target not found' });
    return;
  }

  res.json({
    success: true,
    data: serializeDetail(target as unknown as IJobTarget),
  });
});

router.delete('/:id', async (req: Request, res: Response): Promise<void> => {
  const userId = getRequestUserId(req);
  const id = String(req.params.id ?? '');
  if (!userId || !Types.ObjectId.isValid(userId)) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  try {
    await deleteJobTarget(userId, id);
    res.json({ success: true });
  } catch (err) {
    if (err instanceof JobTargetNotFoundError) {
      res.status(err.status).json({ success: false, message: err.message, code: err.code });
      return;
    }
    throw err;
  }
});

router.post('/:id/accept-rewrite', async (req: Request, res: Response): Promise<void> => {
  const userId = getRequestUserId(req);
  const id = String(req.params.id ?? '');
  if (!userId || !Types.ObjectId.isValid(userId)) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }
  if (!Types.ObjectId.isValid(id)) {
    res.status(404).json({ success: false, message: 'Job target not found' });
    return;
  }

  const parsed = acceptRewriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: 'Invalid rewriteId' });
    return;
  }

  const updated = await JobTarget.findOneAndUpdate(
    { _id: new Types.ObjectId(id), userId: new Types.ObjectId(userId) },
    { $addToSet: { acceptedRewriteIds: parsed.data.rewriteId } },
    { new: true },
  );

  if (!updated) {
    res.status(404).json({ success: false, message: 'Job target not found' });
    return;
  }

  res.json({ success: true });
});

export default router;
