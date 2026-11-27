import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Beaker,
  CheckCircle2,
  ExternalLink,
  Lightbulb,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { formatDuration, formatPercent } from '../../utils/fieldValidation';
import InfoTooltip from '../../components/common/InfoTooltip';
import {
  ConversionFunnelChart,
  DeviceDonutChart,
  FieldErrorsBarChart,
  FieldReachHorizontalChart,
  TrendsLineChart,
} from '../../components/charts/AnalyticsCharts';
import Ga4Section from '../../components/analytics/Ga4Section';

export default function AnalyticsDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [forms, setForms] = useState([]);
  const [selectedFormId, setSelectedFormId] = useState(searchParams.get('formId') || '');

  const [range, setRange] = useState('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [device, setDevice] = useState('all');
  const [source, setSource] = useState('all');
  const [dataMode, setDataMode] = useState('all');

  const [overview, setOverview] = useState(null);
  const [funnel, setFunnel] = useState(null);
  const [fields, setFields] = useState([]);
  const [trends, setTrends] = useState([]);
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/forms')
      .then((res) => {
        const list = res.data?.data?.forms || [];
        setForms(list);
        if (!selectedFormId && list.length > 0) {
          setSelectedFormId(list[0].id);
        }
      })
      .catch((err) => setError(extractApiError(err)));
  }, []);

  const loadAnalytics = useCallback(async () => {
    if (!selectedFormId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    const params = { device, source, dataMode, range };
    if (range === 'custom' && customFrom && customTo) {
      params.from = customFrom;
      params.to = customTo;
    }

    try {
      const [ovRes, fnRes, fldRes, trRes, insRes] = await Promise.all([
        api.get(`/forms/${selectedFormId}/analytics/overview`, { params }),
        api.get(`/forms/${selectedFormId}/analytics/funnel`, { params }),
        api.get(`/forms/${selectedFormId}/analytics/fields`, { params }),
        api.get(`/forms/${selectedFormId}/analytics/trends`, { params }),
        api.get(`/forms/${selectedFormId}/analytics/insights`, { params }),
      ]);

      setOverview(ovRes.data?.data);
      setFunnel(fnRes.data?.data);
      setFields(fldRes.data?.data?.fields || []);
      setTrends(trRes.data?.data?.trends || []);
      setInsights(insRes.data?.data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load analytics.'));
    } finally {
      setLoading(false);
    }
  }, [selectedFormId, range, customFrom, customTo, device, source, dataMode]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleSelectForm = (id) => {
    setSelectedFormId(id);
    setSearchParams({ formId: id });
  };

  const handleControlledTestScenario = async (clear = false) => {
    if (!selectedFormId) return;
    setActionBusy(true);
    try {
      await api.post(
        `/forms/${selectedFormId}/analytics/demo-scenario${clear ? '?clear=true' : ''}`
      );
      await loadAnalytics();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setActionBusy(false);
    }
  };

  const activeForm = forms.find((f) => f.id === selectedFormId);
  const metrics = overview?.metrics;

  if (!forms.length && !loading) {
    return (
      <div className="card-surface p-10 text-center">
        <h1 className="text-xl font-bold text-slate-900">No Forms Available</h1>
        <p className="text-sm text-slate-600 mt-2">
          Create and publish a form first to start tracking views, starts, field errors, and
          submissions.
        </p>
        <Link
          to="/dashboard/forms/new"
          className="inline-block mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
        >
          Create First Form
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Form Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">First-Party Form Analytics</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Source: <span className="font-mono font-semibold text-indigo-600">formflow_first_party</span> (MongoDB event store, strictly isolated from response answers)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeForm?.status === 'published' && (
            <Link
              to={`/forms/${activeForm.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Public Form
            </Link>
          )}
          <button
            type="button"
            disabled={actionBusy}
            onClick={() => handleControlledTestScenario(false)}
            title="Generates the exact Section 18.1 10-session controlled test scenario (isDemo=true)"
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Beaker className="h-3.5 w-3.5" />
            Run 10-Session Test Scenario
          </button>
          {overview?.sampleSummary?.hasDemoData && (
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => handleControlledTestScenario(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Demo Data
            </button>
          )}
          <button
            type="button"
            onClick={loadAnalytics}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters Bar (Section 12.3) */}
      <div className="card-surface p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
            Form
          </label>
          <select
            value={selectedFormId}
            onChange={(e) => handleSelectForm(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-800"
          >
            {forms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.title} ({f.status})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
            Date Range
          </label>
          <select
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-800"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="custom">Custom range</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
            Device Category
          </label>
          <select
            value={device}
            onChange={(e) => setDevice(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-800"
          >
            <option value="all">All devices</option>
            <option value="desktop">Desktop</option>
            <option value="mobile">Mobile</option>
            <option value="tablet">Tablet</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
            Source Category
          </label>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-800"
          >
            <option value="all">All sources</option>
            <option value="direct">Direct</option>
            <option value="search">Search</option>
            <option value="social">Social</option>
            <option value="referral">Referral</option>
            <option value="unknown">Unknown</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
            Dataset Filter
          </label>
          <select
            value={dataMode}
            onChange={(e) => setDataMode(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-800"
          >
            <option value="all">All (Live + Labelled Demo)</option>
            <option value="live">Live Respondent Sessions Only</option>
            <option value="demo">Demo Test Sessions Only</option>
          </select>
        </div>

        {range === 'custom' && (
          <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">From:</span>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">To:</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Demo Data Transparency Banner (Page 2 requirement) */}
      {overview?.sampleSummary?.hasDemoData && (
        <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-indigo-900">
          <div>
            <strong>Demo dataset notice:</strong> Current view includes{' '}
            <span className="font-mono font-bold">{overview.sampleSummary.demoSessions}</span>{' '}
            labelled demo test session(s) and{' '}
            <span className="font-mono font-bold">{overview.sampleSummary.liveSessions}</span>{' '}
            live session(s). Use the Dataset Filter above to isolate live traffic.
          </div>
          <span className="font-mono text-[11px] text-indigo-700 shrink-0">
            Period: {overview.period?.from} → {overview.period?.to} ({overview.period?.timezone})
          </span>
        </div>
      )}

      {/* Low-Volume State Warning (Section 12.4) */}
      {overview?.lowVolumeWarning && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-center gap-2.5 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
          <span>{overview.lowVolumeWarning}</span>
        </div>
      )}

      {/* 6 Overview KPI Cards (Section 12.1) with exact definitions */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="card-surface p-4">
          <div className="flex items-center text-xs font-medium text-slate-500">
            <span>Views</span>
            <InfoTooltip
              title="Unique Form Views"
              text="Count of unique form-view sessions in the selected date range (deduplicated per sessionId)."
            />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1.5">{metrics?.views ?? '—'}</p>
          <p className="text-[11px] text-slate-400 mt-1">
            Start rate: {formatPercent(metrics?.startRate)}
          </p>
        </div>

        <div className="card-surface p-4">
          <div className="flex items-center text-xs font-medium text-slate-500">
            <span>Starts</span>
            <InfoTooltip
              title="Unique Form Starts"
              text="Unique sessions with at least one form_start event (first meaningful field interaction)."
            />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1.5">{metrics?.starts ?? '—'}</p>
          <p className="text-[11px] text-slate-400 mt-1">First-interaction rule</p>
        </div>

        <div className="card-surface p-4">
          <div className="flex items-center text-xs font-medium text-slate-500">
            <span>Submissions</span>
            <InfoTooltip
              title="Accepted Submissions"
              text="Count of valid accepted response records, deduplicated by submissionId."
            />
          </div>
          <p className="text-2xl font-bold text-emerald-700 mt-1.5">
            {metrics?.submissions ?? '—'}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            View-to-submit: {formatPercent(metrics?.viewToSubmitRate)}
          </p>
        </div>

        <div className="card-surface p-4">
          <div className="flex items-center text-xs font-medium text-slate-500">
            <span>Completion rate</span>
            <InfoTooltip
              title="Completion Rate"
              text="Unique submitted sessions ÷ unique started sessions × 100. (View-to-submit rate is reported separately.)"
            />
          </div>
          <p className="text-2xl font-bold text-indigo-700 mt-1.5">
            {formatPercent(metrics?.completionRate)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Submissions ÷ starts</p>
        </div>

        <div className="card-surface p-4">
          <div className="flex items-center text-xs font-medium text-slate-500">
            <span>Est. abandonment</span>
            <InfoTooltip
              title="Estimated Abandonment Rate"
              text={`Started sessions with no accepted submission and no activity for ${metrics?.inactivityWindowMinutes ?? 30} minutes ÷ started sessions × 100.`}
            />
          </div>
          <p className="text-2xl font-bold text-rose-600 mt-1.5">
            {formatPercent(metrics?.abandonmentRate)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {metrics?.estimatedAbandonmentCount ?? 0} inactive ({metrics?.inactivityWindowMinutes ?? 30}m window)
          </p>
        </div>

        <div className="card-surface p-4">
          <div className="flex items-center text-xs font-medium text-slate-500">
            <span>Avg. completion time</span>
            <InfoTooltip
              title="Average Completion Time"
              text="Average (submittedAt − first form_start time) across valid completed sessions only."
            />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1.5">
            {formatDuration(metrics?.avgCompletionTimeSeconds)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Median: {formatDuration(metrics?.medianCompletionTimeSeconds)}
          </p>
        </div>
      </div>

      {/* Charts Row 1: Trends + Funnel */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card-surface p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-3">
            Views, Starts & Submissions by Day
          </h2>
          <TrendsLineChart data={trends} />
        </div>

        <div className="lg:col-span-5 card-surface p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-900">Conversion Funnel</h2>
              <InfoTooltip
                title="Funnel Interpretation"
                text="Ordered visitor progression (view → start → submit) using unique deduplicated sessions."
              />
            </div>
            <ConversionFunnelChart stages={funnel?.funnel?.stages || []} />
          </div>
          <p className="text-[11px] text-slate-400 mt-4 pt-3 border-t border-slate-100">
            {funnel?.funnel?.note}
          </p>
        </div>
      </div>

      {/* Charts Row 2: Field Reach + Errors + Device Donut */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 card-surface p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-3">
            Field Reach vs Completion
          </h2>
          <FieldReachHorizontalChart fields={fields} />
        </div>

        <div className="lg:col-span-4 card-surface p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-3">
            Validation Errors by Field
          </h2>
          <FieldErrorsBarChart fields={fields} />
        </div>

        <div className="lg:col-span-3 card-surface p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-3">
            Device Category Mix
          </h2>
          <DeviceDonutChart breakdown={overview?.deviceBreakdown || []} />
        </div>
      </div>

      {/* Field-Level Analytics Table (Section 11.4 & 12.2) */}
      <div className="card-surface overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Field-Level Friction Report</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Drop-off counts report observed progression (non-causal) and show sample sizes.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3 font-semibold">Field</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold text-right">Reached</th>
                <th className="px-4 py-3 font-semibold text-right">Completed</th>
                <th className="px-4 py-3 font-semibold text-right">Completion %</th>
                <th className="px-4 py-3 font-semibold text-right">Errors (Sessions)</th>
                <th className="px-4 py-3 font-semibold text-right">Error Rate</th>
                <th className="px-4 py-3 font-semibold text-right">Avg Time</th>
                <th className="px-5 py-3 font-semibold">Observed Exit Association</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {fields.map((f) => (
                <tr key={f.fieldId} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-semibold text-slate-900">
                    {f.label}
                    {f.required && <span className="text-rose-500 ml-1">*</span>}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500">{f.type}</td>
                  <td className="px-4 py-3 text-right font-medium">{f.reachedSessions}</td>
                  <td className="px-4 py-3 text-right font-medium">{f.completedSessions}</td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                    {formatPercent(f.fieldCompletionRate)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {f.totalErrors} ({f.errorSessions})
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-semibold ${
                      (f.fieldErrorRate || 0) > 15 ? 'text-rose-600' : 'text-slate-700'
                    }`}
                  >
                    {formatPercent(f.fieldErrorRate)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-600">
                    {formatDuration(f.avgTimeSeconds)}
                  </td>
                  <td className="px-5 py-3 text-slate-600">{f.exitSummary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Smart Insights Engine (Section 13) */}
      <div className="card-surface p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-500" />
            <h2 className="text-base font-bold text-slate-900">
              Smart Insights (Rule-Based Heuristics)
            </h2>
          </div>
          <span className="text-[11px] text-slate-500">
            Min sample threshold: {insights?.thresholds?.minSampleSize ?? 10} sessions
          </span>
        </div>

        {insights?.lowVolumeNotice && (
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
            {insights.lowVolumeNotice}
          </div>
        )}

        {!insights?.insights?.length ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
            <CheckCircle2 className="h-6 w-6 text-emerald-500 mx-auto mb-2" />
            No heuristic friction thresholds were triggered in this sample window.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {insights.insights.map((ins, idx) => (
              <div
                key={`${ins.type}-${idx}`}
                className={`rounded-xl border p-4 space-y-2 ${
                  ins.severity === 'high'
                    ? 'border-rose-200 bg-rose-50/50'
                    : ins.severity === 'medium'
                      ? 'border-amber-200 bg-amber-50/50'
                      : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-semibold uppercase text-slate-600">
                    {ins.type}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      ins.severity === 'high'
                        ? 'bg-rose-100 text-rose-700'
                        : ins.severity === 'medium'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {ins.severity}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{ins.title}</h3>
                <p className="text-xs text-slate-700">
                  <strong>Recommendation:</strong> {ins.recommendation}
                </p>
                <div className="text-[11px] text-slate-500 bg-white/80 rounded-lg p-2 border border-slate-200/70">
                  <span className="block font-medium text-slate-700">Rule: {ins.rule}</span>
                  <span className="font-mono">
                    Evidence: {JSON.stringify(ins.evidence)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        <p className="text-[11px] text-slate-400">{insights?.heuristicNote}</p>
      </div>

      {/* Clearly Separated GA4 Reporting Section (Section 14) */}
      <Ga4Section formId={selectedFormId} />
    </div>
  );
}
