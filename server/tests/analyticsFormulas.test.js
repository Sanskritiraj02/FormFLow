import { describe, expect, it } from 'vitest';
import {
  computeFieldAnalytics,
  computeOverviewMetrics,
  safeRate,
} from '../src/services/analytics/analyticsFormulaService.js';
import { generateFormInsights } from '../src/services/analytics/insightsService.js';

describe('Analytics Formulas (Section 11 & 18.1)', () => {
  it('returns null instead of NaN or Infinity when denominator is 0', () => {
    expect(safeRate(0, 0)).toBeNull();
    expect(safeRate(5, 0)).toBeNull();
    expect(safeRate(5, 8)).toBe(62.5);
  });

  it('reconciles the Section 18.1 controlled 10-session test scenario', () => {
    const now = new Date('2026-11-27T10:00:00.000Z');
    const twoHoursAgo = new Date('2026-11-27T08:00:00.000Z');

    const fields = [
      { fieldId: 'name', label: 'Name', type: 'short_text', required: true, order: 0 },
      { fieldId: 'email', label: 'Email', type: 'email', required: true, order: 1 },
      { fieldId: 'dept', label: 'Department', type: 'dropdown', required: true, order: 2 },
    ];

    const sessions = [];
    const responses = [];
    const events = [];

    for (let i = 1; i <= 10; i++) {
      const sessionId = `s_${i}`;
      const started = i <= 8;
      const submitted = i <= 5;
      const startTime = new Date(twoHoursAgo.getTime() + 5000);
      const submitTime = submitted ? new Date(twoHoursAgo.getTime() + 65000) : null;

      sessions.push({
        sessionId,
        startedAt: twoHoursAgo,
        firstInteractionAt: started ? startTime : null,
        lastActivityAt: submitted ? submitTime : new Date(twoHoursAgo.getTime() + 20000),
        submittedAt: submitTime,
        deviceCategory: i % 2 === 0 ? 'mobile' : 'desktop',
      });

      events.push({ eventName: 'form_view', sessionId, eventTime: twoHoursAgo });
      if (started) {
        events.push({ eventName: 'form_start', sessionId, eventTime: startTime });
        events.push({ eventName: 'field_focus', sessionId, fieldId: 'name', fieldType: 'short_text', eventTime: startTime });
        events.push({ eventName: 'field_complete', sessionId, fieldId: 'name', fieldType: 'short_text', eventTime: new Date(startTime.getTime() + 3000) });
        events.push({ eventName: 'field_focus', sessionId, fieldId: 'email', fieldType: 'email', eventTime: new Date(startTime.getTime() + 4000) });
        if (i === 4 || i === 6) {
          events.push({
            eventName: 'field_error',
            sessionId,
            fieldId: 'email',
            fieldType: 'email',
            eventTime: new Date(startTime.getTime() + 8000),
            metadata: { errorCategory: 'invalid_format' },
          });
        }
      }
      if (submitted) {
        events.push({ eventName: 'field_complete', sessionId, fieldId: 'email', fieldType: 'email', eventTime: new Date(startTime.getTime() + 12000) });
        events.push({ eventName: 'form_submit', sessionId, eventTime: submitTime });
        responses.push({ submissionId: `sub_${i}`, status: 'valid', submittedAt: submitTime });
      }
    }

    const overview = computeOverviewMetrics({
      sessions,
      responses,
      events,
      inactivityWindowMinutes: 30,
      now,
    });

    expect(overview.views).toBe(10);
    expect(overview.starts).toBe(8);
    expect(overview.submissions).toBe(5);
    expect(overview.startRate).toBe(80);
    expect(overview.completionRate).toBe(62.5);
    expect(overview.viewToSubmitRate).toBe(50);
    expect(overview.estimatedAbandonmentCount).toBe(3);
    expect(overview.abandonmentRate).toBe(37.5);
    expect(overview.avgCompletionTimeSeconds).toBe(60);

    const fieldMetrics = computeFieldAnalytics({
      fields,
      sessions,
      events,
      inactivityWindowMinutes: 30,
      now,
    });

    const emailReport = fieldMetrics.find((f) => f.fieldId === 'email');
    expect(emailReport.reachedSessions).toBe(8);
    expect(emailReport.errorSessions).toBe(2);
    expect(emailReport.fieldErrorRate).toBe(25);
    expect(emailReport.exitAfterFieldCount).toBe(3);
    expect(emailReport.exitSummary).toBe('3 sessions ended after this field was reached.');
  });

  it('respects minimum sample threshold in Smart Insights Engine', () => {
    const lowSample = generateFormInsights({
      formId: 'f1',
      overview: { views: 8, starts: 8, submittedSessions: 2, completionRate: 25, medianCompletionTimeSeconds: 40, avgCompletionTimeSeconds: 40 },
      fieldMetrics: [{ fieldId: 'email', label: 'Email', required: true, reachedSessions: 8, errorSessions: 4, fieldErrorRate: 50, errorCategories: { invalid_format: 4 }, exitAfterFieldCount: 2, exitAssociationRate: 25 }],
      deviceBreakdown: [],
    });

    expect(lowSample.insights).toHaveLength(0);
    expect(lowSample.lowVolumeNotice).toContain('Only 8 sessions');

    const sufficientSample = generateFormInsights({
      formId: 'f1',
      overview: { views: 40, starts: 35, submittedSessions: 12, completionRate: 34.29, medianCompletionTimeSeconds: 210, avgCompletionTimeSeconds: 200 },
      fieldMetrics: [
        { fieldId: 'email', label: 'Email', required: true, reachedSessions: 20, errorSessions: 6, fieldErrorRate: 30, errorCategories: { invalid_format: 6 }, exitAfterFieldCount: 2, exitAssociationRate: 10 },
      ],
      deviceBreakdown: [
        { deviceCategory: 'mobile', starts: 10, abandonmentRate: 60 },
        { deviceCategory: 'desktop', starts: 10, abandonmentRate: 20 },
      ],
    });

    const types = sufficientSample.insights.map((i) => i.type);
    expect(types).toContain('LOW_COMPLETION_RATE');
    expect(types).toContain('HIGH_FIELD_ERROR_RATE');
    expect(types).toContain('MOBILE_HIGH_ABANDONMENT');
    expect(types).toContain('HIGH_MEDIAN_COMPLETION_TIME');
  });
});
