import mongoose from 'mongoose';
import { Form } from '../../models/Form.js';
import { Response } from '../../models/Response.js';
import { AnalyticsSession } from '../../models/AnalyticsSession.js';
import { AnalyticsEvent } from '../../models/AnalyticsEvent.js';
import { IngestionErrorLog } from '../../models/IngestionErrorLog.js';
import { AppError } from '../../utils/apiResponse.js';
import { deriveDeviceCategory, deriveSourceCategory } from '../../utils/deviceAndSource.js';
import { containsForbiddenPiiKey, trackEventSchema } from '../../validators/eventValidator.js';

const MAX_TIME_SKEW_MS = 24 * 60 * 60 * 1000;

async function logIngestionError(formId, eventName, reason, statusCode) {
  try {
    await IngestionErrorLog.create({
      formId: formId ? String(formId).slice(0, 64) : null,
      eventName: eventName ? String(eventName).slice(0, 64) : null,
      reason: String(reason).slice(0, 240),
      statusCode,
    });
  } catch {
    // Non-blocking audit log
  }
}

export async function ingestAnalyticsEvent(rawPayload, reqMeta = {}) {
  // 1. Check payload size/PII keys before parsing
  const piiKey = containsForbiddenPiiKey(rawPayload);
  if (piiKey) {
    await logIngestionError(rawPayload?.formId, rawPayload?.eventName, `Rejected forbidden PII key: ${piiKey}`, 400);
    throw new AppError(400, 'PII_NOT_ALLOWED', `Analytics events must not include raw answers or personal fields ("${piiKey}").`);
  }

  const parsed = trackEventSchema.safeParse(rawPayload);
  if (!parsed.success) {
    const msg = parsed.error.errors?.[0]?.message || 'Invalid event payload.';
    await logIngestionError(rawPayload?.formId, rawPayload?.eventName, msg, 400);
    throw new AppError(400, 'INVALID_EVENT_PAYLOAD', msg, parsed.error.errors);
  }

  const data = parsed.data;

  if (!mongoose.Types.ObjectId.isValid(data.formId)) {
    await logIngestionError(data.formId, data.eventName, 'Invalid formId format', 400);
    throw new AppError(400, 'INVALID_FORM_ID', 'Invalid formId.');
  }

  // 2. Validate form exists and is published
  const form = await Form.findById(data.formId);
  if (!form || form.status !== 'published') {
    await logIngestionError(data.formId, data.eventName, 'Form not found or not published for public tracking', 403);
    throw new AppError(403, 'FORM_NOT_TRACKABLE', 'Form is not published for public tracking.');
  }

  // 3. Validate fieldId belongs to published form definition
  const activeFields = form.publishedSnapshot?.fields?.length ? form.publishedSnapshot.fields : form.fields;
  if (data.fieldId) {
    const matchedField = activeFields.find((f) => f.fieldId === data.fieldId);
    if (!matchedField) {
      await logIngestionError(data.formId, data.eventName, `Unknown fieldId: ${data.fieldId}`, 400);
      throw new AppError(400, 'UNKNOWN_FIELD_ID', 'fieldId does not belong to the published form version.');
    }
  }

  // 4. Deduplicate using eventId
  const existingEvent = await AnalyticsEvent.findOne({ eventId: data.eventId });
  if (existingEvent) {
    return {
      eventId: existingEvent.eventId,
      deduplicated: true,
    };
  }

  // 5. Verify form_submit events correspond to a real submission when sent via tracking endpoint
  if (data.eventName === 'form_submit') {
    const submissionId = rawPayload?.metadata?.submissionId;
    if (!submissionId) {
      throw new AppError(400, 'SUBMISSION_ID_REQUIRED', 'form_submit requires an accepted submissionId.');
    }
    const existingResp = await Response.findOne({ formId: form._id, submissionId });
    if (!existingResp) {
      throw new AppError(403, 'UNVERIFIED_SUBMISSION', 'form_submit can only be recorded after an accepted submission.');
    }
  }

  // 6. Validate event timestamp within reasonable skew
  const now = new Date();
  let eventTime = now;
  if (data.eventTime) {
    const candidate = new Date(data.eventTime);
    if (!Number.isNaN(candidate.getTime()) && Math.abs(now.getTime() - candidate.getTime()) <= MAX_TIME_SKEW_MS) {
      eventTime = candidate;
    }
  }

  // 7. Derive coarse device and source categories server-side
  const deviceCategory =
    deriveDeviceCategory(reqMeta.userAgent) !== 'unknown'
      ? deriveDeviceCategory(reqMeta.userAgent)
      : data.metadata?.deviceCategory || 'unknown';
  const sourceCategory = deriveSourceCategory(
    reqMeta.referer || data.metadata?.referrer || '',
    data.metadata?.sourceHint || ''
  );

  // 8. Enforce session deduplication rules for form_view and form_start
  let session = await AnalyticsSession.findOne({
    sessionId: data.sessionId,
    formId: form._id,
  });

  if (data.eventName === 'form_view' && session) {
    // Check if form_view was already recorded for this session
    const priorView = await AnalyticsEvent.findOne({
      formId: form._id,
      sessionId: data.sessionId,
      eventName: 'form_view',
    });
    if (priorView) {
      return {
        eventId: data.eventId,
        deduplicated: true,
        reason: 'form_view_already_recorded_for_session',
      };
    }
  }

  if (data.eventName === 'form_start' && session?.firstInteractionAt) {
    return {
      eventId: data.eventId,
      deduplicated: true,
      reason: 'form_start_already_recorded_for_session',
    };
  }

  if (!session) {
    session = await AnalyticsSession.create({
      sessionId: data.sessionId,
      formId: form._id,
      startedAt: eventTime,
      firstInteractionAt: data.eventName === 'form_start' ? eventTime : null,
      lastActivityAt: eventTime,
      submittedAt: null,
      deviceCategory,
      sourceCategory,
      consentState: data.metadata?.consentState || 'accepted',
      eventCount: 1,
      isDemo: false,
    });
  } else {
    session.lastActivityAt = eventTime > session.lastActivityAt ? eventTime : session.lastActivityAt;
    if (data.eventName === 'form_start' && !session.firstInteractionAt) {
      session.firstInteractionAt = eventTime;
    }
    session.eventCount = (session.eventCount || 0) + 1;
    await session.save();
  }

  const created = await AnalyticsEvent.create({
    eventId: data.eventId,
    formId: form._id,
    sessionId: data.sessionId,
    eventName: data.eventName,
    fieldId: data.fieldId || null,
    fieldType: data.fieldType || null,
    eventTime,
    metadata: {
      errorCategory: data.metadata?.errorCategory || null,
      deviceCategory,
      pagePath: data.metadata?.pagePath || `/forms/${form.slug}`,
      submissionId: null,
      derivationWindow: null,
    },
    schemaVersion: 1,
    isDemo: false,
  });

  return {
    eventId: created.eventId,
    deduplicated: false,
  };
}

