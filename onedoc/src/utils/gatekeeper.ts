import type { DocSector, GatekeeperDecision } from '../types/document';

const EXT_TO_SECTOR: Record<string, DocSector> = {
  pdf: 'pdfs',
  docx: 'docs',
  doc: 'docs',
  rtf: 'docs',
  odt: 'docs',
  xlsx: 'sheets',
  xls: 'sheets',
  csv: 'sheets',
  ods: 'sheets',
  pptx: 'slides',
  ppt: 'slides',
  odp: 'slides',
  txt: 'text',
  md: 'text',
  markdown: 'text',
  json: 'text',
  log: 'text',
  xml: 'text',
  airpage: 'airpage',
  airsheet: 'airsheet',
  odform: 'forms',
  dbsheet: 'dbsheet',
};

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'bmp', 'heic']);
const BLOCKED_EXTS = new Set([
  'mp4',
  'mov',
  'avi',
  'mkv',
  'webm',
  'mp3',
  'wav',
  'aac',
  'exe',
  'apk',
  'dmg',
  'pkg',
  'zip',
  'rar',
  '7z',
  'gif',
]);

export function getExtension(filename: string): string {
  const parts = filename.toLowerCase().trim().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function routeExtensionToSector(ext: string, isScan = false): DocSector | null {
  const clean = ext.toLowerCase().replace(/^\./, '');
  if (clean === 'pdf' && isScan) return 'scans';
  return EXT_TO_SECTOR[clean] ?? null;
}

export async function readBlobAsArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer();
  }
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () =>
      reject(reader.error || new Error('Failed to read blob as ArrayBuffer'));
    reader.readAsArrayBuffer(blob);
  });
}

export async function inspectMagicBytes(file: File): Promise<string> {
  const slice = file.slice(0, 8);
  const buf = await readBlobAsArrayBuffer(slice);
  const bytes = new Uint8Array(buf);
  if (bytes.length >= 4) {
    // %PDF
    if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
      return 'pdf';
    }
    // PK zip container (DOCX/XLSX/PPTX)
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
      return 'zip';
    }
  }
  return 'unknown';
}

export async function evaluateDocumentIntake(
  file: File,
  options?: { isScan?: boolean },
): Promise<GatekeeperDecision> {
  const ext = getExtension(file.name);
  const mime = (file.type || '').toLowerCase();

  if (
    BLOCKED_EXTS.has(ext) ||
    mime.startsWith('video/') ||
    mime.startsWith('audio/') ||
    mime === 'image/gif'
  ) {
    return {
      status: 'blocked',
      reason: `Blocked "${file.name}" — OneDoc is a Documents-Only Vault. Videos, audio, GIFs, and installers are kept out so your library stays clean.`,
    };
  }

  if (IMAGE_EXTS.has(ext) || mime.startsWith('image/')) {
    return {
      status: 'needs_scan_confirm',
      ext,
      mimeType: mime || 'image/jpeg',
      reason:
        'Casual photos stay out of OneDoc by default. Convert this image into a clean PDF document for your Scans sector?',
    };
  }

  let sector = routeExtensionToSector(ext, options?.isScan);

  if (!sector && mime === 'application/pdf') {
    sector = options?.isScan ? 'scans' : 'pdfs';
  } else if (!sector && mime === 'text/plain') {
    sector = 'text';
  } else if (!sector && mime === 'text/csv') {
    sector = 'sheets';
  }

  if (!sector) {
    return {
      status: 'blocked',
      reason: `"${file.name}" (.${ext || 'unknown'}) is not a supported document format. Supported: PDF, DOCX, XLSX, CSV, PPTX, TXT, MD, AirPage, AirSheet, Forms, DBSheet, or Scan-to-PDF images.`,
    };
  }

  // Magic-byte sanity check for PDFs
  if (ext === 'pdf' && file.size > 4) {
    const magic = await inspectMagicBytes(file);
    if (magic !== 'pdf') {
      return {
        status: 'blocked',
        reason: `"${file.name}" has a .pdf extension, but its file header is not a valid PDF document.`,
      };
    }
  }

  return {
    status: 'allowed',
    sector,
    ext: ext || (sector === 'pdfs' || sector === 'scans' ? 'pdf' : 'txt'),
    mimeType: mime || inferMimeFromExt(ext),
  };
}

export function inferMimeFromExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case 'pdf':
      return 'application/pdf';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'xlsx':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    case 'csv':
      return 'text/csv';
    case 'pptx':
      return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    case 'md':
      return 'text/markdown';
    case 'json':
    case 'airpage':
    case 'airsheet':
    case 'odform':
    case 'dbsheet':
      return 'application/json';
    default:
      return 'text/plain';
  }
}

export async function computeSha256(buffer: ArrayBuffer): Promise<string> {
  const view = new Uint8Array(buffer);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const normalized = Uint8Array.from(view);
      const hashBuffer = await crypto.subtle.digest('SHA-256', normalized);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fall through to deterministic fallback on cross-realm ArrayBuffer
    }
  }
  let h1 = 0x811c9dc5;
  for (let i = 0; i < view.length; i += 1) {
    h1 ^= view[i];
    h1 = Math.imul(h1, 0x01000193);
  }
  return `fallback-${(h1 >>> 0).toString(16)}-${view.length}`;
}
