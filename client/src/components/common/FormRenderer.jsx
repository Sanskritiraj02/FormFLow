import { useState } from 'react';
import { AlertCircle, CheckCircle2, Star } from 'lucide-react';
import { validateFieldValue } from '../../utils/fieldValidation';

const THEME_ACCENTS = {
  indigo: {
    bar: 'bg-indigo-600',
    button: 'bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-500',
    badge: 'bg-indigo-50 text-indigo-700',
    ring: 'focus:border-indigo-500 focus:ring-indigo-500',
  },
  emerald: {
    bar: 'bg-emerald-600',
    button: 'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700',
    ring: 'focus:border-emerald-500 focus:ring-emerald-500',
  },
  slate: {
    bar: 'bg-slate-800',
    button: 'bg-slate-800 hover:bg-slate-900 focus:ring-slate-600',
    badge: 'bg-slate-100 text-slate-700',
    ring: 'focus:border-slate-600 focus:ring-slate-500',
  },
  amber: {
    bar: 'bg-amber-600',
    button: 'bg-amber-600 hover:bg-amber-700 focus:ring-amber-500',
    badge: 'bg-amber-50 text-amber-800',
    ring: 'focus:border-amber-500 focus:ring-amber-500',
  },
};

/**
 * Shared accessible form renderer used by BOTH Editor Preview and Public Form page
 * so preview matches the published form identically.
 */
