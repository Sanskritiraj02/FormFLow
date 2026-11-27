import { Router } from 'express';
import { trackEvent } from '../controllers/eventController.js';
import { eventTrackingRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.post('/track', eventTrackingRateLimiter, trackEvent);

export default router;
