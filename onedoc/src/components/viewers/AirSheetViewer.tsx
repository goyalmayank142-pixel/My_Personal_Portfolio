import { useEffect, useMemo, useState } from 'react';
import { Calculator, Check, Download, Plus, Save } from 'lucide-react';
import { readBlobAsArrayBuffer } from '../../utils/gatekeeper';
import { buildSheetBlob, parseTextDocument } from '../../utils/parsers';

export interface AirSheetData {
  columns: string[];
  rows: string[][];
}

interface AirSheetViewerProps {
  blob: Blob;
  onSaveUpdatedBlob: (newBlob: Blob, extractedText: string) => Promise<void>;
}

function colLetterToIndex(letter: string): number {
  let idx = 0;
  const upper = letter.toUpperCase();
  for (let i = 0; i < upper.length; i += 1) {
    idx = idx * 26 + (upper.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function indexToColLetter(idx: number): string {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

export function evaluateAirFormula(
  raw: string,
  rows: string[][],
  depth = 0,
): string {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('=') || depth > 5) return raw;
  const expr = trimmed.slice(1).trim();

  const resolveCell = (ref: string): number => {
    const m = ref.trim().match(/^([A-Za-z]+)(\d+)$/);
    if (!m) return 0;
    const c = colLetterToIndex(m[1]);
    const r = Number(m[2]) - 1;
    const val = rows[r]?.[c] ?? '';
    const evaluated = val.startsWith('=') ? evaluateAirFormula(val, rows, depth + 1) : val;
    const num = Number(evaluated);
    return Number.isFinite(num) ? num : 0;
  };

  const getRangeValues = (rangeArg: string): number[] => {
    const parts = rangeArg.split(':').map((s) => s.trim());
    if (parts.length === 2) {
      const m1 = parts[0].match(/^([A-Za-z]+)(\d+)$/);
      const m2 = parts[1].match(/^([A-Za-z]+)(\d+)$/);
      if (m1 && m2) {
        const c1 = colLetterToIndex(m1[1]);
        const r1 = Number(m1[2]) - 1;
        const c2 = colLetterToIndex(m2[1]);
        const r2 = Number(m2[2]) - 1;
        const vals: number[] = [];
        for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r += 1) {
          for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c += 1) {
            const rawCell = rows[r]?.[c] ?? '';
            if (rawCell === '') continue;
            const resolved = rawCell.startsWith('=')
              ? evaluateAirFormula(rawCell, rows, depth + 1)
              : rawCell;
            const n = Number(resolved);
            if (Number.isFinite(n)) vals.push(n);
          }
        }
        return vals;
      }
    }
    return rangeArg.split(',').map(resolveCell);
  };

  const fnMatch = expr.match(/^(SUM|AVG|AVERAGE|COUNT|MIN|MAX)\(([^)]+)\)$/i);
  if (fnMatch) {
    const fn = fnMatch[1].toUpperCase();
    const vals = getRangeValues(fnMatch[2]);
    if (fn === 'COUNT') return String(vals.length);
    if (vals.length === 0) return '0';
    if (fn === 'SUM') {
      return String(Number(vals.reduce((a, b) => a + b, 0).toFixed(2)));
    }
    if (fn === 'AVG' || fn === 'AVERAGE') {
      return String(Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)));
    }
    if (fn === 'MIN') return String(Math.min(...vals));
    if (fn === 'MAX') return String(Math.max(...vals));
  }

  // Basic cell arithmetic: =B1+B2 or =B1*C1
  const arith = expr.match(/^([A-Za-z]+\d+)\s*([+\-*/])\s*([A-Za-z]+\d+|\d+(?:\.\d+)?)$/);
  if (arith) {
    const left = resolveCell(arith[1]);
    const right = /^[A-Za-z]+\d+$/.test(arith[3])
      ? resolveCell(arith[3])
      : Number(arith[3]);
    switch (arith[2]) {
      case '+':
        return String(Number((left + right).toFixed(2)));
      case '-':
        return String(Number((left - right).toFixed(2)));
      case '*':
        return String(Number((left * right).toFixed(2)));
      case '/':
        return right === 0 ? '#DIV/0' : String(Number((left / right).toFixed(2)));
    }
  }

  return raw;
}

