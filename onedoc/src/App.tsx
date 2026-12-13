import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  BookmarkPlus,
  Camera,
  CheckCircle2,
  FilePlus2,
  FolderInput,
  FolderOpen,
  Info,
  Pin,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { DocCard } from './components/DocCard';
import { CreateDocModal } from './components/modals/CreateDocModal';
import { ScanToPdfModal } from './components/modals/ScanToPdfModal';
import {
  SectorIcon,
  SectorOverviewStrip,
} from './components/SectorOverviewStrip';
import { UnifiedViewerModal } from './components/viewers/UnifiedViewerModal';
import {
  DEFAULT_FOLDERS,
  SECTORS,
  SOURCE_TAGS,
  SUPPORTED_OS_LIST,
} from './config/sectors';
import {
  deleteVaultDoc,
  getAllVaultDocs,
  putVaultDoc,
  saveVaultDocWithDedupe,
} from './db/vaultDb';
import type {
  DocSector,
  SourceTag,
  VaultDocument,
} from './types/document';
import {
  computeSha256,
  evaluateDocumentIntake,
  readBlobAsArrayBuffer,
} from './utils/gatekeeper';
import {
  convertImageToPdfBlob,
  extractIndexableContent,
} from './utils/parsers';
import { createStarterSampleDocs } from './utils/sampleDocs';
import {
  exportVaultToZipBlob,
  importVaultFromZipBlob,
} from './utils/vaultBackup';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const INIT_FLAG_KEY = 'onedoc_vault_initialized_v1';
let initialSeedLock: Promise<VaultDocument[]> | null = null;

async function loadOrSeedVaultDocs(): Promise<VaultDocument[]> {
  if (initialSeedLock) {
    return initialSeedLock;
  }
  initialSeedLock = (async () => {
    let all = await getAllVaultDocs();
    const initialized =
      typeof localStorage !== 'undefined' &&
      localStorage.getItem(INIT_FLAG_KEY) === '1';

    if (all.length === 0 && !initialized) {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(INIT_FLAG_KEY, '1');
      }
      const samples = await createStarterSampleDocs();
      for (const s of samples) {
        await saveVaultDocWithDedupe(s);
      }
      all = await getAllVaultDocs();
    }
    return all;
  })();

  try {
    return await initialSeedLock;
  } finally {
    initialSeedLock = null;
  }
}

interface ToastBanner {
  id: number;
  kind: 'success' | 'info' | 'blocked';
  message: string;
}

