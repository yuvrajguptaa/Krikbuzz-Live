import { Router } from 'express';
import { getAdminOverview, controlSimulator } from '../controllers/adminController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, requireRole('admin'));
router.get('/overview', getAdminOverview);
router.post('/simulator/control', controlSimulator);

export default router;