/**
 * Server-side recording of form_submit when a valid response is saved.
 * Non-blocking: caller catches errors so submission never fails due to analytics.
 */
export async function recordServerSubmissionEvent({
  form,
  sessionId,
  submissionId,
  submittedAt,
  reqMeta = {},
}) {
  if (!sessionId) return;

  const eventId = `evt_sub_${submissionId}`;
  const existing = await AnalyticsEvent.findOne({ eventId });
  if (existing) return;

  const deviceCategory = deriveDeviceCategory(reqMeta.userAgent);
  const sourceCategory = deriveSourceCategory(reqMeta.referer || '', '');

  let session = await AnalyticsSession.findOne({
    sessionId,
    formId: form._id,
  });

  if (!session) {
    session = await AnalyticsSession.create({
      sessionId,
      formId: form._id,
      startedAt: submittedAt,
      firstInteractionAt: submittedAt,
      lastActivityAt: submittedAt,
      submittedAt,
      deviceCategory,
      sourceCategory,
      consentState: 'accepted',
      eventCount: 1,
      isDemo: false,
    });
  } else {
    session.submittedAt = submittedAt;
    session.lastActivityAt = submittedAt > session.lastActivityAt ? submittedAt : session.lastActivityAt;
    if (!session.firstInteractionAt) {
      session.firstInteractionAt = session.startedAt || submittedAt;
    }
    session.eventCount = (session.eventCount || 0) + 1;
    await session.save();
  }

  await AnalyticsEvent.create({
    eventId,
    formId: form._id,
    sessionId,
    eventName: 'form_submit',
    fieldId: null,
    fieldType: null,
    eventTime: submittedAt,
    metadata: {
      errorCategory: null,
      deviceCategory: session.deviceCategory || deviceCategory,
      pagePath: `/forms/${form.slug}`,
      submissionId,
      derivationWindow: null,
    },
    schemaVersion: 1,
    isDemo: false,
  });
}
