/**
 * Pure analytics formula calculations matching Section 11 of the FormFlow specification.
 * Handles zero denominators cleanly by returning null (never NaN or Infinity).
 */

export function safeRate(numerator, denominator) {
  if (!denominator || denominator <= 0) return null;
  return Number(((numerator / denominator) * 100).toFixed(2));
}

export function computeMedian(sortedNumbers) {
  if (!sortedNumbers.length) return null;
  const mid = Math.floor(sortedNumbers.length / 2);
  if (sortedNumbers.length % 2 === 0) {
    return Number(((sortedNumbers[mid - 1] + sortedNumbers[mid]) / 2).toFixed(2));
  }
  return Number(sortedNumbers[mid].toFixed(2));
}

export function isSessionAbandoned(session, inactivityWindowMinutes = 30, now = new Date()) {
  if (!session.firstInteractionAt) return false;
  if (session.submittedAt) return false;
  const lastActivity = new Date(session.lastActivityAt || session.firstInteractionAt);
  const windowMs = inactivityWindowMinutes * 60 * 1000;
  return now.getTime() - lastActivity.getTime() >= windowMs;
}

export function computeOverviewMetrics({
  sessions = [],
  responses = [],
  events = [],
  inactivityWindowMinutes = 30,
  now = new Date(),
}) {
  // Deduplicate sessions by sessionId
  const uniqueSessionMap = new Map();
  for (const s of sessions) {
    if (!uniqueSessionMap.has(s.sessionId)) {
      uniqueSessionMap.set(s.sessionId, s);
    }
  }
  const uniqueSessions = Array.from(uniqueSessionMap.values());

  // Determine viewed sessions (explicit form_view event or session record)
  const viewedSessionIds = new Set();
  const startedSessionIds = new Set();
  const submittedSessionIds = new Set();

  for (const ev of events) {
    if (ev.eventName === 'form_view') viewedSessionIds.add(ev.sessionId);
    if (ev.eventName === 'form_start') startedSessionIds.add(ev.sessionId);
    if (ev.eventName === 'form_submit') submittedSessionIds.add(ev.sessionId);
  }

  for (const s of uniqueSessions) {
    viewedSessionIds.add(s.sessionId);
    if (s.firstInteractionAt) startedSessionIds.add(s.sessionId);
    if (s.submittedAt) submittedSessionIds.add(s.sessionId);
  }

  // Deduplicate accepted responses by submissionId
  const validResponseIds = new Set();
  for (const r of responses) {
    if (r.status !== 'flagged') {
      validResponseIds.add(r.submissionId);
    }
  }

  const views = viewedSessionIds.size;
  const starts = startedSessionIds.size;
  const submissions = validResponseIds.size;
  const submittedSessions = submittedSessionIds.size;

  const abandonedSessions = uniqueSessions.filter((s) =>
    isSessionAbandoned(s, inactivityWindowMinutes, now)
  );
  const estimatedAbandonmentCount = abandonedSessions.length;

  const activeIncompleteCount = uniqueSessions.filter(
    (s) => s.firstInteractionAt && !s.submittedAt && !isSessionAbandoned(s, inactivityWindowMinutes, now)
  ).length;

  // Average & median completion time (submittedAt - first form_start) for valid completed sessions
  const completionDurationsSec = [];
  for (const s of uniqueSessions) {
    if (s.submittedAt && s.firstInteractionAt) {
      const diffMs = new Date(s.submittedAt).getTime() - new Date(s.firstInteractionAt).getTime();
      if (diffMs >= 0) {
        completionDurationsSec.push(diffMs / 1000);
      }
    }
  }
  completionDurationsSec.sort((a, b) => a - b);

  const avgCompletionTimeSeconds = completionDurationsSec.length
    ? Number(
        (
          completionDurationsSec.reduce((sum, val) => sum + val, 0) /
          completionDurationsSec.length
        ).toFixed(2)
      )
    : null;

  const medianCompletionTimeSeconds = computeMedian(completionDurationsSec);

  return {
    views,
    starts,
    submissions,
    submittedSessions,
    startRate: safeRate(starts, views),
    completionRate: safeRate(submittedSessions, starts),
    viewToSubmitRate: safeRate(submittedSessions, views),
    estimatedAbandonmentCount,
    activeIncompleteCount,
    abandonmentRate: safeRate(estimatedAbandonmentCount, starts),
    avgCompletionTimeSeconds,
    medianCompletionTimeSeconds,
    inactivityWindowMinutes,
  };
}

