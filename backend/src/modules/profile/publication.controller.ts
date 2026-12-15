import type { Response } from 'express';
import { Types } from 'mongoose';
import type { AuthenticatedRequest } from '../../middleware/auth.js';
import { commonErrors, successResponse } from '../../shared/response.js';
import type { PublishProfileInput } from './publication.schemas.js';
import { PublicationError, PublicationService } from './publication.service.js';

/** The auth layer should only hand out ObjectIds, but a malformed id must be a 400, not a thrown CastError. */
function userObjectId(req: AuthenticatedRequest, res: Response): Types.ObjectId | null {
  const id = req.user?.id;
  if (typeof id !== 'string' || !Types.ObjectId.isValid(id)) {
    commonErrors.badRequest(res, 'Invalid user id');
    return null;
  }
  return new Types.ObjectId(id);
}

export async function getPublication(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = userObjectId(req, res);
  if (!userId) return;
  successResponse(res, await PublicationService.getStatus(userId), 'Publication status retrieved successfully');
}

export async function publishProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = userObjectId(req, res);
  if (!userId) return;
  try {
    const status = await PublicationService.publishProfile(userId, req.body as PublishProfileInput);
    successResponse(res, status, 'Profile published successfully');
  } catch (error) {
    if (error instanceof PublicationError) {
      if (error.code === 'INVALID_SLUG') commonErrors.badRequest(res, error.message);
      else commonErrors.conflict(res, error.message);
      return;
    }
    throw error;
  }
}

export async function unpublishProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = userObjectId(req, res);
  if (!userId) return;
  const status = await PublicationService.unpublishProfile(userId);
  successResponse(res, status, 'Profile unpublished successfully');
}
