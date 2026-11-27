import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  BarChart3,
  Copy,
  ExternalLink,
  FilePlus2,
  Pause,
  Play,
  Table2,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';

export default function FormsListPage() {
  const [forms, setForms] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState('');

  const loadForms = () => {
    setLoading(true);
    api
      .get('/forms')
      .then((res) => setForms(res.data?.data?.forms || []))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadForms();
  }, []);

  const handlePublishToggle = async (form) => {
    try {
      const endpoint =
        form.status === 'published'
          ? `/forms/${form.id}/pause`
          : `/forms/${form.id}/publish`;
      await api.post(endpoint);
      loadForms();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleArchive = async (form) => {
    try {
      await api.delete(`/forms/${form.id}`);
      loadForms();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleCopyLink = (form) => {
    const url = `${window.location.origin}/forms/${form.slug}`;
    navigator.clipboard?.writeText(url);
    setCopiedId(form.id);
    setTimeout(() => setCopiedId(''), 2000);
  };

  const filtered = forms.filter((f) =>
    statusFilter === 'all' ? true : f.status === statusFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Forms</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Manage form drafts, published links, versions, and collected responses.
          </p>
        </div>
        <Link
          to="/dashboard/forms/new"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <FilePlus2 className="h-4 w-4" />
          New Form
        </Link>
      </div>

      <div className="flex items-center gap-2">
        {['all', 'published', 'draft', 'paused'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
              statusFilter === st
                ? 'bg-indigo-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="card-surface overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading forms...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No forms match the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Form</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Version</th>
                  <th className="px-4 py-3 font-semibold text-right">Views</th>
                  <th className="px-4 py-3 font-semibold text-right">Submits</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((form) => (
                  <tr key={form.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{form.title}</p>
                      <p className="text-xs font-mono text-slate-400">/forms/{form.slug}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          form.status === 'published'
                            ? 'bg-emerald-50 text-emerald-700'
                            : form.status === 'paused'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {form.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                      v{form.version}
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium text-slate-700">
                      {form.metricsSummary?.views ?? 0}
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium text-slate-700">
                      {form.metricsSummary?.submissions ?? 0}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/dashboard/forms/${form.id}/edit`}
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Edit
                        </Link>
                        <Link
                          to={`/dashboard/analytics?formId=${form.id}`}
                          title="Analytics"
                          className="rounded-md border border-slate-200 p-1.5 text-indigo-600 hover:bg-indigo-50"
                        >
                          <BarChart3 className="h-3.5 w-3.5" />
                        </Link>
                        <Link
                          to={`/dashboard/forms/${form.id}/responses`}
                          title="View Responses"
                          className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                        >
                          <Table2 className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handlePublishToggle(form)}
                          title={form.status === 'published' ? 'Pause form' : 'Publish form'}
                          className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                        >
                          {form.status === 'published' ? (
                            <Pause className="h-3.5 w-3.5 text-amber-600" />
                          ) : (
                            <Play className="h-3.5 w-3.5 text-emerald-600" />
                          )}
                        </button>
                        {form.status === 'published' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCopyLink(form)}
                              title="Copy public link"
                              className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <Link
                              to={`/forms/${form.slug}`}
                              target="_blank"
                              title="Open public form"
                              className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => handleArchive(form)}
                          title="Archive form"
                          className="rounded-md border border-slate-200 p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {copiedId === form.id && (
                        <p className="text-[10px] text-emerald-600 text-right mt-1">Copied!</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
