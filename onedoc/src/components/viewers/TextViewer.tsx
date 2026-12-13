import { useEffect, useState } from 'react';
import { Check, Edit3, Eye, Save } from 'lucide-react';
import { readBlobAsArrayBuffer } from '../../utils/gatekeeper';
import { parseTextDocument } from '../../utils/parsers';

interface TextViewerProps {
  blob: Blob;
  ext: string;
  onSaveUpdatedBlob: (newBlob: Blob, extractedText: string) => Promise<void>;
}

export function TextViewer({ blob, ext, onSaveUpdatedBlob }: TextViewerProps) {
  const [content, setContent] = useState<string>('');
  const [editing, setEditing] = useState<boolean>(false);
  const [dirty, setDirty] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    readBlobAsArrayBuffer(blob).then((buf) => {
      if (cancelled) return;
      setContent(parseTextDocument(buf));
      setDirty(false);
    });
    return () => {
      cancelled = true;
    };
  }, [blob]);

  async function handleSave() {
    setSaving(true);
    const mime =
      ext === 'md'
        ? 'text/markdown;charset=utf-8'
        : ext === 'json'
          ? 'application/json;charset=utf-8'
          : 'text/plain;charset=utf-8';
    const nextBlob = new Blob([content], { type: mime });
    await onSaveUpdatedBlob(nextBlob, content);
    setSaving(false);
    setDirty(false);
    setSavedNotice(true);
  }

  return (
    <div className="flex flex-col h-full gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-teal-50 border border-teal-200 px-3.5 py-2 text-xs">
        <span className="font-bold text-teal-900">
          {content.split(/\s+/).filter(Boolean).length} words · {content.split('\n').length} lines
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-teal-200 text-teal-800 font-semibold hover:bg-teal-100"
          >
            {editing ? <Eye className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
            {editing ? 'Read View' : 'Edit Text'}
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={!dirty || saving}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl font-bold transition ${
              dirty
                ? 'bg-teal-600 text-white hover:bg-teal-700'
                : savedNotice
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  : 'bg-white text-slate-400 border border-slate-200'
            }`}
          >
            {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            {saving ? 'Saving...' : savedNotice ? 'Saved to Vault' : 'Save Changes'}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto rounded-2xl border border-teal-200 bg-white p-4">
        {editing ? (
          <textarea
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setDirty(true);
              setSavedNotice(false);
            }}
            className="w-full h-full min-h-[320px] resize-none font-mono text-sm leading-relaxed text-slate-800 focus:outline-none"
          />
        ) : (
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-700 max-w-3xl mx-auto p-2">
            {content}
          </pre>
        )}
      </div>
    </div>
  );
}
