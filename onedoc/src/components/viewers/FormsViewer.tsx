import { useEffect, useState } from 'react';
import {
  Check,
  ClipboardCheck,
  Download,
  Hammer,
  Plus,
  Save,
  Send,
  Table2,
  Trash2,
} from 'lucide-react';
import { readBlobAsArrayBuffer } from '../../utils/gatekeeper';
import { buildSheetBlob, parseTextDocument } from '../../utils/parsers';

export type FormFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'select'
  | 'checkbox'
  | 'date';

export interface FormField {
  id: string;
  label: string;
  type: FormFieldType;
  required?: boolean;
  options?: string[];
}

export interface FormResponse {
  id: string;
  submittedAt: number;
  answers: Record<string, string | boolean>;
}

export interface OneDocFormData {
  description: string;
  fields: FormField[];
  responses: FormResponse[];
}

interface FormsViewerProps {
  blob: Blob;
  onSaveUpdatedBlob: (newBlob: Blob, extractedText: string) => Promise<void>;
}

const DEFAULT_FORM: OneDocFormData = {
  description: 'Collect structured feedback or registrations directly inside OneDoc.',
  fields: [
    { id: 'f1', label: 'Full Name', type: 'text', required: true },
    { id: 'f2', label: 'Rating / Choice', type: 'select', options: ['Great', 'Good', 'Needs Work'] },
  ],
  responses: [],
};

