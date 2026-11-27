import { AnalyticsSession } from '../../models/AnalyticsSession.js';
import { AnalyticsEvent } from '../../models/AnalyticsEvent.js';
import { Response } from '../../models/Response.js';
import { env } from '../../config/env.js';
import {
  computeBreakdowns,
  computeDailyTrends,
  computeFieldAnalytics,
  computeFunnel,
  computeOverviewMetrics,
} from './analyticsFormulaService.js';
import { generateFormInsights } from './insightsService.js';

export function parseAnalyticsFilters(query = {}) {
  const now = new Date();
  let toDate = query.to ? new Date(query.to) : new Date(now);
  if (Number.isNaN(toDate.getTime())) toDate = new Date(now);
  // Ensure end of day if date-only string YYYY-MM-DD was provided
  if (typeof query.to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(query.to)) {
    toDate.setUTCHours(23, 59, 59, 999);
  }

  let fromDate;
  if (query.from) {
    fromDate = new Date(query.from);
    if (Number.isNaN(fromDate.getTime())) {
      fromDate = new Date(toDate.getTime() - 29 * 24 * 60 * 60 * 1000);
    }
  } else {
    const days = query.range === '7d' ? 6 : 29;
    fromDate = new Date(toDate.getTime() - days * 24 * 60 * 60 * 1000);
  }
  if (typeof query.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(query.from)) {
    fromDate.setUTCHours(0, 0, 0, 0);
  }

  const deviceCategory =
    query.device && query.device !== 'all' ? query.device : null;
  const sourceCategory =
    query.source && query.source !== 'all' ? query.source : null;
  const dataMode = query.dataMode || 'all'; // 'all' | 'live' | 'demo'

  return { fromDate, toDate, deviceCategory, sourceCategory, dataMode, now };
}

export async function loadFormAnalyticsDataset(form, query = {}) {
  const filters = parseAnalyticsFilters(query);
  const { fromDate, toDate, deviceCategory, sourceCategory, dataMode, now } = filters;

  const sessionFilter = {
    formId: form._id,
    startedAt: { $gte: fromDate, $lte: toDate },
  };
  if (deviceCategory) sessionFilter.deviceCategory = deviceCategory;
  if (sourceCategory) sessionFilter.sourceCategory = sourceCategory;
  if (dataMode === 'live') sessionFilter.isDemo = false;
  if (dataMode === 'demo') sessionFilter.isDemo = true;

  const sessions = await AnalyticsSession.find(sessionFilter).lean();
  const sessionIds = sessions.map((s) => s.sessionId);

  const eventFilter = {
    formId: form._id,
    sessionId: { $in: sessionIds },
  };

  const responseFilter = {
    formId: form._id,
    submittedAt: { $gte: fromDate, $lte: toDate },
  };
  if (dataMode === 'live') responseFilter.isDemo = false;
  if (dataMode === 'demo') responseFilter.isDemo = true;

  // When filtering by device or source, scope responses to matched submitted sessions when possible
  const [events, allResponses] = await Promise.all([
    sessionIds.length ? AnalyticsEvent.find(eventFilter).lean() : [],
    Response.find(responseFilter).lean(),
  ]);

  let responses = allResponses;
  if (deviceCategory || sourceCategory) {
    const submittedInFilter = new Set(
      events
        .filter((e) => e.eventName === 'form_submit' && e.metadata?.submissionId)
        .map((e) => e.metadata.submissionId)
    );
    responses = allResponses.filter((r) => submittedInFilter.has(r.submissionId));
  }

  const inactivityWindowMinutes =
    form.settings?.inactivityWindowMinutes || env.inactivityWindowMinutes || 30;

  const demoSessionsCount = sessions.filter((s) => s.isDemo).length;
  const liveSessionsCount = sessions.filter((s) => !s.isDemo).length;

  const activeFields =
    form.publishedSnapshot?.fields?.length ? form.publishedSnapshot.fields : form.fields;

  const overview = computeOverviewMetrics({
    sessions,
    responses,
    events,
    inactivityWindowMinutes,
    now,
  });

  const fieldMetrics = computeFieldAnalytics({
    fields: activeFields,
    sessions,
    events,
    inactivityWindowMinutes,
    now,
  });

  const funnel = computeFunnel({ overview, fieldMetrics });
  const { deviceBreakdown, sourceBreakdown } = computeBreakdowns(
    sessions,
    inactivityWindowMinutes,
    now
  );
  const trends = computeDailyTrends({
    sessions,
    responses,
    fromDate,
    toDate,
  });

  const insightsResult = generateFormInsights({
    formId: form._id,
    overview,
    fieldMetrics,
    deviceBreakdown,
    now,
  });

  const lowVolumeWarning =
    overview.views < 10
      ? `Only ${overview.views} session${overview.views === 1 ? '' : 's'} observed in this period; treat percentages as directional.`
      : null;

  return {
    formId: form._id.toString(),
    period: {
      from: fromDate.toISOString().slice(0, 10),
      to: toDate.toISOString().slice(0, 10),
      timezone: 'UTC',
    },
    source: 'formflow_first_party',
    sampleSummary: {
      totalSessions: sessions.length,
      liveSessions: liveSessionsCount,
      demoSessions: demoSessionsCount,
      hasDemoData: demoSessionsCount > 0,
    },
    lowVolumeWarning,
    overview,
    funnel,
    fieldMetrics,
    deviceBreakdown,
    sourceBreakdown,
    trends,
    insightsResult,
  };
}
