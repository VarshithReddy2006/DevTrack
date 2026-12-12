import { getPlacementRadar } from './placementRadar.service.js';
import { isObjectIdOrHexString } from 'mongoose';
import { z } from 'zod';
import { CareerIntentService } from './services/CareerIntentService.js';
import { ReadinessOrchestratorService } from './engine/ReadinessOrchestratorService.js';
import { DomainIntelligenceService } from './engine/ReadinessOrchestratorService.js';
import { UserSkillProgress } from '../../db/models/userSkillProgress.model.js';
import { normalizeSkill } from './role/roleSkills.js';
import { generateRoadmap, roleSlug } from './roadmapGenerator.service.js';
import { ApiResponse } from '../../shared/response.js';
import { withAuth } from '../../shared/controllerUtils.js';
import { logger } from '../../shared/logger.js';
import { isFlagEnabled } from '../flags/flags.service.js';
import { ReadinessSnapshotService } from './snapshot/ReadinessSnapshotService.js';
import { getReadinessScore } from './readinessScore.service.js';
import { cacheManager, CACHE_KEYS } from '../../shared/cache/cacheManager.js';

export const READINESS_V2_FLAG = 'readiness-v2';

/**
 * Additive `inputs` for the v2 snapshot. Any failure (flag lookup, inputs read) falls back to the
 * unchanged v1 payload instead of failing the endpoint.
 */
async function readinessInputsFor(userId: string) {
  try {
    if (!await isFlagEnabled(READINESS_V2_FLAG, userId)) return null;
    return await ReadinessSnapshotService.getInputs(userId);
  } catch (err) {
    logger.warn('[readiness] Skipping v2 inputs on snapshot', { userId, error: err instanceof Error ? err.message : String(err) });
    return null;
  }
}

