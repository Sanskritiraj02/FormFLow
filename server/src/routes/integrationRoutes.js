import { Router } from 'express';
import { getGa4Report } from '../controllers/ga4Controller.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/ga4/report', requireAuth, getGa4Report);

export default router;
