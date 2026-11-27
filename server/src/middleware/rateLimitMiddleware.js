import rateLimit from 'express-rate-limit';
import { sendError } from '../utils/apiResponse.js';

const isTest = process.env.NODE_ENV === 'test';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 500 : 40,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) =>
    sendError(res, 429, 'RATE_LIMIT_EXCEEDED', 'Too many authentication attempts. Please try again later.'),
});

export const publicSubmissionRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isTest ? 500 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) =>
    sendError(res, 429, 'RATE_LIMIT_EXCEEDED', 'Too many submissions. Please wait a moment before retrying.'),
});

export const eventTrackingRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isTest ? 2000 : 180,
  keyGenerator: (req) => `${req.ip || 'anon'}:${req.body?.sessionId || 'no-session'}`,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) =>
    sendError(res, 429, 'RATE_LIMIT_EXCEEDED', 'Event rate limit exceeded for this session.'),
});