export const ReadinessController = {
  getPlacementRadar: withAuth('[readiness]', 'get placement radar', async (userId, _req, res) => {
    res.set('Cache-Control', 'private, no-store');
    ApiResponse.success(res, await getPlacementRadar(userId));
  }),
  getScore: withAuth('[readiness]', 'get readiness score', async (userId, _req, res) => {
    res.set('Cache-Control', 'private, no-store');
    ApiResponse.success(res, await getReadinessScore(userId));
  }),
  getSnapshot: withAuth('[readiness]', 'get snapshot', async (userId, _req, res) => {
    const payload = await cacheManager.getOrSet(
      CACHE_KEYS.readinessSnapshot(userId),
      async () => {
        const [dynamicSnapshot, inputs] = await Promise.all([
          ReadinessOrchestratorService.computeDynamicSnapshot(userId),
          readinessInputsFor(userId),
        ]);
        return inputs ? { ...dynamicSnapshot, inputs } : dynamicSnapshot;
      },
      60,
      { memoryFallback: true },
    );
    res.json({ success: true, data: payload });
  }),

  getDomainIntelligence: withAuth('[readiness]', 'get domain intelligence', async (userId, req, res) => {
    const domain = req.params.domain as string;
    const validDomains = ['dsa', 'engineering', 'roadmap', 'evolution', 'copilot'];
    if (!validDomains.includes(domain)) {
      ApiResponse.badRequest(res, `Invalid domain: ${domain}`);
      return;
    }

    const intelligence = await DomainIntelligenceService.computeDomainIntelligence(userId, domain);

    if (domain === 'roadmap') {
      const roadmapIntelligence = (intelligence as any)?.intelligence ?? (intelligence as any);
      const normalizedRoadmap = {
        domain: 'roadmap',
        noRoleSelected: Boolean(roadmapIntelligence?.noRoleSelected),
        targetRole: roadmapIntelligence?.targetRole ?? '',
        preferredDomain: roadmapIntelligence?.preferredDomain ?? '',
        goal: roadmapIntelligence?.goal ?? '',
        experienceLevel: roadmapIntelligence?.experienceLevel ?? '',
        weeklyHours: roadmapIntelligence?.weeklyHours ?? 10,
        targetDeadlineWeeks: roadmapIntelligence?.targetDeadlineWeeks ?? 0,
        currentStage: roadmapIntelligence?.currentStage ?? 'Unknown',
        roadmapProgress: roadmapIntelligence?.roadmapProgress ?? 0,
        rolePhases: roadmapIntelligence?.rolePhases ?? [],
        roleSkillOrder: roadmapIntelligence?.roleSkillOrder ?? [],
        verifiedSkills: roadmapIntelligence?.verifiedSkills ?? [],
        verifiedSkillSources: roadmapIntelligence?.verifiedSkillSources ?? [],
        completedRoadmapSkills: roadmapIntelligence?.completedRoadmapSkills ?? [],
        missingSkills: roadmapIntelligence?.missingSkills ?? [],
        prioritySkills: roadmapIntelligence?.prioritySkills ?? [],
        nextSkill: roadmapIntelligence?.nextSkill ?? '',
        nextThreeSkills: roadmapIntelligence?.nextThreeSkills ?? [],
        highestImpactSkill: roadmapIntelligence?.highestImpactSkill ?? '',
        readinessGain: roadmapIntelligence?.readinessGain ?? 0,
        skillGains: roadmapIntelligence?.skillGains ?? {},
        estimatedWeeksToNextMilestone: roadmapIntelligence?.estimatedWeeksToNextMilestone ?? 0,
        nextSkillResource: roadmapIntelligence?.nextSkillResource ?? null,
        skillResources: roadmapIntelligence?.skillResources ?? {},
        confidence: roadmapIntelligence?.confidence ?? (intelligence as any)?.shared?.confidence ?? 0,
        lastSyncedAt: roadmapIntelligence?.lastSyncedAt ?? null,
        verificationCoverage: roadmapIntelligence?.verificationCoverage ?? 0,
      };
      res.json({ success: true, data: normalizedRoadmap });
      return;
    }

    if (domain === 'evolution') {
      const evo = (intelligence as any)?.intelligence ?? (intelligence as any);
      res.json({ success: true, data: evo });
      return;
    }

    res.json({ success: true, data: intelligence });
  }),

  setCareerIntent: withAuth('[readiness]', 'set career intent', async (userId, req, res) => {
    const SetCareerIntentSchema = z.object({
      dreamRole: z.string().optional(),
      targetRole: z.string().optional(),
      preferredDomain: z.string().optional(),
      goal: z.string().optional(),
      experienceLevel: z.string().optional(),
      weeklyHours: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
      targetPackage: z.string().optional(),
      targetCompanyTier: z.string().optional(),
      timelineGoals: z.string().optional(),
      currentStrongestSkills: z.array(z.string()).optional(),
      desiredSkills: z.array(z.string()).optional(),
      knownSkills: z.array(z.string()).optional(),
      jobTargetId: z.string().optional(),
      targetDeadlineWeeks: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
    });

    const validationResult = SetCareerIntentSchema.safeParse(req.body);
    if (!validationResult.success) {
      ApiResponse.badRequest(res, 'Invalid payload data');
      return;
    }

    const { dreamRole, targetRole, preferredDomain, goal, experienceLevel, weeklyHours, targetPackage, targetCompanyTier, timelineGoals,
      currentStrongestSkills, desiredSkills, knownSkills, jobTargetId, targetDeadlineWeeks } = validationResult.data;
    const resolvedRole = dreamRole?.trim() || targetRole?.trim();
    if (!resolvedRole) {
      ApiResponse.badRequest(res, 'A career role is required');
      return;
    }

    const exp = (experienceLevel || '').toLowerCase();
    const hours = Number(weeklyHours || 10);
    const derivedDeadlineWeeks = targetDeadlineWeeks
      ?? (exp.includes('advanced') ? 8 : exp.includes('intermediate') ? 12 : hours >= 20 ? 12 : 16);

    const intent = await CareerIntentService.upsertCareerIntent({
      userId,
      dreamRole: resolvedRole,
      preferredDomain: preferredDomain || '',
      targetPackage: targetPackage || '',
      targetCompanyTier: targetCompanyTier || '',
      timelineGoals: timelineGoals || '',
      goal: goal || '',
      experienceLevel: experienceLevel || '',
      weeklyHours: weeklyHours ?? 0,
      currentStrongestSkills: currentStrongestSkills ?? knownSkills,
      desiredSkills,
      jobTargetId,
      targetDeadlineWeeks: derivedDeadlineWeeks,
    });

    if (knownSkills && knownSkills.length > 0) {
      await Promise.all(
        knownSkills
          .map(skill => normalizeSkill(skill))
          .filter(Boolean)
          .map(skill =>
            UserSkillProgress.findOneAndUpdate(
              { userId, skill },
              { userId, skill, completed: true, completedAt: new Date(), source: 'manual' },
              { upsert: true, new: true }
            )
          )
      );
    }

    if (isObjectIdOrHexString(userId)) {
      try {
        await generateRoadmap(userId, {
          targetRoleId: jobTargetId?.trim() || roleSlug(resolvedRole),
          targetDeadlineWeeks: Math.min(52, Math.max(2, derivedDeadlineWeeks)),
        });
      } catch (err) {
        logger.warn('[readiness] Non-fatal: milestone generation skipped after intent update', {
          userId,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    res.json({ success: true, data: intent });
  }),

  setSkillProgress: withAuth('[readiness]', 'set skill progress', async (userId, req, res) => {
    const { skill, completed } = req.body;
    if (!skill) {
      ApiResponse.badRequest(res, 'Skill is required');
      return;
    }

    const normalized = normalizeSkill(skill);

    await UserSkillProgress.findOneAndUpdate(
      { userId, skill: normalized },
      {
        userId,
        skill: normalized,
        completed,
        completedAt: completed ? new Date() : undefined,
        source: 'manual'
      },
      { upsert: true, new: true }
    );

    res.json({ success: true });
  }),

  chatGuidance: withAuth('[readiness]', 'copilot chat guidance', async (userId, req, res) => {
    const ChatGuidanceSchema = z.object({
      prompt: z.string().trim().min(1).max(2400),
      threadId: z.string().optional(),
      targetRole: z.string().optional(),
      contextType: z.enum(['copilot', 'roadmap', 'mentor', 'general']).optional(),
      mode: z.enum(['auto', 'dsa', 'career', 'notes']).optional(),
    });

    const parsed = ChatGuidanceSchema.safeParse(req.body);
    if (!parsed.success) {
      ApiResponse.badRequest(res, 'Invalid chat payload');
      return;
    }

    const { prompt, threadId = 'career-copilot', targetRole, contextType = 'copilot', mode = 'auto' } = parsed.data;

    const { answerCopilot } = await import('./copilotGuidance.js');
    const { AIProvidersUnavailableError } = await import('../ai/provider/AIProviderAdapter.js');
    const result = await answerCopilot({
      userId,
      question: prompt,
      threadId,
      targetRole,
      contextType,
      mode,
    }).catch(error => {
      if (!(error instanceof AIProvidersUnavailableError)) throw error;
      res.status(503).json({ success: false, message: 'AI Guidance is temporarily unavailable.' });
      return null;
    });
    if (!result) return;

    res.json({
      success: true,
      data: {
        answer: result.answer,
        threadId: result.threadId,
        confidence: result.confidence,
        model: result.model,
        sources: result.sources,
      },
    });
  }),

  chatGuidanceStream: withAuth('[readiness]', 'stream copilot chat guidance', async (userId, req, res) => {
    const ChatGuidanceSchema = z.object({
      prompt: z.string().trim().min(1).max(2400),
      threadId: z.string().optional(),
      targetRole: z.string().optional(),
      contextType: z.enum(['copilot', 'roadmap', 'mentor', 'general']).optional(),
      mode: z.enum(['auto', 'dsa', 'career', 'notes']).optional(),
    });

    const parsed = ChatGuidanceSchema.safeParse(req.body);
    if (!parsed.success) {
      ApiResponse.badRequest(res, 'Invalid chat payload');
      return;
    }

    const { prompt, threadId = 'career-copilot', targetRole, contextType = 'copilot', mode = 'auto' } = parsed.data;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    try {
      const { answerCopilot } = await import('./copilotGuidance.js');
      const result = await answerCopilot({
        userId,
        question: prompt,
        threadId,
        targetRole,
        contextType,
        mode,
      });

      const chunks = result.answer.match(/.{1,48}(\s+|$)/gs) ?? [result.answer];
      for (const delta of chunks) {
        res.write(`data: ${JSON.stringify({ type: 'delta', delta })}\n\n`);
      }
      res.write(
        `data: ${JSON.stringify({
          type: 'done',
          answer: result.answer,
          threadId: result.threadId,
          sources: result.sources,
        })}\n\n`
      );
    } catch (error) {
      res.write(
        `data: ${JSON.stringify({
          type: 'error',
          message: error instanceof Error ? error.message : 'Streaming failed',
        })}\n\n`
      );
    } finally {
      res.end();
    }
  }),

  getGuidanceHistory: withAuth('[readiness]', 'get copilot guidance history', async (userId, req, res) => {
    const threadId = (req.query.threadId as string) || 'career-copilot';
    const { AIConversationService } = await import('../ai/conversation/AIConversationService.js');
    const history = await AIConversationService.getConversationHistory(userId, threadId);

    res.json({
      success: true,
      data: {
        threadId,
        messages: history.map((m, idx) => ({
          id: `${threadId}-${idx}-${new Date(m.timestamp).getTime()}`,
          role: m.role,
          content: m.content,
          timestamp: m.timestamp,
          sources: m.sources,
        })),
      },
    });
  }),

  clearGuidanceHistory: withAuth('[readiness]', 'clear copilot guidance history', async (userId, req, res) => {
    const threadId = (req.query.threadId as string) || 'career-copilot';
    const { AIConversationService } = await import('../ai/conversation/AIConversationService.js');
    await AIConversationService.clearConversationHistory(userId, threadId);

    res.json({
      success: true,
      message: 'Conversation history cleared',
      threadId,
    });
  }),

  listGuidanceThreads: withAuth('[readiness]', 'list copilot guidance threads', async (userId, _req, res) => {
    const { AIConversationService } = await import('../ai/conversation/AIConversationService.js');
    const threads = await AIConversationService.listThreads(userId);

    res.json({
      success: true,
      data: threads,
    });
  }),
};

