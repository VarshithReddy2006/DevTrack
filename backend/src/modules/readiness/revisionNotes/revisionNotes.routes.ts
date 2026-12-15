import { Router, type Response } from 'express';
import { z } from 'zod';
import { withAuth } from '../../../shared/controllerUtils.js';
import { ApiResponse, errorResponse } from '../../../shared/response.js';
import { resolveAuthenticatedEmail } from '../shared/emailResolver.js';
import {
  REVISION_SUBJECTS_CATALOG,
  RevisionNotesError,
  type RevisionSubjectSlug,
} from './revisionNotesCatalog.js';
import { generateStampedRevisionPdf } from './revisionNotesPdf.service.js';

const VALID_SLUGS = new Set<string>([
  'oops-lld',
  'operating-systems',
  'dbms-sql',
  'computer-networks',
  'system-design',
  'dsa',
]);

const SAFE_SLUG_REGEX = /^[a-z0-9-]+$/i;

const dispositionSchema = z.enum(['inline', 'attachment']).default('attachment');

function respond(res: Response, err: unknown): void {
  if (err instanceof RevisionNotesError) {
    errorResponse(res, err.message, err.code, err.status);
    return;
  }
  throw err;
}

const router = Router();

router.get(
  '/',
  withAuth('[revision-notes]', 'list revision notes catalog', async (_userId, _req, res) => {
    ApiResponse.success(res, { subjects: REVISION_SUBJECTS_CATALOG });
  })
);

router.get(
  '/:slug/pdf',
  withAuth('[revision-notes]', 'serve watermarked revision pdf', async (userId, req, res) => {
    const slug = typeof req.params.slug === 'string' ? req.params.slug.trim().toLowerCase() : '';
    if (!slug || slug.length > 64 || !SAFE_SLUG_REGEX.test(slug)) {
      ApiResponse.badRequest(res, 'Invalid revision subject slug');
      return;
    }

    if (!VALID_SLUGS.has(slug)) {
      errorResponse(res, `Revision subject "${slug}" not found`, 'SUBJECT_NOT_FOUND', 404);
      return;
    }

    const rawDisposition =
      typeof req.query.disposition === 'string' ? req.query.disposition.trim().toLowerCase() : undefined;
    const parsedDisposition = dispositionSchema.safeParse(rawDisposition);
    if (!parsedDisposition.success) {
      ApiResponse.badRequest(res, 'Invalid disposition. Expected "inline" or "attachment"');
      return;
    }

    try {
      const email = await resolveAuthenticatedEmail(req, userId);
      const { filename, pdf } = await generateStampedRevisionPdf({
        slug: slug as RevisionSubjectSlug,
        userId,
        email,
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${parsedDisposition.data}; filename="${filename}"`
      );
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(200).send(pdf);
    } catch (err) {
      respond(res, err);
    }
  })
);

export default router;
