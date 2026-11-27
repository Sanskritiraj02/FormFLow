import { Router } from 'express';
import {
  getPublicFormBySlug,
  submitPublicResponse,
} from '../controllers/publicFormController.js';
import { publicSubmissionRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.get('/forms/:slug', getPublicFormBySlug);
router.post('/forms/:slug/responses', publicSubmissionRateLimiter, submitPublicResponse);

export default router;