export function FormsViewer({ blob, onSaveUpdatedBlob }: FormsViewerProps) {
  const [form, setForm] = useState<OneDocFormData>(DEFAULT_FORM);
  const [tab, setTab] = useState<'fill' | 'responses' | 'build'>('fill');
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string | boolean>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submittedBanner, setSubmittedBanner] = useState(false);

  useEffect(() => {
    let cancelled = false;
    readBlobAsArrayBuffer(blob).then((buf) => {
      if (cancelled) return;
      try {
        const parsed = JSON.parse(parseTextDocument(buf)) as OneDocFormData;
        if (Array.isArray(parsed.fields)) {
          setForm({
            description: parsed.description || '',
            fields: parsed.fields,
            responses: Array.isArray(parsed.responses) ? parsed.responses : [],
          });
        }
      } catch {
        setForm(DEFAULT_FORM);
      }
      setDraftAnswers({});
      setDirty(false);
    });
    return () => {
      cancelled = true;
    };
  }, [blob]);

  async function persistForm(nextForm: OneDocFormData) {
    setSaving(true);
    const jsonStr = JSON.stringify(nextForm, null, 2);
    const nextBlob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const extracted = [
      nextForm.description,
      ...nextForm.fields.map((f) => f.label),
      ...nextForm.responses.flatMap((r) =>
        Object.values(r.answers).map((v) => String(v)),
      ),
    ]
      .filter(Boolean)
      .join(' ');
    await onSaveUpdatedBlob(nextBlob, extracted);
    setSaving(false);
    setDirty(false);
  }

  async function handleSubmitResponse(e: React.FormEvent) {
    e.preventDefault();
    const newResp: FormResponse = {
      id: `resp-${Date.now()}`,
      submittedAt: Date.now(),
      answers: { ...draftAnswers },
    };
    const nextForm: OneDocFormData = {
      ...form,
      responses: [newResp, ...form.responses],
    };
    setForm(nextForm);
    setDraftAnswers({});
    setSubmittedBanner(true);
    await persistForm(nextForm);
  }

  function addField() {
    const id = `f-${Date.now()}`;
    setForm((prev) => ({
      ...prev,
      fields: [
        ...prev.fields,
        { id, label: 'New Question', type: 'text', required: false },
      ],
    }));
    setDirty(true);
  }

  function handleExportResponsesCsv() {
    const headers = [
      'Submitted At',
      ...form.fields.map((f) => f.label),
    ];
    const rows = form.responses.map((r) => [
      new Date(r.submittedAt).toLocaleString(),
      ...form.fields.map((f) => String(r.answers[f.id] ?? '')),
    ]);
    const csvBlob = buildSheetBlob([{ name: 'Responses', rows: [headers, ...rows] }], 'csv');
    const url = URL.createObjectURL(csvBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'form_responses.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-pink-50 border border-pink-200 px-3.5 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab('fill')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold border transition ${
              tab === 'fill'
                ? 'bg-pink-600 text-white border-pink-600'
                : 'bg-white text-pink-900 border-pink-200 hover:bg-pink-100'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" /> Fill Form
          </button>
          <button
            type="button"
            onClick={() => setTab('responses')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold border transition ${
              tab === 'responses'
                ? 'bg-pink-600 text-white border-pink-600'
                : 'bg-white text-pink-900 border-pink-200 hover:bg-pink-100'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" /> Responses ({form.responses.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('build')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold border transition ${
              tab === 'build'
                ? 'bg-pink-600 text-white border-pink-600'
                : 'bg-white text-pink-900 border-pink-200 hover:bg-pink-100'
            }`}
          >
            <Hammer className="w-3.5 h-3.5" /> Build Fields
          </button>
        </div>

        {tab === 'build' && (
          <button
            type="button"
            onClick={() => void persistForm(form)}
            disabled={!dirty || saving}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold ${
              dirty
                ? 'bg-pink-600 text-white hover:bg-pink-700'
                : 'bg-white text-slate-400 border border-slate-200'
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Form Structure'}
          </button>
        )}

        {tab === 'responses' && form.responses.length > 0 && (
          <button
            type="button"
            onClick={handleExportResponsesCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold bg-white border border-pink-200 text-pink-900 hover:bg-pink-100"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto rounded-2xl border border-pink-100 bg-white p-5">
        {tab === 'fill' && (
          <form
            onSubmit={(e) => void handleSubmitResponse(e)}
            className="max-w-2xl mx-auto space-y-4"
          >
            <p className="text-sm text-slate-600 bg-pink-50/60 border border-pink-100 rounded-2xl p-3.5">
              {form.description}
            </p>

            {submittedBanner && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-800 flex items-center gap-2">
                <Check className="w-4 h-4" /> Response saved inside this Form document!
              </div>
            )}

            {form.fields.map((field) => {
              const val = draftAnswers[field.id];
              return (
                <div
                  key={field.id}
                  className="rounded-2xl border border-slate-200 p-4 space-y-2 bg-slate-50/30"
                >
                  <label className="block text-xs font-extrabold text-indigo-950">
                    {field.label}
                    {field.required && <span className="text-rose-500 ml-1">*</span>}
                  </label>

                  {field.type === 'textarea' ? (
                    <textarea
                      rows={3}
                      required={field.required}
                      value={String(val ?? '')}
                      onChange={(e) =>
                        setDraftAnswers((p) => ({ ...p, [field.id]: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-pink-300"
                    />
                  ) : field.type === 'select' ? (
                    <select
                      required={field.required}
                      value={String(val ?? '')}
                      onChange={(e) =>
                        setDraftAnswers((p) => ({ ...p, [field.id]: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-pink-300"
                    >
                      <option value="">Select an option...</option>
                      {(field.options || ['Option 1', 'Option 2']).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : field.type === 'checkbox' ? (
                    <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(val)}
                        onChange={(e) =>
                          setDraftAnswers((p) => ({ ...p, [field.id]: e.target.checked }))
                        }
                        className="w-4 h-4 accent-pink-600"
                      />
                      Yes / Confirmed
                    </label>
                  ) : (
                    <input
                      type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                      required={field.required}
                      value={String(val ?? '')}
                      onChange={(e) =>
                        setDraftAnswers((p) => ({ ...p, [field.id]: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-pink-300"
                    />
                  )}
                </div>
              );
            })}

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-pink-600 text-white text-xs font-extrabold hover:bg-pink-700 shadow-sm"
            >
              <Send className="w-4 h-4" /> Submit &amp; Save Response
            </button>
          </form>
        )}

        {tab === 'responses' && (
          <div className="space-y-3">
            {form.responses.length === 0 ? (
              <div className="py-14 text-center text-sm text-slate-500">
                No responses collected yet. Switch to <strong>Fill Form</strong> to submit one!
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-pink-200">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-pink-50 text-pink-950 font-extrabold border-b border-pink-200">
                      <th className="py-2.5 px-3">Submitted</th>
                      {form.fields.map((f) => (
                        <th key={f.id} className="py-2.5 px-3">
                          {f.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {form.responses.map((r) => (
                      <tr key={r.id} className="hover:bg-pink-50/30">
                        <td className="py-2 px-3 text-slate-500 whitespace-nowrap">
                          {new Date(r.submittedAt).toLocaleString()}
                        </td>
                        {form.fields.map((f) => (
                          <td key={f.id} className="py-2 px-3 text-slate-800 font-medium">
                            {String(r.answers[f.id] ?? '—')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'build' && (
          <div className="max-w-2xl mx-auto space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-bold text-slate-700">Form Description</span>
              <input
                type="text"
                value={form.description}
                onChange={(e) => {
                  setForm((p) => ({ ...p, description: e.target.value }));
                  setDirty(true);
                }}
                className="w-full px-3 py-2 rounded-xl bg-pink-50/40 border border-pink-200 text-slate-800"
              />
            </label>

            {form.fields.map((field) => (
              <div
                key={field.id}
                className="rounded-2xl border border-slate-200 p-3.5 bg-slate-50/50 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
              >
                <input
                  type="text"
                  value={field.label}
                  onChange={(e) => {
                    const val = e.target.value;
                    setForm((p) => ({
                      ...p,
                      fields: p.fields.map((f) =>
                        f.id === field.id ? { ...f, label: val } : f,
                      ),
                    }));
                    setDirty(true);
                  }}
                  className="sm:col-span-5 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 font-bold text-slate-800"
                />

                <select
                  value={field.type}
                  onChange={(e) => {
                    const nextType = e.target.value as FormFieldType;
                    setForm((p) => ({
                      ...p,
                      fields: p.fields.map((f) =>
                        f.id === field.id
                          ? {
                              ...f,
                              type: nextType,
                              options:
                                nextType === 'select' && !f.options
                                  ? ['Option A', 'Option B', 'Option C']
                                  : f.options,
                            }
                          : f,
                      ),
                    }));
                    setDirty(true);
                  }}
                  className="sm:col-span-4 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 font-semibold text-slate-700"
                >
                  <option value="text">Short Text</option>
                  <option value="textarea">Paragraph</option>
                  <option value="number">Number</option>
                  <option value="select">Multiple Choice</option>
                  <option value="date">Date</option>
                  <option value="checkbox">Checkbox</option>
                </select>

                <label className="sm:col-span-2 inline-flex items-center gap-1.5 font-semibold text-slate-600">
                  <input
                    type="checkbox"
                    checked={Boolean(field.required)}
                    onChange={(e) => {
                      const req = e.target.checked;
                      setForm((p) => ({
                        ...p,
                        fields: p.fields.map((f) =>
                          f.id === field.id ? { ...f, required: req } : f,
                        ),
                      }));
                      setDirty(true);
                    }}
                    className="accent-pink-600"
                  />
                  Req
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setForm((p) => ({
                      ...p,
                      fields: p.fields.filter((f) => f.id !== field.id),
                    }));
                    setDirty(true);
                  }}
                  className="sm:col-span-1 p-1.5 rounded-xl text-rose-500 hover:bg-rose-100 justify-self-end"
                  aria-label="Delete field"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={addField}
              className="w-full py-2.5 rounded-2xl border-2 border-dashed border-pink-300 font-bold text-pink-700 hover:bg-pink-50 flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add Form Field
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
