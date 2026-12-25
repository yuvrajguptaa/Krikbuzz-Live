import { Router } from 'express';
import { signup, login, me } from '../controllers/authController.js';
import { validateBody } from '../middleware/errorHandler.js';
import { authenticate } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimits.js';
import { signupSchema, loginSchema } from '../utils/validators.js';

const router = Router();

router.post('/signup', authRateLimiter, validateBody(signupSchema), signup);
router.post('/login', authRateLimiter, validateBody(loginSchema), login);
router.get('/me', authenticate, me);

export default router;
