import { useEffect, useMemo, useState } from 'react';
import { Check, Download, Kanban, Plus, Save, Table2, Trash2 } from 'lucide-react';
import { readBlobAsArrayBuffer } from '../../utils/gatekeeper';
import { buildSheetBlob, parseTextDocument } from '../../utils/parsers';

export type DBColumnType = 'text' | 'number' | 'select' | 'date' | 'checkbox';

export interface DBColumn {
  id: string;
  name: string;
  type: DBColumnType;
  options?: string[];
}

export interface DBRow {
  id: string;
  cells: Record<string, string | boolean>;
}

export interface DBSheetData {
  columns: DBColumn[];
  rows: DBRow[];
}

interface DBSheetViewerProps {
  blob: Blob;
  onSaveUpdatedBlob: (newBlob: Blob, extractedText: string) => Promise<void>;
}

const DEFAULT_DB: DBSheetData = {
  columns: [
    { id: 'c1', name: 'Task / Item', type: 'text' },
    { id: 'c2', name: 'Status', type: 'select', options: ['Todo', 'In Progress', 'Done'] },
    { id: 'c3', name: 'Due Date', type: 'date' },
    { id: 'c4', name: 'Priority', type: 'number' },
    { id: 'c5', name: 'Verified', type: 'checkbox' },
  ],
  rows: [
    {
      id: 'r1',
      cells: { c1: 'Submit Exam Form', c2: 'Done', c3: '2026-11-26', c4: '1', c5: true },
    },
    {
      id: 'r2',
      cells: { c1: 'Organize Bank PDFs', c2: 'In Progress', c3: '2026-11-28', c4: '2', c5: false },
    },
  ],
};

