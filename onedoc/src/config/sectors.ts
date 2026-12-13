import type { DocSector, SourceTag } from '../types/document';

export interface SectorMeta {
  id: DocSector;
  label: string;
  shortLabel: string;
  group: 'classic' | 'workspace';
  description: string;
  extensionsLabel: string;
  cardBg: string;
  cardBorder: string;
  badgeBg: string;
  badgeText: string;
  accentBar: string;
  iconBg: string;
  iconText: string;
}

export const SECTORS: Record<DocSector, SectorMeta> = {
  pdfs: {
    id: 'pdfs',
    label: 'PDFs Sector',
    shortLabel: 'PDFs',
    group: 'classic',
    description: 'Admit cards, e-books, statements & PDFs',
    extensionsLabel: '.pdf',
    cardBg: 'bg-sky-50/90',
    cardBorder: 'border-sky-200',
    badgeBg: 'bg-sky-100',
    badgeText: 'text-sky-800',
    accentBar: 'bg-sky-400',
    iconBg: 'bg-sky-100',
    iconText: 'text-sky-700',
  },
  docs: {
    id: 'docs',
    label: 'Docs Sector',
    shortLabel: 'Docs',
    group: 'classic',
    description: 'Word reports, assignments & letters',
    extensionsLabel: '.docx .doc .rtf .odt',
    cardBg: 'bg-violet-50/90',
    cardBorder: 'border-violet-200',
    badgeBg: 'bg-violet-100',
    badgeText: 'text-violet-800',
    accentBar: 'bg-violet-400',
    iconBg: 'bg-violet-100',
    iconText: 'text-violet-700',
  },
  sheets: {
    id: 'sheets',
    label: 'Sheets Sector',
    shortLabel: 'Sheets',
    group: 'classic',
    description: 'Excel timetables, budgets & CSV tables',
    extensionsLabel: '.xlsx .xls .csv .ods',
    cardBg: 'bg-emerald-50/90',
    cardBorder: 'border-emerald-200',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-800',
    accentBar: 'bg-emerald-400',
    iconBg: 'bg-emerald-100',
    iconText: 'text-emerald-700',
  },
  slides: {
    id: 'slides',
    label: 'Slides Sector',
    shortLabel: 'Slides',
    group: 'classic',
    description: 'PowerPoint decks & class presentations',
    extensionsLabel: '.pptx .ppt .odp',
    cardBg: 'bg-amber-50/90',
    cardBorder: 'border-amber-200',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-800',
    accentBar: 'bg-amber-400',
    iconBg: 'bg-amber-100',
    iconText: 'text-amber-700',
  },
  text: {
    id: 'text',
    label: 'Text & Notes Sector',
    shortLabel: 'Notes',
    group: 'classic',
    description: 'Plain text, Markdown notes & JSON logs',
    extensionsLabel: '.txt .md .json .log',
    cardBg: 'bg-teal-50/90',
    cardBorder: 'border-teal-200',
    badgeBg: 'bg-teal-100',
    badgeText: 'text-teal-800',
    accentBar: 'bg-teal-400',
    iconBg: 'bg-teal-100',
    iconText: 'text-teal-700',
  },
  scans: {
    id: 'scans',
    label: 'Scans Sector',
    shortLabel: 'Scans',
    group: 'classic',
    description: 'Scanned IDs, bills & paper notes (PDF)',
    extensionsLabel: 'Image → PDF',
    cardBg: 'bg-rose-50/90',
    cardBorder: 'border-rose-200',
    badgeBg: 'bg-rose-100',
    badgeText: 'text-rose-800',
    accentBar: 'bg-rose-400',
    iconBg: 'bg-rose-100',
    iconText: 'text-rose-700',
  },
  airpage: {
    id: 'airpage',
    label: 'AirPage Sector',
    shortLabel: 'AirPage',
    group: 'workspace',
    description: 'Interactive block pages, checklists & callouts',
    extensionsLabel: '.airpage',
    cardBg: 'bg-indigo-50/90',
    cardBorder: 'border-indigo-200',
    badgeBg: 'bg-indigo-100',
    badgeText: 'text-indigo-800',
    accentBar: 'bg-indigo-400',
    iconBg: 'bg-indigo-100',
    iconText: 'text-indigo-700',
  },
  airsheet: {
    id: 'airsheet',
    label: 'AirSheet Sector',
    shortLabel: 'AirSheet',
    group: 'workspace',
    description: 'Formula-powered live sheets (=SUM, =AVG)',
    extensionsLabel: '.airsheet',
    cardBg: 'bg-lime-50/90',
    cardBorder: 'border-lime-200',
    badgeBg: 'bg-lime-100',
    badgeText: 'text-lime-800',
    accentBar: 'bg-lime-500',
    iconBg: 'bg-lime-100',
    iconText: 'text-lime-700',
  },
  forms: {
    id: 'forms',
    label: 'Forms Sector',
    shortLabel: 'Forms',
    group: 'workspace',
    description: 'Form builder, fillable surveys & response logs',
    extensionsLabel: '.odform',
    cardBg: 'bg-pink-50/90',
    cardBorder: 'border-pink-200',
    badgeBg: 'bg-pink-100',
    badgeText: 'text-pink-800',
    accentBar: 'bg-pink-400',
    iconBg: 'bg-pink-100',
    iconText: 'text-pink-700',
  },
  dbsheet: {
    id: 'dbsheet',
    label: 'DBSheet Sector',
    shortLabel: 'DBSheet',
    group: 'workspace',
    description: 'Typed database tables + Kanban board view',
    extensionsLabel: '.dbsheet',
    cardBg: 'bg-cyan-50/90',
    cardBorder: 'border-cyan-200',
    badgeBg: 'bg-cyan-100',
    badgeText: 'text-cyan-800',
    accentBar: 'bg-cyan-400',
    iconBg: 'bg-cyan-100',
    iconText: 'text-cyan-700',
  },
};

export const SECTOR_ORDER: DocSector[] = [
  'pdfs',
  'docs',
  'sheets',
  'slides',
  'text',
  'scans',
  'airpage',
  'airsheet',
  'forms',
  'dbsheet',
];

export const SOURCE_TAGS: SourceTag[] = [
  'Upload',
  'WhatsApp',
  'Chrome',
  'Email',
  'Laptop',
  'Scanner',
  'Created',
];

export const DEFAULT_FOLDERS = [
  'Inbox',
  'College & Study',
  'IDs & Important',
  'Finance & Bills',
  'Work & Projects',
];

export const SUPPORTED_OS_LIST = [
  { name: 'Windows', mode: 'Edge / Chrome PWA + Tauri Desktop' },
  { name: 'Mac', mode: 'Safari Add to Dock + Chrome PWA' },
  { name: 'iPad', mode: 'Safari Add to Home Screen (Split View)' },
  { name: 'iOS', mode: 'Safari Share Sheet + Home Screen PWA' },
  { name: 'Android', mode: 'Chrome Install App + Offline Vault' },
  { name: 'Linux', mode: 'Chrome / Chromium PWA + AppImage' },
] as const;
