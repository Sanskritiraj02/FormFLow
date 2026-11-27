import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ExternalLink, Globe, Info, Settings } from 'lucide-react';
import { api, extractApiError } from '../../services/api';

export default function Ga4Section({ formId }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .get('/integrations/ga4/report', { params: { formId } })
      .then((res) => setReport(res.data?.data))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [formId]);

  return (
    <div className="card-surface p-6 border-l-4 border-l-sky-500 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-sky-600" />
            <h2 className="text-lg font-bold text-slate-900">
              Google Analytics 4 (Supplementary Source)
            </h2>
            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 border border-sky-200">
              Separate from First-Party MongoDB Data
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Aggregated traffic, acquisition channels, and custom form events fetched via the
            backend GA4 Data API.
          </p>
        </div>

        <Link
          to="/dashboard/settings"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
        >
          <Settings className="h-3.5 w-3.5" />
          Configure GA4
        </Link>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500">Checking GA4 Data API integration...</p>
      ) : error ? (
        <p className="text-xs text-rose-600">{error}</p>
      ) : report?.configured ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'GA4 Page Views', val: report.summary?.screenPageViews },
              { label: 'GA4 Sessions', val: report.summary?.sessions },
              { label: 'Active Users', val: report.summary?.activeUsers },
              { label: 'Engaged Sessions', val: report.summary?.engagedSessions },
              { label: 'Engagement Rate', val: `${report.summary?.engagementRate ?? 0}%` },
            ].map((m) => (
              <div key={m.label} className="rounded-lg bg-sky-50/50 border border-sky-100 p-3">
                <p className="text-[11px] text-slate-500">{m.label}</p>
                <p className="text-lg font-bold text-slate-900 mt-0.5">{m.val ?? '—'}</p>
              </div>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-4 text-xs">
            <div className="rounded-lg border border-slate-200 p-4">
              <p className="font-semibold text-slate-800 mb-2">Acquisition Channels (GA4)</p>
              {report.byChannel?.length ? (
                <ul className="space-y-1.5">
                  {report.byChannel.map((c) => (
                    <li key={c.channel} className="flex justify-between text-slate-600">
                      <span>{c.channel}</span>
                      <span className="font-mono font-semibold">{c.sessions} sessions</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-slate-400">No channel data returned yet.</p>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <p className="font-semibold text-slate-800 mb-2">Custom Form Events (GA4)</p>
              {report.formEvents?.length ? (
                <ul className="space-y-1.5">
                  {report.formEvents.map((ev) => (
                    <li key={ev.eventName} className="flex justify-between text-slate-600">
                      <span className="font-mono">{ev.eventName}</span>
                      <span className="font-mono font-semibold">{ev.eventCount}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-slate-400">No custom form events reported yet.</p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs text-slate-700">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900">
                GA4 Data API is not connected on the backend yet
              </p>
              <p className="text-slate-600 mt-1">{report?.setupNote}</p>
            </div>
          </div>
          <div className="pl-6 flex flex-wrap gap-3 text-[11px] text-slate-500 pt-1">
            <span>
              Measurement ID:{' '}
              <strong className="font-mono text-slate-700">
                {report?.measurementId || 'Not configured'}
              </strong>
            </span>
            <span>•</span>
            <span>
              Property ID:{' '}
              <strong className="text-slate-700">
                {report?.propertyIdConfigured ? 'Configured' : 'Not configured'}
              </strong>
            </span>
            <span>•</span>
            <span>
              Service Account JSON:{' '}
              <strong className="text-slate-700">
                {report?.credentialsPresent ? 'Found on server' : 'Not set'}
              </strong>
            </span>
          </div>
        </div>
      )}

      {/* GA4 Limitations Box (Section 14.7) */}
      <div className="rounded-xl bg-sky-50/70 border border-sky-200/80 p-4 text-xs text-sky-900">
        <p className="font-semibold flex items-center gap-1.5 mb-1.5">
          <Info className="h-4 w-4 text-sky-600" />
          Why GA4 differs from FormFlow first-party analytics
        </p>
        <ul className="list-disc pl-5 space-y-1 text-sky-800">
          {(report?.limitations || []).map((lim) => (
            <li key={lim}>{lim}</li>
          ))}
        </ul>
        <a
          href="https://developers.google.com/analytics/devguides/reporting/data/v1"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline mt-2"
        >
          GA4 Data API Documentation <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
