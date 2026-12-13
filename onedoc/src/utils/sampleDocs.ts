import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import type { VaultDocument } from '../types/document';
import { computeSha256, readBlobAsArrayBuffer } from './gatekeeper';
import { extractIndexableContent } from './parsers';

async function buildSamplePdfBlob(): Promise<Blob> {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  pdf.setFillColor(224, 242, 254);
  pdf.rect(40, 40, 515, 78, 'F');
  pdf.setFontSize(20);
  pdf.setTextColor(3, 105, 161);
  pdf.text('University Semester Exam Admit Card', 60, 76);
  pdf.setFontSize(12);
  pdf.setTextColor(51, 65, 85);
  pdf.text('Student: Viraj Bashishtha  |  Roll No: BBA-2026-104  |  Center: Block B, Hall 12', 60, 102);

  pdf.setFontSize(13);
  pdf.setTextColor(30, 41, 59);
  pdf.text('Exam Schedule & Reporting Instructions', 44, 154);
  pdf.setFontSize(11);
  pdf.text('1. Business Statistics — Nov 28, 2026 (09:30 AM - 12:30 PM)', 54, 182);
  pdf.text('2. Financial Accounting — Dec 02, 2026 (09:30 AM - 12:30 PM)', 54, 204);
  pdf.text('3. Principles of Management — Dec 05, 2026 (09:30 AM - 12:30 PM)', 54, 226);
  pdf.text('Bring college ID card + printed admit card. Electronic gadgets prohibited.', 54, 260);

  pdf.addPage();
  pdf.setFontSize(16);
  pdf.setTextColor(3, 105, 161);
  pdf.text('Page 2 — Exam Hall Rules & Checklist', 44, 70);
  pdf.setFontSize(11);
  pdf.setTextColor(51, 65, 85);
  pdf.text('• Arrive 30 minutes before exam start time.', 54, 104);
  pdf.text('• Carry blue/black ballpoint pen and transparent geometry pouch.', 54, 126);
  pdf.text('• Saved inside OneDoc PDFs Sector so you never lose it in WhatsApp chats.', 54, 148);

  return pdf.output('blob');
}

async function buildSampleScanPdfBlob(): Promise<Blob> {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  pdf.setFillColor(255, 241, 242);
  pdf.rect(48, 56, 500, 290, 'F');
  pdf.setDrawColor(244, 63, 94);
  pdf.setLineWidth(2);
  pdf.rect(48, 56, 500, 290);

  pdf.setFontSize(18);
  pdf.setTextColor(190, 18, 60);
  pdf.text('SCANNED DOCUMENT — STUDENT LIBRARY PASS', 72, 96);
  pdf.setFontSize(12);
  pdf.setTextColor(30, 41, 59);
  pdf.text('Card ID: LIB-88412-LU', 72, 134);
  pdf.text('Valid Through: May 2027', 72, 158);
  pdf.text('Issued By: Central Reference Library', 72, 182);
  pdf.text('Converted from camera photo directly to clean PDF inside Scans Sector.', 72, 224);
  return pdf.output('blob');
}

async function buildSampleDocxBlob(): Promise<Blob> {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-packageprocessingml.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`.replace(
      'packageprocessingml.relationships',
      'package.relationships',
    ),
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
  );
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Internship Project Proposal — OneDoc Unified Vault</w:t></w:r></w:p>
    <w:p><w:r><w:t>Executive Summary: Students and mobile-first users constantly lose Word assignments, Excel sheets, and PDFs across WhatsApp, Chrome Downloads, and photo-cluttered cloud drives.</w:t></w:r></w:p>
    <w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>Key Deliverables</w:t></w:r></w:p>
    <w:p><w:r><w:t>1. Unified Opener: Open PDF, DOCX, XLSX, PPTX, and TXT from one calm workspace.</w:t></w:r></w:p>
    <w:p><w:r><w:t>2. Dedicated Sectors: Every format automatically routes to its own clean sector inside the website.</w:t></w:r></w:p>
    <w:p><w:r><w:t>3. Zero Photo Junk: Regular memes and camera pictures never pollute your important files.</w:t></w:r></w:p>
  </w:body>
</w:document>`,
  );
  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

