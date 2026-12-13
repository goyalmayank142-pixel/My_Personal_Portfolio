import {
  Calculator,
  Camera,
  ClipboardCheck,
  Database,
  FileSpreadsheet,
  FileText,
  FileType2,
  Layers,
  LayoutList,
  NotebookPen,
  Presentation,
} from 'lucide-react';
import { SECTOR_ORDER, SECTORS } from '../config/sectors';
import type { DocSector, VaultDocument } from '../types/document';

interface SectorOverviewStripProps {
  docs: VaultDocument[];
  activeSector: DocSector | 'all';
  onSelectSector: (sector: DocSector | 'all') => void;
}

export function SectorIcon({
  sector,
  className = 'w-5 h-5',
}: {
  sector: DocSector | 'all';
  className?: string;
}) {
  switch (sector) {
    case 'pdfs':
      return <FileText className={className} />;
    case 'docs':
      return <FileType2 className={className} />;
    case 'sheets':
      return <FileSpreadsheet className={className} />;
    case 'slides':
      return <Presentation className={className} />;
    case 'text':
      return <NotebookPen className={className} />;
    case 'scans':
      return <Camera className={className} />;
    case 'airpage':
      return <LayoutList className={className} />;
    case 'airsheet':
      return <Calculator className={className} />;
    case 'forms':
      return <ClipboardCheck className={className} />;
    case 'dbsheet':
      return <Database className={className} />;
    default:
      return <Layers className={className} />;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SectorOverviewStrip({
  docs,
  activeSector,
  onSelectSector,
}: SectorOverviewStripProps) {
  const totalBytes = docs.reduce((sum, d) => sum + d.sizeBytes, 0);
  const classicSectors = SECTOR_ORDER.filter((id) => SECTORS[id].group === 'classic');
  const workspaceSectors = SECTOR_ORDER.filter((id) => SECTORS[id].group === 'workspace');

  function renderSectorCard(secId: DocSector) {
    const meta = SECTORS[secId];
    const secDocs = docs.filter((d) => d.sector === secId);
    const selected = activeSector === secId;

    return (
      <button
        key={secId}
        type="button"
        aria-label={meta.label}
        onClick={() => onSelectSector(secId)}
        className={`text-left rounded-2xl p-3 border-2 transition-all ${
          selected
            ? `${meta.cardBg} ${meta.cardBorder} ring-2 ring-indigo-400/50 shadow-soft -translate-y-0.5`
            : `bg-white/95 border-slate-200/80 hover:${meta.cardBg} hover:${meta.cardBorder} hover:-translate-y-0.5`
        }`}
      >
        <div className="flex items-center justify-between mb-2">
          <span
            className={`w-8 h-8 rounded-xl flex items-center justify-center ${meta.iconBg} ${meta.iconText}`}
          >
            <SectorIcon sector={secId} className="w-4 h-4" />
          </span>
          <span className="text-lg font-extrabold text-indigo-950">
            {secDocs.length}
          </span>
        </div>
        <div className="flex items-center justify-between gap-1">
          <span className="text-xs font-extrabold text-indigo-950">
            {meta.shortLabel}
          </span>
          {meta.group === 'workspace' && (
            <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-indigo-100 text-indigo-700">
              App
            </span>
          )}
        </div>
        <div className="text-[11px] text-slate-500 truncate">
          {meta.extensionsLabel}
        </div>
      </button>
    );
  }

  return (
    <section aria-label="Document sectors" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-indigo-900/80">
          Document Sectors &amp; Workspace Apps
        </h2>
        <span className="text-xs font-semibold text-slate-500">
          {docs.length} saved · {formatBytes(totalBytes)} in browser vault
        </span>
      </div>

      {/* Classic Document Sectors + All */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        <button
          type="button"
          aria-label="All Sectors"
          onClick={() => onSelectSector('all')}
          className={`text-left rounded-2xl p-3 border-2 transition-all ${
            activeSector === 'all'
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-soft -translate-y-0.5'
              : 'bg-white/95 text-slate-800 border-indigo-100 hover:border-indigo-300 hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                activeSector === 'all'
                  ? 'bg-white/20 text-white'
                  : 'bg-indigo-50 text-indigo-600'
              }`}
            >
              <SectorIcon sector="all" className="w-4 h-4" />
            </span>
            <span
              className={`text-lg font-extrabold ${
                activeSector === 'all' ? 'text-white' : 'text-indigo-950'
              }`}
            >
              {docs.length}
            </span>
          </div>
          <div className="text-xs font-extrabold">All Sectors</div>
          <div
            className={`text-[11px] truncate ${
              activeSector === 'all' ? 'text-indigo-100' : 'text-slate-500'
            }`}
          >
            Unified library
          </div>
        </button>

        {classicSectors.map(renderSectorCard)}
      </div>

      {/* Workspace Modules Row */}
      <div className="rounded-3xl bg-white/60 border border-indigo-100/90 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-700">
            Interactive Workspace Modules (Create &amp; Edit Inside OneDoc)
          </span>
          <span className="text-[11px] font-semibold text-slate-500">
            AirPage · AirSheet · Forms · DBSheet
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {workspaceSectors.map(renderSectorCard)}
        </div>
      </div>
    </section>
  );
}
