import { Types } from 'mongoose';
import { User } from '../../../db/models/index.js';
import type { AuthenticatedRequest } from '../../../middleware/auth.js';

export async function resolveAuthenticatedEmail(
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
