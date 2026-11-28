import { Router, type Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { User } from '../../../db/models/index.js';
import type { AuthenticatedRequest } from '../../../middleware/auth.js';
import { withAuth } from '../../../shared/controllerUtils.js';
import { ApiResponse, errorResponse } from '../../../shared/response.js';
import {
  ConceptsError,
  getConceptWorkspace,
  updateConceptProgress,
} from './concepts.service.js';
import {
  generateConceptModulePdf,
  generateConceptPdf,
} from './conceptPdf.service.js';

const domainSchema = z.enum(['system-design', 'cs-concepts']);
const SAFE_SLUG_REGEX = /^[a-z0-9-]+$/i;

const updateBodySchema = z
  .object({
    completed: z.boolean().optional(),
    confidence: z.enum(['got_it', 'revise_again']).nullable().optional(),
  })
  .refine((val) => val.completed !== undefined || val.confidence !== undefined, {
    message: 'At least one of "completed" or "confidence" must be provided',
  });

async function respond(res: Response, work: () => Promise<void>): Promise<void> {
  try {
    await work();
  } catch (err) {
    if (!(err instanceof ConceptsError)) throw err;
    errorResponse(res, err.message, err.code, err.status);
  }
}

async function resolveAuthenticatedEmail(
  req: AuthenticatedRequest,
  userId: string
): Promise<string> {
  const requestEmail = typeof req.user?.email === 'string' ? req.user.email.trim() : '';
  if (requestEmail) return requestEmail;
  if (Types.ObjectId.isValid(userId)) {
    const userDoc = await User.findById(userId).select('email').lean();
    if (typeof userDoc?.email === 'string' && userDoc.email.trim()) {
      return userDoc.email.trim();
    }
  }
  return `user-${userId}@devtrack.local`;
}

const router = Router();

router.get(
  '/:domain/module/:moduleId/pdf',
  withAuth('[concepts]', 'download concept module pdf', async (userId, req, res) => {
    const parsedDomain = domainSchema.safeParse(req.params.domain);
    if (!parsedDomain.success) {
      ApiResponse.badRequest(res, 'Invalid concept domain. Expected "system-design" or "cs-concepts"');
      return;
    }
    const moduleId = typeof req.params.moduleId === 'string' ? req.params.moduleId.trim() : '';
    if (!moduleId || moduleId.length > 80 || !SAFE_SLUG_REGEX.test(moduleId)) {
      ApiResponse.badRequest(res, 'Invalid moduleId');
      return;
    }
    await respond(res, async () => {
      const email = await resolveAuthenticatedEmail(req, userId);
      const { filename, pdf } = await generateConceptModulePdf(parsedDomain.data, moduleId, {
        userId,
        email,
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(200).send(pdf);
    });
  })
);

router.get(
  '/:domain/:conceptId/pdf',
  withAuth('[concepts]', 'download concept pdf', async (userId, req, res) => {
    const parsedDomain = domainSchema.safeParse(req.params.domain);
    if (!parsedDomain.success) {
      ApiResponse.badRequest(res, 'Invalid concept domain. Expected "system-design" or "cs-concepts"');
      return;
    }
    const conceptId = typeof req.params.conceptId === 'string' ? req.params.conceptId.trim() : '';
    if (!conceptId || conceptId.length > 80 || !SAFE_SLUG_REGEX.test(conceptId)) {
      ApiResponse.badRequest(res, 'Invalid conceptId');
      return;
    }
    await respond(res, async () => {
      const email = await resolveAuthenticatedEmail(req, userId);
      const { filename, pdf } = await generateConceptPdf(parsedDomain.data, conceptId, {
        userId,
        email,
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(200).send(pdf);
    });
  })
);

router.get(
  '/:domain',
  withAuth('[concepts]', 'get concept workspace', async (userId, req, res) => {
    const parsedDomain = domainSchema.safeParse(req.params.domain);
    if (!parsedDomain.success) {
      ApiResponse.badRequest(res, 'Invalid concept domain. Expected "system-design" or "cs-concepts"');
      return;
    }
    await respond(res, async () => {
      const data = await getConceptWorkspace(userId, parsedDomain.data);
      ApiResponse.success(res, data);
    });
  })
);

router.patch(
  '/:domain/:conceptId',
  withAuth('[concepts]', 'update concept progress', async (userId, req, res) => {
    const parsedDomain = domainSchema.safeParse(req.params.domain);
    if (!parsedDomain.success) {
      ApiResponse.badRequest(res, 'Invalid concept domain. Expected "system-design" or "cs-concepts"');
      return;
    }
    const conceptId = typeof req.params.conceptId === 'string' ? req.params.conceptId.trim() : '';
    if (!conceptId || conceptId.length > 80) {
      ApiResponse.badRequest(res, 'Invalid conceptId');
      return;
    }
    const parsedBody = updateBodySchema.safeParse(req.body ?? {});
    if (!parsedBody.success) {
      ApiResponse.badRequest(
        res,
        parsedBody.error.issues[0]?.message || 'Invalid concept progress payload'
      );
      return;
    }
    await respond(res, async () => {
      const updated = await updateConceptProgress(userId, parsedDomain.data, conceptId, parsedBody.data);
      ApiResponse.success(res, updated);
    });
  })
);

export default router;
