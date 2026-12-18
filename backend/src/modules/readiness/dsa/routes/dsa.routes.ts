import { Router } from 'express';
import { dsaController } from '../controller/dsa.controller.js';

const router = Router();

/**
 * @route   GET /api/readiness/dsa
 * @desc    Get comprehensive DSA intelligence for a user
 * @access  Private
 */
router.get('/', dsaController.getDSAIntelligence.bind(dsaController));

/**
 * @route   PUT /api/readiness/dsa
 * @desc    Update DSA profile data
 * @access  Private
 */
router.put('/', dsaController.updateDSAProfile.bind(dsaController));

/**
 * @route   POST /api/readiness/dsa/sync
 * @desc    Trigger platform sync and recompute DSA intelligence
 * @access  Private
 */
router.post('/sync', dsaController.syncDSAIntelligence.bind(dsaController));

/**
 * @route   GET /api/readiness/dsa/profile
 * @desc    Get DSA profile for a user
 * @access  Private
 */
router.get('/profile', dsaController.getDSAProfile.bind(dsaController));

/**
 * V2 Pattern-Based Mastery Curriculum Routes
 */
router.get('/curriculum', dsaController.getCurriculum.bind(dsaController));
router.get('/topics/:topicId', dsaController.getTopicDetail.bind(dsaController));
router.get('/patterns/:patternId', dsaController.getPatternDetail.bind(dsaController));
router.put('/problems/:canonicalProblemId/progress', dsaController.updateProblemProgress.bind(dsaController));
router.get('/recommendations', dsaController.getRecommendations.bind(dsaController));
router.post('/assessments', dsaController.startAssessment.bind(dsaController));
router.post('/assessments/:sessionId/submit', dsaController.submitAssessment.bind(dsaController));

/**
 * CP-31 Practice Sheet Route
 */
router.get('/cp31', dsaController.getCp31Sheet.bind(dsaController));
router.post('/cp31/problems/:problemKey/sync', dsaController.syncCp31Problem.bind(dsaController));

export default router;
