import { Router } from 'express';
import {
  getAdminOverview,
  listAuditLogs,
  listFormsMetadata,
  listIngestionErrors,
  listUsers,
  toggleUserSuspension,
} from '../controllers/adminController.js';
import { requireAdmin, requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/overview', getAdminOverview);
router.get('/users', listUsers);
router.patch('/users/:id/suspend', toggleUserSuspension);
router.get('/forms', listFormsMetadata);
router.get('/ingestion-errors', listIngestionErrors);
router.get('/audit-logs', listAuditLogs);

export default router;