function buildSampleSheetBlob(): Blob {
  const wb = XLSX.utils.book_new();
  const budgetRows = [
    ['Category', 'Item', 'Planned (INR)', 'Actual (INR)', 'Status'],
    ['College', 'Semester Books & Printouts', 1800, 1450, 'Paid'],
    ['Tech', 'Domain Name (onedoc.app)', 900, 899, 'Paid'],
    ['Travel', 'Metro & Campus Commute', 1200, 980, 'On Track'],
    ['Food', 'Canteen & Coffee', 2500, 2120, 'On Track'],
    ['Savings', 'Emergency Reserve', 3000, 3000, 'Locked'],
  ];
  const timetableRows = [
    ['Day', '09:30 AM', '11:00 AM', '01:30 PM'],
    ['Monday', 'Business Stats', 'Economics', 'Lab'],
    ['Tuesday', 'Accounting', 'Management', 'Seminar'],
    ['Wednesday', 'Business Stats', 'Comm Skills', 'Library'],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(budgetRows), 'Monthly Budget');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(timetableRows), 'Class Timetable');
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

async function buildSamplePptxBlob(): Promise<Blob> {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
</Types>`,
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`,
  );

  const slide1 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <p:cSld><p:spTree><p:sp><p:txBody>
    <a:p><a:r><a:t>OneDoc Product Pitch Deck</a:t></a:r></a:p>
    <a:p><a:r><a:t>One Calm Website for Every Document You Open</a:t></a:r></a:p>
    <a:p><a:r><a:t>Automatic Sectors: PDFs · Docs · Sheets · Slides · Notes · Scans</a:t></a:r></a:p>
  </p:txBody></p:sp></p:spTree></p:cSld>
</p:sld>`;

  const slide2 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <p:cSld><p:spTree><p:sp><p:txBody>
    <a:p><a:r><a:t>The Problem: Files Lost Across 5 Apps</a:t></a:r></a:p>
    <a:p><a:r><a:t>WhatsApp buries admit cards inside chats</a:t></a:r></a:p>
    <a:p><a:r><a:t>Chrome traps PDFs inside generic Downloads</a:t></a:r></a:p>
    <a:p><a:r><a:t>Google Drive mixes IDs with screenshots &amp; memes</a:t></a:r></a:p>
  </p:txBody></p:sp></p:spTree></p:cSld>
</p:sld>`;

  const slide3 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <p:cSld><p:spTree><p:sp><p:txBody>
    <a:p><a:r><a:t>Solution: Document-Only Sanctuary</a:t></a:r></a:p>
    <a:p><a:r><a:t>Open any format immediately in one unified viewer</a:t></a:r></a:p>
    <a:p><a:r><a:t>Auto-save inside your browser vault with full-text search</a:t></a:r></a:p>
    <a:p><a:r><a:t>Edit spreadsheets &amp; notes right inside the app</a:t></a:r></a:p>
  </p:txBody></p:sp></p:spTree></p:cSld>
</p:sld>`;

  const notes1 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:notes xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <p:cSld><p:spTree><p:sp><p:txBody>
    <a:p><a:r><a:t>Open with the story of searching 10 minutes for a college timetable PDF before class.</a:t></a:r></a:p>
  </p:txBody></p:sp></p:spTree></p:cSld>
</p:notes>`;

  zip.file('ppt/slides/slide1.xml', slide1);
  zip.file('ppt/slides/slide2.xml', slide2);
  zip.file('ppt/slides/slide3.xml', slide3);
  zip.file('ppt/notesSlides/notesSlide1.xml', notes1);

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}

