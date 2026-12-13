import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  Code2,
  Download,
  Heading2,
  Info,
  Plus,
  Save,
  Trash2,
  Type,
} from 'lucide-react';
import { readBlobAsArrayBuffer } from '../../utils/gatekeeper';
import { parseTextDocument } from '../../utils/parsers';

export type AirBlockType = 'heading' | 'text' | 'todo' | 'callout' | 'code';

export interface AirBlock {
  id: string;
  type: AirBlockType;
  text: string;
  checked?: boolean;
}

export interface AirPageData {
  subtitle: string;
  blocks: AirBlock[];
}

interface AirPageViewerProps {
  blob: Blob;
  onSaveUpdatedBlob: (newBlob: Blob, extractedText: string) => Promise<void>;
}

const DEFAULT_PAGE: AirPageData = {
  subtitle: 'Interactive block page inside OneDoc AirPage',
  blocks: [
    { id: 'b1', type: 'heading', text: 'Getting Started with AirPage' },
    {
      id: 'b2',
      type: 'text',
      text: 'Add headings, checklists, callout boxes, and notes in one clean space.',
    },
  ],
};

export function AirPageViewer({ blob, onSaveUpdatedBlob }: AirPageViewerProps) {
  const [data, setData] = useState<AirPageData>(DEFAULT_PAGE);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    let cancelled = false;
    readBlobAsArrayBuffer(blob).then((buf) => {
      if (cancelled) return;
      try {
        const parsed = JSON.parse(parseTextDocument(buf)) as AirPageData;
        if (Array.isArray(parsed.blocks)) {
          setData({
            subtitle: parsed.subtitle || '',
            blocks: parsed.blocks,
          });
        }
      } catch {
        setData(DEFAULT_PAGE);
      }
      setDirty(false);
    });
    return () => {
      cancelled = true;
    };
  }, [blob]);

  function updateData(updater: (prev: AirPageData) => AirPageData) {
    setData((prev) => updater(prev));
    setDirty(true);
    setSavedNotice(false);
  }

  function addBlock(type: AirBlockType) {
    const id = `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const defaults: Record<AirBlockType, string> = {
      heading: 'New Section Heading',
      text: 'Write your thoughts or notes here...',
      todo: 'New action item',
      callout: 'Important reminder or tip',
      code: 'formula_or_snippet = "OneDoc"',
    };
    updateData((prev) => ({
      ...prev,
      blocks: [
        ...prev.blocks,
        { id, type, text: defaults[type], checked: type === 'todo' ? false : undefined },
      ],
    }));
  }

  function moveBlock(index: number, dir: -1 | 1) {
    const target = index + dir;
    updateData((prev) => {
      if (target < 0 || target >= prev.blocks.length) return prev;
      const copy = [...prev.blocks];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return { ...prev, blocks: copy };
    });
  }

  async function handleSave() {
    setSaving(true);
    const jsonStr = JSON.stringify(data, null, 2);
    const nextBlob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const extracted = [data.subtitle, ...data.blocks.map((b) => b.text)]
      .filter(Boolean)
      .join('\n');
    await onSaveUpdatedBlob(nextBlob, extracted);
    setSaving(false);
    setDirty(false);
    setSavedNotice(true);
  }

  function handleExportMarkdown() {
    const lines: string[] = [];
    if (data.subtitle) lines.push(`> ${data.subtitle}`, '');
    for (const b of data.blocks) {
      if (b.type === 'heading') lines.push(`## ${b.text}`, '');
      else if (b.type === 'todo') lines.push(`- [${b.checked ? 'x' : ' '}] ${b.text}`);
      else if (b.type === 'callout') lines.push(`> **Note:** ${b.text}`, '');
      else if (b.type === 'code') lines.push('```', b.text, '```', '');
      else lines.push(b.text, '');
    }
    const mdBlob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(mdBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'airpage_export.md';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-indigo-50 border border-indigo-200 px-3.5 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-extrabold text-indigo-900 mr-1">Add Block:</span>
          <button
            type="button"
            onClick={() => addBlock('heading')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-indigo-200 font-bold text-indigo-800 hover:bg-indigo-100"
          >
            <Heading2 className="w-3.5 h-3.5" /> Heading
          </button>
          <button
            type="button"
            onClick={() => addBlock('text')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-indigo-200 font-bold text-slate-700 hover:bg-indigo-100"
          >
            <Type className="w-3.5 h-3.5" /> Text
          </button>
          <button
            type="button"
            onClick={() => addBlock('todo')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-emerald-200 font-bold text-emerald-800 hover:bg-emerald-50"
          >
            <CheckSquare className="w-3.5 h-3.5" /> Checklist
          </button>
          <button
            type="button"
            onClick={() => addBlock('callout')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-amber-200 font-bold text-amber-800 hover:bg-amber-50"
          >
            <Info className="w-3.5 h-3.5" /> Callout
          </button>
          <button
            type="button"
            onClick={() => addBlock('code')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-violet-200 font-bold text-violet-800 hover:bg-violet-50"
          >
            <Code2 className="w-3.5 h-3.5" /> Snippet
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-indigo-200 font-bold text-indigo-800 hover:bg-indigo-100"
          >
            <Download className="w-3.5 h-3.5" /> Export .md
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={!dirty || saving}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition ${
              dirty
                ? 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm'
                : savedNotice
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  : 'bg-white text-slate-400 border border-slate-200'
            }`}
          >
            {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            {saving ? 'Saving...' : savedNotice ? 'Saved AirPage' : 'Save AirPage'}
          </button>
        </div>
      </div>

      {/* Block Canvas */}
      <div className="flex-1 overflow-auto rounded-2xl border border-indigo-100 bg-white p-5 md:p-8">
        <div className="max-w-3xl mx-auto space-y-3">
          <input
            type="text"
            value={data.subtitle}
            onChange={(e) =>
              updateData((prev) => ({ ...prev, subtitle: e.target.value }))
            }
            placeholder="Page subtitle or summary..."
            className="w-full text-sm font-semibold text-indigo-700 bg-indigo-50/40 rounded-xl px-3 py-2 border border-indigo-100 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />

          {data.blocks.map((block, idx) => (
            <div
              key={block.id}
              className={`group rounded-2xl p-3 border transition flex items-start gap-2.5 ${
                block.type === 'callout'
                  ? 'bg-amber-50/90 border-amber-200'
                  : block.type === 'code'
                    ? 'bg-violet-50/70 border-violet-200'
                    : 'bg-slate-50/40 border-slate-200/70 hover:border-indigo-200'
              }`}
            >
              {block.type === 'todo' && (
                <input
                  type="checkbox"
                  checked={Boolean(block.checked)}
                  onChange={(e) =>
                    updateData((prev) => ({
                      ...prev,
                      blocks: prev.blocks.map((b) =>
                        b.id === block.id ? { ...b, checked: e.target.checked } : b,
                      ),
                    }))
                  }
                  className="mt-1.5 w-4 h-4 accent-emerald-600 cursor-pointer"
                />
              )}

              {block.type === 'callout' && (
                <Info className="w-4 h-4 text-amber-600 mt-1.5 shrink-0" />
              )}

              <textarea
                rows={block.type === 'heading' ? 1 : 2}
                value={block.text}
                onChange={(e) =>
                  updateData((prev) => ({
                    ...prev,
                    blocks: prev.blocks.map((b) =>
                      b.id === block.id ? { ...b, text: e.target.value } : b,
                    ),
                  }))
                }
                className={`flex-1 bg-transparent resize-none focus:outline-none ${
                  block.type === 'heading'
                    ? 'text-lg font-extrabold text-indigo-950'
                    : block.type === 'code'
                      ? 'font-mono text-xs text-violet-950'
                      : block.type === 'todo' && block.checked
                        ? 'text-sm text-slate-400 line-through'
                        : 'text-sm text-slate-700 leading-relaxed'
                }`}
              />

              <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 shrink-0">
                <button
                  type="button"
                  onClick={() => moveBlock(idx, -1)}
                  disabled={idx === 0}
                  className="p-1 rounded-lg hover:bg-indigo-100 text-slate-500 disabled:opacity-30"
                  aria-label="Move block up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveBlock(idx, 1)}
                  disabled={idx === data.blocks.length - 1}
                  className="p-1 rounded-lg hover:bg-indigo-100 text-slate-500 disabled:opacity-30"
                  aria-label="Move block down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateData((prev) => ({
                      ...prev,
                      blocks: prev.blocks.filter((b) => b.id !== block.id),
                    }))
                  }
                  className="p-1 rounded-lg hover:bg-rose-100 text-rose-500"
                  aria-label="Remove block"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() => addBlock('text')}
            className="w-full py-2.5 rounded-2xl border-2 border-dashed border-indigo-200 text-xs font-bold text-indigo-600 hover:bg-indigo-50 flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add another block
          </button>
        </div>
      </div>
    </div>
  );
}
