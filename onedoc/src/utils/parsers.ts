import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import type { DocSector } from '../types/document';

async function getPdfJs() {
  if (typeof DOMMatrix === 'undefined') {
    throw new Error('PDF rendering requires browser DOMMatrix');
  }
  const pdfjsLib = await import('pdfjs-dist');
  const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  if (pdfjsLib.GlobalWorkerOptions) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
  }
  return pdfjsLib;
}

export interface ParsedSheet {
  name: string;
  rows: string[][];
}

export interface ParsedSlide {
  index: number;
  title: string;
  bullets: string[];
  notes: string;
}

export async function loadPdfDocument(buffer: ArrayBuffer) {
  const pdfjsLib = await getPdfJs();
  const copy = buffer.slice(0);
  const task = pdfjsLib.getDocument({ data: new Uint8Array(copy) });
  return task.promise;
}

export async function extractPdfTextAndPages(
  buffer: ArrayBuffer,
): Promise<{ text: string; pageCount: number | undefined }> {
  try {
    const pdf = await loadPdfDocument(buffer);
    const pageCount = pdf.numPages;
    const chunks: string[] = [];
    const maxPages = Math.min(pageCount, 40);
    for (let p = 1; p <= maxPages; p += 1) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      const pageStr = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ');
      if (pageStr.trim()) chunks.push(pageStr.trim());
    }
    await pdf.destroy();
    return { text: chunks.join('\n'), pageCount };
  } catch {
    return { text: '', pageCount: undefined };
  }
}

export async function parseDocxToHtmlAndText(
  buffer: ArrayBuffer,
): Promise<{ html: string; text: string }> {
  try {
    const copy = buffer.slice(0);
    const [htmlRes, textRes] = await Promise.all([
      mammoth.convertToHtml({ arrayBuffer: copy }),
      mammoth.extractRawText({ arrayBuffer: copy.slice(0) }),
    ]);
    return {
      html: htmlRes.value || '<p>Empty document.</p>',
      text: (textRes.value || '').trim(),
    };
  } catch {
    // Fallback for plain .rtf / legacy .doc text extraction
    const decoded = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
    const stripped = decoded
      .replace(/\{\\[^{}]*\}/g, ' ')
      .replace(/\\[a-z]+\d*\s?/gi, ' ')
      .replace(/[^\x20-\x7E\n\r\t]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const safeHtml = `<p>${escapeHtml(stripped || 'Preview unavailable for this legacy Word binary. You can still store, organize, and download it from your Docs sector.')}</p>`;
    return { html: safeHtml, text: stripped };
  }
}

export function parseSheetData(
  buffer: ArrayBuffer,
): { sheets: ParsedSheet[]; text: string } {
  const wb = XLSX.read(new Uint8Array(buffer), { type: 'array' });
  const sheets: ParsedSheet[] = wb.SheetNames.map((name) => {
    const sheet = wb.Sheets[name];
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
    });
    const rows = rawRows.map((row) =>
      Array.isArray(row) ? row.map((cell) => String(cell ?? '')) : [],
    );
    return { name, rows };
  });

  const text = sheets
    .map(
      (s) =>
        `${s.name}\n` +
        s.rows
          .slice(0, 200)
          .map((r) => r.join(' '))
          .join('\n'),
    )
    .join('\n')
    .trim();

  return { sheets, text };
}

