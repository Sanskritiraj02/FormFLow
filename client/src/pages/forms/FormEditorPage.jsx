import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Pause,
  Plus,
  Save,
  Settings2,
  Trash2,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { FIELD_TYPE_CATALOG, FORM_TEMPLATES } from '../../utils/fieldTypes';
import FormRenderer from '../../components/common/FormRenderer';

function generateFieldId(type) {
  return `${type}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function FormEditorPage() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();

  const [formState, setFormState] = useState({
    title: 'Untitled Form',
    description: '',
    domainTag: 'General',
    slug: '',
    status: 'draft',
    version: 1,
    fields: [],
    settings: {
      thankYouMessage: 'Thank you! Your response has been recorded.',
      allowMultipleSubmissions: true,
      closeAt: '',
      theme: 'indigo',
      inactivityWindowMinutes: 30,
    },
  });

  const [selectedFieldId, setSelectedFieldId] = useState(null);
  const [viewMode, setViewMode] = useState('editor'); // 'editor' | 'settings' | 'preview'
  const [mobilePanel, setMobilePanel] = useState('canvas'); // 'palette' | 'canvas' | 'properties'
  const [showTemplates, setShowTemplates] = useState(isNew);

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isNew) return;
    setLoading(true);
    api
      .get(`/forms/${id}`)
      .then((res) => {
        const f = res.data?.data?.form;
        if (!f) return;
        setFormState({
          ...f,
          settings: {
            thankYouMessage: f.settings?.thankYouMessage || '',
            allowMultipleSubmissions: f.settings?.allowMultipleSubmissions ?? true,
            closeAt: f.settings?.closeAt ? f.settings.closeAt.slice(0, 16) : '',
            theme: f.settings?.theme || 'indigo',
            inactivityWindowMinutes: f.settings?.inactivityWindowMinutes || 30,
          },
        });
        if (f.fields?.length > 0) {
          setSelectedFieldId(f.fields[0].fieldId);
        }
      })
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  const applyTemplate = (tpl) => {
    setFormState((prev) => ({
      ...prev,
      title: tpl.title,
      description: tpl.formDescription,
      domainTag: tpl.domainTag,
      fields: tpl.fields.map((f, idx) => ({ ...f, order: idx })),
    }));
    setSelectedFieldId(tpl.fields[0]?.fieldId || null);
    setShowTemplates(false);
  };

  const addField = (catalogItem) => {
    const newField = {
      fieldId: generateFieldId(catalogItem.type),
      type: catalogItem.type,
      label: catalogItem.defaultConfig.label,
      required: catalogItem.defaultConfig.required,
      placeholder: catalogItem.defaultConfig.placeholder || '',
      helpText: '',
      options: [...(catalogItem.defaultConfig.options || [])],
      validation: { ...(catalogItem.defaultConfig.validation || {}) },
      order: formState.fields.length,
    };
    setFormState((prev) => ({
      ...prev,
      fields: [...prev.fields, newField],
    }));
    setSelectedFieldId(newField.fieldId);
    setMobilePanel('properties');
  };

  const updateSelectedField = (patch) => {
    setFormState((prev) => ({
      ...prev,
      fields: prev.fields.map((f) =>
        f.fieldId === selectedFieldId ? { ...f, ...patch } : f
      ),
    }));
  };

  const moveField = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= formState.fields.length) return;
    const next = [...formState.fields];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setFormState((prev) => ({
      ...prev,
      fields: next.map((f, idx) => ({ ...f, order: idx })),
    }));
  };

  const removeField = (fieldId) => {
    const next = formState.fields
      .filter((f) => f.fieldId !== fieldId)
      .map((f, idx) => ({ ...f, order: idx }));
    setFormState((prev) => ({ ...prev, fields: next }));
    if (selectedFieldId === fieldId) {
      setSelectedFieldId(next[0]?.fieldId || null);
    }
  };

  const buildPayload = () => ({
    title: formState.title,
    description: formState.description,
    domainTag: formState.domainTag,
    ...(formState.slug ? { slug: formState.slug } : {}),
    fields: formState.fields.map((f, idx) => ({ ...f, order: idx })),
    settings: {
      thankYouMessage: formState.settings.thankYouMessage,
      allowMultipleSubmissions: Boolean(formState.settings.allowMultipleSubmissions),
      closeAt: formState.settings.closeAt
        ? new Date(formState.settings.closeAt).toISOString()
        : null,
      theme: formState.settings.theme,
      inactivityWindowMinutes: Number(formState.settings.inactivityWindowMinutes) || 30,
    },
  });

  const handleSave = async () => {
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const payload = buildPayload();
      if (isNew) {
        const res = await api.post('/forms', payload);
        const created = res.data?.data?.form;
        setMessage('Draft saved.');
        navigate(`/dashboard/forms/${created._id}/edit`, { replace: true });
        return created;
      } else {
        const res = await api.patch(`/forms/${id}`, payload);
        const updated = res.data?.data?.form;
        setFormState((prev) => ({ ...prev, ...updated, settings: prev.settings }));
        setMessage('Changes saved.');
        return updated;
      }
    } catch (err) {
      setError(extractApiError(err, 'Failed to save form.'));
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setError('');
    setMessage('');
    setSaving(true);
    try {
      let formId = id;
      if (isNew) {
        const created = await handleSave();
        if (!created) return;
        formId = created._id;
      } else {
        const saved = await api.patch(`/forms/${id}`, buildPayload());
        void saved;
      }
      const res = await api.post(`/forms/${formId}/publish`);
      const published = res.data?.data?.form;
      setFormState((prev) => ({
        ...prev,
        status: published.status,
        version: published.version,
        slug: published.slug,
      }));
      setMessage('Form published! Public link is active.');
    } catch (err) {
      setError(extractApiError(err, 'Could not publish form.'));
    } finally {
      setSaving(false);
    }
  };

  const handlePause = async () => {
    setError('');
    try {
      const res = await api.post(`/forms/${id}/pause`);
      setFormState((prev) => ({ ...prev, status: res.data?.data?.form?.status || 'paused' }));
      setMessage('Form paused.');
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const selectedField = formState.fields.find((f) => f.fieldId === selectedFieldId) || null;

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading editor...</div>;
  }

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="card-surface p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/dashboard/forms"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <input
              type="text"
              value={formState.title}
              onChange={(e) => setFormState((p) => ({ ...p, title: e.target.value }))}
              className="font-bold text-lg text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 focus:outline-none w-full"
              aria-label="Form title"
            />
            <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
              <span className="capitalize font-semibold">{formState.status}</span>
              <span>•</span>
              <span className="font-mono">v{formState.version}</span>
              {formState.slug && (
                <>
                  <span>•</span>
                  <span className="font-mono truncate">/forms/{formState.slug}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
            <button
              type="button"
              onClick={() => setViewMode('editor')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'editor' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              Builder
            </button>
            <button
              type="button"
              onClick={() => setViewMode('settings')}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'settings' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" />
              Settings
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'preview' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Preview
            </button>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Save className="h-3.5 w-3.5" />
            Save Draft
          </button>

          {formState.status === 'published' && !isNew ? (
            <>
              <button
                type="button"
                onClick={handlePause}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
              >
                <Pause className="h-3.5 w-3.5" />
                Pause
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(`${window.location.origin}/forms/${formState.slug}`);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Link'}
              </button>
              <Link
                to={`/forms/${formState.slug}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Live
              </Link>
              <button
                type="button"
                onClick={handlePublish}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Republish v{formState.version + 1}
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handlePublish}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Globe className="h-3.5 w-3.5" />
              Publish Form
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-700">
          {message}
        </div>
      )}

      {/* Template Selector for New Forms */}
      {showTemplates && (
        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">Start from a domain template</h2>
            <button
              type="button"
              onClick={() => setShowTemplates(false)}
              className="text-xs text-slate-500 hover:text-slate-700"
            >
              Dismiss
            </button>
          </div>
          <div className="grid md:grid-cols-3 gap-3">
            {FORM_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className="text-left rounded-xl border border-slate-200 p-4 hover:border-indigo-400 hover:bg-indigo-50/40 transition"
              >
                <span className="text-[11px] font-semibold text-indigo-600">{tpl.domainTag}</span>
                <p className="font-bold text-sm text-slate-900 mt-1">{tpl.name}</p>
                <p className="text-xs text-slate-500 mt-1">{tpl.description}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Preview Mode */}
      {viewMode === 'preview' && (
        <div className="py-4">
          <div className="max-w-2xl mx-auto mb-3 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg px-3.5 py-2">
            Preview Mode — uses the exact same validation and layout as the published public form.
          </div>
          <FormRenderer form={formState} isPreview />
        </div>
      )}

      {/* Settings Mode */}
      {viewMode === 'settings' && (
        <div className="card-surface p-6 max-w-3xl space-y-5">
          <h2 className="text-base font-bold text-slate-900">Form Settings & Publishing</h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
              <input
                type="text"
                value={formState.title}
                onChange={(e) => setFormState((p) => ({ ...p, title: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Domain / Category</label>
              <input
                type="text"
                value={formState.domainTag || ''}
                onChange={(e) => setFormState((p) => ({ ...p, domainTag: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={formState.description || ''}
              onChange={(e) => setFormState((p) => ({ ...p, description: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Public URL Slug</label>
              <input
                type="text"
                value={formState.slug || ''}
                onChange={(e) =>
                  setFormState((p) => ({
                    ...p,
                    slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
                  }))
                }
                placeholder="auto-generated-from-title"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Color Theme</label>
              <select
                value={formState.settings.theme}
                onChange={(e) =>
                  setFormState((p) => ({
                    ...p,
                    settings: { ...p.settings, theme: e.target.value },
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="indigo">Indigo (Default)</option>
                <option value="emerald">Emerald</option>
                <option value="slate">Slate</option>
                <option value="amber">Amber</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Thank-You Message</label>
            <input
              type="text"
              value={formState.settings.thankYouMessage}
              onChange={(e) =>
                setFormState((p) => ({
                  ...p,
                  settings: { ...p.settings, thankYouMessage: e.target.value },
                }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Abandonment Inactivity Window (minutes)
              </label>
              <input
                type="number"
                min={1}
                max={1440}
                value={formState.settings.inactivityWindowMinutes}
                onChange={(e) =>
                  setFormState((p) => ({
                    ...p,
                    settings: { ...p.settings, inactivityWindowMinutes: Number(e.target.value) },
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Optional Close Date & Time
              </label>
              <input
                type="datetime-local"
                value={formState.settings.closeAt || ''}
                onChange={(e) =>
                  setFormState((p) => ({
                    ...p,
                    settings: { ...p.settings, closeAt: e.target.value },
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={formState.settings.allowMultipleSubmissions}
              onChange={(e) =>
                setFormState((p) => ({
                  ...p,
                  settings: { ...p.settings, allowMultipleSubmissions: e.target.checked },
                }))
              }
              className="h-4 w-4 rounded text-indigo-600"
            />
            Allow respondents to submit multiple responses
          </label>
        </div>
      )}

      {/* Three-Panel Editor Layout (Section 5.2) */}
      {viewMode === 'editor' && (
        <>
          {/* Mobile Tab Switcher */}
          <div className="flex lg:hidden rounded-lg border border-slate-200 bg-white p-1">
            {[
              { key: 'palette', label: 'Field Palette' },
              { key: 'canvas', label: `Canvas (${formState.fields.length})` },
              { key: 'properties', label: 'Properties' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setMobilePanel(t.key)}
                className={`flex-1 rounded-md py-1.5 text-xs font-semibold ${
                  mobilePanel === t.key ? 'bg-indigo-600 text-white' : 'text-slate-600'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-5 items-start">
            {/* Left Panel: Field Palette */}
            <div
              className={`lg:col-span-3 card-surface p-4 ${
                mobilePanel === 'palette' ? 'block' : 'hidden lg:block'
              }`}
            >
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Field Palette
              </h2>
              <div className="space-y-2">
                {FIELD_TYPE_CATALOG.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => addField(item)}
                    className="w-full text-left rounded-lg border border-slate-200 p-2.5 hover:border-indigo-400 hover:bg-indigo-50/50 transition flex items-start justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-800">{item.label}</p>
                      <p className="text-[11px] text-slate-500">{item.description}</p>
                    </div>
                    <Plus className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                  </button>
                ))}
              </div>
            </div>

            {/* Center Panel: Form Canvas */}
            <div
              className={`lg:col-span-5 card-surface p-5 space-y-4 ${
                mobilePanel === 'canvas' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">{formState.title}</h2>
                <p className="text-xs text-slate-500 mt-1">
                  {formState.description || 'Add fields from the palette and click any field to configure validation.'}
                </p>
              </div>

              {formState.fields.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/60">
                  <p className="text-sm font-medium text-slate-600">Canvas is empty</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Click a field type in the palette to add it here.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {formState.fields.map((field, idx) => {
                    const active = field.fieldId === selectedFieldId;
                    return (
                      <div
                        key={field.fieldId}
                        onClick={() => {
                          setSelectedFieldId(field.fieldId);
                          setMobilePanel('properties');
                        }}
                        className={`rounded-xl border p-3.5 cursor-pointer transition ${
                          active
                            ? 'border-indigo-500 bg-indigo-50/30 ring-2 ring-indigo-100'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900">
                                {field.label}
                              </span>
                              {field.required && (
                                <span className="text-xs font-bold text-rose-500">*</span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-400">
                              <span className="uppercase font-mono">{field.type}</span>
                              <span>•</span>
                              <span className="font-mono">{field.fieldId}</span>
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveField(idx, -1)}
                              aria-label="Move field up"
                              className="p-1 rounded hover:bg-slate-100 disabled:opacity-30 text-slate-500"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === formState.fields.length - 1}
                              onClick={() => moveField(idx, 1)}
                              aria-label="Move field down"
                              className="p-1 rounded hover:bg-slate-100 disabled:opacity-30 text-slate-500"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeField(field.fieldId)}
                              aria-label="Delete field"
                              className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Panel: Properties & Validation */}
            <div
              className={`lg:col-span-4 card-surface p-4 ${
                mobilePanel === 'properties' ? 'block' : 'hidden lg:block'
              }`}
            >
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Field Properties
              </h2>

              {!selectedField ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  Select a field on the canvas to edit its label, options, and validation rules.
                </p>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Label
                    </label>
                    <input
                      type="text"
                      value={selectedField.label}
                      onChange={(e) => updateSelectedField({ label: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Placeholder
                    </label>
                    <input
                      type="text"
                      value={selectedField.placeholder || ''}
                      onChange={(e) => updateSelectedField({ placeholder: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Help Text
                    </label>
                    <input
                      type="text"
                      value={selectedField.helpText || ''}
                      onChange={(e) => updateSelectedField({ helpText: e.target.value })}
                      placeholder="Clarify expected format..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedField.required)}
                      onChange={(e) => updateSelectedField({ required: e.target.checked })}
                      className="h-4 w-4 rounded text-indigo-600"
                    />
                    Required field
                  </label>

                  {['dropdown', 'radio', 'checkbox'].includes(selectedField.type) && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Options (one per line)
                      </label>
                      <textarea
                        rows={4}
                        value={(selectedField.options || []).join('\n')}
                        onChange={(e) =>
                          updateSelectedField({
                            options: e.target.value.split('\n'),
                          })
                        }
                        onBlur={(e) =>
                          updateSelectedField({
                            options: e.target.value
                              .split('\n')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  )}

                  {['short_text', 'long_text'].includes(selectedField.type) && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Min Length
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={selectedField.validation?.minLength ?? ''}
                          onChange={(e) =>
                            updateSelectedField({
                              validation: {
                                ...selectedField.validation,
                                minLength: e.target.value === '' ? null : Number(e.target.value),
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Max Length
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={selectedField.validation?.maxLength ?? ''}
                          onChange={(e) =>
                            updateSelectedField({
                              validation: {
                                ...selectedField.validation,
                                maxLength: e.target.value === '' ? null : Number(e.target.value),
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                  )}

                  {selectedField.type === 'number' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Min</label>
                        <input
                          type="number"
                          value={selectedField.validation?.min ?? ''}
                          onChange={(e) =>
                            updateSelectedField({
                              validation: {
                                ...selectedField.validation,
                                min: e.target.value === '' ? null : Number(e.target.value),
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Max</label>
                        <input
                          type="number"
                          value={selectedField.validation?.max ?? ''}
                          onChange={(e) =>
                            updateSelectedField({
                              validation: {
                                ...selectedField.validation,
                                max: e.target.value === '' ? null : Number(e.target.value),
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                  )}

                  {selectedField.type === 'date' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Min Date</label>
                        <input
                          type="date"
                          value={selectedField.validation?.minDate || ''}
                          onChange={(e) =>
                            updateSelectedField({
                              validation: {
                                ...selectedField.validation,
                                minDate: e.target.value || null,
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Max Date</label>
                        <input
                          type="date"
                          value={selectedField.validation?.maxDate || ''}
                          onChange={(e) =>
                            updateSelectedField({
                              validation: {
                                ...selectedField.validation,
                                maxDate: e.target.value || null,
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {selectedField.type === 'checkbox' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Min Selections
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={selectedField.validation?.minSelections ?? ''}
                          onChange={(e) =>
                            updateSelectedField({
                              validation: {
                                ...selectedField.validation,
                                minSelections: e.target.value === '' ? null : Number(e.target.value),
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Max Selections
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={selectedField.validation?.maxSelections ?? ''}
                          onChange={(e) =>
                            updateSelectedField({
                              validation: {
                                ...selectedField.validation,
                                maxSelections: e.target.value === '' ? null : Number(e.target.value),
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                  )}

                  {selectedField.type === 'rating' && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Scale Max (3–10)
                        </label>
                        <input
                          type="number"
                          min={3}
                          max={10}
                          value={selectedField.validation?.scaleMax ?? 5}
                          onChange={(e) =>
                            updateSelectedField({
                              validation: {
                                ...selectedField.validation,
                                scaleMax: Number(e.target.value) || 5,
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Low Label
                          </label>
                          <input
                            type="text"
                            value={selectedField.validation?.lowLabel || 'Poor'}
                            onChange={(e) =>
                              updateSelectedField({
                                validation: { ...selectedField.validation, lowLabel: e.target.value },
                              })
                            }
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            High Label
                          </label>
                          <input
                            type="text"
                            value={selectedField.validation?.highLabel || 'Excellent'}
                            onChange={(e) =>
                              updateSelectedField({
                                validation: { ...selectedField.validation, highLabel: e.target.value },
                              })
                            }
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-400">
                    Stable fieldId: <span className="font-mono text-slate-600">{selectedField.fieldId}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
