import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Form } from '../models/Form.js';
import { sendError } from '../utils/apiResponse.js';

export const AUTH_COOKIE_NAME = 'formflow_token';

export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
  });
}

export async function requireAuth(req, res, next) {
  try {
    let token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.slice(7);
    }

    if (!token) {
      return sendError(res, 401, 'UNAUTHORIZED', 'Authentication required.');
    }

    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.sub);

    if (!user) {
      return sendError(res, 401, 'UNAUTHORIZED', 'Account no longer exists.');
    }

    if (user.isSuspended) {
      return sendError(
        res,
        403,
        'ACCOUNT_SUSPENDED',
        'This account has been suspended by an administrator.'
      );
    }

    req.user = user;
    next();
  } catch {
    return sendError(res, 401, 'UNAUTHORIZED', 'Invalid or expired session.');
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return sendError(
      res,
      403,
      'FORBIDDEN',
      'Administrator privileges are required for this action.'
    );
  }
  next();
}

export async function requireFormOwnership(req, res, next) {
  try {
    const form = await Form.findById(req.params.id);
    if (!form) {
      return sendError(res, 404, 'FORM_NOT_FOUND', 'Form not found.');
    }

    const isOwner = form.ownerId.toString() === req.user._id.toString();
    if (!isOwner) {
      return sendError(
        res,
        403,
        'FORBIDDEN',
        'You do not have access to this form.'
      );
    }

    req.form = form;
    next();
  } catch {
    return sendError(res, 400, 'INVALID_FORM_ID', 'Invalid form identifier.');
  }
}