const DEFAULT_AIRSHEET: AirSheetData = {
  columns: ['Item', 'Qty', 'Unit Price', 'Total'],
  rows: [
    ['Notebooks', '4', '60', '=B1*C1'],
    ['Lab Manual', '2', '180', '=B2*C2'],
    ['Grand Total', '', '', '=SUM(D1:D2)'],
  ],
};

export function AirSheetViewer({ blob, onSaveUpdatedBlob }: AirSheetViewerProps) {
  const [data, setData] = useState<AirSheetData>(DEFAULT_AIRSHEET);
  const [editingCell, setEditingCell] = useState<{ r: number; c: number } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    let cancelled = false;
    readBlobAsArrayBuffer(blob).then((buf) => {
      if (cancelled) return;
      try {
        const parsed = JSON.parse(parseTextDocument(buf)) as AirSheetData;
        if (Array.isArray(parsed.columns) && Array.isArray(parsed.rows)) {
          setData(parsed);
        }
      } catch {
        setData(DEFAULT_AIRSHEET);
      }
      setDirty(false);
    });
    return () => {
      cancelled = true;
    };
  }, [blob]);

  const numericSummaries = useMemo(() => {
    return data.columns
      .map((col, cIdx) => {
        const vals = data.rows
          .map((r) => evaluateAirFormula(r[cIdx] ?? '', data.rows))
          .map((v) => Number(v))
          .filter((n) => Number.isFinite(n) && n !== 0);
        if (vals.length === 0) return null;
        const sum = vals.reduce((a, b) => a + b, 0);
        return {
          col,
          count: vals.length,
          sum: Number(sum.toFixed(2)),
        };
      })
      .filter((x): x is { col: string; count: number; sum: number } => Boolean(x));
  }, [data]);

  function updateCell(r: number, c: number, val: string) {
    setData((prev) => ({
      ...prev,
      rows: prev.rows.map((row, rIdx) => {
        if (rIdx !== r) return row;
        const copy = [...row];
        while (copy.length <= c) copy.push('');
        copy[c] = val;
        return copy;
      }),
    }));
    setDirty(true);
    setSavedNotice(false);
  }

  function addRow() {
    setData((prev) => ({
      ...prev,
      rows: [...prev.rows, Array.from({ length: prev.columns.length }, () => '')],
    }));
    setDirty(true);
    setSavedNotice(false);
  }

  function addColumn() {
    setData((prev) => ({
      columns: [...prev.columns, `Col ${indexToColLetter(prev.columns.length)}`],
      rows: prev.rows.map((r) => [...r, '']),
    }));
    setDirty(true);
    setSavedNotice(false);
  }

  async function handleSave() {
    setSaving(true);
    const jsonStr = JSON.stringify(data, null, 2);
    const nextBlob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const extracted = [
      data.columns.join(' '),
      ...data.rows.map((r) =>
        r.map((cell) => evaluateAirFormula(cell, data.rows)).join(' '),
      ),
    ].join('\n');
    await onSaveUpdatedBlob(nextBlob, extracted);
    setSaving(false);
    setDirty(false);
    setSavedNotice(true);
  }

  function handleExportCsv() {
    const computedRows = data.rows.map((r) =>
      r.map((cell) => (cell.startsWith('=') ? evaluateAirFormula(cell, data.rows) : cell)),
    );
    const csvBlob = buildSheetBlob(
      [{ name: 'AirSheet', rows: [data.columns, ...computedRows] }],
      'csv',
    );
    const url = URL.createObjectURL(csvBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'airsheet_export.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-lime-50 border border-lime-200 px-3.5 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 font-extrabold text-lime-900">
            <Calculator className="w-3.5 h-3.5" /> Supports <code className="bg-white px-1.5 py-0.5 rounded border border-lime-200">=SUM(B1:B3)</code>, <code className="bg-white px-1.5 py-0.5 rounded border border-lime-200">=AVG(...)</code>, <code className="bg-white px-1.5 py-0.5 rounded border border-lime-200">=B1*C1</code>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-lime-200 font-bold text-lime-900 hover:bg-lime-100"
          >
            <Plus className="w-3.5 h-3.5" /> Row
          </button>
          <button
            type="button"
            onClick={addColumn}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-lime-200 font-bold text-lime-900 hover:bg-lime-100"
          >
            <Plus className="w-3.5 h-3.5" /> Column
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-lime-200 font-bold text-lime-900 hover:bg-lime-100"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={!dirty || saving}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl font-bold transition ${
              dirty
                ? 'bg-lime-600 text-white hover:bg-lime-700'
                : savedNotice
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  : 'bg-white text-slate-400 border border-slate-200'
            }`}
          >
            {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            {saving ? 'Saving...' : savedNotice ? 'Saved AirSheet' : 'Save AirSheet'}
          </button>
        </div>
      </div>

      {/* Live Numeric Summary Cards */}
      {numericSummaries.length > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">
          {numericSummaries.map((s) => (
            <div
              key={s.col}
              className="rounded-xl bg-white border border-lime-200 px-3 py-1.5 flex items-center gap-2 shadow-sm"
            >
              <span className="font-bold text-slate-500">{s.col}:</span>
              <span className="font-extrabold text-lime-800">Sum {s.sum}</span>
            </div>
          ))}
        </div>
      )}

      {/* Formula Grid */}
      <div className="flex-1 overflow-auto rounded-2xl border border-lime-200 bg-white">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-lime-50 text-lime-950 font-extrabold">
              <th className="w-10 px-2 py-2 border border-slate-200 bg-slate-50 text-slate-400">#</th>
              {data.columns.map((col, cIdx) => (
                <th key={cIdx} className="border border-slate-200 p-0 min-w-[130px]">
                  <div className="flex items-center gap-1 px-2 py-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-lime-200/70 text-[11px] font-mono">
                      {indexToColLetter(cIdx)}
                    </span>
                    <input
                      type="text"
                      value={col}
                      onChange={(e) => {
                        const next = e.target.value;
                        setData((prev) => ({
                          ...prev,
                          columns: prev.columns.map((c, i) => (i === cIdx ? next : c)),
                        }));
                        setDirty(true);
                        setSavedNotice(false);
                      }}
                      className="w-full bg-transparent font-extrabold text-lime-950 focus:outline-none"
                    />
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row, rIdx) => (
              <tr key={rIdx} className="hover:bg-lime-50/40">
                <td className="px-2 py-1.5 border border-slate-200 bg-slate-50 text-center font-mono text-slate-400">
                  {rIdx + 1}
                </td>
                {data.columns.map((_, cIdx) => {
                  const raw = row[cIdx] ?? '';
                  const isEditing = editingCell?.r === rIdx && editingCell?.c === cIdx;
                  const computed = raw.startsWith('=')
                    ? evaluateAirFormula(raw, data.rows)
                    : raw;
                  return (
                    <td
                      key={cIdx}
                      onClick={() => setEditingCell({ r: rIdx, c: cIdx })}
                      className="border border-slate-200 p-0 cursor-text"
                    >
                      {isEditing ? (
                        <input
                          autoFocus
                          type="text"
                          value={raw}
                          onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                          onBlur={() => setEditingCell(null)}
                          className="w-full px-2.5 py-1.5 bg-sky-50 font-mono text-indigo-950 focus:outline-none"
                        />
                      ) : (
                        <div className="px-2.5 py-1.5 min-h-[30px] flex items-center justify-between gap-2">
                          <span
                            className={
                              raw.startsWith('=')
                                ? 'font-extrabold text-lime-800'
                                : 'text-slate-700'
                            }
                          >
                            {computed}
                          </span>
                          {raw.startsWith('=') && (
                            <span className="text-[10px] font-mono text-slate-400">fx</span>
                          )}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
