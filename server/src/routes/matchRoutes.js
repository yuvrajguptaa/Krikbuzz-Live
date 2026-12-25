import { Router } from 'express';
import {
  listMatches,
  getMatch,
  getBallsSince,
  getSummaries,
  simulateBall,
} from '../controllers/matchController.js';
import {
  createPrediction,
  fetchLeaderboard,
  fetchMyPredictions,
} from '../controllers/predictionController.js';
import { sendChatMessage, listChatMessages } from '../controllers/chatController.js';
import { askMatchQuestion } from '../controllers/askController.js';
import { authenticate, optionalAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/errorHandler.js';
import {
  predictionSchema,
  chatSchema,
  askSchema,
  simulateSchema,
} from '../utils/validators.js';

const router = Router();

// Public match reads
router.get('/', listMatches);
router.get('/:id', getMatch);
router.get('/:id/balls', getBallsSince);
router.get('/:id/leaderboard', optionalAuth, fetchLeaderboard);
router.get('/:id/chat', listChatMessages);
router.get('/:id/summaries', getSummaries);

// Authenticated fan interactions
router.post('/:id/predictions', authenticate, validateBody(predictionSchema), createPrediction);
router.get('/:id/predictions/me', authenticate, fetchMyPredictions);
router.post('/:id/chat', authenticate, validateBody(chatSchema), sendChatMessage);
router.post('/:id/ask', optionalAuth, validateBody(askSchema), askMatchQuestion);

// Admin-only simulation endpoint
router.post(
  '/:id/simulate',
  authenticate,
  requireRole('admin'),
  validateBody(simulateSchema),
  simulateBall
);

export default router;
