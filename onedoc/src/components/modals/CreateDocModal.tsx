import { useState } from 'react';
import {
  Calculator,
  ClipboardCheck,
  Database,
  FilePlus2,
  FileText,
  LayoutList,
  Table2,
  X,
} from 'lucide-react';
import { DEFAULT_FOLDERS } from '../../config/sectors';
import { buildSheetBlob } from '../../utils/parsers';

type CreateKind =
  | 'airpage'
  | 'airsheet'
  | 'forms'
  | 'dbsheet'
  | 'note'
  | 'sheet';

interface CreateDocModalProps {
  onClose: () => void;
  onCreate: (opts: {
    file: File;
    folder: string;
    source: 'Created';
  }) => Promise<void>;
}

const CREATE_OPTIONS: Array<{
  id: CreateKind;
  label: string;
  sub: string;
  defaultTitle: string;
  badgeBg: string;
  icon: typeof LayoutList;
}> = [
  {
    id: 'airpage',
    label: 'AirPage (.airpage)',
    sub: 'Block page & checklist',
    defaultTitle: 'Project_Workspace_Page',
    badgeBg: 'bg-indigo-50 border-indigo-300 text-indigo-950',
    icon: LayoutList,
  },
  {
    id: 'airsheet',
    label: 'AirSheet (.airsheet)',
    sub: 'Live formula sheet',
    defaultTitle: 'Smart_Calculator_Sheet',
    badgeBg: 'bg-lime-50 border-lime-300 text-lime-950',
    icon: Calculator,
  },
  {
    id: 'forms',
    label: 'Forms (.odform)',
    sub: 'Fillable form & responses',
    defaultTitle: 'Feedback_Intake_Form',
    badgeBg: 'bg-pink-50 border-pink-300 text-pink-950',
    icon: ClipboardCheck,
  },
  {
    id: 'dbsheet',
    label: 'DBSheet (.dbsheet)',
    sub: 'Typed DB + Kanban board',
    defaultTitle: 'Task_Database_Sheet',
    badgeBg: 'bg-cyan-50 border-cyan-300 text-cyan-950',
    icon: Database,
  },
  {
    id: 'note',
    label: 'Text / Note (.md)',
    sub: 'Markdown & plain text',
    defaultTitle: 'Quick_Study_Notes',
    badgeBg: 'bg-teal-50 border-teal-300 text-teal-950',
    icon: FileText,
  },
  {
    id: 'sheet',
    label: 'Excel Sheet (.xlsx)',
    sub: 'Classic spreadsheet',
    defaultTitle: 'New_Tracker_Sheet',
    badgeBg: 'bg-emerald-50 border-emerald-300 text-emerald-950',
    icon: Table2,
  },
];