export function App() {
  const [docs, setDocs] = useState<VaultDocument[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeSector, setActiveSector] = useState<DocSector | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sourceFilter, setSourceFilter] = useState<SourceTag | 'all'>('all');
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'newest' | 'name' | 'size'>('recent');
  const [intakeSource, setIntakeSource] = useState<SourceTag>('Upload');
  const [activeDoc, setActiveDoc] = useState<VaultDocument | null>(null);
  const [pendingScanFile, setPendingScanFile] = useState<File | null>(null);
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [showOsGuide, setShowOsGuide] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastBanner[]>([]);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scanInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const pushToast = useCallback(
    (kind: ToastBanner['kind'], message: string) => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5500);
    },
    [],
  );

  const refreshDocs = useCallback(async () => {
    const all = await getAllVaultDocs();
    setDocs(all);
    return all;
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const all = await loadOrSeedVaultDocs();
        if (active) {
          setDocs(all);
          setLoading(false);
        }
      } catch {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleBeforeInstall(e: Event) {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    }
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  async function handlePinWebsite() {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        pushToast('success', 'OneDoc installed & pinned as a standalone app!');
      }
      setInstallPrompt(null);
      return;
    }
    pushToast(
      'info',
      'Pin OneDoc: In Chrome click ⋮ → Save & Share → Install/Create Shortcut; in Safari click File → Add to Dock; or double-click Open_OneDoc.command inside MyDoc!',
    );
  }

  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute('webkitdirectory', '');
      folderInputRef.current.setAttribute('directory', '');
    }
  }, []);

  useEffect(() => {
    function handleGlobalKeys(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setPendingScanFile(null);
        setShowCreateModal(false);
      }
    }
    window.addEventListener('keydown', handleGlobalKeys);
    return () => window.removeEventListener('keydown', handleGlobalKeys);
  }, []);

  const ingestFile = useCallback(
    async (
      file: File,
      opts?: {
        source?: SourceTag;
        folder?: string;
        isScan?: boolean;
        openAfter?: boolean;
        quietBatch?: boolean;
      },
    ): Promise<'saved' | 'duplicate' | 'scan_prompt' | 'blocked'> => {
      const decision = await evaluateDocumentIntake(file, {
        isScan: opts?.isScan,
      });

      if (decision.status === 'blocked') {
        if (!opts?.quietBatch) {
          pushToast('blocked', decision.reason);
        }
        return 'blocked';
      }

      if (decision.status === 'needs_scan_confirm') {
        if (!opts?.quietBatch) {
          setPendingScanFile(file);
        }
        return 'scan_prompt';
      }

      const buffer = await readBlobAsArrayBuffer(file);
      const sha256 = await computeSha256(buffer);
      const extracted = await extractIndexableContent(
        buffer,
        decision.ext,
        decision.sector,
      );
      const now = Date.now();
      const candidate: VaultDocument = {
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `doc-${now}-${Math.random().toString(36).slice(2, 8)}`,
        sha256,
        title: file.name,
        ext: decision.ext,
        mimeType: decision.mimeType,
        sector: decision.sector,
        source: opts?.source || intakeSource,
        folder: opts?.folder || 'Inbox',
        sizeBytes: file.size,
        pageCount: extracted.pageCount,
        extractedText: extracted.text,
        isPinned: false,
        notes: '',
        createdAt: now,
        lastOpenedAt: now,
        blob: new Blob([buffer], { type: decision.mimeType }),
      };

      const res = await saveVaultDocWithDedupe(candidate);
      await refreshDocs();

      const sectorName = SECTORS[res.doc.sector].label;
      if (!opts?.quietBatch) {
        if (res.status === 'duplicate') {
          pushToast(
            'info',
            `"${res.doc.title}" is already saved in ${sectorName} — opened existing copy.`,
          );
        } else {
          pushToast(
            'success',
            `Saved "${res.doc.title}" into ${sectorName}!`,
          );
        }
      }

      if (opts?.openAfter) {
        setActiveSector(res.doc.sector);
        setActiveDoc(res.doc);
      }

      return res.status;
    },
    [intakeSource, pushToast, refreshDocs],
  );

  async function handleFileSelection(files: FileList | null, isFolderBatch = false) {
    if (!files || files.length === 0) return;
    const list = Array.from(files);

    if (!isFolderBatch && list.length === 1) {
      await ingestFile(list[0], { openAfter: true });
      return;
    }

    let saved = 0;
    let dupes = 0;
    let skipped = 0;

    for (const f of list) {
      const outcome = await ingestFile(f, {
        quietBatch: true,
        openAfter: false,
      });
      if (outcome === 'saved') saved += 1;
      else if (outcome === 'duplicate') dupes += 1;
      else skipped += 1;
    }

    pushToast(
      saved > 0 ? 'success' : 'info',
      `Batch complete: ${saved} document(s) sorted into sectors, ${dupes} duplicate(s) skipped, ${skipped} non-doc/image file(s) filtered out.`,
    );
  }

  async function handleScanConfirm(opts: {
    file: File;
    title: string;
    filter: 'original' | 'clean_bw' | 'high_contrast';
    source: SourceTag;
  }) {
    const pdfBlob = await convertImageToPdfBlob(opts.file, {
      filter: opts.filter,
    });
    const pdfFile = new File([pdfBlob], opts.title, {
      type: 'application/pdf',
    });
    setPendingScanFile(null);
    await ingestFile(pdfFile, {
      source: opts.source,
      folder: 'IDs & Important',
      isScan: true,
      openAfter: true,
    });
  }

  async function handleOpenDoc(doc: VaultDocument) {
    const bumped: VaultDocument = { ...doc, lastOpenedAt: Date.now() };
    await putVaultDoc(bumped);
    await refreshDocs();
    setActiveDoc(bumped);
  }

  async function handleUpdateDoc(
    updated: VaultDocument,
    newBlob?: Blob,
    newText?: string,
  ) {
    let next = { ...updated, lastOpenedAt: Date.now() };
    if (newBlob) {
      const buf = await readBlobAsArrayBuffer(newBlob);
      const sha256 = await computeSha256(buf);
      next = {
        ...next,
        blob: newBlob,
        sizeBytes: newBlob.size,
        sha256,
        extractedText: newText ?? next.extractedText,
      };
    }
    await putVaultDoc(next);
    await refreshDocs();
    setActiveDoc(next);
    pushToast('success', `Saved changes to "${next.title}" inside ${SECTORS[next.sector].label}.`);
  }

  async function handleTogglePin(doc: VaultDocument) {
    const next = { ...doc, isPinned: !doc.isPinned };
    await putVaultDoc(next);
    await refreshDocs();
  }

  async function handleDeleteDoc(id: string) {
    await deleteVaultDoc(id);
    if (activeDoc?.id === id) setActiveDoc(null);
    await refreshDocs();
    pushToast('info', 'Removed document from browser vault.');
  }

  async function handleDuplicateDoc(doc: VaultDocument) {
    const dot = doc.title.lastIndexOf('.');
    const stem = dot > 0 ? doc.title.slice(0, dot) : doc.title;
    const extPart = dot > 0 ? doc.title.slice(dot) : '';
    const copyTitle = `${stem}_Copy${extPart}`;
    const now = Date.now();
    const clonedBlob = doc.blob.slice(0, doc.blob.size, doc.mimeType);
    const clonedBuf = await readBlobAsArrayBuffer(clonedBlob);
    const sha256 = await computeSha256(clonedBuf);
    const copyDoc: VaultDocument = {
      ...doc,
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `copy-${now}-${Math.random().toString(36).slice(2, 8)}`,
      sha256: `${sha256}-copy-${now}`,
      title: copyTitle,
      isPinned: false,
      createdAt: now,
      lastOpenedAt: now,
      blob: clonedBlob,
    };
    await putVaultDoc(copyDoc);
    await refreshDocs();
    setActiveDoc(copyDoc);
    pushToast('success', `Created copy "${copyTitle}" in ${SECTORS[copyDoc.sector].label}.`);
  }

  async function handleExportVaultZip() {
    if (docs.length === 0) {
      pushToast('info', 'Your vault is currently empty.');
      return;
    }
    const zipBlob = await exportVaultToZipBlob(docs);
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OneDoc_Vault_Backup_${new Date().toISOString().slice(0, 10)}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('success', `Exported ${docs.length} document(s) organized by sector into a ZIP backup!`);
  }

  async function handleRestoreVaultZip(files: FileList | null) {
    const zipFile = files?.[0];
    if (!zipFile) return;
    try {
      const restored = await importVaultFromZipBlob(zipFile);
      let added = 0;
      let dupes = 0;
      for (const item of restored) {
        const res = await saveVaultDocWithDedupe(item);
        if (res.status === 'saved') added += 1;
        else dupes += 1;
      }
      await refreshDocs();
      pushToast(
        'success',
        `Restored ${added} document(s) from backup (${dupes} duplicate(s) already in vault).`,
      );
    } catch {
      pushToast('blocked', 'Could not read ZIP backup file. Please choose a valid OneDoc backup .zip.');
    }
  }

  async function handleLoadStarterKit() {
    const existingIds = new Set(docs.map((d) => d.id));
    const samples = await createStarterSampleDocs();
    let added = 0;
    for (const s of samples) {
      if (existingIds.has(s.id)) continue;
      const res = await saveVaultDocWithDedupe(s);
      if (res.status === 'saved') added += 1;
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(INIT_FLAG_KEY, '1');
    }
    await refreshDocs();
    pushToast(
      'success',
      added > 0
        ? `Loaded ${added} sample document(s) across all sectors!`
        : 'All starter documents are already in your sectors.',
    );
  }

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = docs.filter((doc) => {
      if (activeSector !== 'all' && doc.sector !== activeSector) return false;
      if (sourceFilter !== 'all' && doc.source !== sourceFilter) return false;
      if (folderFilter !== 'all' && doc.folder !== folderFilter) return false;
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.extractedText.toLowerCase().includes(q) ||
        doc.notes.toLowerCase().includes(q) ||
        doc.source.toLowerCase().includes(q) ||
        doc.folder.toLowerCase().includes(q)
      );
    });

    return [...matched].sort((a, b) => {
      if (sortBy === 'newest') return b.createdAt - a.createdAt;
      if (sortBy === 'name') return a.title.localeCompare(b.title);
      if (sortBy === 'size') return b.sizeBytes - a.sizeBytes;
      return b.lastOpenedAt - a.lastOpenedAt;
    });
  }, [docs, activeSector, sourceFilter, folderFilter, searchQuery, sortBy]);

  const pinnedDocs = useMemo(
    () => docs.filter((d) => d.isPinned),
    [docs],
  );

  const activeSectorMeta =
    activeSector === 'all' ? null : SECTORS[activeSector];

  return (
    <div
      className="min-h-screen pb-14"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        void handleFileSelection(e.dataTransfer.files, false);
      }}
    >
      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.doc,.rtf,.odt,.xlsx,.xls,.csv,.ods,.pptx,.ppt,.odp,.txt,.md,.json,.log,.airpage,.airsheet,.odform,.dbsheet,.jpg,.jpeg,.png,.webp"
        className="hidden"
        onChange={(e) => {
          void handleFileSelection(e.target.files, false);
          e.currentTarget.value = '';
        }}
      />
      <input
        ref={scanInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) setPendingScanFile(file);
          e.currentTarget.value = '';
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleFileSelection(e.target.files, true);
          e.currentTarget.value = '';
        }}
      />
      <input
        ref={backupInputRef}
        type="file"
        accept=".zip,application/zip"
        className="hidden"
        onChange={(e) => {
          void handleRestoreVaultZip(e.target.files);
          e.currentTarget.value = '';
        }}
      />

      {/* Global Drag Overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-50 bg-sky-100/80 backdrop-blur-sm border-4 border-dashed border-indigo-400 flex items-center justify-center p-6 pointer-events-none">
          <div className="rounded-3xl bg-white px-8 py-7 shadow-playful border-2 border-indigo-200 text-center space-y-2 max-w-md">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
              <Upload className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-extrabold text-indigo-950">
              Drop Any Document Here
            </h2>
            <p className="text-xs text-slate-600">
              PDFs go to PDFs · Excel/CSV to Sheets · Word to Docs · PPTX to Slides · Images prompt Scan-to-PDF!
            </p>
          </div>
        </div>
      )}

      {/* Top Rainbow Accent */}
      <div
        className="h-2 w-full"
        style={{
          background:
            'linear-gradient(90deg, #38bdf8, #818cf8, #c084fc, #f472b6, #fb923c, #34d399)',
        }}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-6">
        {/* TOP HEADER & INTAKE ACTION DECK */}
        <header className="rounded-3xl bg-white/95 border-2 border-indigo-100 shadow-playful p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-indigo-600 text-white">
                  <Sparkles className="w-3.5 h-3.5" /> OneDoc
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  <ShieldCheck className="w-3.5 h-3.5" /> Documents-Only Vault (IndexedDB)
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-800 border border-sky-200">
                  Zero Photo Junk · Auto-Sorted Sectors
                </span>
                <button
                  type="button"
                  onClick={() => setShowOsGuide((v) => !v)}
                  className="px-2.5 py-1 rounded-full text-xs font-bold bg-violet-100 text-violet-800 border border-violet-200 hover:bg-violet-200/70 transition"
                >
                  Runs on: Windows · Mac · iPad · iOS · Android · Linux
                </button>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-indigo-950">
                OneDoc — All Files &amp; Workspace Apps in One Place
              </h1>
              <p className="text-xs sm:text-sm text-slate-600">
                Open &amp; save Docs, Slides, Sheets, PDF, AirPage, AirSheet, Forms, and DBSheet inside dedicated sectors across every OS.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-sky-50 border border-sky-200 text-xs font-bold text-sky-900">
                <span>Source:</span>
                <select
                  value={intakeSource}
                  onChange={(e) => setIntakeSource(e.target.value as SourceTag)}
                  className="bg-transparent focus:outline-none"
                  aria-label="Incoming document source"
                >
                  {SOURCE_TAGS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-extrabold bg-gradient-to-r from-indigo-600 to-sky-500 text-white shadow-sm hover:opacity-95 transition"
              >
                <Upload className="w-4 h-4" /> Open &amp; Save Doc
              </button>

              <button
                type="button"
                onClick={() => folderInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-bold bg-violet-50 text-violet-900 border border-violet-200 hover:bg-violet-100 transition"
              >
                <FolderInput className="w-4 h-4" /> Filter Folder
              </button>

              <button
                type="button"
                onClick={() => scanInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-bold bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100 transition"
              >
                <Camera className="w-4 h-4" /> Scan Photo &#8594; PDF
              </button>

              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition"
              >
                <FilePlus2 className="w-4 h-4" /> New Doc / Module
              </button>

              <button
                type="button"
                onClick={() => void handlePinWebsite()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 transition"
              >
                <BookmarkPlus className="w-4 h-4" /> Pin App
              </button>
            </div>
          </div>

          {/* Optional 6-OS Compatibility Drawer */}
          {showOsGuide && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-1">
              {SUPPORTED_OS_LIST.map((os) => (
                <div
                  key={os.name}
                  className="rounded-2xl bg-gradient-to-br from-sky-50 to-indigo-50 border border-indigo-100 p-2.5 text-xs"
                >
                  <div className="font-extrabold text-indigo-950">{os.name}</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">{os.mode}</div>
                </div>
              ))}
            </div>
          )}

          {/* Search + Source/Folder Filters */}
          <div className="flex flex-col md:flex-row gap-2.5 pt-1">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-indigo-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search filenames or text INSIDE PDFs, Word docs, Excel, Slides, AirPage... (Press /)"
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-sky-50/60 border border-indigo-100 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'recent' | 'newest' | 'name' | 'size')
                }
                aria-label="Sort documents"
                className="px-3 py-2.5 rounded-2xl bg-white border border-slate-200 font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              >
                <option value="recent">Last Opened</option>
                <option value="newest">Newest Added</option>
                <option value="name">Name (A–Z)</option>
                <option value="size">Largest First</option>
              </select>

              <select
                value={sourceFilter}
                onChange={(e) =>
                  setSourceFilter(e.target.value as SourceTag | 'all')
                }
                aria-label="Filter by source"
                className="px-3 py-2.5 rounded-2xl bg-white border border-slate-200 font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              >
                <option value="all">All Sources</option>
                {SOURCE_TAGS.map((s) => (
                  <option key={s} value={s}>
                    From {s}
                  </option>
                ))}
              </select>

              <select
                value={folderFilter}
                onChange={(e) => setFolderFilter(e.target.value)}
                aria-label="Filter by folder"
                className="px-3 py-2.5 rounded-2xl bg-white border border-slate-200 font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              >
                <option value="all">All Folders</option>
                {DEFAULT_FOLDERS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => void handleLoadStarterKit()}
                className="px-3 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 font-bold text-amber-900 hover:bg-amber-100 transition"
              >
                Load Starter Kit
              </button>

              <button
                type="button"
                onClick={() => void handleExportVaultZip()}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-2xl bg-cyan-50 border border-cyan-200 font-bold text-cyan-900 hover:bg-cyan-100 transition"
              >
                <Archive className="w-3.5 h-3.5" /> Backup .zip
              </button>

              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-2xl bg-indigo-50 border border-indigo-200 font-bold text-indigo-900 hover:bg-indigo-100 transition"
              >
                <Upload className="w-3.5 h-3.5" /> Restore .zip
              </button>
            </div>
          </div>
        </header>

        {/* TOAST NOTIFICATIONS */}
        {toasts.length > 0 && (
          <div className="space-y-2" aria-live="polite">
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`rounded-2xl px-4 py-3 text-xs font-bold border flex items-center justify-between gap-3 shadow-soft ${
                  t.kind === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : t.kind === 'blocked'
                      ? 'bg-rose-50 border-rose-200 text-rose-900'
                      : 'bg-sky-50 border-sky-200 text-sky-900'
                }`}
              >
                <div className="flex items-center gap-2">
                  {t.kind === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Info className="w-4 h-4 shrink-0" />
                  )}
                  <span>{t.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setToasts((prev) => prev.filter((item) => item.id !== t.id))
                  }
                  className="p-1 rounded-lg hover:bg-white/60"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* SECTOR NAVIGATION STRIP */}
        <SectorOverviewStrip
          docs={docs}
          activeSector={activeSector}
          onSelectSector={setActiveSector}
        />

        {/* PINNED ACTIVE DOCS (When viewing All Sectors without active search) */}
        {activeSector === 'all' &&
          !searchQuery &&
          sourceFilter === 'all' &&
          folderFilter === 'all' &&
          pinnedDocs.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <Pin className="w-4 h-4 text-amber-500" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-indigo-900/80">
                  Pinned Quick-Access Docs ({pinnedDocs.length})
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {pinnedDocs.map((doc) => (
                  <DocCard
                    key={`pin-${doc.id}`}
                    doc={doc}
                    searchQuery={searchQuery}
                    onOpen={(d) => void handleOpenDoc(d)}
                    onTogglePin={(d) => void handleTogglePin(d)}
                    onDelete={(id) => void handleDeleteDoc(id)}
                  />
                ))}
              </div>
            </section>
          )}

        {/* ACTIVE SECTOR HEADER BANNER */}
        {activeSectorMeta && (
          <section
            className={`rounded-3xl ${activeSectorMeta.cardBg} border-2 ${activeSectorMeta.cardBorder} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
          >
            <div className="flex items-center gap-3">
              <span
                className={`w-11 h-11 rounded-2xl flex items-center justify-center ${activeSectorMeta.iconBg} ${activeSectorMeta.iconText}`}
              >
                <SectorIcon sector={activeSectorMeta.id} className="w-6 h-6" />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-indigo-950">
                  {activeSectorMeta.label}
                </h2>
                <p className="text-xs text-slate-600">
                  {activeSectorMeta.description} · Supported:{' '}
                  <span className="font-bold">{activeSectorMeta.extensionsLabel}</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                activeSectorMeta.id === 'scans'
                  ? scanInputRef.current?.click()
                  : fileInputRef.current?.click()
              }
              className="px-4 py-2 rounded-2xl bg-white border border-slate-200 text-xs font-extrabold text-indigo-900 hover:bg-indigo-50 shadow-sm shrink-0"
            >
              + Add to {activeSectorMeta.shortLabel}
            </button>
          </section>
        )}

        {/* DOCUMENT GRID */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-indigo-900/80">
              {activeSectorMeta
                ? `${activeSectorMeta.label} Files (${filteredDocs.length})`
                : `All Saved Documents (${filteredDocs.length})`}
            </h2>
            {(searchQuery || sourceFilter !== 'all' || folderFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSourceFilter('all');
                  setFolderFilter('all');
                }}
                className="text-xs font-bold text-indigo-600 hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>

          {loading ? (
            <div className="rounded-3xl bg-white/80 border border-indigo-100 p-12 text-center text-sm font-semibold text-indigo-700">
              Loading your saved document sectors...
            </div>
          ) : filteredDocs.length === 0 ? (
            <div className="rounded-3xl bg-white/90 border-2 border-dashed border-indigo-200 p-10 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center">
                <FolderOpen className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-indigo-950">
                No documents match here yet
              </h3>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                Drop any PDF, Word doc, Excel/CSV sheet, PowerPoint deck, or Text note anywhere on this page—it opens immediately and saves right inside its matching sector.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-2xl bg-indigo-600 text-white text-xs font-extrabold hover:bg-indigo-700"
                >
                  Open &amp; Save Document
                </button>
                <button
                  type="button"
                  onClick={() => void handleLoadStarterKit()}
                  className="px-4 py-2 rounded-2xl bg-amber-100 text-amber-900 text-xs font-extrabold hover:bg-amber-200"
                >
                  Load Starter Docs
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDocs.map((doc) => (
                <DocCard
                  key={doc.id}
                  doc={doc}
                  searchQuery={searchQuery}
                  onOpen={(d) => void handleOpenDoc(d)}
                  onTogglePin={(d) => void handleTogglePin(d)}
                  onDelete={(id) => void handleDeleteDoc(id)}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* UNIFIED VIEWER MODAL */}
      {activeDoc && (
        <UnifiedViewerModal
          doc={activeDoc}
          onClose={() => setActiveDoc(null)}
          onUpdateDoc={handleUpdateDoc}
          onDuplicateDoc={handleDuplicateDoc}
          onDeleteDoc={handleDeleteDoc}
        />
      )}

      {/* SCAN PHOTO TO PDF MODAL */}
      {pendingScanFile && (
        <ScanToPdfModal
          file={pendingScanFile}
          onCancel={() => setPendingScanFile(null)}
          onConfirm={handleScanConfirm}
        />
      )}

      {/* CREATE NEW NOTE / SHEET MODAL */}
      {showCreateModal && (
        <CreateDocModal
          onClose={() => setShowCreateModal(false)}
          onCreate={async ({ file, folder, source }) => {
            await ingestFile(file, { folder, source, openAfter: true });
          }}
        />
      )}
    </div>
  );
}

export default App;
