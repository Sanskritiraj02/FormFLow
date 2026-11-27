import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Activity, CheckCircle2, Lock, PauseCircle, ShieldCheck } from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { createFormTracker } from '../../services/tracking';
import { trackGa4Event } from '../../services/ga4';
import FormRenderer from '../../components/common/FormRenderer';

function generateSubmissionId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `sub_${crypto.randomUUID()}`;
  }
  return `sub_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export default function PublicFormPage() {
  const { slug } = useParams();
  const [form, setForm] = useState(null);
  const [closedInfo, setClosedInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [consentState, setConsentState] = useState('accepted');
  const [showPrivacyNotice, setShowPrivacyNotice] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedResult, setSubmittedResult] = useState(null);

  const trackerRef = useRef(null);
  const submissionIdRef = useRef(generateSubmissionId());

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    setClosedInfo(null);

    api
      .get(`/public/forms/${slug}`)
      .then((res) => {
        if (!active) return;
        const payload = res.data?.data;
        if (payload?.closed) {
          setClosedInfo(payload);
          setForm(payload.form);
          return;
        }
        setForm(payload?.form);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(extractApiError(err, 'This form could not be found.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!form || closedInfo || submittedResult) return;

    const tracker = createFormTracker({
      formId: form.id,
      slug: form.slug,
      consentState,
    });
    trackerRef.current = tracker;
    tracker.trackView();

    if (consentState === 'accepted') {
      trackGa4Event('form_view', {
        formId: form.id,
        formType: form.domainTag || 'general',
        measurementId: form.ga4MeasurementId,
      });
    }
  }, [form, closedInfo, consentState, submittedResult]);

  const handleSubmitAnswers = async (answers) => {
    setSubmitError('');
    setSubmitting(true);
    try {
      const res = await api.post(`/public/forms/${slug}/responses`, {
        submissionId: submissionIdRef.current,
        sessionId: trackerRef.current?.sessionId,
        answers,
      });

      if (consentState === 'accepted') {
        trackGa4Event('form_submit', {
          formId: form.id,
          formType: form.domainTag || 'general',
          measurementId: form.ga4MeasurementId,
        });
      }

      setSubmittedResult(res.data?.data);
    } catch (err) {
      setSubmitError(extractApiError(err, 'Could not submit your response.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForAnother = () => {
    submissionIdRef.current = generateSubmissionId();
    setSubmittedResult(null);
    setSubmitError('');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-500 animate-pulse">Loading form...</div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="card-surface p-8 max-w-md w-full text-center">
          <Lock className="h-10 w-10 text-slate-400 mx-auto mb-3" />
          <h1 className="text-lg font-bold text-slate-900">Form Unavailable</h1>
          <p className="text-sm text-slate-600 mt-1">{loadError}</p>
          <Link to="/" className="inline-block mt-5 text-sm font-semibold text-indigo-600">
            Back to FormFlow
          </Link>
        </div>
      </div>
    );
  }

  if (closedInfo) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="card-surface p-8 max-w-md w-full text-center">
          <PauseCircle className="h-10 w-10 text-amber-500 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-slate-900">{closedInfo.form?.title}</h1>
          <p className="text-sm text-slate-600 mt-2">{closedInfo.closedReason}</p>
        </div>
      </div>
    );
  }

  if (submittedResult) {
    return (
      <div className="min-h-screen bg-slate-50 py-12 px-4">
        <div className="max-w-lg mx-auto card-surface overflow-hidden">
          <div className="h-2 bg-emerald-500" />
          <div className="p-8 text-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-slate-900">Response Recorded</h1>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              {submittedResult.thankYouMessage ||
                'Thank you! Your response has been recorded.'}
            </p>
            <p className="text-xs font-mono text-slate-400 mt-4">
              Reference: {submittedResult.submissionId}
            </p>
            {form?.settings?.allowMultipleSubmissions && (
              <button
                type="button"
                onClick={handleResetForAnother}
                className="mt-6 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Submit another response
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100/70 py-8 sm:py-12 px-4">
      <div className="max-w-2xl mx-auto mb-4 flex items-center justify-between text-xs text-slate-500">
        <Link to="/" className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-indigo-600">
          <Activity className="h-3.5 w-3.5 text-indigo-600" />
          Powered by FormFlow
        </Link>
        <span className="font-mono">v{form?.version || 1}</span>
      </div>

      <FormRenderer
        form={form}
        tracker={trackerRef.current}
        onSubmitAnswers={handleSubmitAnswers}
        submitting={submitting}
        serverError={submitError}
      />

      {/* Privacy & Consent Notice (Section 16.3) */}
      {showPrivacyNotice && (
        <div className="max-w-2xl mx-auto mt-4 rounded-xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600 shadow-sm">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
            <p>
              <strong>Privacy notice:</strong> This form measures anonymous interaction metadata
              (views, starts, validation errors) to improve usability. Typed answers are never sent
              to analytics.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setConsentState('essential_only');
                setShowPrivacyNotice(false);
              }}
              className="rounded-md border border-slate-200 px-2.5 py-1 text-slate-600 hover:bg-slate-50"
            >
              Essential only
            </button>
            <button
              type="button"
              onClick={() => {
                setConsentState('accepted');
                setShowPrivacyNotice(false);
              }}
              className="rounded-md bg-indigo-600 px-2.5 py-1 font-medium text-white hover:bg-indigo-700"
            >
              Accept
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