export function CreateDocModal({ onClose, onCreate }: CreateDocModalProps) {
  const [kind, setKind] = useState<CreateKind>('airpage');
  const [title, setTitle] = useState<string>('Project_Workspace_Page');
  const [folder, setFolder] = useState<string>('Work & Projects');
  const [body, setBody] = useState<string>(
    '# Key Notes\n\nWrite or paste notes here — automatically saved in Text & Notes Sector.',
  );
  const [busy, setBusy] = useState<boolean>(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);

    let file: File;
    if (kind === 'airpage') {
      const clean = title.trim().endsWith('.airpage')
        ? title.trim()
        : `${title.trim() || 'AirPage'}.airpage`;
      const payload = {
        subtitle: 'Interactive block page saved inside OneDoc',
        blocks: [
          { id: 'b1', type: 'heading', text: title.trim().replace(/\.airpage$/, '') },
          { id: 'b2', type: 'todo', text: 'First action item', checked: false },
          { id: 'b3', type: 'callout', text: 'Tip: Use the toolbar above to add checklists, headings, or snippets.' },
        ],
      };
      file = new File([JSON.stringify(payload, null, 2)], clean, {
        type: 'application/json',
      });
    } else if (kind === 'airsheet') {
      const clean = title.trim().endsWith('.airsheet')
        ? title.trim()
        : `${title.trim() || 'AirSheet'}.airsheet`;
      const payload = {
        columns: ['Item', 'Qty', 'Price', 'Total'],
        rows: [
          ['Item A', '2', '150', '=B1*C1'],
          ['Item B', '3', '100', '=B2*C2'],
          ['Grand Total', '', '', '=SUM(D1:D2)'],
        ],
      };
      file = new File([JSON.stringify(payload, null, 2)], clean, {
        type: 'application/json',
      });
    } else if (kind === 'forms') {
      const clean = title.trim().endsWith('.odform')
        ? title.trim()
        : `${title.trim() || 'Form'}.odform`;
      const payload = {
        description: 'Collect responses directly inside OneDoc.',
        fields: [
          { id: 'f1', label: 'Your Name', type: 'text', required: true },
          { id: 'f2', label: 'Category', type: 'select', options: ['General', 'Study', 'Feedback'] },
          { id: 'f3', label: 'Notes', type: 'textarea', required: false },
        ],
        responses: [],
      };
      file = new File([JSON.stringify(payload, null, 2)], clean, {
        type: 'application/json',
      });
    } else if (kind === 'dbsheet') {
      const clean = title.trim().endsWith('.dbsheet')
        ? title.trim()
        : `${title.trim() || 'DBSheet'}.dbsheet`;
      const payload = {
        columns: [
          { id: 'c1', name: 'Item', type: 'text' },
          { id: 'c2', name: 'Status', type: 'select', options: ['Todo', 'In Progress', 'Done'] },
          { id: 'c3', name: 'Due Date', type: 'date' },
          { id: 'c4', name: 'Verified', type: 'checkbox' },
        ],
        rows: [
          { id: 'r1', cells: { c1: 'First Record', c2: 'Todo', c3: '2026-11-30', c4: false } },
        ],
      };
      file = new File([JSON.stringify(payload, null, 2)], clean, {
        type: 'application/json',
      });
    } else if (kind === 'note') {
      const cleanName = title.trim().match(/\.(txt|md)$/i)
        ? title.trim()
        : `${title.trim() || 'Quick_Note'}.md`;
      file = new File([body], cleanName, { type: 'text/markdown' });
    } else {
      const cleanName = title.trim().match(/\.(xlsx|csv)$/i)
        ? title.trim()
        : `${title.trim() || 'Quick_Sheet'}.xlsx`;
      const blob = buildSheetBlob(
        [
          {
            name: 'Sheet1',
            rows: [
              ['Topic / Item', 'Category', 'Value / Status', 'Notes'],
              ['Sample Row 1', 'General', 'Pending', 'Click any cell to edit'],
              ['Sample Row 2', 'Priority', 'Active', 'Saved inside Sheets Sector'],
            ],
          },
        ],
        cleanName.endsWith('.csv') ? 'csv' : 'xlsx',
      );
      file = new File([blob], cleanName, { type: blob.type });
    }

    await onCreate({ file, folder, source: 'Created' });
    setBusy(false);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/25 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create new document"
    >
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="w-full max-w-2xl rounded-3xl bg-white border-2 border-indigo-200 shadow-playful overflow-hidden"
      >
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-50 via-sky-50 to-emerald-50 border-b border-indigo-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FilePlus2 className="w-5 h-5 text-indigo-600" />
            <h3 className="text-sm font-extrabold text-indigo-950">
              Create &amp; Save Directly Inside OneDoc
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white text-slate-500 hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {CREATE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const selected = kind === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setKind(opt.id);
                    setTitle(opt.defaultTitle);
                  }}
                  className={`p-3 rounded-2xl border-2 text-left flex items-start gap-2.5 transition ${
                    selected
                      ? `${opt.badgeBg} shadow-sm`
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-extrabold truncate">{opt.label}</div>
                    <div className="text-[11px] opacity-80 truncate">{opt.sub}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-bold text-slate-700">Document Name</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-sky-50/40 border border-slate-200 font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-300"
              />
            </label>

            <label className="space-y-1">
              <span className="font-bold text-slate-700">Folder</span>
              <select
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-sky-50/40 border border-slate-200 font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-300"
              >
                {DEFAULT_FOLDERS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {kind === 'note' && (
            <label className="block space-y-1">
              <span className="font-bold text-slate-700">Initial Content</span>
              <textarea
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-teal-300"
              />
            </label>
          )}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm disabled:opacity-50"
          >
            {busy ? 'Creating...' : 'Create & Open'}
          </button>
        </div>
      </form>
    </div>
  );
}