export default function FormRenderer({
  form,
  tracker = null,
  isPreview = false,
  onSubmitAnswers,
  submitting = false,
  serverError = '',
}) {
  const fields = [...(form?.fields || [])].sort((a, b) => a.order - b.order);
  const theme = THEME_ACCENTS[form?.settings?.theme || 'indigo'] || THEME_ACCENTS.indigo;

  const [answers, setAnswers] = useState(() => {
    const init = {};
    for (const f of fields) {
      init[f.fieldId] = f.type === 'checkbox' ? [] : '';
    }
    return init;
  });
  const [errors, setErrors] = useState({});
  const [previewSubmitted, setPreviewSubmitted] = useState(false);

  const handleFieldFocus = (field) => {
    tracker?.trackFieldFocus(field.fieldId, field.type);
  };

  const handleValueChange = (field, nextValue) => {
    tracker?.trackStart();
    setAnswers((prev) => ({ ...prev, [field.fieldId]: nextValue }));

    if (errors[field.fieldId]) {
      const check = validateFieldValue(field, nextValue);
      if (check.valid) {
        setErrors((prev) => {
          const next = { ...prev };
          delete next[field.fieldId];
          return next;
        });
      }
    }

    const validNow = validateFieldValue(field, nextValue);
    const hasValue = Array.isArray(nextValue) ? nextValue.length > 0 : String(nextValue ?? '').trim() !== '';
    if (!validNow.valid || !hasValue) {
      tracker?.resetFieldCompletion(field.fieldId);
    }
  };

  const handleFieldBlur = (field, overrideVal = undefined) => {
    const val = overrideVal !== undefined ? overrideVal : answers[field.fieldId];
    const check = validateFieldValue(field, val);
    const hasValue = Array.isArray(val) ? val.length > 0 : String(val ?? '').trim() !== '';

    if (!check.valid) {
      setErrors((prev) => ({ ...prev, [field.fieldId]: check.message }));
      tracker?.trackFieldError(field.fieldId, field.type, check.category);
    } else {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field.fieldId];
        return next;
      });
      if (hasValue) {
        tracker?.trackFieldComplete(field.fieldId, field.type);
      }
    }

    tracker?.trackFieldBlur(field.fieldId, field.type);
  };

  const handleCheckboxToggle = (field, option) => {
    tracker?.trackFieldFocus(field.fieldId, field.type);
    const current = Array.isArray(answers[field.fieldId]) ? answers[field.fieldId] : [];
    const next = current.includes(option)
      ? current.filter((o) => o !== option)
      : [...current, option];
    handleValueChange(field, next);
    const check = validateFieldValue(field, next);
    if (check.valid && next.length > 0) {
      tracker?.trackFieldComplete(field.fieldId, field.type);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    tracker?.trackSubmitAttempt();

    const newErrors = {};
    let firstInvalidFieldId = null;

    for (const field of fields) {
      const val = answers[field.fieldId];
      const check = validateFieldValue(field, val);
      if (!check.valid) {
        newErrors[field.fieldId] = check.message;
        if (!firstInvalidFieldId) firstInvalidFieldId = field.fieldId;
        tracker?.trackFieldError(field.fieldId, field.type, check.category);
      } else {
        const hasValue = Array.isArray(val) ? val.length > 0 : String(val ?? '').trim() !== '';
        if (hasValue) {
          tracker?.trackFieldComplete(field.fieldId, field.type);
        }
      }
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      const el = document.getElementById(`field-${firstInvalidFieldId}`);
      el?.focus?.();
      return;
    }

    if (isPreview) {
      setPreviewSubmitted(true);
      return;
    }

    if (onSubmitAnswers) {
      await onSubmitAnswers(answers);
    }
  };

  if (previewSubmitted && isPreview) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden max-w-2xl mx-auto">
        <div className={`h-2 ${theme.bar}`} />
        <div className="p-8 text-center">
          <CheckCircle2 className="h-12 w-12 text-emerald-500 mx-auto mb-3" />
          <h3 className="text-xl font-bold text-slate-900">Preview Submission Validated</h3>
          <p className="text-sm text-slate-600 mt-2">
            {form?.settings?.thankYouMessage || 'Thank you! Your response has been recorded.'}
          </p>
          <button
            type="button"
            onClick={() => setPreviewSubmitted(false)}
            className="mt-5 text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            Reset preview
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden max-w-2xl mx-auto">
      <div className={`h-2 ${theme.bar}`} />
      <div className="p-6 sm:p-8">
        <div className="mb-6">
          {form?.domainTag && (
            <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium mb-2 ${theme.badge}`}>
              {form.domainTag}
            </span>
          )}
          <h1 className="text-2xl font-bold text-slate-900">{form?.title || 'Untitled Form'}</h1>
          {form?.description && (
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">{form.description}</p>
          )}
        </div>

        {serverError && (
          <div
            role="alert"
            className="mb-6 rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-sm text-rose-800"
          >
            <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        {fields.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
            No fields added to this form yet.
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {fields.map((field) => {
              const errMsg = errors[field.fieldId];
              const inputId = `field-${field.fieldId}`;
              const errId = `err-${field.fieldId}`;
              const baseInputClass = `w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 bg-white transition focus:outline-none focus:ring-2 ${
                errMsg
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                  : `border-slate-300 ${theme.ring}`
              }`;

              return (
                <div key={field.fieldId} className="space-y-1.5">
                  <label htmlFor={inputId} className="block text-sm font-medium text-slate-800">
                    {field.label}
                    {field.required && (
                      <span className="text-rose-500 ml-1" aria-label="required">
                        *
                      </span>
                    )}
                  </label>

                  {field.helpText && (
                    <p className="text-xs text-slate-500">{field.helpText}</p>
                  )}

                  {field.type === 'short_text' && (
                    <input
                      id={inputId}
                      type="text"
                      value={answers[field.fieldId] || ''}
                      placeholder={field.placeholder || ''}
                      aria-invalid={Boolean(errMsg)}
                      aria-describedby={errMsg ? errId : undefined}
                      onFocus={() => handleFieldFocus(field)}
                      onChange={(e) => handleValueChange(field, e.target.value)}
                      onBlur={() => handleFieldBlur(field)}
                      className={baseInputClass}
                    />
                  )}

                  {field.type === 'long_text' && (
                    <textarea
                      id={inputId}
                      rows={4}
                      value={answers[field.fieldId] || ''}
                      placeholder={field.placeholder || ''}
                      aria-invalid={Boolean(errMsg)}
                      aria-describedby={errMsg ? errId : undefined}
                      onFocus={() => handleFieldFocus(field)}
                      onChange={(e) => handleValueChange(field, e.target.value)}
                      onBlur={() => handleFieldBlur(field)}
                      className={baseInputClass}
                    />
                  )}

                  {field.type === 'email' && (
                    <input
                      id={inputId}
                      type="email"
                      value={answers[field.fieldId] || ''}
                      placeholder={field.placeholder || 'you@example.com'}
                      aria-invalid={Boolean(errMsg)}
                      aria-describedby={errMsg ? errId : undefined}
                      onFocus={() => handleFieldFocus(field)}
                      onChange={(e) => handleValueChange(field, e.target.value)}
                      onBlur={() => handleFieldBlur(field)}
                      className={baseInputClass}
                    />
                  )}

                  {field.type === 'number' && (
                    <input
                      id={inputId}
                      type="number"
                      value={answers[field.fieldId] ?? ''}
                      placeholder={field.placeholder || ''}
                      min={field.validation?.min ?? undefined}
                      max={field.validation?.max ?? undefined}
                      aria-invalid={Boolean(errMsg)}
                      aria-describedby={errMsg ? errId : undefined}
                      onFocus={() => handleFieldFocus(field)}
                      onChange={(e) => handleValueChange(field, e.target.value)}
                      onBlur={() => handleFieldBlur(field)}
                      className={baseInputClass}
                    />
                  )}

                  {field.type === 'date' && (
                    <input
                      id={inputId}
                      type="date"
                      value={answers[field.fieldId] || ''}
                      min={field.validation?.minDate || undefined}
                      max={field.validation?.maxDate || undefined}
                      aria-invalid={Boolean(errMsg)}
                      aria-describedby={errMsg ? errId : undefined}
                      onFocus={() => handleFieldFocus(field)}
                      onChange={(e) => handleValueChange(field, e.target.value)}
                      onBlur={() => handleFieldBlur(field)}
                      className={baseInputClass}
                    />
                  )}

                  {field.type === 'dropdown' && (
                    <select
                      id={inputId}
                      value={answers[field.fieldId] || ''}
                      aria-invalid={Boolean(errMsg)}
                      aria-describedby={errMsg ? errId : undefined}
                      onFocus={() => handleFieldFocus(field)}
                      onChange={(e) => {
                        handleValueChange(field, e.target.value);
                        handleFieldBlur(field, e.target.value);
                      }}
                      onBlur={() => handleFieldBlur(field)}
                      className={baseInputClass}
                    >
                      <option value="">{field.placeholder || 'Select an option...'}</option>
                      {(field.options || []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}

                  {field.type === 'radio' && (
                    <div id={inputId} role="radiogroup" className="space-y-2 pt-1">
                      {(field.options || []).map((opt) => (
                        <label
                          key={opt}
                          className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 hover:bg-slate-50 cursor-pointer"
                        >
                          <input
                            type="radio"
                            name={field.fieldId}
                            value={opt}
                            checked={answers[field.fieldId] === opt}
                            onFocus={() => handleFieldFocus(field)}
                            onChange={(e) => {
                              handleValueChange(field, e.target.value);
                              handleFieldBlur(field, e.target.value);
                            }}
                            className="h-4 w-4 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {field.type === 'checkbox' && (
                    <div id={inputId} className="space-y-2 pt-1">
                      {(field.options || []).map((opt) => {
                        const checked = (answers[field.fieldId] || []).includes(opt);
                        return (
                          <label
                            key={opt}
                            className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 hover:bg-slate-50 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleCheckboxToggle(field, opt)}
                              className="h-4 w-4 rounded text-indigo-600 focus:ring-indigo-500"
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {field.type === 'rating' && (
                    <div id={inputId} className="pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {Array.from(
                          { length: field.validation?.scaleMax || 5 },
                          (_, idx) => idx + 1
                        ).map((val) => {
                          const selected = Number(answers[field.fieldId]) === val;
                          return (
                            <button
                              key={val}
                              type="button"
                              onFocus={() => handleFieldFocus(field)}
                              onClick={() => {
                                handleValueChange(field, val);
                                handleFieldBlur(field, val);
                              }}
                              className={`flex items-center gap-1 rounded-lg border px-3.5 py-2 text-sm font-semibold transition ${
                                selected
                                  ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <Star
                                className={`h-3.5 w-3.5 ${selected ? 'fill-white' : 'text-amber-400'}`}
                              />
                              {val}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex justify-between text-[11px] text-slate-400 mt-1.5 max-w-xs">
                        <span>{field.validation?.lowLabel || 'Poor'}</span>
                        <span>{field.validation?.highLabel || 'Excellent'}</span>
                      </div>
                    </div>
                  )}

                  {errMsg && (
                    <p id={errId} role="alert" className="text-xs font-medium text-rose-600 flex items-center gap-1">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {errMsg}
                    </p>
                  )}
                </div>
              );
            })}

            <div className="pt-3">
              <button
                type="submit"
                disabled={submitting}
                className={`w-full sm:w-auto rounded-lg px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-60 ${theme.button}`}
              >
                {submitting ? 'Submitting...' : isPreview ? 'Test Submit (Preview)' : 'Submit Form'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
