import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Types } from 'mongoose';
import { Project } from '../../../db/models/index.js';
import { updateProject } from '../../../modules/projects/projects.service.js';

vi.mock('../../../shared/cache/cacheManager.js', () => ({
  cacheManager: { invalidateDashboard: vi.fn().mockResolvedValue(undefined) },
}));
vi.mock('../../../shared/redis/cacheTags.js', () => ({
  invalidateCacheTag: vi.fn().mockResolvedValue(undefined),
  portfolioTag: (id: string) => `portfolio:${id}`,
}));
vi.mock('../../../modules/activity/activity.service.js', () => ({
  createActivity: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../../../modules/readiness/services/VerifiedProjectIngestionService.js', () => ({
  VerifiedProjectIngestionService: { ingestAfterChange: vi.fn().mockResolvedValue(undefined) },
}));

describe('projects.service updateProject allowlist & validation (#852)', () => {
  const userId = new Types.ObjectId().toString();
  let projectId: string;

  beforeEach(async () => {
    vi.clearAllMocks();
    const doc = await Project.create({
      userId: new Types.ObjectId(userId),
      name: 'Initial Project',
      description: 'Desc',
      status: 'in_progress',
      visibility: 'public',
      stars: 42,
      forks: 7,
      totalCommits: 100,
    });
    projectId = doc._id.toString();
  });

  it('strips server-managed and ownership fields while updating allowlisted fields', async () => {
    const otherUserId = new Types.ObjectId().toString();
    const updated = await updateProject(userId, projectId, {
      name: 'Renamed Project',
      stars: 999999,
      totalCommits: 999999,
      userId: otherUserId,
      $unset: { description: '' },
    } as any);

    expect(updated).not.toBeNull();
    expect(updated!.name).toBe('Renamed Project');
    expect(updated!.stars).toBe(42);
    expect(updated!.totalCommits).toBe(100);

    const persisted = await Project.findById(projectId).lean();
    expect(persisted!.userId.toString()).toBe(userId);
    expect(persisted!.description).toBe('Desc');
  });

  it('enforces Mongoose schema validation via runValidators on updateProject', async () => {
    await expect(
      updateProject(userId, projectId, { status: 'invalid-status' as any })
    ).rejects.toThrow();
  });

  it('returns existing project without error when no allowlisted fields are provided', async () => {
    const res = await updateProject(userId, projectId, { stars: 500 } as any);
    expect(res).not.toBeNull();
    expect(res!.stars).toBe(42);
  });
});
