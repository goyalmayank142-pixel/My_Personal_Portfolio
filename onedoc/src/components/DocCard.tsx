import { Download, Folder, Pin, Trash2 } from 'lucide-react';
import { SECTORS } from '../config/sectors';
import type { VaultDocument } from '../types/document';
import { formatBytes, SectorIcon } from './SectorOverviewStrip';

interface DocCardProps {
  doc: VaultDocument;
  searchQuery: string;
  onOpen: (doc: VaultDocument) => void;
  onTogglePin: (doc: VaultDocument) => void;
  onDelete: (id: string) => void;
}

function getSearchSnippet(text: string, query: string): string | null {
  const q = query.trim().toLowerCase();
  if (!q || !text) return null;
  const idx = text.toLowerCase().indexOf(q);
  if (idx === -1) return null;
  const start = Math.max(0, idx - 36);
  const end = Math.min(text.length, idx + q.length + 64);
  const prefix = start > 0 ? '...' : '';
  const suffix = end < text.length ? '...' : '';
  return `${prefix}${text.slice(start, end).replace(/\s+/g, ' ')}${suffix}`;
}

export function DocCard({
  doc,
  searchQuery,
  onOpen,
  onTogglePin,
  onDelete,
}: DocCardProps) {
  const meta = SECTORS[doc.sector];
  const snippet = getSearchSnippet(doc.extractedText, searchQuery);

  function handleQuickDownload(e: React.MouseEvent) {
    e.stopPropagation();
    const url = URL.createObjectURL(doc.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.title;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div
      onClick={() => onOpen(doc)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(doc);
        }
      }}
      className={`group rounded-3xl bg-white/95 border-2 ${meta.cardBorder} p-4 shadow-soft hover:shadow-playful hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3`}
    >
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${meta.iconBg} ${meta.iconText}`}
            >
              <SectorIcon sector={doc.sector} className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold uppercase ${meta.badgeBg} ${meta.badgeText}`}
                >
                  {doc.ext}
                </span>
                <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700">
                  From {doc.source}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePin(doc);
            }}
            aria-label={doc.isPinned ? `Unpin ${doc.title}` : `Pin ${doc.title}`}
            className={`p-1.5 rounded-xl border transition ${
              doc.isPinned
                ? 'bg-amber-100 border-amber-300 text-amber-700'
                : 'bg-slate-50 border-slate-200 text-slate-400 hover:text-amber-600 hover:bg-amber-50'
            }`}
          >
            <Pin className="w-3.5 h-3.5" />
          </button>
        </div>

        <h3 className="text-sm font-extrabold text-indigo-950 leading-snug line-clamp-2 group-hover:text-indigo-700">
          {doc.title}
        </h3>

        {snippet ? (
          <p className="text-xs rounded-xl bg-amber-50/90 border border-amber-200 px-2.5 py-1.5 text-slate-700 line-clamp-2">
            Match: <span className="font-semibold text-indigo-950">{snippet}</span>
          </p>
        ) : (
          doc.notes && (
            <p className="text-xs text-slate-500 line-clamp-1">{doc.notes}</p>
          )
        )}
      </div>

      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex items-center gap-2 truncate">
          <span className="inline-flex items-center gap-1 font-semibold text-slate-600 truncate">
            <Folder className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            {doc.folder}
          </span>
          <span>·</span>
          <span className="shrink-0">{formatBytes(doc.sizeBytes)}</span>
          {doc.pageCount ? (
            <>
              <span>·</span>
              <span className="shrink-0">{doc.pageCount}p</span>
            </>
          ) : null}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleQuickDownload}
            aria-label={`Download ${doc.title}`}
            className="p-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(doc.id);
            }}
            aria-label={`Delete ${doc.title}`}
            className="p-1.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
