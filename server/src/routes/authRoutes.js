import { Router } from 'express';
import {
  changePassword,
  getMe,
  login,
  logout,
  register,
  requestPasswordReset,
  updateGa4Settings,
  updateProfile,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { authRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.post('/register', authRateLimiter, register);
router.post('/login', authRateLimiter, login);
router.post('/forgot-password', authRateLimiter, requestPasswordReset);
router.post('/logout', requireAuth, logout);
router.get('/me', requireAuth, getMe);
router.patch('/profile', requireAuth, updateProfile);
router.patch('/password', requireAuth, changePassword);
router.patch('/ga4', requireAuth, updateGa4Settings);

export default router;
