import crypto from 'crypto';
import { sendSuccess } from '../utils/apiResponse.js';
import { loadFormAnalyticsDataset } from '../services/analytics/analyticsQueryService.js';
import { AnalyticsSession } from '../models/AnalyticsSession.js';
import { AnalyticsEvent } from '../models/AnalyticsEvent.js';
import { Response } from '../models/Response.js';

export async function getOverviewAnalytics(req, res, next) {
  try {
    const dataset = await loadFormAnalyticsDataset(req.form, req.query);
    return sendSuccess(
      res,
      {
        formId: dataset.formId,
        period: dataset.period,
        source: dataset.source,
        sampleSummary: dataset.sampleSummary,
        lowVolumeWarning: dataset.lowVolumeWarning,
        metrics: dataset.overview,
        deviceBreakdown: dataset.deviceBreakdown,
        sourceBreakdown: dataset.sourceBreakdown,
      },
      'Analytics overview loaded.'
    );
  } catch (err) {
    next(err);
  }
}

export async function getFunnelAnalytics(req, res, next) {
  try {
    const dataset = await loadFormAnalyticsDataset(req.form, req.query);
    return sendSuccess(
      res,
      {
        formId: dataset.formId,
        period: dataset.period,
        source: dataset.source,
        sampleSummary: dataset.sampleSummary,
        lowVolumeWarning: dataset.lowVolumeWarning,
        funnel: dataset.funnel,
      },
      'Funnel analytics loaded.'
    );
  } catch (err) {
    next(err);
  }
}

export async function getFieldsAnalytics(req, res, next) {
  try {
    const dataset = await loadFormAnalyticsDataset(req.form, req.query);
    return sendSuccess(
      res,
      {
        formId: dataset.formId,
        period: dataset.period,
        source: dataset.source,
        sampleSummary: dataset.sampleSummary,
        lowVolumeWarning: dataset.lowVolumeWarning,
        fields: dataset.fieldMetrics,
      },
      'Field analytics loaded.'
    );
  } catch (err) {
    next(err);
  }
}

export async function getTrendsAnalytics(req, res, next) {
  try {
    const dataset = await loadFormAnalyticsDataset(req.form, req.query);
    return sendSuccess(
      res,
      {
        formId: dataset.formId,
        period: dataset.period,
        source: dataset.source,
        sampleSummary: dataset.sampleSummary,
        trends: dataset.trends,
      },
      'Trends analytics loaded.'
    );
  } catch (err) {
    next(err);
  }
}

export async function getInsightsAnalytics(req, res, next) {
  try {
    const dataset = await loadFormAnalyticsDataset(req.form, req.query);
    return sendSuccess(
      res,
      {
        formId: dataset.formId,
        period: dataset.period,
        source: dataset.source,
        sampleSummary: dataset.sampleSummary,
        ...dataset.insightsResult,
      },
      'Smart insights loaded.'
    );
  } catch (err) {
    next(err);
  }
}

/**
 * Generates or clears a clearly-labelled controlled demo dataset matching Section 18.1:
 * 10 views, 8 starts, 5 submissions (62.5% completion), 2 email errors, 3 abandoned sessions (37.5%).
 */
