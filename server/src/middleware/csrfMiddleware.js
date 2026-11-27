import crypto from 'crypto';
import { env } from '../config/env.js';
import { sendError } from '../utils/apiResponse.js';

export const CSRF_COOKIE_NAME = 'formflow_csrf';

export function issueCsrfToken(res) {
  const token = crypto.randomBytes(24).toString('hex');
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
  return token;
}

/**
 * Protects cookie-authenticated state-changing endpoints against CSRF.
 * Public respondent endpoints and non-cookie Bearer/test requests pass without CSRF cookie mismatch.
 */
export function csrfProtect(req, res, next) {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }

  // Only enforce double-submit CSRF when auth cookie is actually used without Bearer override
  const hasAuthCookie = Boolean(req.cookies?.formflow_token);
  const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
  if (!hasAuthCookie || hasBearer) {
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.headers['x-csrf-token'];

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return sendError(
      res,
      403,
      'CSRF_VALIDATION_FAILED',
      'Missing or invalid CSRF token.'
    );
  }

  next();
}
