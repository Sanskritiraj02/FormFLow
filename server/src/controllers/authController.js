import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { User } from '../models/User.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import {
  clearAuthCookie,
  setAuthCookie,
  signAuthToken,
} from '../middleware/authMiddleware.js';
import { issueCsrfToken } from '../middleware/csrfMiddleware.js';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateGa4SettingsSchema,
  updateProfileSchema,
} from '../validators/authValidator.js';
import { sanitizeText } from '../utils/sanitize.js';

const BCRYPT_ROUNDS = 10;

export async function register(req, res, next) {
  try {
    const parsed = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: parsed.email });
    if (existing) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(parsed.password, BCRYPT_ROUNDS);
    const user = await User.create({
      name: sanitizeText(parsed.name),
      email: parsed.email,
      passwordHash,
      role: 'creator',
      isVerified: true,
    });

    const token = signAuthToken(user);
    setAuthCookie(res, token);
    const csrfToken = issueCsrfToken(res);

    return sendSuccess(
      res,
      { user: user.toSafeJSON(), csrfToken },
      'Account created successfully.',
      201
    );
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const parsed = loginSchema.parse(req.body);
    const user = await User.findOne({ email: parsed.email });

    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    if (user.isSuspended) {
      throw new AppError(403, 'ACCOUNT_SUSPENDED', 'This account has been suspended by an administrator.');
    }

    const valid = await bcrypt.compare(parsed.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const token = signAuthToken(user);
    setAuthCookie(res, token);
    const csrfToken = issueCsrfToken(res);

    return sendSuccess(
      res,
      { user: user.toSafeJSON(), csrfToken },
      'Authenticated successfully.'
    );
  } catch (err) {
    next(err);
  }
}

export async function logout(_req, res) {
  clearAuthCookie(res);
  return sendSuccess(res, {}, 'Logged out successfully.');
}

export async function getMe(req, res) {
  const csrfToken = req.cookies?.formflow_csrf || issueCsrfToken(res);
  return sendSuccess(res, { user: req.user.toSafeJSON(), csrfToken }, 'Current user loaded.');
}

export async function updateProfile(req, res, next) {
  try {
    const parsed = updateProfileSchema.parse(req.body);
    if (parsed.name) {
      req.user.name = sanitizeText(parsed.name);
    }
    if (parsed.preferences) {
      req.user.preferences = {
        ...req.user.preferences?.toObject?.() || req.user.preferences || {},
        ...parsed.preferences,
      };
    }
    await req.user.save();
    return sendSuccess(res, { user: req.user.toSafeJSON() }, 'Profile updated.');
  } catch (err) {
    next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    const parsed = changePasswordSchema.parse(req.body);
    const valid = await bcrypt.compare(parsed.currentPassword, req.user.passwordHash);
    if (!valid) {
      throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect.');
    }

    req.user.passwordHash = await bcrypt.hash(parsed.newPassword, BCRYPT_ROUNDS);
    await req.user.save();

    return sendSuccess(res, {}, 'Password updated successfully.');
  } catch (err) {
    next(err);
  }
}

export async function updateGa4Settings(req, res, next) {
  try {
    const parsed = updateGa4SettingsSchema.parse(req.body);
    req.user.preferences = {
      ...req.user.preferences?.toObject?.() || req.user.preferences || {},
      ga4PropertyId: parsed.ga4PropertyId,
      ga4MeasurementId: parsed.ga4MeasurementId.toUpperCase(),
    };
    await req.user.save();
    return sendSuccess(res, { user: req.user.toSafeJSON() }, 'GA4 integration settings saved.');
  } catch (err) {
    next(err);
  }
}

export async function requestPasswordReset(req, res) {
  // Safe non-enumerating response for demo / local environment
  const token = crypto.randomBytes(16).toString('hex');
  void token;
  return sendSuccess(
    res,
    { emailRequested: Boolean(req.body?.email) },
    'If an account exists for that email, password reset instructions have been queued.'
  );
}