export function DBSheetViewer({ blob, onSaveUpdatedBlob }: DBSheetViewerProps) {
  const [db, setDb] = useState<DBSheetData>(DEFAULT_DB);
  const [view, setView] = useState<'grid' | 'kanban'>('grid');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    let cancelled = false;
    readBlobAsArrayBuffer(blob).then((buf) => {
      if (cancelled) return;
      try {
        const parsed = JSON.parse(parseTextDocument(buf)) as DBSheetData;
        if (Array.isArray(parsed.columns) && Array.isArray(parsed.rows)) {
          setDb(parsed);
        }
      } catch {
        setDb(DEFAULT_DB);
      }
      setDirty(false);
    });
    return () => {
      cancelled = true;
    };
  }, [blob]);

  const groupColumn = useMemo(
    () => db.columns.find((c) => c.type === 'select') || null,
    [db.columns],
  );

  function updateCell(rowId: string, colId: string, val: string | boolean) {
    setDb((prev) => ({
      ...prev,
      rows: prev.rows.map((r) =>
        r.id === rowId ? { ...r, cells: { ...r.cells, [colId]: val } } : r,
      ),
    }));
    setDirty(true);
    setSavedNotice(false);
  }

  function addRecord(initialStatus?: string) {
    const newCells: Record<string, string | boolean> = {};
    db.columns.forEach((col) => {
      if (col.type === 'checkbox') newCells[col.id] = false;
      else if (col.id === groupColumn?.id && initialStatus) newCells[col.id] = initialStatus;
      else if (col.type === 'select') newCells[col.id] = col.options?.[0] || 'Todo';
      else newCells[col.id] = '';
    });
    setDb((prev) => ({
      ...prev,
      rows: [...prev.rows, { id: `row-${Date.now()}`, cells: newCells }],
    }));
    setDirty(true);
    setSavedNotice(false);
  }

  function addColumn() {
    const id = `col-${Date.now()}`;
    setDb((prev) => ({
      ...prev,
      columns: [...prev.columns, { id, name: `Field ${prev.columns.length + 1}`, type: 'text' }],
    }));
    setDirty(true);
    setSavedNotice(false);
  }

  async function handleSave() {
    setSaving(true);
    const jsonStr = JSON.stringify(db, null, 2);
    const nextBlob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const extracted = [
      db.columns.map((c) => c.name).join(' '),
      ...db.rows.map((r) => Object.values(r.cells).map(String).join(' ')),
    ].join('\n');
    await onSaveUpdatedBlob(nextBlob, extracted);
    setSaving(false);
    setDirty(false);
    setSavedNotice(true);
  }

  function handleExportCsv() {
    const headers = db.columns.map((c) => c.name);
    const rows = db.rows.map((r) =>
      db.columns.map((c) => String(r.cells[c.id] ?? '')),
    );
    const csvBlob = buildSheetBlob(
      [{ name: 'DBSheet', rows: [headers, ...rows] }],
      'csv',
    );
    const url = URL.createObjectURL(csvBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dbsheet_export.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function statusTone(value: string): string {
    const lower = value.toLowerCase();
    if (lower.includes('done') || lower.includes('complete')) {
      return 'bg-emerald-100 border-emerald-300 text-emerald-900';
    }
    if (lower.includes('progress') || lower.includes('review')) {
      return 'bg-amber-100 border-amber-300 text-amber-900';
    }
    return 'bg-sky-100 border-sky-300 text-sky-900';
  }

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-cyan-50 border border-cyan-200 px-3.5 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setView('grid')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold border transition ${
              view === 'grid'
                ? 'bg-cyan-600 text-white border-cyan-600'
                : 'bg-white text-cyan-900 border-cyan-200 hover:bg-cyan-100'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" /> Grid Table
          </button>
          <button
            type="button"
            onClick={() => setView('kanban')}
            disabled={!groupColumn}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold border transition disabled:opacity-40 ${
              view === 'kanban'
                ? 'bg-cyan-600 text-white border-cyan-600'
                : 'bg-white text-cyan-900 border-cyan-200 hover:bg-cyan-100'
            }`}
          >
            <Kanban className="w-3.5 h-3.5" /> Board View
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => addRecord()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-cyan-200 font-bold text-cyan-900 hover:bg-cyan-100"
          >
            <Plus className="w-3.5 h-3.5" /> Record
          </button>
          <button
            type="button"
            onClick={addColumn}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-cyan-200 font-bold text-cyan-900 hover:bg-cyan-100"
          >
            <Plus className="w-3.5 h-3.5" /> Field
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-cyan-200 font-bold text-cyan-900 hover:bg-cyan-100"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={!dirty || saving}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition ${
              dirty
                ? 'bg-cyan-600 text-white hover:bg-cyan-700'
                : savedNotice
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  : 'bg-white text-slate-400 border border-slate-200'
            }`}
          >
            {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            {saving ? 'Saving...' : savedNotice ? 'Saved DBSheet' : 'Save DBSheet'}
          </button>
        </div>
      </div>

      {/* Grid View */}
      {view === 'grid' && (
        <div className="flex-1 overflow-auto rounded-2xl border border-cyan-200 bg-white">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-cyan-50 text-cyan-950 font-extrabold">
                <th className="w-10 px-2 py-2 border border-slate-200 bg-slate-50 text-slate-400">#</th>
                {db.columns.map((col) => (
                  <th key={col.id} className="border border-slate-200 px-2.5 py-2 text-left min-w-[140px]">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={col.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDb((p) => ({
                            ...p,
                            columns: p.columns.map((c) =>
                              c.id === col.id ? { ...c, name: val } : c,
                            ),
                          }));
                          setDirty(true);
                        }}
                        className="bg-transparent font-extrabold text-cyan-950 w-full focus:outline-none"
                      />
                      <span className="px-1.5 py-0.5 rounded bg-cyan-200/60 text-[10px] uppercase text-cyan-900 shrink-0">
                        {col.type}
                      </span>
                    </div>
                  </th>
                ))}
                <th className="w-10 border border-slate-200" />
              </tr>
            </thead>
            <tbody>
              {db.rows.map((row, rIdx) => (
                <tr key={row.id} className="hover:bg-cyan-50/30">
                  <td className="px-2 py-1.5 border border-slate-200 bg-slate-50 text-center font-mono text-slate-400">
                    {rIdx + 1}
                  </td>
                  {db.columns.map((col) => {
                    const val = row.cells[col.id];
                    return (
                      <td key={col.id} className="border border-slate-200 px-2 py-1">
                        {col.type === 'checkbox' ? (
                          <input
                            type="checkbox"
                            checked={Boolean(val)}
                            onChange={(e) => updateCell(row.id, col.id, e.target.checked)}
                            className="w-4 h-4 accent-cyan-600 cursor-pointer"
                          />
                        ) : col.type === 'select' ? (
                          <select
                            value={String(val ?? '')}
                            onChange={(e) => updateCell(row.id, col.id, e.target.value)}
                            className={`w-full px-2 py-1 rounded-lg border font-bold focus:outline-none ${statusTone(
                              String(val ?? ''),
                            )}`}
                          >
                            {(col.options || ['Todo', 'In Progress', 'Done']).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={col.type === 'number' ? 'number' : col.type === 'date' ? 'date' : 'text'}
                            value={String(val ?? '')}
                            onChange={(e) => updateCell(row.id, col.id, e.target.value)}
                            className="w-full bg-transparent px-1 py-1 text-slate-800 focus:outline-none focus:bg-sky-50 rounded"
                          />
                        )}
                      </td>
                    );
                  })}
                  <td className="border border-slate-200 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setDb((p) => ({
                          ...p,
                          rows: p.rows.filter((r) => r.id !== row.id),
                        }));
                        setDirty(true);
                      }}
                      className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                      aria-label="Delete record"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Kanban Board View */}
      {view === 'kanban' && groupColumn && (
        <div className="flex-1 overflow-auto grid grid-cols-1 md:grid-cols-3 gap-3">
          {(groupColumn.options || ['Todo', 'In Progress', 'Done']).map((stage) => {
            const stageRows = db.rows.filter(
              (r) => String(r.cells[groupColumn.id] ?? '') === stage,
            );
            const titleCol = db.columns[0];
            return (
              <div
                key={stage}
                className="rounded-2xl bg-cyan-50/60 border border-cyan-200 p-3 space-y-2.5 flex flex-col"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-cyan-950">
                    {stage} ({stageRows.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => addRecord(stage)}
                    className="p-1 rounded-lg bg-white border border-cyan-200 text-cyan-800 hover:bg-cyan-100"
                    aria-label={`Add card to ${stage}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2 flex-1">
                  {stageRows.map((row) => (
                    <div
                      key={row.id}
                      className="rounded-2xl bg-white border border-cyan-100 p-3 shadow-sm space-y-2 text-xs"
                    >
                      <div className="font-extrabold text-indigo-950">
                        {String(row.cells[titleCol?.id] || 'Untitled Record')}
                      </div>
                      <select
                        value={String(row.cells[groupColumn.id] ?? stage)}
                        onChange={(e) => updateCell(row.id, groupColumn.id, e.target.value)}
                        className="w-full px-2 py-1 rounded-lg bg-cyan-50 border border-cyan-200 font-bold text-cyan-900"
                      >
                        {(groupColumn.options || []).map((opt) => (
                          <option key={opt} value={opt}>
                            Move to: {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
