import type { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '../../../../middleware/auth.js';
import { dsaService } from '../service/dsa.service.js';
import { GetDSAIntelligenceQuerySchema, DSAIntelligenceResponseSchema, UpdateDSAProfileSchema } from '../dto/dsa.dto.js';
import {
  curriculumApiService,
  StartAssessmentSchema,
  SubmitAssessmentSchema,
  UpdateProblemProgressSchema,
} from '../curriculum/curriculumApi.service.js';
import { cp31Service } from '../cp31/cp31.service.js';

export class DSAController {
  /**
   * GET /api/readiness/dsa
   * Get comprehensive DSA intelligence for a user
   */
  async getDSAIntelligence(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      // Validate query parameters
      const query = GetDSAIntelligenceQuerySchema.parse(req.query);

      // Generate DSA intelligence
      const intelligence = await dsaService.generateDSAIntelligence({
        userId: req.user!.id,
        platform: query.platform,
      });

      // Validate response
      const validatedResponse = DSAIntelligenceResponseSchema.parse(intelligence);

      res.json({
        success: true,
        data: validatedResponse,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/readiness/dsa
   * Update DSA profile data
   */
  async updateDSAProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { platform, ...data } = UpdateDSAProfileSchema.parse(req.body);
      await dsaService.updateDSAProfile(req.user!.id, platform, data);

      res.json({
        success: true,
        message: 'DSA profile updated successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/readiness/dsa/profile
   * Get DSA profile for a user
   */
  async getDSAProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { platform } = GetDSAIntelligenceQuerySchema.parse(req.query);
      const profile = await dsaService.getDSAProfile(req.user!.id, platform);

      res.json({
        success: true,
        data: profile,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/readiness/dsa/sync
   * Trigger platform sync + recompute DSA intelligence and return updated telemetry
   */
  async syncDSAIntelligence(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = GetDSAIntelligenceQuerySchema.parse(req.query);
      const intelligence = await dsaService.syncAndGenerateDSAIntelligence(req.user!.id, query.platform);
      const validatedResponse = DSAIntelligenceResponseSchema.parse(intelligence);

      res.json({
        success: true,
        data: validatedResponse,
      });
    } catch (error) {
      next(error);
    }
  }

  async getCurriculum(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await curriculumApiService.getCurriculumOverview(req.user!.id);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getTopicDetail(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await curriculumApiService.getTopicDetail(req.user!.id, String(req.params.topicId));
      if (!data) {
        res.status(404).json({ success: false, message: 'DSA topic not found' });
        return;
      }
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getPatternDetail(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await curriculumApiService.getPatternDetail(req.user!.id, String(req.params.patternId));
      if (!data) {
        res.status(404).json({ success: false, message: 'DSA pattern not found' });
        return;
      }
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async updateProblemProgress(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = UpdateProblemProgressSchema.parse(req.body);
      const result = await curriculumApiService.updateProblemProgress(
        req.user!.id,
        String(req.params.canonicalProblemId),
        payload
      );
      if (!result) {
        res.status(404).json({ success: false, message: 'Canonical DSA problem not found' });
        return;
      }
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async getRecommendations(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await curriculumApiService.getRecommendations(req.user!.id);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async startAssessment(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = StartAssessmentSchema.parse(req.body);
      const data = await curriculumApiService.startAssessment(req.user!.id, payload);
      if (!data) {
        res.status(404).json({ success: false, message: 'No problems available for this assessment target' });
        return;
      }
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async submitAssessment(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = SubmitAssessmentSchema.parse(req.body);
      const data = await curriculumApiService.submitAssessment(
        req.user!.id,
        String(req.params.sessionId),
        payload
      );
      if (!data) {
        res.status(404).json({ success: false, message: 'Assessment session not found' });
        return;
      }
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
  async getCp31Sheet(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await cp31Service.getSheetForUser(req.user!.id);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async syncCp31Problem(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await cp31Service.syncProblem(req.user!.id, String(req.params.problemKey));
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
}

export const dsaController = new DSAController();