export async function seedControlledTestScenario(req, res, next) {
  try {
    if (req.query.clear === 'true') {
      await Promise.all([
        AnalyticsSession.deleteMany({ formId: req.form._id, isDemo: true }),
        AnalyticsEvent.deleteMany({ formId: req.form._id, isDemo: true }),
        Response.deleteMany({ formId: req.form._id, isDemo: true }),
      ]);
      return sendSuccess(res, { cleared: true }, 'Demo test events cleared for this form.');
    }

    // Clear existing demo data for this form first so it reconciles cleanly
    await Promise.all([
      AnalyticsSession.deleteMany({ formId: req.form._id, isDemo: true }),
      AnalyticsEvent.deleteMany({ formId: req.form._id, isDemo: true }),
      Response.deleteMany({ formId: req.form._id, isDemo: true }),
    ]);

    const fields = req.form.fields || [];
    const firstField = fields[0];
    const emailField = fields.find((f) => f.type === 'email') || fields[1] || firstField;
    const thirdField = fields[2] || emailField;

    const now = new Date();
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const batchId = crypto.randomBytes(3).toString('hex');

    const sessions = [];
    const events = [];
    const responses = [];

    const devices = ['desktop', 'desktop', 'mobile', 'desktop', 'mobile', 'desktop', 'tablet', 'mobile', 'desktop', 'mobile'];
    const sources = ['direct', 'search', 'social', 'direct', 'referral', 'search', 'direct', 'social', 'direct', 'search'];

    for (let i = 1; i <= 10; i++) {
      const sessionId = `demo_sess_${batchId}_${i}`;
      const baseTime = new Date(twoHoursAgo.getTime() + i * 60 * 1000);
      const isStarter = i <= 8;
      const isSubmitter = i <= 5;
      const hasEmailError = i === 4 || i === 6;

      const firstInteractionAt = isStarter ? new Date(baseTime.getTime() + 4000) : null;
      const submittedAt = isSubmitter ? new Date(baseTime.getTime() + (42 + i * 7) * 1000) : null;
      const lastActivityAt = submittedAt || (isStarter ? new Date(baseTime.getTime() + 25000) : baseTime);

      sessions.push({
        sessionId,
        formId: req.form._id,
        startedAt: baseTime,
        firstInteractionAt,
        lastActivityAt,
        submittedAt,
        deviceCategory: devices[i - 1],
        sourceCategory: sources[i - 1],
        consentState: 'accepted',
        eventCount: isSubmitter ? 6 : isStarter ? 4 : 1,
        isDemo: true,
      });

      events.push({
        eventId: `demo_evt_${batchId}_${i}_view`,
        formId: req.form._id,
        sessionId,
        eventName: 'form_view',
        eventTime: baseTime,
        metadata: { deviceCategory: devices[i - 1], pagePath: `/forms/${req.form.slug}` },
        schemaVersion: 1,
        isDemo: true,
      });

      if (isStarter) {
        events.push({
          eventId: `demo_evt_${batchId}_${i}_start`,
          formId: req.form._id,
          sessionId,
          eventName: 'form_start',
          eventTime: firstInteractionAt,
          metadata: { deviceCategory: devices[i - 1], pagePath: `/forms/${req.form.slug}` },
          schemaVersion: 1,
          isDemo: true,
        });

        if (firstField) {
          events.push({
            eventId: `demo_evt_${batchId}_${i}_f1_focus`,
            formId: req.form._id,
            sessionId,
            eventName: 'field_focus',
            fieldId: firstField.fieldId,
            fieldType: firstField.type,
            eventTime: firstInteractionAt,
            metadata: { deviceCategory: devices[i - 1] },
            schemaVersion: 1,
            isDemo: true,
          });
          events.push({
            eventId: `demo_evt_${batchId}_${i}_f1_complete`,
            formId: req.form._id,
            sessionId,
            eventName: 'field_complete',
            fieldId: firstField.fieldId,
            fieldType: firstField.type,
            eventTime: new Date(firstInteractionAt.getTime() + 6000),
            metadata: { deviceCategory: devices[i - 1] },
            schemaVersion: 1,
            isDemo: true,
          });
        }

        if (emailField && emailField.fieldId !== firstField?.fieldId) {
          events.push({
            eventId: `demo_evt_${batchId}_${i}_f2_focus`,
            formId: req.form._id,
            sessionId,
            eventName: 'field_focus',
            fieldId: emailField.fieldId,
            fieldType: emailField.type,
            eventTime: new Date(firstInteractionAt.getTime() + 8000),
            metadata: { deviceCategory: devices[i - 1] },
            schemaVersion: 1,
            isDemo: true,
          });

          if (hasEmailError) {
            events.push({
              eventId: `demo_evt_${batchId}_${i}_f2_err`,
              formId: req.form._id,
              sessionId,
              eventName: 'field_error',
              fieldId: emailField.fieldId,
              fieldType: emailField.type,
              eventTime: new Date(firstInteractionAt.getTime() + 13000),
              metadata: { errorCategory: 'invalid_format', deviceCategory: devices[i - 1] },
              schemaVersion: 1,
              isDemo: true,
            });
          }

          if (isSubmitter) {
            events.push({
              eventId: `demo_evt_${batchId}_${i}_f2_complete`,
              formId: req.form._id,
              sessionId,
              eventName: 'field_complete',
              fieldId: emailField.fieldId,
              fieldType: emailField.type,
              eventTime: new Date(firstInteractionAt.getTime() + 18000),
              metadata: { deviceCategory: devices[i - 1] },
              schemaVersion: 1,
              isDemo: true,
            });
          }
        }

        if (isSubmitter && thirdField && thirdField.fieldId !== emailField?.fieldId) {
          events.push({
            eventId: `demo_evt_${batchId}_${i}_f3_focus`,
            formId: req.form._id,
            sessionId,
            eventName: 'field_focus',
            fieldId: thirdField.fieldId,
            fieldType: thirdField.type,
            eventTime: new Date(firstInteractionAt.getTime() + 21000),
            metadata: { deviceCategory: devices[i - 1] },
            schemaVersion: 1,
            isDemo: true,
          });
          events.push({
            eventId: `demo_evt_${batchId}_${i}_f3_complete`,
            formId: req.form._id,
            sessionId,
            eventName: 'field_complete',
            fieldId: thirdField.fieldId,
            fieldType: thirdField.type,
            eventTime: new Date(firstInteractionAt.getTime() + 28000),
            metadata: { deviceCategory: devices[i - 1] },
            schemaVersion: 1,
            isDemo: true,
          });
        }
      }

      if (isSubmitter) {
        const submissionId = `demo_sub_${batchId}_${i}`;
        events.push({
          eventId: `demo_evt_${batchId}_${i}_submit`,
          formId: req.form._id,
          sessionId,
          eventName: 'form_submit',
          eventTime: submittedAt,
          metadata: { submissionId, deviceCategory: devices[i - 1] },
          schemaVersion: 1,
          isDemo: true,
        });

        const demoAnswers = fields.map((f) => {
          let val = 'Sample value';
          if (f.type === 'email') val = `participant${i}@example.edu`;
          else if (f.type === 'short_text') val = `Participant ${i}`;
          else if (f.type === 'long_text') val = `Looking forward to the session (${i}).`;
          else if (f.type === 'number') val = 20 + i;
          else if ((f.type === 'dropdown' || f.type === 'radio') && f.options?.length) val = f.options[i % f.options.length];
          else if (f.type === 'checkbox' && f.options?.length) val = [f.options[0]];
          else if (f.type === 'date') val = '2026-12-01';
          else if (f.type === 'rating') val = 4 + (i % 2);
          return {
            fieldId: f.fieldId,
            labelSnapshot: f.label,
            fieldType: f.type,
            value: val,
          };
        });

        responses.push({
          formId: req.form._id,
          formVersion: req.form.version,
          submissionId,
          answers: demoAnswers,
          submittedAt,
          status: 'valid',
          isDemo: true,
        });
      }
    }

    await Promise.all([
      AnalyticsSession.insertMany(sessions),
      AnalyticsEvent.insertMany(events),
      Response.insertMany(responses),
    ]);

    return sendSuccess(
      res,
      {
        seeded: true,
        summary: { views: 10, starts: 8, submissions: 5, emailErrors: 2, abandoned: 3 },
      },
      'Controlled demo test scenario (10 views, 8 starts, 5 submissions) created.'
    );
  } catch (err) {
    next(err);
  }
}