function buildSampleTextBlob(): Blob {
  const txt = `# Quick Exam Revision Checklist

- [x] Print Semester Exam Admit Card (saved in PDFs Sector)
- [x] Verify Monthly Budget & Timetable (saved in Sheets Sector)
- [x] Review Internship Proposal (saved in Docs Sector)
- [ ] Practice 3-slide Pitch Deck before Friday demo

Note: You can edit this note right here inside OneDoc and click "Save Changes" — it persists automatically in your Text & Notes sector!`;
  return new Blob([txt], { type: 'text/markdown;charset=utf-8' });
}

function buildSampleAirPageBlob(): Blob {
  const payload = {
    subtitle: 'Interactive block page — checklists, headings & callouts inside OneDoc',
    blocks: [
      { id: 'ap1', type: 'heading', text: 'Semester Launch & Study Hub' },
      { id: 'ap2', type: 'todo', text: 'Verify exam timetable in Sheets Sector', checked: true },
      { id: 'ap3', type: 'todo', text: 'Review Internship Proposal in Docs Sector', checked: false },
      {
        id: 'ap4',
        type: 'callout',
        text: 'AirPage keeps interactive checklists and project briefs alongside your PDFs.',
      },
    ],
  };
  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
}

function buildSampleAirSheetBlob(): Blob {
  const payload = {
    columns: ['Expense', 'Qty', 'Cost (INR)', 'Total'],
    rows: [
      ['Semester Books', '3', '450', '=B1*C1'],
      ['Printouts & Binding', '5', '40', '=B2*C2'],
      ['Total Spend', '', '', '=SUM(D1:D2)'],
    ],
  };
  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
}

function buildSampleFormBlob(): Blob {
  const payload = {
    description: 'Campus Project Feedback & Issue Tracker Form',
    fields: [
      { id: 'f1', label: 'Student Name', type: 'text', required: true },
      { id: 'f2', label: 'Device OS', type: 'select', options: ['Android', 'Windows', 'Mac', 'iOS', 'iPad', 'Linux'] },
      { id: 'f3', label: 'Feedback Notes', type: 'textarea', required: false },
    ],
    responses: [
      {
        id: 'resp-1',
        submittedAt: Date.now() - 180_000,
        answers: {
          f1: 'Aarav',
          f2: 'Android',
          f3: 'Super fast finding PDFs without gallery clutter!',
        },
      },
    ],
  };
  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
}

function buildSampleDBSheetBlob(): Blob {
  const payload = {
    columns: [
      { id: 'c1', name: 'Document / Task', type: 'text' },
      { id: 'c2', name: 'Status', type: 'select', options: ['Todo', 'In Progress', 'Done'] },
      { id: 'c3', name: 'Target Date', type: 'date' },
      { id: 'c4', name: 'Verified', type: 'checkbox' },
    ],
    rows: [
      { id: 'r1', cells: { c1: 'Upload Exam Admit Card', c2: 'Done', c3: '2026-11-24', c4: true } },
      { id: 'r2', cells: { c1: 'Scan PAN & Library ID', c2: 'In Progress', c3: '2026-11-26', c4: false } },
      { id: 'r3', cells: { c1: 'Sync Laptop via PWA', c2: 'Todo', c3: '2026-11-29', c4: false } },
    ],
  };
  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
}