export function computeFunnel({ overview, fieldMetrics }) {
  const stages = [
    {
      stage: 'form_view',
      label: 'Viewed Form',
      count: overview.views,
      conversionFromPrevious: overview.views > 0 ? 100 : null,
      conversionFromViews: overview.views > 0 ? 100 : null,
    },
    {
      stage: 'form_start',
      label: 'Started Form',
      count: overview.starts,
      conversionFromPrevious: safeRate(overview.starts, overview.views),
      conversionFromViews: safeRate(overview.starts, overview.views),
    },
    {
      stage: 'form_submit',
      label: 'Submitted Form',
      count: overview.submittedSessions,
      conversionFromPrevious: safeRate(overview.submittedSessions, overview.starts),
      conversionFromViews: safeRate(overview.submittedSessions, overview.views),
    },
  ];

  const fieldProgression = fieldMetrics.map((f) => ({
    fieldId: f.fieldId,
    label: f.label,
    type: f.type,
    required: f.required,
    reachedSessions: f.reachedSessions,
    completedSessions: f.completedSessions,
    completionRate: f.fieldCompletionRate,
  }));

  return {
    stages,
    fieldProgression,
    note: 'Field progression reflects observed sessions that interacted with each field, not a strict linear requirement when optional fields can be skipped or revisited.',
  };
}

export function computeFieldAnalytics({
  fields = [],
  sessions = [],
  events = [],
  inactivityWindowMinutes = 30,
  now = new Date(),
}) {
  const orderedFields = [...fields].sort((a, b) => a.order - b.order);
  const fieldOrderMap = new Map(orderedFields.map((f, idx) => [f.fieldId, idx]));
  const sessionMap = new Map(sessions.map((s) => [s.sessionId, s]));

  // Group events by sessionId for time-on-field and progression analysis
  const eventsBySession = new Map();
  for (const ev of events) {
    if (!eventsBySession.has(ev.sessionId)) eventsBySession.set(ev.sessionId, []);
    eventsBySession.get(ev.sessionId).push(ev);
  }
  for (const list of eventsBySession.values()) {
    list.sort((a, b) => new Date(a.eventTime) - new Date(b.eventTime));
  }

  return orderedFields.map((field, fieldIndex) => {
    const reachedSessions = new Set();
    const completedSessions = new Set();
    const errorSessions = new Set();
    const errorCategories = {};
    let totalErrors = 0;
    const fieldDurationsSec = [];

    for (const [sessionId, sessionEvents] of eventsBySession.entries()) {
      let lastFocusTime = null;
      let sessionErrorCount = 0;

      for (const ev of sessionEvents) {
        if (ev.fieldId !== field.fieldId) continue;

        if (
          ev.eventName === 'field_focus' ||
          ev.eventName === 'field_complete' ||
          ev.eventName === 'field_error' ||
          ev.eventName === 'field_blur'
        ) {
          reachedSessions.add(sessionId);
        }

        if (ev.eventName === 'field_focus') {
          lastFocusTime = new Date(ev.eventTime).getTime();
        }

        if (ev.eventName === 'field_blur' && lastFocusTime !== null) {
          const diff = (new Date(ev.eventTime).getTime() - lastFocusTime) / 1000;
          if (diff >= 0 && diff <= 1800) {
            fieldDurationsSec.push(diff);
          }
          lastFocusTime = null;
        }

        if (ev.eventName === 'field_complete') {
          completedSessions.add(sessionId);
          if (lastFocusTime !== null) {
            const diff = (new Date(ev.eventTime).getTime() - lastFocusTime) / 1000;
            if (diff >= 0 && diff <= 1800) {
              fieldDurationsSec.push(diff);
            }
            lastFocusTime = null;
          }
        }

        if (ev.eventName === 'field_error') {
          errorSessions.add(sessionId);
          totalErrors += 1;
          sessionErrorCount += 1;
          const cat = ev.metadata?.errorCategory || 'validation_error';
          errorCategories[cat] = (errorCategories[cat] || 0) + 1;
        }
      }
      void sessionErrorCount;
    }

    // Field-level drop-off: sessions that reached this field, did not reach any later field,
    // did not submit, and are past the inactivity window.
    let exitAfterFieldCount = 0;
    for (const sessionId of reachedSessions) {
      const s = sessionMap.get(sessionId);
      if (!s || s.submittedAt) continue;
      if (!isSessionAbandoned(s, inactivityWindowMinutes, now)) continue;

      const sessionEvents = eventsBySession.get(sessionId) || [];
      const reachedLaterField = sessionEvents.some(
        (ev) => ev.fieldId && (fieldOrderMap.get(ev.fieldId) ?? -1) > fieldIndex
      );
      if (!reachedLaterField) {
        exitAfterFieldCount += 1;
      }
    }

    const reachedCount = reachedSessions.size;
    const completedCount = completedSessions.size;
    const errorSessionCount = errorSessions.size;

    const avgTimeSeconds = fieldDurationsSec.length
      ? Number(
          (
            fieldDurationsSec.reduce((a, b) => a + b, 0) / fieldDurationsSec.length
          ).toFixed(2)
        )
      : null;

    return {
      fieldId: field.fieldId,
      label: field.label,
      type: field.type,
      required: field.required,
      order: field.order,
      reachedSessions: reachedCount,
      completedSessions: completedCount,
      errorSessions: errorSessionCount,
      totalErrors,
      errorCategories,
      fieldCompletionRate: safeRate(completedCount, reachedCount),
      fieldErrorRate: safeRate(errorSessionCount, reachedCount),
      avgTimeSeconds,
      exitAfterFieldCount,
      exitAssociationRate: safeRate(exitAfterFieldCount, reachedCount),
      exitSummary: `${exitAfterFieldCount} session${exitAfterFieldCount === 1 ? '' : 's'} ended after this field was reached.`,
    };
  });
}

