import { useEffect, useState } from 'react';
import {
  Copy,
  Download,
  Folder,
  Pin,
  PinOff,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { DEFAULT_FOLDERS, SECTORS, SOURCE_TAGS } from '../../config/sectors';
import type { SourceTag, VaultDocument } from '../../types/document';
import { AirPageViewer } from './AirPageViewer';
import { AirSheetViewer } from './AirSheetViewer';
import { DBSheetViewer } from './DBSheetViewer';
import { DocxViewer } from './DocxViewer';
import { FormsViewer } from './FormsViewer';
import { PdfViewer } from './PdfViewer';
import { SheetViewer } from './SheetViewer';
import { SlidesViewer } from './SlidesViewer';
import { TextViewer } from './TextViewer';

interface UnifiedViewerModalProps {
  doc: VaultDocument;
  onClose: () => void;
  onUpdateDoc: (updated: VaultDocument, newBlob?: Blob, newText?: string) => Promise<void>;
  onDuplicateDoc: (doc: VaultDocument) => Promise<void>;
  onDeleteDoc: (id: string) => Promise<void>;
}

export function UnifiedViewerModal({
  doc,
  onClose,
  onUpdateDoc,
  onDuplicateDoc,
  onDeleteDoc,
}: UnifiedViewerModalProps) {
  const sectorMeta = SECTORS[doc.sector];
  const [title, setTitle] = useState(doc.title);
  const [notesOpen, setNotesOpen] = useState(false);
  const [notes, setNotes] = useState(doc.notes);

  useEffect(() => {
    setTitle(doc.title);
    setNotes(doc.notes);
  }, [doc]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function handleDownload() {
    const url = URL.createObjectURL(doc.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.title;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function commitTitle() {
    const clean = title.trim();
    if (!clean || clean === doc.title) {
      setTitle(doc.title);
      return;
    }
    await onUpdateDoc({ ...doc, title: clean });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/25 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Viewing ${doc.title}`}
    >
      <div className="w-full max-w-6xl h-[90vh] rounded-3xl bg-[#fdfbf7] border-2 border-indigo-100 shadow-playful flex flex-col overflow-hidden">
        {/* Top Viewer Bar */}
        <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span
              className={`px-3 py-1 rounded-xl text-xs font-extrabold ${sectorMeta.badgeBg} ${sectorMeta.badgeText} shrink-0`}
            >
              {sectorMeta.label}
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => void commitTitle()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
              aria-label="Document title"
              className="font-extrabold text-sm md:text-base text-indigo-950 bg-transparent border border-transparent hover:border-slate-200 focus:border-indigo-300 focus:bg-sky-50/40 rounded-xl px-2 py-1 min-w-0 flex-1 truncate focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
            {/* Source Tag */}
            <label className="inline-flex items-center gap-1.5 bg-sky-50 border border-sky-200 rounded-xl px-2.5 py-1 text-sky-900 font-semibold">
              <span>From:</span>
              <select
                value={doc.source}
                onChange={(e) =>
                  void onUpdateDoc({ ...doc, source: e.target.value as SourceTag })
                }
                className="bg-transparent font-bold focus:outline-none"
              >
                {SOURCE_TAGS.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </label>

            {/* Folder */}
            <label className="inline-flex items-center gap-1.5 bg-violet-50 border border-violet-200 rounded-xl px-2.5 py-1 text-violet-900 font-semibold">
              <Folder className="w-3.5 h-3.5" />
              <select
                value={doc.folder}
                onChange={(e) => void onUpdateDoc({ ...doc, folder: e.target.value })}
                className="bg-transparent font-bold focus:outline-none"
              >
                {DEFAULT_FOLDERS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => void onUpdateDoc({ ...doc, isPinned: !doc.isPinned })}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-bold border transition ${
                doc.isPinned
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50'
              }`}
            >
              {doc.isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
              {doc.isPinned ? 'Pinned' : 'Pin'}
            </button>

            <button
              type="button"
              onClick={() => setNotesOpen((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-bold border transition ${
                notesOpen
                  ? 'bg-indigo-100 text-indigo-900 border-indigo-300'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-indigo-50'
              }`}
            >
              <StickyNote className="w-3.5 h-3.5" /> Notes
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
            >
              <Download className="w-3.5 h-3.5" /> Download
            </button>

            <button
              type="button"
              onClick={() => void onDuplicateDoc(doc)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-bold bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100"
              aria-label="Duplicate document"
            >
              <Copy className="w-3.5 h-3.5" /> Copy
            </button>

            <button
              type="button"
              onClick={() => void onDeleteDoc(doc.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
              aria-label="Delete document"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
              aria-label="Close viewer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Optional Doc Notes Strip */}
        {notesOpen && (
          <div className="px-4 py-2.5 bg-amber-50/70 border-b border-amber-200 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-amber-900">Quick Note:</span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add exam date, roll number, or reminder for this document..."
              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
            <button
              type="button"
              onClick={() => void onUpdateDoc({ ...doc, notes })}
              className="px-3 py-1.5 rounded-xl bg-amber-500 text-white font-bold hover:bg-amber-600"
            >
              Save Note
            </button>
          </div>
        )}

        {/* Viewer Content */}
        <div className="flex-1 min-h-0 p-3 sm:p-4 overflow-hidden">
          {(doc.sector === 'pdfs' || doc.sector === 'scans') && (
            <PdfViewer blob={doc.blob} extractedText={doc.extractedText} />
          )}
          {doc.sector === 'docs' && <DocxViewer blob={doc.blob} ext={doc.ext} />}
          {doc.sector === 'sheets' && (
            <SheetViewer
              blob={doc.blob}
              ext={doc.ext}
              onSaveUpdatedBlob={(newBlob, newText) =>
                onUpdateDoc(doc, newBlob, newText)
              }
            />
          )}
          {doc.sector === 'slides' && <SlidesViewer blob={doc.blob} />}
          {doc.sector === 'text' && (
            <TextViewer
              blob={doc.blob}
              ext={doc.ext}
              onSaveUpdatedBlob={(newBlob, newText) =>
                onUpdateDoc(doc, newBlob, newText)
              }
            />
          )}
          {doc.sector === 'airpage' && (
            <AirPageViewer
              blob={doc.blob}
              onSaveUpdatedBlob={(newBlob, newText) =>
                onUpdateDoc(doc, newBlob, newText)
              }
            />
          )}
          {doc.sector === 'airsheet' && (
            <AirSheetViewer
              blob={doc.blob}
              onSaveUpdatedBlob={(newBlob, newText) =>
                onUpdateDoc(doc, newBlob, newText)
              }
            />
          )}
          {doc.sector === 'forms' && (
            <FormsViewer
              blob={doc.blob}
              onSaveUpdatedBlob={(newBlob, newText) =>
                onUpdateDoc(doc, newBlob, newText)
              }
            />
          )}
          {doc.sector === 'dbsheet' && (
            <DBSheetViewer
              blob={doc.blob}
              onSaveUpdatedBlob={(newBlob, newText) =>
                onUpdateDoc(doc, newBlob, newText)
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