export function buildSheetBlob(sheets: ParsedSheet[], ext: string): Blob {
  const wb = XLSX.utils.book_new();
  sheets.forEach((s, i) => {
    const ws = XLSX.utils.aoa_to_sheet(s.rows);
    XLSX.utils.book_append_sheet(wb, ws, s.name || `Sheet${i + 1}`);
  });
  const lower = ext.toLowerCase();
  if (lower === 'csv') {
    const first = wb.Sheets[wb.SheetNames[0]];
    const csv = XLSX.utils.sheet_to_csv(first);
    return new Blob([csv], { type: 'text/csv;charset=utf-8' });
  }
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function extractXmlParagraphs(xmlText: string): string[] {
  if (typeof DOMParser === 'undefined') {
    return xmlText
      .replace(/<[^>]+>/g, ' ')
      .split(/\s{2,}/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const paragraphs: string[] = [];
  const pNodes = doc.getElementsByTagName('a:p');
  for (let i = 0; i < pNodes.length; i += 1) {
    const tNodes = pNodes[i].getElementsByTagName('a:t');
    let line = '';
    for (let j = 0; j < tNodes.length; j += 1) {
      line += tNodes[j].textContent || '';
    }
    const clean = line.trim();
    if (clean) paragraphs.push(clean);
  }
  return paragraphs;
}

function extractSlideNumber(path: string): number {
  const m = path.match(/(\d+)\.xml$/);
  return m ? Number(m[1]) : 9999;
}

export async function parsePptxSlides(
  buffer: ArrayBuffer,
): Promise<{ slides: ParsedSlide[]; text: string }> {
  try {
    const zip = await JSZip.loadAsync(buffer);
    const slideFiles = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
      .sort((a, b) => extractSlideNumber(a) - extractSlideNumber(b));

    const slides: ParsedSlide[] = [];
    for (let i = 0; i < slideFiles.length; i += 1) {
      const slidePath = slideFiles[i];
      const slideNum = extractSlideNumber(slidePath);
      const xml = await zip.files[slidePath].async('string');
      const paras = extractXmlParagraphs(xml);

      const notesPath = `ppt/notesSlides/notesSlide${slideNum}.xml`;
      let notes = '';
      if (zip.files[notesPath]) {
        const notesXml = await zip.files[notesPath].async('string');
        notes = extractXmlParagraphs(notesXml)
          .filter((line) => line !== String(slideNum))
          .join('\n');
      }

      const [first, ...rest] = paras;
      slides.push({
        index: i + 1,
        title: first || `Slide ${i + 1}`,
        bullets: rest,
        notes,
      });
    }

    const text = slides
      .map((s) => [s.title, ...s.bullets, s.notes].filter(Boolean).join('\n'))
      .join('\n\n')
      .trim();

    return { slides, text };
  } catch {
    return {
      slides: [
        {
          index: 1,
          title: 'Presentation Saved in Slides Sector',
          bullets: [
            'Legacy .ppt binary formatting cannot be unpacked directly in-browser.',
            'This file is safely stored in your Slides sector and ready to download or share.',
          ],
          notes: '',
        },
      ],
      text: '',
    };
  }
}

export function parseTextDocument(buffer: ArrayBuffer): string {
  return new TextDecoder('utf-8', { fatal: false }).decode(buffer);
}

export async function extractIndexableContent(
  buffer: ArrayBuffer,
  ext: string,
  sector: DocSector,
): Promise<{ text: string; pageCount?: number }> {
  const lower = ext.toLowerCase();
  if (sector === 'pdfs' || sector === 'scans' || lower === 'pdf') {
    return extractPdfTextAndPages(buffer);
  }
  if (sector === 'docs' && lower === 'docx') {
    const res = await parseDocxToHtmlAndText(buffer);
    return { text: res.text };
  }
  if (sector === 'sheets') {
    try {
      const res = parseSheetData(buffer);
      return { text: res.text };
    } catch {
      return { text: parseTextDocument(buffer) };
    }
  }
  if (sector === 'slides') {
    const res = await parsePptxSlides(buffer);
    return { text: res.text, pageCount: res.slides.length || undefined };
  }
  if (sector === 'text' || sector === 'docs') {
    return { text: parseTextDocument(buffer) };
  }
  if (
    sector === 'airpage' ||
    sector === 'airsheet' ||
    sector === 'forms' ||
    sector === 'dbsheet'
  ) {
    const raw = parseTextDocument(buffer);
    try {
      const parsed = JSON.parse(raw) as unknown;
      return { text: flattenJsonStrings(parsed) };
    } catch {
      return { text: raw };
    }
  }
  return { text: '' };
}

function flattenJsonStrings(val: unknown): string {
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  if (Array.isArray(val)) {
    return val.map(flattenJsonStrings).filter(Boolean).join(' ');
  }
  if (val && typeof val === 'object') {
    return Object.values(val as Record<string, unknown>)
      .map(flattenJsonStrings)
      .filter(Boolean)
      .join(' ');
  }
  return '';
}

export async function convertImageToPdfBlob(
  imageFile: File,
  opts: { filter: 'original' | 'clean_bw' | 'high_contrast' },
): Promise<Blob> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(imageFile);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(img, 0, 0);
    if (opts.filter !== 'original') {
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (opts.filter === 'clean_bw') {
          const v = lum > 145 ? 255 : Math.max(0, lum * 0.75);
          d[i] = v;
          d[i + 1] = v;
          d[i + 2] = v;
        } else {
          // high_contrast color boost
          const factor = 1.35;
          d[i] = clampByte((d[i] - 128) * factor + 128);
          d[i + 1] = clampByte((d[i + 1] - 128) * factor + 128);
          d[i + 2] = clampByte((d[i + 2] - 128) * factor + 128);
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }
  }

  const processedData = canvas.toDataURL('image/jpeg', 0.9);
  const landscape = canvas.width > canvas.height;
  const pdf = new jsPDF({
    orientation: landscape ? 'landscape' : 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 24;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;
  const scale = Math.min(maxW / canvas.width, maxH / canvas.height);
  const drawW = canvas.width * scale;
  const drawH = canvas.height * scale;
  const x = (pageW - drawW) / 2;
  const y = (pageH - drawH) / 2;

  pdf.addImage(processedData, 'JPEG', x, y, drawW, drawH);
  return pdf.output('blob');
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
