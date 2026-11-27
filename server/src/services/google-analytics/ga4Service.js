import fs from 'fs';
import { BetaAnalyticsDataClient } from '@google-analytics/data';
import { env } from '../../config/env.js';

const GA4_LIMITATIONS = [
  'GA4 reports are aggregated and may have processing delays (up to 24–48 hours); they are not a guaranteed real-time mirror of MongoDB events.',
  'GA4 Data API is for aggregate reporting, not a raw field-by-field event export API.',
  'GA4 and FormFlow first-party metrics can differ due to cookie consent choices, ad/script blockers, attribution windows, and counting definitions.',
];

function parseCredentialsJson(raw) {
  if (!raw) return null;
  try {
    const trimmed = raw.trim();
    if (trimmed.startsWith('{')) {
      return JSON.parse(trimmed);
    }
    // Support base64-encoded service-account JSON for cloud platforms
    const decoded = Buffer.from(trimmed, 'base64').toString('utf8');
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

/**
 * Retrieves optional supplementary GA4 report data via the Google Analytics Data API.
 * Credentials remain strictly on the server (via GOOGLE_APPLICATION_CREDENTIALS file path
 * or GOOGLE_APPLICATION_CREDENTIALS_JSON cloud env var) and are never returned to the browser.
 */
export async function fetchGa4Report({ user, from = '30daysAgo', to = 'today', formId = null }) {
  const propertyId = user?.preferences?.ga4PropertyId || env.ga4PropertyId;
  const measurementId = user?.preferences?.ga4MeasurementId || env.ga4MeasurementId;
  const credPath = env.googleApplicationCredentials;
  const inlineCreds = parseCredentialsJson(env.googleApplicationCredentialsJson);

  const hasFileCreds = Boolean(credPath) && fs.existsSync(credPath);
  const hasValidCredentials = Boolean(propertyId) && (hasFileCreds || Boolean(inlineCreds));

  if (!hasValidCredentials) {
    return {
      source: 'google_analytics_4',
      configured: false,
      propertyIdConfigured: Boolean(propertyId),
      measurementId: measurementId || null,
      credentialsPresent: hasFileCreds || Boolean(inlineCreds),
      limitations: GA4_LIMITATIONS,
      summary: null,
      byDevice: [],
      byChannel: [],
      formEvents: [],
      setupNote:
        'Set GA4_PROPERTY_ID and either GOOGLE_APPLICATION_CREDENTIALS (file path) or GOOGLE_APPLICATION_CREDENTIALS_JSON (service-account JSON/base64 for Render/Railway) to enable live GA4 Data API reporting.',
    };
  }

  try {
    const client = inlineCreds
      ? new BetaAnalyticsDataClient({ credentials: inlineCreds })
      : new BetaAnalyticsDataClient({ keyFilename: credPath });

    const property = `properties/${propertyId}`;
    const dateRanges = [{ startDate: from, endDate: to }];

    const [summaryResp] = await client.runReport({
      property,
      dateRanges,
      metrics: [
        { name: 'screenPageViews' },
        { name: 'sessions' },
        { name: 'activeUsers' },
        { name: 'engagedSessions' },
        { name: 'engagementRate' },
      ],
    });

    const [deviceResp] = await client.runReport({
      property,
      dateRanges,
      dimensions: [{ name: 'deviceCategory' }],
      metrics: [{ name: 'sessions' }, { name: 'screenPageViews' }],
    });

    const [channelResp] = await client.runReport({
      property,
      dateRanges,
      dimensions: [{ name: 'sessionDefaultChannelGroup' }],
      metrics: [{ name: 'sessions' }, { name: 'engagedSessions' }],
    });

    const eventFilter = {
      filter: {
        fieldName: 'eventName',
        inListFilter: {
          values: ['form_view', 'form_start', 'form_submit'],
        },
      },
    };

    const [eventsResp] = await client.runReport({
      property,
      dateRanges,
      dimensions: [{ name: 'eventName' }],
      metrics: [{ name: 'eventCount' }],
      dimensionFilter: eventFilter,
    });

    const summaryRow = summaryResp.rows?.[0]?.metricValues || [];
    const summary = {
      screenPageViews: Number(summaryRow[0]?.value || 0),
      sessions: Number(summaryRow[1]?.value || 0),
      activeUsers: Number(summaryRow[2]?.value || 0),
      engagedSessions: Number(summaryRow[3]?.value || 0),
      engagementRate: Number((Number(summaryRow[4]?.value || 0) * 100).toFixed(2)),
    };

    const byDevice = (deviceResp.rows || []).map((row) => ({
      deviceCategory: row.dimensionValues?.[0]?.value || 'unknown',
      sessions: Number(row.metricValues?.[0]?.value || 0),
      pageViews: Number(row.metricValues?.[1]?.value || 0),
    }));

    const byChannel = (channelResp.rows || []).map((row) => ({
      channel: row.dimensionValues?.[0]?.value || 'Unassigned',
      sessions: Number(row.metricValues?.[0]?.value || 0),
      engagedSessions: Number(row.metricValues?.[1]?.value || 0),
    }));

    const formEvents = (eventsResp.rows || []).map((row) => ({
      eventName: row.dimensionValues?.[0]?.value || '',
      eventCount: Number(row.metricValues?.[0]?.value || 0),
    }));

    return {
      source: 'google_analytics_4',
      configured: true,
      propertyId: `***${propertyId.slice(-4)}`,
      measurementId: measurementId || null,
      formIdFilterApplied: Boolean(formId),
      limitations: GA4_LIMITATIONS,
      summary,
      byDevice,
      byChannel,
      formEvents,
    };
  } catch {
    return {
      source: 'google_analytics_4',
      configured: false,
      error: 'Unable to retrieve GA4 Data API report with the current server configuration.',
      limitations: GA4_LIMITATIONS,
      summary: null,
      byDevice: [],
      byChannel: [],
      formEvents: [],
    };
  }
}
