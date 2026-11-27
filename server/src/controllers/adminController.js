import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Form } from '../models/Form.js';
import { Response } from '../models/Response.js';
import { AnalyticsSession } from '../models/AnalyticsSession.js';
import { AnalyticsEvent } from '../models/AnalyticsEvent.js';
import { AuditLog } from '../models/AuditLog.js';
import { IngestionErrorLog } from '../models/IngestionErrorLog.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';

export async function getAdminOverview(_req, res, next) {
  try {
    const [
      totalUsers,
      suspendedUsers,
      totalForms,
      publishedForms,
      totalResponses,
      totalSessions,
      totalEvents,
      recentIngestionErrors,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isSuspended: true }),
      Form.countDocuments(),
      Form.countDocuments({ status: 'published' }),
      Response.countDocuments(),
      AnalyticsSession.countDocuments(),
      AnalyticsEvent.countDocuments(),
      IngestionErrorLog.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      }),
    ]);

    return sendSuccess(
      res,
      {
        serviceHealth: {
          status: 'healthy',
          databaseState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
          uptimeSeconds: Math.round(process.uptime()),
          timestamp: new Date().toISOString(),
        },
        platformCounts: {
          totalUsers,
          suspendedUsers,
          totalForms,
          publishedForms,
          totalResponses,
          totalSessions,
          totalEvents,
          ingestionErrorsLast24h: recentIngestionErrors,
        },
        privacyNote:
          'Admin overview provides platform-level metadata and health counts only. Individual respondent answers are restricted.',
      },
      'Admin overview loaded.'
    );
  } catch (err) {
    next(err);
  }
}

export async function listUsers(_req, res, next) {
  try {
    const users = await User.find()
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return sendSuccess(res, { users }, 'Users loaded.');
  } catch (err) {
    next(err);
  }
}

export async function toggleUserSuspension(req, res, next) {
  try {
    const target = await User.findById(req.params.id);
    if (!target) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Target user not found.');
    }
    if (target._id.toString() === req.user._id.toString()) {
      throw new AppError(400, 'SELF_SUSPEND_FORBIDDEN', 'You cannot suspend your own administrator account.');
    }

    target.isSuspended = !target.isSuspended;
    await target.save();

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: target.isSuspended ? 'SUSPEND_USER' : 'ACTIVATE_USER',
      targetType: 'User',
      targetId: target._id.toString(),
      details: { targetEmail: target.email, isSuspended: target.isSuspended },
    });

    return sendSuccess(
      res,
      { user: target.toSafeJSON() },
      target.isSuspended ? 'User suspended.' : 'User reactivated.'
    );
  } catch (err) {
    next(err);
  }
}

export async function listFormsMetadata(_req, res, next) {
  try {
    const forms = await Form.find()
      .select('title slug status version domainTag ownerId publishedAt createdAt updatedAt')
      .populate('ownerId', 'name email')
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();
    return sendSuccess(res, { forms }, 'Forms metadata loaded.');
  } catch (err) {
    next(err);
  }
}

export async function listIngestionErrors(_req, res, next) {
  try {
    const errors = await IngestionErrorLog.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return sendSuccess(res, { errors }, 'Ingestion errors loaded.');
  } catch (err) {
    next(err);
  }
}

export async function listAuditLogs(_req, res, next) {
  try {
    const logs = await AuditLog.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return sendSuccess(res, { logs }, 'Audit logs loaded.');
  } catch (err) {
    next(err);
  }
}
