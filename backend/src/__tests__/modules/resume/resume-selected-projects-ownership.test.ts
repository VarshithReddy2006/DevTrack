import { describe, it, expect, beforeEach } from 'vitest';
import { Types } from 'mongoose';
import { Project } from '../../../db/models/project.model.js';
import { ResumeProfile } from '../../../db/models/resumeProfile.model.js';
import {
  CreateResumeProfileSchema,
  UpdateResumeProfileSchema,
} from '../../../modules/resume/dto/index.js';
import { ResumeIntelligenceService } from '../../../modules/resume/services/ResumeIntelligenceService.js';

describe('Issue #838: ResumeIntelligenceService selectedProjects ownership', () => {
  const service = new ResumeIntelligenceService();
  let userA: Types.ObjectId;
  let userB: Types.ObjectId;
  let projectA1: InstanceType<typeof Project>;
  let projectA2: InstanceType<typeof Project>;
  let projectB1: InstanceType<typeof Project>;

  beforeEach(async () => {
    await Promise.all([ResumeProfile.deleteMany({}), Project.deleteMany({})]);

    userA = new Types.ObjectId();
    userB = new Types.ObjectId();

    [projectA1, projectA2, projectB1] = await Project.create([
      {
        userId: userA,
        name: 'User A Project 1',
        description: 'Owned by A',
        visibility: 'private',
      },
      {
        userId: userA,
        name: 'User A Project 2',
        description: 'Also owned by A',
        visibility: 'public',
      },
      {
        userId: userB,
        name: 'User B Secret Project',
        description: 'Private project owned by B',
        visibility: 'private',
      },
    ]);
  });

  describe('DTO validation', () => {
    it('rejects invalid ObjectIds in selectedProjects for UpdateResumeProfileSchema and CreateResumeProfileSchema', () => {
      expect(
        UpdateResumeProfileSchema.safeParse({
          selectedProjects: ['not-an-object-id'],
        }).success
      ).toBe(false);

      // 12-char string passes mongoose.Types.ObjectId.isValid but is not a 24-hex ObjectId
      expect(
        UpdateResumeProfileSchema.safeParse({
          selectedProjects: ['123456789012'],
        }).success
      ).toBe(false);

      expect(
        CreateResumeProfileSchema.safeParse({
          targetRole: 'Backend Engineer',
          selectedProjects: ['bad-id'],
        }).success
      ).toBe(false);
    });

    it('accepts valid 24-hex ObjectIds and empty array in selectedProjects', () => {
      const validId = new Types.ObjectId().toHexString();

      expect(
        UpdateResumeProfileSchema.safeParse({
          selectedProjects: [validId],
        }).success
      ).toBe(true);

      expect(
        UpdateResumeProfileSchema.safeParse({
          selectedProjects: [],
        }).success
      ).toBe(true);
    });
  });

  describe('updateProfile', () => {
    it('rejects non-array selectedProjects input with 400', async () => {
      await expect(
        service.updateProfile(userA, {
          selectedProjects: 'not-an-array' as unknown as string[],
        })
      ).rejects.toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });
    });

    it('rejects invalid ObjectId strings in selectedProjects with 400', async () => {
      await expect(
        service.updateProfile(userA, { selectedProjects: ['invalid-id'] })
      ).rejects.toMatchObject({ statusCode: 400 });

      await expect(
        service.updateProfile(userA, { selectedProjects: ['123456789012'] })
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it('rejects foreign user project IDs and does not persist them', async () => {
      const foreignId = (projectB1._id as Types.ObjectId).toHexString();

      await expect(
        service.updateProfile(userA, { selectedProjects: [foreignId] })
      ).rejects.toMatchObject({ statusCode: 403 });

      const profile = await ResumeProfile.findOne({ userId: userA });
      expect(profile?.selectedProjects).toEqual([]);
    });

    it('rejects mixed owned and foreign project IDs without partial persistence', async () => {
      const ownedId = (projectA1._id as Types.ObjectId).toHexString();
      const foreignId = (projectB1._id as Types.ObjectId).toHexString();

      await expect(
        service.updateProfile(userA, { selectedProjects: [ownedId, foreignId] })
      ).rejects.toMatchObject({ statusCode: 403 });

      const profile = await ResumeProfile.findOne({ userId: userA });
      expect(profile?.selectedProjects).toEqual([]);
    });

    it('rejects non-existent project ObjectIds', async () => {
      const missingId = new Types.ObjectId().toHexString();

      await expect(
        service.updateProfile(userA, { selectedProjects: [missingId] })
      ).rejects.toMatchObject({ statusCode: 403 });
    });

    it('persists valid owned project IDs and allows clearing with an empty array', async () => {
      const id1 = (projectA1._id as Types.ObjectId).toHexString();
      const id2 = (projectA2._id as Types.ObjectId).toHexString();

      const updated = await service.updateProfile(userA, {
        selectedProjects: [id1, id2],
      });

      expect(updated.selectedProjects.map((id: unknown) => String(id))).toEqual([id1, id2]);

      const cleared = await service.updateProfile(userA, {
        selectedProjects: [],
      });

      expect(cleared.selectedProjects).toEqual([]);
    });

    it('accepts duplicate owned project IDs with mixed hex casing', async () => {
      const id1 = (projectA1._id as Types.ObjectId).toHexString();

      const updated = await service.updateProfile(userA, {
        selectedProjects: [id1.toLowerCase(), id1.toUpperCase()],
      });

      expect(updated.selectedProjects.map((id: unknown) => String(id))).toEqual([id1, id1]);
    });

    it('preserves existing profile fields when update fails ownership check', async () => {
      const ownedId = (projectA1._id as Types.ObjectId).toHexString();
      const foreignId = (projectB1._id as Types.ObjectId).toHexString();

      await service.updateProfile(userA, {
        targetRole: 'Original Role',
        selectedProjects: [ownedId],
      });

      await expect(
        service.updateProfile(userA, {
          targetRole: 'New Role',
          selectedProjects: [foreignId],
        })
      ).rejects.toMatchObject({ statusCode: 403 });

      const profile = await ResumeProfile.findOne({ userId: userA });
      expect(profile?.targetRole).toBe('Original Role');
      expect(profile?.selectedProjects.map((id: unknown) => String(id))).toEqual([ownedId]);
    });
  });

  describe('getProjects', () => {
    it('returns owned selected projects', async () => {
      const id1 = (projectA1._id as Types.ObjectId).toHexString();
      await service.updateProfile(userA, { selectedProjects: [id1] });

      const projects = await service.getProjects(userA);
      expect(projects).toHaveLength(1);
      expect(String(projects[0]._id)).toBe(id1);
      expect(projects[0].name).toBe('User A Project 1');
    });

    it('enforces userId filter even if foreign project IDs are present on the profile', async () => {
      await ResumeProfile.create({
        userId: userA,
        selectedProjects: [projectA1._id, projectB1._id],
      });

      const projects = await service.getProjects(userA);
      const returnedIds = projects.map(p => String(p._id));

      expect(returnedIds).toEqual([String(projectA1._id)]);
      expect(returnedIds).not.toContain(String(projectB1._id));
    });
  });
});
