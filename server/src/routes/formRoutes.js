import { Router } from 'express';
import {
  createForm,
  deleteForm,
  exportResponsesCsv,
  getForm,
  listForms,
  listResponses,
  pauseForm,
  publishForm,
  updateForm,
} from '../controllers/formController.js';
import {
  getFieldsAnalytics,
  getFunnelAnalytics,
  getInsightsAnalytics,
  getOverviewAnalytics,
  getTrendsAnalytics,
  seedControlledTestScenario,
} from '../controllers/analyticsController.js';
import { requireAuth, requireFormOwnership } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);

router.get('/', listForms);
router.post('/', createForm);

router.get('/:id', requireFormOwnership, getForm);
router.patch('/:id', requireFormOwnership, updateForm);
router.delete('/:id', requireFormOwnership, deleteForm);
router.post('/:id/publish', requireFormOwnership, publishForm);
router.post('/:id/pause', requireFormOwnership, pauseForm);

// Responses & exports (strictly owner-scoped)
router.get('/:id/responses', requireFormOwnership, listResponses);
router.get('/:id/exports/responses', requireFormOwnership, exportResponsesCsv);

// First-party analytics endpoints (strictly owner-scoped)
router.get('/:id/analytics/overview', requireFormOwnership, getOverviewAnalytics);
router.get('/:id/analytics/funnel', requireFormOwnership, getFunnelAnalytics);
router.get('/:id/analytics/fields', requireFormOwnership, getFieldsAnalytics);
router.get('/:id/analytics/trends', requireFormOwnership, getTrendsAnalytics);
router.get('/:id/analytics/insights', requireFormOwnership, getInsightsAnalytics);
router.post('/:id/analytics/demo-scenario', requireFormOwnership, seedControlledTestScenario);

export default router;
