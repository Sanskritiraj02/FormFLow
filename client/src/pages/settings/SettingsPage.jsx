import { useState } from 'react';
import { CheckCircle2, Globe, KeyRound, Shield, User as UserIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api, extractApiError } from '../../services/api';

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [timezone, setTimezone] = useState(user?.preferences?.timezone || 'Asia/Kolkata');
  const [inactivityWindowMinutes, setInactivityWindowMinutes] = useState(
    user?.preferences?.inactivityWindowMinutes || 30
  );
  const [retentionDays, setRetentionDays] = useState(user?.preferences?.retentionDays || 365);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [ga4PropertyId, setGa4PropertyId] = useState(user?.preferences?.ga4PropertyId || '');
  const [ga4MeasurementId, setGa4MeasurementId] = useState(
    user?.preferences?.ga4MeasurementId || ''
  );

  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    try {
      await api.patch('/auth/profile', {
        name,
        preferences: {
          timezone,
          inactivityWindowMinutes: Number(inactivityWindowMinutes),
          retentionDays: Number(retentionDays),
        },
      });
      await refreshUser();
      setStatusMsg('Profile and data preferences updated.');
    } catch (err) {
      setErrorMsg(extractApiError(err));
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    try {
      await api.patch('/auth/password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setStatusMsg('Password changed successfully.');
    } catch (err) {
      setErrorMsg(extractApiError(err));
    }
  };

  const handleSaveGa4 = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    try {
      await api.patch('/auth/ga4', { ga4PropertyId, ga4MeasurementId });
      await refreshUser();
      setStatusMsg('GA4 connection references saved.');
    } catch (err) {
      setErrorMsg(extractApiError(err));
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Account & Integration Settings</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Manage your profile, security, abandonment/retention defaults, and optional GA4
          integration.
        </p>
      </div>

      {statusMsg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 flex items-center gap-2 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Profile & Analytics Defaults */}
      <form onSubmit={handleSaveProfile} className="card-surface p-6 space-y-4">
        <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
          <UserIcon className="h-4 w-4 text-indigo-600" />
          Profile & Analytics Defaults
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              value={user?.email || ''}
              disabled
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Report Timezone</label>
            <input
              type="text"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Default Abandonment Window (min)
            </label>
            <input
              type="number"
              min={1}
              max={1440}
              value={inactivityWindowMinutes}
              onChange={(e) => setInactivityWindowMinutes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Retention Policy (days)
            </label>
            <input
              type="number"
              min={7}
              max={3650}
              value={retentionDays}
              onChange={(e) => setRetentionDays(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          Save Profile & Defaults
        </button>
      </form>

      {/* GA4 Configuration (Section 14.6: secrets remain server-side) */}
      <form onSubmit={handleSaveGa4} className="card-surface p-6 space-y-4">
        <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
          <Globe className="h-4 w-4 text-sky-600" />
          Google Analytics 4 Connection
        </div>
        <p className="text-xs text-slate-600">
          Public Measurement ID (<span className="font-mono">G-XXXXXXXXXX</span>) enables optional
          browser gtag events on your public forms. Data API service-account JSON keys and OAuth
          secrets are never entered or stored in browser code—configure{' '}
          <span className="font-mono">GOOGLE_APPLICATION_CREDENTIALS</span> on the backend server.
        </p>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              GA4 Measurement ID (Public)
            </label>
            <input
              type="text"
              value={ga4MeasurementId}
              onChange={(e) => setGa4MeasurementId(e.target.value)}
              placeholder="G-XXXXXXXXXX"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              GA4 Property ID (Numeric Reference)
            </label>
            <input
              type="text"
              value={ga4PropertyId}
              onChange={(e) => setGa4PropertyId(e.target.value)}
              placeholder="123456789"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
        </div>

        <button
          type="submit"
          className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
        >
          Save GA4 Settings
        </button>
      </form>

      {/* Change Password */}
      <form onSubmit={handleChangePassword} className="card-surface p-6 space-y-4">
        <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
          <KeyRound className="h-4 w-4 text-slate-700" />
          Change Password
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              New Password (min 8 chars)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-900"
        >
          Update Password
        </button>
      </form>

      {/* Data Privacy & Governance Notice */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-start gap-3 text-xs text-slate-600">
        <Shield className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-slate-800">Privacy & Data Separation Policy</p>
          <p className="mt-1">
            FormFlow separates respondent answers (<span className="font-mono">Response</span>{' '}
            collection) from interaction metadata (<span className="font-mono">AnalyticsEvent</span>{' '}
            collection). Retention rules should be documented before enabling irreversible TTL
            indexes in MongoDB.
          </p>
        </div>
      </div>
    </div>
  );
}
