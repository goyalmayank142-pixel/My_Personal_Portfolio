import { useEffect, useState } from 'react';
import { Camera, FileCheck2, Sparkles, X } from 'lucide-react';
import { SOURCE_TAGS } from '../../config/sectors';
import type { SourceTag } from '../../types/document';

interface ScanToPdfModalProps {
  file: File;
  onCancel: () => void;
  onConfirm: (opts: {
    file: File;
    title: string;
    filter: 'original' | 'clean_bw' | 'high_contrast';
    source: SourceTag;
  }) => Promise<void>;
}

export function ScanToPdfModal({ file, onCancel, onConfirm }: ScanToPdfModalProps) {
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'Scanned_Document';
  const [title, setTitle] = useState(`${baseName}_Scan.pdf`);
  const [filter, setFilter] = useState<'original' | 'clean_bw' | 'high_contrast'>(
    'high_contrast',
  );
  const [source, setSource] = useState<SourceTag>('Scanner');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const cleanTitle = title.trim().endsWith('.pdf')
      ? title.trim()
      : `${title.trim() || 'Scan'}.pdf`;
    await onConfirm({ file, title: cleanTitle, filter, source });
    setBusy(false);
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/25 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Scan Image to PDF"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-xl rounded-3xl bg-white border-2 border-rose-200 shadow-playful overflow-hidden"
      >
        <div className="px-5 py-4 bg-gradient-to-r from-rose-50 via-amber-50 to-sky-50 border-b border-rose-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-indigo-950">
                Documents-Only Gatekeeper: Scan to PDF
              </h3>
              <p className="text-xs text-slate-600">
                Casual photos stay out. Convert document photos straight into your Scans Sector.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-xl bg-white text-slate-500 hover:bg-rose-100"
            aria-label="Cancel scan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {previewUrl && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 flex justify-center max-h-52 overflow-hidden">
              <img
                src={previewUrl}
                alt="Document preview"
                className={`max-h-44 object-contain rounded-xl ${
                  filter === 'clean_bw'
                    ? 'grayscale contrast-125'
                    : filter === 'high_contrast'
                      ? 'contrast-125 saturate-110'
                      : ''
                }`}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Saved PDF Name</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-sky-50/50 border border-slate-200 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-rose-300"
              />
            </label>

            <label className="space-y-1">
              <span className="font-bold text-slate-700">Origin Tag</span>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as SourceTag)}
                className="w-full px-3 py-2 rounded-xl bg-sky-50/50 border border-slate-200 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-rose-300"
              >
                {SOURCE_TAGS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="space-y-1.5 text-xs">
            <span className="font-bold text-slate-700 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-rose-500" /> Document Scan Filter
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'high_contrast', label: 'Crisp Boost' },
                  { id: 'clean_bw', label: 'Clean B&W' },
                  { id: 'original', label: 'Original' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilter(opt.id)}
                  className={`py-2 px-3 rounded-xl font-bold border transition ${
                    filter === opt.id
                      ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
                      : 'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100"
          >
            Skip Photo
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-rose-500 text-white hover:bg-rose-600 shadow-sm disabled:opacity-60"
          >
            <FileCheck2 className="w-4 h-4" />
            {busy ? 'Converting...' : 'Convert & Save to Scans Sector'}
          </button>
        </div>
      </form>
    </div>
  );
}
