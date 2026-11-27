import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  FilePlus2,
  MousePointerClick,
  Search,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';

export default function DashboardOverviewPage() {
  const [forms, setForms] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedSlug, setCopiedSlug] = useState('');

  useEffect(() => {
    api
      .get('/forms')
      .then((res) => setForms(res.data?.data?.forms || []))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, []);

  const filtered = forms.filter(
    (f) =>
      f.title.toLowerCase().includes(search.toLowerCase()) ||
      (f.domainTag || '').toLowerCase().includes(search.toLowerCase())
  );

  const totals = forms.reduce(
    (acc, f) => {
      acc.views += f.metricsSummary?.views || 0;
      acc.starts += f.metricsSummary?.starts || 0;
      acc.submissions += f.metricsSummary?.submissions || 0;
      if (f.status === 'published') acc.published += 1;
      return acc;
    },
    { views: 0, starts: 0, submissions: 0, published: 0 }
  );

  const handleCopy = (slug) => {
    const url = `${window.location.origin}/forms/${slug}`;
    navigator.clipboard?.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(''), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Creator Overview</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Monitor form activity, launch new forms, and inspect field-level friction.
          </p>
        </div>
        <Link
          to="/dashboard/forms/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shadow-sm"
        >
          <FilePlus2 className="h-4 w-4" />
          Create Form
        </Link>
      </div>

      {/* Aggregate KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Published Forms</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            {totals.published}{' '}
            <span className="text-sm font-normal text-slate-400">/ {forms.length}</span>
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Total Form Views</span>
            <Eye className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{totals.views}</p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Total Starts</span>
            <MousePointerClick className="h-4 w-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{totals.starts}</p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Accepted Submissions</span>
            <BarChart3 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{totals.submissions}</p>
        </div>
      </div>

      {/* Search & Recent Forms */}
      <div className="card-surface p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <h2 className="text-base font-bold text-slate-900">Your Forms</h2>
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search forms or domain..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        {error && <p className="text-sm text-rose-600 mb-4">{error}</p>}

        {loading ? (
          <div className="py-10 text-center text-sm text-slate-500">Loading forms...</div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
            <p className="text-sm font-semibold text-slate-700">No forms found</p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Create your first form, publish it to generate a public link, and open it in a few
              sessions to see first-party analytics populate.
            </p>
            <Link
              to="/dashboard/forms/new"
              className="inline-flex items-center gap-1.5 mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              Create Form
            </Link>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((form) => (
              <div
                key={form.id}
                className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between hover:border-indigo-300 transition bg-white"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {form.domainTag || 'General'}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                        form.status === 'published'
                          ? 'bg-emerald-50 text-emerald-700'
                          : form.status === 'paused'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {form.status}
                    </span>
                  </div>

                  <h3 className="font-bold text-slate-900 mt-2.5 line-clamp-1">{form.title}</h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2 min-h-[2rem]">
                    {form.description || 'No description provided.'}
                  </p>

                  <div className="grid grid-cols-3 gap-2 mt-4 py-2.5 border-y border-slate-100 text-center">
                    <div>
                      <p className="text-[11px] text-slate-400">Views</p>
                      <p className="text-sm font-bold text-slate-800">{form.metricsSummary?.views ?? 0}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-400">Starts</p>
                      <p className="text-sm font-bold text-slate-800">{form.metricsSummary?.starts ?? 0}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-400">Submits</p>
                      <p className="text-sm font-bold text-slate-800">{form.metricsSummary?.submissions ?? 0}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Link
                    to={`/dashboard/forms/${form.id}/edit`}
                    className="flex-1 text-center rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Edit
                  </Link>
                  <Link
                    to={`/dashboard/analytics?formId=${form.id}`}
                    className="flex-1 text-center rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    Analytics
                  </Link>
                  <Link
                    to={`/dashboard/forms/${form.id}/responses`}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Responses
                  </Link>
                  {form.status === 'published' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleCopy(form.slug)}
                        title="Copy public form link"
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <Link
                        to={`/forms/${form.slug}`}
                        target="_blank"
                        title="Open public form"
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </>
                  )}
                </div>
                {copiedSlug === form.slug && (
                  <p className="text-[11px] text-emerald-600 font-medium mt-1.5">
                    Public URL copied to clipboard!
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
