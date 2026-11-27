import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Lock } from 'lucide-react';
import { api, extractApiError } from '../../services/api';

export default function FormResponsesPage() {
  const { id } = useParams();
  const [form, setForm] = useState(null);
  const [responses, setResponses] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async (page = 1) => {
    setLoading(true);
    try {
      const [formRes, respRes] = await Promise.all([
        api.get(`/forms/${id}`),
        api.get(`/forms/${id}/responses?page=${page}&limit=20`),
      ]);
      setForm(formRes.data?.data?.form);
      setResponses(respRes.data?.data?.responses || []);
      setPagination(respRes.data?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(1);
  }, [id]);

  const handleExportCsv = async () => {
    try {
      const res = await api.get(`/forms/${id}/exports/responses`, {
        responseType: 'blob',
      });
      const blobUrl = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `${form?.slug || 'form'}-responses.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setError(extractApiError(err, 'Failed to export CSV.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/dashboard/forms"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {form?.title || 'Form'} — Responses
            </h1>
            <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
              <Lock className="h-3.5 w-3.5 text-emerald-600" />
              Stored in separate Response collection, strictly isolated from analytics events.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          <Download className="h-4 w-4" />
          Export CSV ({pagination.total})
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="card-surface overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading responses...</div>
        ) : responses.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No responses submitted yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Submitted (UTC)</th>
                  <th className="px-4 py-3 font-semibold">Tag</th>
                  {(form?.fields || []).map((f) => (
                    <th key={f.fieldId} className="px-4 py-3 font-semibold">
                      {f.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {responses.map((r) => {
                  const ansMap = new Map(r.answers.map((a) => [a.fieldId, a.value]));
                  return (
                    <tr key={r._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-slate-600">
                        {new Date(r.submittedAt).toISOString().replace('T', ' ').slice(0, 19)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            r.isDemo
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {r.isDemo ? 'demo' : 'live'}
                        </span>
                      </td>
                      {(form?.fields || []).map((f) => {
                        const val = ansMap.get(f.fieldId);
                        const display = Array.isArray(val)
                          ? val.join(', ')
                          : val === null || val === undefined || val === ''
                            ? '—'
                            : String(val);
                        return (
                          <td key={f.fieldId} className="px-4 py-3 text-slate-800 max-w-xs truncate">
                            {display}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => loadData(pagination.page - 1)}
                className="rounded border border-slate-200 px-2.5 py-1 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => loadData(pagination.page + 1)}
                className="rounded border border-slate-200 px-2.5 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
