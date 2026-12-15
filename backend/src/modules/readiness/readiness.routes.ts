import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.js';
import { ReadinessController } from './readiness.controller.js';
import dsaRoutes from './dsa/routes/dsa.routes.js';
import roadmapRoutes from './roadmap.routes.js';
import conceptsRoutes from './concepts/concepts.routes.js';
import revisionNotesRoutes from './revisionNotes/revisionNotes.routes.js';
import { zkpRoutes } from './zkp.routes.js';
import { withAuth } from '../../shared/controllerUtils.js';
import { ApiResponse } from '../../shared/response.js';
import { answerEducationQuestion, educationQuestionSchema } from './education/educationTutor.js';

const router = Router();

// ZKP anonymous benchmarking & verification (verify is public for recruiters, generate uses auth inside zkp.routes)
router.use('/zkp', zkpRoutes);

router.use(authMiddleware);

router.get('/placement-radar', ReadinessController.getPlacementRadar);
router.get('/score', ReadinessController.getScore);
router.get('/snapshot', ReadinessController.getSnapshot);
router.get('/domain/:domain', ReadinessController.getDomainIntelligence);
router.post('/intent', ReadinessController.setCareerIntent);
router.post('/skill-progress', ReadinessController.setSkillProgress);

// Guidance / Career Copilot conversational routes
router.get('/guidance/threads', ReadinessController.listGuidanceThreads);
router.get('/guidance/history', ReadinessController.getGuidanceHistory);
router.post('/guidance/chat', ReadinessController.chatGuidance);
router.post('/guidance/chat/stream', ReadinessController.chatGuidanceStream);
router.delete('/guidance/history', ReadinessController.clearGuidanceHistory);
router.post('/guidance/education', withAuth('[readiness]', 'answer an education question', async (userId, req, res) => {
  const input = educationQuestionSchema.safeParse(req.body);
  if (!input.success) {
    ApiResponse.badRequest(res, input.error.issues[0]?.message ?? 'Invalid education question');
    return;
  }
  ApiResponse.success(res, await answerEducationQuestion(userId, input.data));
}));

// Mount DSA sub-routes under /readiness/dsa
router.use('/dsa', dsaRoutes);

// Target role roadmap generator under /readiness/roadmap
router.use('/roadmap', roadmapRoutes);

// System Design & CS Concepts interactive tracks under /readiness/concepts
router.use('/concepts', conceptsRoutes);

// Handcrafted Subject Revision Notes & watermarked PDF library under /readiness/revision-notes
router.use('/revision-notes', revisionNotesRoutes);

export const readinessRoutes = router;