export async function createStarterSampleDocs(): Promise<VaultDocument[]> {
  const now = Date.now();
  const defs = [
    {
      title: 'Semester_Admit_Card_2026.pdf',
      ext: 'pdf',
      mimeType: 'application/pdf',
      sector: 'pdfs' as const,
      source: 'WhatsApp' as const,
      folder: 'College & Study',
      isPinned: true,
      notes: 'Exam block B, bring ID card.',
      blob: await buildSamplePdfBlob(),
      offsetMs: 0,
    },
    {
      title: 'Internship_Proposal_OneDoc.docx',
      ext: 'docx',
      mimeType:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      sector: 'docs' as const,
      source: 'Email' as const,
      folder: 'Work & Projects',
      isPinned: false,
      notes: 'Draft reviewed with mentor.',
      blob: await buildSampleDocxBlob(),
      offsetMs: 60_000,
    },
    {
      title: 'Student_Budget_and_Timetable.xlsx',
      ext: 'xlsx',
      mimeType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      sector: 'sheets' as const,
      source: 'Chrome' as const,
      folder: 'Finance & Bills',
      isPinned: true,
      notes: 'Click any cell to edit & save right inside Sheets sector!',
      blob: buildSampleSheetBlob(),
      offsetMs: 120_000,
    },
    {
      title: 'OneDoc_Pitch_Deck.pptx',
      ext: 'pptx',
      mimeType:
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      sector: 'slides' as const,
      source: 'Laptop' as const,
      folder: 'Work & Projects',
      isPinned: false,
      notes: '3 slides with presenter notes on Slide 1.',
      blob: await buildSamplePptxBlob(),
      offsetMs: 180_000,
    },
    {
      title: 'Exam_Revision_Checklist.md',
      ext: 'md',
      mimeType: 'text/markdown',
      sector: 'text' as const,
      source: 'Created' as const,
      folder: 'College & Study',
      isPinned: false,
      notes: 'Editable live inside OneDoc.',
      blob: buildSampleTextBlob(),
      offsetMs: 240_000,
    },
    {
      title: 'Library_Pass_Scan.pdf',
      ext: 'pdf',
      mimeType: 'application/pdf',
      sector: 'scans' as const,
      source: 'Scanner' as const,
      folder: 'IDs & Important',
      isPinned: true,
      notes: 'Converted from camera scan to clean PDF.',
      blob: await buildSampleScanPdfBlob(),
      offsetMs: 300_000,
    },
    {
      title: 'Semester_Study_Hub.airpage',
      ext: 'airpage',
      mimeType: 'application/json',
      sector: 'airpage' as const,
      source: 'Created' as const,
      folder: 'College & Study',
      isPinned: false,
      notes: 'Block-based interactive page with live checklists.',
      blob: buildSampleAirPageBlob(),
      offsetMs: 360_000,
    },
    {
      title: 'Quick_Cost_Calculator.airsheet',
      ext: 'airsheet',
      mimeType: 'application/json',
      sector: 'airsheet' as const,
      source: 'Created' as const,
      folder: 'Finance & Bills',
      isPinned: false,
      notes: 'Formula-powered AirSheet (=SUM, =B1*C1).',
      blob: buildSampleAirSheetBlob(),
      offsetMs: 420_000,
    },
    {
      title: 'Campus_Feedback_Form.odform',
      ext: 'odform',
      mimeType: 'application/json',
      sector: 'forms' as const,
      source: 'Created' as const,
      folder: 'Work & Projects',
      isPinned: false,
      notes: 'Fillable form with built-in responses table.',
      blob: buildSampleFormBlob(),
      offsetMs: 480_000,
    },
    {
      title: 'Document_Workflow_DB.dbsheet',
      ext: 'dbsheet',
      mimeType: 'application/json',
      sector: 'dbsheet' as const,
      source: 'Created' as const,
      folder: 'Work & Projects',
      isPinned: false,
      notes: 'Typed database sheet with Grid & Kanban Board views.',
      blob: buildSampleDBSheetBlob(),
      offsetMs: 540_000,
    },
  ];

  const docs: VaultDocument[] = [];
  for (const def of defs) {
    const buffer = await readBlobAsArrayBuffer(def.blob);
    const sha256 = await computeSha256(buffer);
    const extracted = await extractIndexableContent(buffer, def.ext, def.sector);
    docs.push({
      id: `starter-${def.sector}`,
      sha256,
      title: def.title,
      ext: def.ext,
      mimeType: def.mimeType,
      sector: def.sector,
      source: def.source,
      folder: def.folder,
      sizeBytes: def.blob.size,
      pageCount: extracted.pageCount,
      extractedText: extracted.text,
      isPinned: def.isPinned,
      notes: def.notes,
      createdAt: now - def.offsetMs,
      lastOpenedAt: now - def.offsetMs,
      blob: def.blob,
    });
  }
  return docs;
}
