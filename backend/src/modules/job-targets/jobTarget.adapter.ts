import { Types } from 'mongoose';
import { JobTarget } from '../../db/models/jobTarget.model.js';
import { ResumeProfile } from '../../db/models/resumeProfile.model.js';
import { ResumeVariant } from '../../db/models/resumeVariant.model.js';
import { ResumeSession } from '../../db/models/resumeSession.model.js';
import { runInTransaction } from '../../db/transaction.js';
import { writeOutboxEvent } from '../../shared/events/outbox.js';
import type {
  CandidateBullet,
  CandidateInput,
  JdParseResult,
  JdScoreResult,
  JobTargetParsedOutboxInput,
  JobTargetPort,
  JobTargetRecord,
  JobTargetScoredOutboxInput,
} from './jobTarget.port.js';

export const mongoJobTargetPort: JobTargetPort = {
  async loadTarget(userId: string, jobTargetId: string): Promise<JobTargetRecord | null> {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(jobTargetId)) return null;
    const doc = await JobTarget.findOne({
      _id: new Types.ObjectId(jobTargetId),
      userId: new Types.ObjectId(userId),
    }).lean();
    if (!doc) return null;

    return {
      jobTargetId: String(doc._id),
      userId: String(doc.userId),
      jdText: doc.text ?? '',
      targetRole: doc.role ?? doc.title ?? undefined,
      company: doc.company ?? undefined,
      parse: (doc.parse as JdParseResult | undefined) ?? undefined,
    };
  },

  async loadCandidateInput(userId: string): Promise<CandidateInput> {
    if (!Types.ObjectId.isValid(userId)) {
      return { skills: [], evidence: [], experienceYears: 0, bullets: [] };
    }
    const owner = new Types.ObjectId(userId);
    const [profile, variants, latestSession] = await Promise.all([
      ResumeProfile.findOne({ userId: owner }).lean(),
      ResumeVariant.find({ userId: owner }).sort({ updatedAt: -1 }).limit(3).lean(),
      ResumeSession.findOne({ userId: owner, currentStage: { $in: ['COMPLETED', 'DEGRADED'] } })
        .sort({ updatedAt: -1 })
        .lean(),
    ]);

    const skillNames = new Set<string>();
    for (const s of profile?.selectedSkills ?? []) {
      if (s?.trim()) skillNames.add(s.trim());
    }
    for (const v of variants) {
      for (const s of v.prioritizedSkills ?? []) {
        if (s?.trim()) skillNames.add(s.trim());
      }
    }
    const sessionSkills = (latestSession as { parsedContent?: { skills?: string[] } } | null)?.parsedContent?.skills ?? [];
    for (const s of sessionSkills) {
      if (typeof s === 'string' && s.trim()) skillNames.add(s.trim());
    }

    const bullets: CandidateBullet[] = [];
    const seenBullets = new Set<string>();
    for (const v of variants) {
      for (const edit of v.bulletEdits ?? []) {
        const text = (edit.editedText || edit.originalText || '').trim();
        if (text && !seenBullets.has(text)) {
          seenBullets.add(text);
          bullets.push({ id: `${String(v._id)}:${edit.section}:${edit.bulletIndex}`, text });
        }
      }
    }

    const sessionExperience = (latestSession as { parsedContent?: { experience?: unknown[] } } | null)?.parsedContent?.experience;
    const experienceYears = Array.isArray(sessionExperience) ? Math.min(20, sessionExperience.length * 1.5) : 1;

    const skills = Array.from(skillNames);
    return {
      skills,
      evidence: skills.map((skill) => ({ skill, verified: true })),
      experienceYears,
      bullets: bullets.slice(0, 15),
    };
  },

  async saveParseResult(userId: string, jobTargetId: string, result: JdParseResult): Promise<void> {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(jobTargetId)) return;
    await JobTarget.updateOne(
      { _id: new Types.ObjectId(jobTargetId), userId: new Types.ObjectId(userId) },
      {
        $set: {
          parse: result,
          status: 'scoring',
          ...(result.company ? { company: result.company } : {}),
          ...(result.role ? { role: result.role } : {}),
        },
      },
    );
  },

  async completeScore(
    userId: string,
    jobTargetId: string,
    result: JdScoreResult,
    event: JobTargetParsedOutboxInput,
    scoredEvent: JobTargetScoredOutboxInput,
  ): Promise<void> {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(jobTargetId)) return;
    const owner = new Types.ObjectId(userId);
    const targetObjId = new Types.ObjectId(jobTargetId);

    await runInTransaction(async (session) => {
      await JobTarget.updateOne(
        { _id: targetObjId, userId: owner },
        {
          $set: {
            status: 'ready',
            matchScore: result.score,
            missingSkills: scoredEvent.payload.missingSkills,
            scoredAt: new Date(result.scoredAt),
            scoreResult: result,
          },
        },
        { session },
      );
      await writeOutboxEvent(session, { ...event, payload: { ...event.payload } });
      await writeOutboxEvent(session, { ...scoredEvent, payload: { ...scoredEvent.payload } });
    });
  },
};
