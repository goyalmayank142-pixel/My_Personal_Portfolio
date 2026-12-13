import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Save, Search } from 'lucide-react';
import { readBlobAsArrayBuffer } from '../../utils/gatekeeper';
import { buildSheetBlob, parseSheetData, type ParsedSheet } from '../../utils/parsers';

interface SheetViewerProps {
  blob: Blob;
  ext: string;
  onSaveUpdatedBlob: (newBlob: Blob, extractedText: string) => Promise<void>;
}

export function SheetViewer({ blob, ext, onSaveUpdatedBlob }: SheetViewerProps) {
  const [sheets, setSheets] = useState<ParsedSheet[]>([]);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [filter, setFilter] = useState<string>('');
  const [dirty, setDirty] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    readBlobAsArrayBuffer(blob).then((buf) => {
      if (cancelled) return;
      const res = parseSheetData(buf);
      setSheets(
        res.sheets.length > 0
          ? res.sheets
          : [{ name: 'Sheet1', rows: [['Column A', 'Column B'], ['', '']] }],
      );
      setActiveIdx(0);
      setDirty(false);
    });
    return () => {
      cancelled = true;
    };
  }, [blob]);

  const currentSheet = sheets[activeIdx] || { name: 'Sheet1', rows: [] };

  const visibleRowIndices = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return currentSheet.rows.map((_, idx) => idx);
    return currentSheet.rows
      .map((row, idx) => ({ row, idx }))
      .filter(({ row, idx }) => idx === 0 || row.some((cell) => cell.toLowerCase().includes(q)))
      .map(({ idx }) => idx);
  }, [currentSheet.rows, filter]);

  const colCount = useMemo(() => {
    return Math.max(1, ...currentSheet.rows.map((r) => r.length));
  }, [currentSheet.rows]);

  function handleCellChange(rowIdx: number, colIdx: number, val: string) {
    setSheets((prev) =>
      prev.map((sheet, sIdx) => {
        if (sIdx !== activeIdx) return sheet;
        const nextRows = sheet.rows.map((r, rIdx) => {
          if (rIdx !== rowIdx) return r;
          const padded = [...r];
          while (padded.length <= colIdx) padded.push('');
          padded[colIdx] = val;
          return padded;
        });
        return { ...sheet, rows: nextRows };
      }),
    );
    setDirty(true);
    setSavedNotice(false);
  }

  function handleAddRow() {
    setSheets((prev) =>
      prev.map((sheet, sIdx) => {
        if (sIdx !== activeIdx) return sheet;
        const emptyRow = Array.from({ length: colCount }, () => '');
        return { ...sheet, rows: [...sheet.rows, emptyRow] };
      }),
    );
    setDirty(true);
    setSavedNotice(false);
  }

  async function handleSave() {
    setSaving(true);
    const updatedBlob = buildSheetBlob(sheets, ext);
    const extracted = sheets
      .map((s) => `${s.name}\n${s.rows.map((r) => r.join(' ')).join('\n')}`)
      .join('\n')
      .trim();
    await onSaveUpdatedBlob(updatedBlob, extracted);
    setSaving(false);
    setDirty(false);
    setSavedNotice(true);
  }

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Sheet Tabs + Search + Save */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {sheets.map((s, idx) => (
            <button
              key={`${s.name}-${idx}`}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`px-3 py-1 rounded-xl font-bold border transition ${
                idx === activeIdx
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-emerald-600 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter rows..."
              className="pl-7 pr-2.5 py-1 rounded-xl bg-white border border-emerald-200 text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-300"
            />
          </div>

          <button
            type="button"
            onClick={handleAddRow}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-emerald-200 text-emerald-800 font-semibold hover:bg-emerald-100"
          >
            <Plus className="w-3.5 h-3.5" /> Add Row
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={!dirty || saving}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl font-bold transition ${
              dirty
                ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm'
                : savedNotice
                  ? 'bg-teal-100 text-teal-800 border border-teal-200'
                  : 'bg-white text-slate-400 border border-slate-200'
            }`}
          >
            {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            {saving ? 'Saving...' : savedNotice ? 'Saved to Vault' : 'Save Sheet'}
          </button>
        </div>
      </div>

      {/* Editable Grid */}
      <div className="flex-1 overflow-auto rounded-2xl border border-emerald-200 bg-white">
        <table className="w-full border-collapse text-xs">
          <tbody>
            {visibleRowIndices.map((rIdx) => {
              const row = currentSheet.rows[rIdx] || [];
              const isHeader = rIdx === 0;
              return (
                <tr
                  key={rIdx}
                  className={isHeader ? 'bg-emerald-50 font-bold text-emerald-950' : 'hover:bg-sky-50/40'}
                >
                  <td className="w-10 px-2 py-1.5 border border-slate-200 bg-slate-50 text-center text-slate-400 font-mono select-none">
                    {rIdx + 1}
                  </td>
                  {Array.from({ length: colCount }).map((_, cIdx) => (
                    <td key={cIdx} className="border border-slate-200 p-0 min-w-[120px]">
                      <input
                        type="text"
                        value={row[cIdx] ?? ''}
                        onChange={(e) => handleCellChange(rIdx, cIdx, e.target.value)}
                        aria-label={`Row ${rIdx + 1} Column ${cIdx + 1}`}
                        className={`w-full px-2.5 py-1.5 bg-transparent focus:bg-sky-50 focus:outline-none ${
                          isHeader ? 'font-bold text-emerald-950' : 'text-slate-700'
                        }`}
                      />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
