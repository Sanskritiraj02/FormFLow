import { Form } from '../models/Form.js';
import { Response } from '../models/Response.js';
import { User } from '../models/User.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import {
  submissionRequestSchema,
  validateSubmissionAnswers,
} from '../validators/responseValidator.js';
import { recordServerSubmissionEvent } from '../services/tracking/eventIngestionService.js';

export async function getPublicFormBySlug(req, res, next) {
  try {
    const form = await Form.findOne({ slug: req.params.slug.toLowerCase() }).lean();
    if (!form || form.status === 'draft' || form.status === 'archived') {
      throw new AppError(404, 'FORM_NOT_FOUND', 'This form is not available.');
    }

    if (form.status === 'paused') {
      return sendSuccess(
        res,
        {
          form: {
            id: form._id.toString(),
            slug: form.slug,
            title: form.publishedSnapshot?.title || form.title,
            status: 'paused',
          },
          closed: true,
          closedReason: 'This form is temporarily paused by the creator.',
        },
        'Form is paused.'
      );
    }

    const isPastCloseDate =
      form.settings?.closeAt && new Date(form.settings.closeAt) < new Date();
    if (isPastCloseDate) {
      return sendSuccess(
        res,
        {
          form: {
            id: form._id.toString(),
            slug: form.slug,
            title: form.publishedSnapshot?.title || form.title,
            status: 'closed',
          },
          closed: true,
          closedReason: 'This form has reached its closing date and is no longer accepting responses.',
        },
        'Form is closed.'
      );
    }

    const owner = await User.findById(form.ownerId).select('preferences.ga4MeasurementId').lean();

    const activeSnapshot = form.publishedSnapshot?.fields?.length
      ? form.publishedSnapshot
      : { version: form.version, title: form.title, description: form.description, fields: form.fields };

    // Return ONLY published configuration, never owner analytics or private settings
    return sendSuccess(
      res,
      {
        closed: false,
        form: {
          id: form._id.toString(),
          slug: form.slug,
          status: form.status,
          version: activeSnapshot.version || form.version,
          title: activeSnapshot.title || form.title,
          description: activeSnapshot.description || form.description,
          domainTag: form.domainTag,
          fields: activeSnapshot.fields,
          settings: {
            thankYouMessage: form.settings?.thankYouMessage,
            allowMultipleSubmissions: form.settings?.allowMultipleSubmissions ?? true,
            closeAt: form.settings?.closeAt || null,
            theme: form.settings?.theme || 'indigo',
          },
          ga4MeasurementId: owner?.preferences?.ga4MeasurementId || null,
        },
      },
      'Published form loaded.'
    );
  } catch (err) {
    next(err);
  }
}

export async function submitPublicResponse(req, res, next) {
  try {
    const parsed = submissionRequestSchema.parse(req.body);
    const form = await Form.findOne({ slug: req.params.slug.toLowerCase() });

    if (!form || form.status !== 'published') {
      throw new AppError(404, 'FORM_NOT_ACCEPTING', 'This form is not currently accepting submissions.');
    }

    if (form.settings?.closeAt && new Date(form.settings.closeAt) < new Date()) {
      throw new AppError(409, 'FORM_CLOSED', 'This form has passed its closing date.');
    }

    // Idempotency check by submissionId
    const existing = await Response.findOne({
      formId: form._id,
      submissionId: parsed.submissionId,
    });
    if (existing) {
      return sendSuccess(
        res,
        {
          submissionId: existing.submissionId,
          submittedAt: existing.submittedAt,
          deduplicated: true,
          thankYouMessage: form.settings?.thankYouMessage,
        },
        'Response already recorded.'
      );
    }

    const activeFields = form.publishedSnapshot?.fields?.length
      ? form.publishedSnapshot.fields
      : form.fields;

    const validation = validateSubmissionAnswers(activeFields, parsed.answers);
    if (!validation.valid) {
      throw new AppError(
        422,
        'SUBMISSION_VALIDATION_FAILED',
        'Please correct the highlighted validation errors.',
        validation.errors
      );
    }

    const submittedAt = new Date();
    const response = await Response.create({
      formId: form._id,
      formVersion: form.publishedSnapshot?.version || form.version,
      submissionId: parsed.submissionId,
      answers: validation.normalizedAnswers,
      submittedAt,
      status: 'valid',
      isDemo: false,
    });

    // Non-blocking analytics tracking: never prevent submission if tracking fails
    try {
      await recordServerSubmissionEvent({
        form,
        sessionId: parsed.sessionId,
        submissionId: parsed.submissionId,
        submittedAt,
        reqMeta: {
          userAgent: req.headers['user-agent'],
          referer: req.headers.referer,
        },
      });
    } catch {
      // Intentionally non-blocking per Section 16.4
    }

    return sendSuccess(
      res,
      {
        submissionId: response.submissionId,
        submittedAt: response.submittedAt,
        deduplicated: false,
        thankYouMessage: form.settings?.thankYouMessage,
      },
      'Response submitted successfully.',
      201
    );
  } catch (err) {
    next(err);
  }
}
