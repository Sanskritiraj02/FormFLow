import { useEffect, useState } from 'react';
import { Activity, AlertOctagon, FileText, ShieldAlert, Users } from 'lucide-react';
import { api, extractApiError } from '../../services/api';

export default function AdminPanelPage() {
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [forms, setForms] = useState([]);
  const [ingestionErrors, setIngestionErrors] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [tab, setTab] = useState('users');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [ov, us, fm, ie, al] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/admin/users'),
        api.get('/admin/forms'),
        api.get('/admin/ingestion-errors'),
        api.get('/admin/audit-logs'),
      ]);
      setOverview(ov.data?.data);
      setUsers(us.data?.data?.users || []);
      setForms(fm.data?.data?.forms || []);
      setIngestionErrors(ie.data?.data?.errors || []);
      setAuditLogs(al.data?.data?.logs || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load admin console.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleToggleSuspend = async (userId) => {
    setError('');
    try {
      await api.patch(`/admin/users/${userId}/suspend`);
      await loadAll();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const counts = overview?.platformCounts;
  const health = overview?.serviceHealth;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-6 w-6 text-indigo-600" />
          <h1 className="text-2xl font-bold text-slate-900">Platform Admin Console</h1>
        </div>
        <p className="text-xs text-slate-600 mt-1">{overview?.privacyNote}</p>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Service Health + Counts */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card-surface p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5 text-emerald-500" />
            Service Health
          </p>
          <p className="text-lg font-bold text-emerald-700 mt-1 capitalize">
            {health?.status || '—'} ({health?.databaseState || '—'})
          </p>
          <p className="text-[11px] text-slate-400">Uptime: {health?.uptimeSeconds ?? 0}s</p>
        </div>

        <div className="card-surface p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-indigo-500" />
            Accounts
          </p>
          <p className="text-lg font-bold text-slate-900 mt-1">{counts?.totalUsers ?? 0}</p>
          <p className="text-[11px] text-slate-400">
            Suspended: {counts?.suspendedUsers ?? 0}
          </p>
        </div>

        <div className="card-surface p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-amber-500" />
            Forms & Responses
          </p>
          <p className="text-lg font-bold text-slate-900 mt-1">
            {counts?.publishedForms ?? 0}{' '}
            <span className="text-xs font-normal text-slate-400">
              / {counts?.totalForms ?? 0} forms
            </span>
          </p>
          <p className="text-[11px] text-slate-400">
            Total responses: {counts?.totalResponses ?? 0}
          </p>
        </div>

        <div className="card-surface p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <AlertOctagon className="h-3.5 w-3.5 text-rose-500" />
            Events & Errors (24h)
          </p>
          <p className="text-lg font-bold text-slate-900 mt-1">{counts?.totalEvents ?? 0}</p>
          <p className="text-[11px] text-rose-600 font-medium">
            Ingestion errors: {counts?.ingestionErrorsLast24h ?? 0}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'users', label: `Users (${users.length})` },
          { key: 'forms', label: `Forms Metadata (${forms.length})` },
          { key: 'errors', label: `Ingestion Errors (${ingestionErrors.length})` },
          { key: 'audit', label: `Audit Logs (${auditLogs.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === t.key
                ? 'bg-indigo-600 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="card-surface overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading admin data...</div>
        ) : tab === 'users' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u._id}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{u.name}</td>
                    <td className="px-4 py-3 font-mono text-slate-600">{u.email}</td>
                    <td className="px-4 py-3 uppercase font-semibold text-indigo-600">{u.role}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          u.isSuspended
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {u.isSuspended ? 'Suspended' : 'Active'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleToggleSuspend(u._id)}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                            u.isSuspended
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                          }`}
                        >
                          {u.isSuspended ? 'Reactivate' : 'Suspend'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === 'forms' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Title</th>
                  <th className="px-4 py-3 font-semibold">Slug</th>
                  <th className="px-4 py-3 font-semibold">Owner</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Version</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {forms.map((f) => (
                  <tr key={f._id}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{f.title}</td>
                    <td className="px-4 py-3 font-mono text-slate-500">{f.slug}</td>
                    <td className="px-4 py-3 text-slate-600">{f.ownerId?.email || '—'}</td>
                    <td className="px-4 py-3 capitalize">{f.status}</td>
                    <td className="px-4 py-3 font-mono">v{f.version}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === 'errors' ? (
          <div className="p-4">
            {ingestionErrors.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">
                No recent event ingestion errors recorded.
              </p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                  <tr>
                    <th className="px-3 py-2">Time</th>
                    <th className="px-3 py-2">Event</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ingestionErrors.map((e) => (
                    <tr key={e._id}>
                      <td className="px-3 py-2 font-mono">{new Date(e.createdAt).toISOString()}</td>
                      <td className="px-3 py-2 font-mono">{e.eventName || '—'}</td>
                      <td className="px-3 py-2">{e.statusCode}</td>
                      <td className="px-3 py-2 text-rose-700">{e.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          <div className="p-4">
            {auditLogs.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">No admin audit logs yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                  <tr>
                    <th className="px-3 py-2">Timestamp</th>
                    <th className="px-3 py-2">Actor</th>
                    <th className="px-3 py-2">Action</th>
                    <th className="px-3 py-2">Target</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((l) => (
                    <tr key={l._id}>
                      <td className="px-3 py-2 font-mono">{new Date(l.createdAt).toISOString()}</td>
                      <td className="px-3 py-2">{l.actorEmail}</td>
                      <td className="px-3 py-2 font-semibold">{l.action}</td>
                      <td className="px-3 py-2 font-mono">
                        {l.targetType}:{l.targetId}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