export function computeBreakdowns(sessions = [], inactivityWindowMinutes = 30, now = new Date()) {
  const byDevice = {};
  const bySource = {};

  for (const s of sessions) {
    const dev = s.deviceCategory || 'unknown';
    if (!byDevice[dev]) {
      byDevice[dev] = { deviceCategory: dev, views: 0, starts: 0, submissions: 0, abandoned: 0 };
    }
    byDevice[dev].views += 1;
    if (s.firstInteractionAt) byDevice[dev].starts += 1;
    if (s.submittedAt) byDevice[dev].submissions += 1;
    if (isSessionAbandoned(s, inactivityWindowMinutes, now)) byDevice[dev].abandoned += 1;

    const src = s.sourceCategory || 'unknown';
    if (!bySource[src]) {
      bySource[src] = { sourceCategory: src, views: 0, starts: 0, submissions: 0, abandoned: 0 };
    }
    bySource[src].views += 1;
    if (s.firstInteractionAt) bySource[src].starts += 1;
    if (s.submittedAt) bySource[src].submissions += 1;
    if (isSessionAbandoned(s, inactivityWindowMinutes, now)) bySource[src].abandoned += 1;
  }

  const deviceBreakdown = Object.values(byDevice).map((d) => ({
    ...d,
    completionRate: safeRate(d.submissions, d.starts),
    abandonmentRate: safeRate(d.abandoned, d.starts),
  }));

  const sourceBreakdown = Object.values(bySource).map((s) => ({
    ...s,
    completionRate: safeRate(s.submissions, s.starts),
    abandonmentRate: safeRate(s.abandoned, s.starts),
  }));

  return { deviceBreakdown, sourceBreakdown };
}

export function computeDailyTrends({ sessions = [], responses = [], fromDate, toDate }) {
  const dayMap = new Map();

  const cursor = new Date(fromDate);
  cursor.setUTCHours(0, 0, 0, 0);
  const end = new Date(toDate);
  end.setUTCHours(23, 59, 59, 999);

  while (cursor <= end) {
    const key = cursor.toISOString().slice(0, 10);
    dayMap.set(key, { date: key, views: 0, starts: 0, submissions: 0 });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (dayMap.size > 366) break;
  }

  for (const s of sessions) {
    const key = new Date(s.startedAt).toISOString().slice(0, 10);
    if (!dayMap.has(key)) {
      dayMap.set(key, { date: key, views: 0, starts: 0, submissions: 0 });
    }
    const bucket = dayMap.get(key);
    bucket.views += 1;
    if (s.firstInteractionAt) bucket.starts += 1;
  }

  const seenSubmissions = new Set();
  for (const r of responses) {
    if (r.status === 'flagged' || seenSubmissions.has(r.submissionId)) continue;
    seenSubmissions.add(r.submissionId);
    const key = new Date(r.submittedAt).toISOString().slice(0, 10);
    if (!dayMap.has(key)) {
      dayMap.set(key, { date: key, views: 0, starts: 0, submissions: 0 });
    }
    dayMap.get(key).submissions += 1;
  }

  return Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));
}
