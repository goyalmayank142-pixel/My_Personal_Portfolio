import JSZip from 'jszip';
import { SECTORS } from '../config/sectors';
import type { DocSector, SourceTag, VaultDocument } from '../types/document';
import { computeSha256, evaluateDocumentIntake, readBlobAsArrayBuffer } from './gatekeeper';
import { extractIndexableContent } from './parsers';

interface VaultManifestEntry {
  id: string;
  zipPath: string;
  title: string;
  ext: string;
  mimeType: string;
  sector: DocSector;
  source: SourceTag;
  folder: string;
  isPinned: boolean;
  notes: string;
  createdAt: number;
  lastOpenedAt: number;
}

const MANIFEST_FILENAME = '_onedoc_manifest.json';

function sectorFolderName(sector: DocSector): string {
  return SECTORS[sector]?.shortLabel || sector;
}

export async function exportVaultToZipBlob(docs: VaultDocument[]): Promise<Blob> {
  const zip = new JSZip();
  const manifest: VaultManifestEntry[] = [];
  const usedPaths = new Set<string>();

  for (const doc of docs) {
    const folder = sectorFolderName(doc.sector);
    let candidatePath = `${folder}/${doc.title}`;
    let counter = 2;
    while (usedPaths.has(candidatePath)) {
      const dot = doc.title.lastIndexOf('.');
      const stem = dot > 0 ? doc.title.slice(0, dot) : doc.title;
      const extPart = dot > 0 ? doc.title.slice(dot) : '';
      candidatePath = `${folder}/${stem}_${counter}${extPart}`;
      counter += 1;
    }
    usedPaths.add(candidatePath);

    const buf = await readBlobAsArrayBuffer(doc.blob);
    zip.file(candidatePath, buf);

    manifest.push({
      id: doc.id,
      zipPath: candidatePath,
      title: doc.title,
      ext: doc.ext,
      mimeType: doc.mimeType,
      sector: doc.sector,
      source: doc.source,
      folder: doc.folder,
      isPinned: doc.isPinned,
      notes: doc.notes,
      createdAt: doc.createdAt,
      lastOpenedAt: doc.lastOpenedAt,
    });
  }

  zip.file(
    MANIFEST_FILENAME,
    JSON.stringify(
      {
        version: 1,
        exportedAt: Date.now(),
        documents: manifest,
      },
      null,
      2,
    ),
  );

  return zip.generateAsync({ type: 'blob' });
}

export async function importVaultFromZipBlob(
  zipFile: File,
): Promise<VaultDocument[]> {
  const zipBuf = await readBlobAsArrayBuffer(zipFile);
  const zip = await JSZip.loadAsync(zipBuf);

  let manifestMap = new Map<string, VaultManifestEntry>();
  if (zip.files[MANIFEST_FILENAME]) {
    try {
      const raw = await zip.files[MANIFEST_FILENAME].async('string');
      const parsed = JSON.parse(raw) as { documents?: VaultManifestEntry[] };
      if (Array.isArray(parsed.documents)) {
        manifestMap = new Map(parsed.documents.map((e) => [e.zipPath, e]));
      }
    } catch {
      // Ignore malformed manifest and fall back to file classification
    }
  }

  const imported: VaultDocument[] = [];
  for (const [path, entry] of Object.entries(zip.files)) {
    if (entry.dir || path === MANIFEST_FILENAME || path.startsWith('__MACOSX/')) {
      continue;
    }
    const meta = manifestMap.get(path);
    const baseName = meta?.title || path.split('/').pop() || 'Imported_Doc';
    const fileBytes = await entry.async('arraybuffer');
    const mime = meta?.mimeType || 'application/octet-stream';
    const syntheticFile = new File([fileBytes], baseName, { type: mime });
    const decision = await evaluateDocumentIntake(syntheticFile, {
      isScan: meta?.sector === 'scans',
    });

    if (decision.status !== 'allowed') {
      continue;
    }

    const sha256 = await computeSha256(fileBytes);
    const extracted = await extractIndexableContent(
      fileBytes,
      decision.ext,
      meta?.sector || decision.sector,
    );

    const now = Date.now();
    imported.push({
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `imp-${now}-${Math.random().toString(36).slice(2, 8)}`,
      sha256,
      title: baseName,
      ext: meta?.ext || decision.ext,
      mimeType: meta?.mimeType || decision.mimeType,
      sector: meta?.sector || decision.sector,
      source: meta?.source || 'Upload',
      folder: meta?.folder || 'Inbox',
      sizeBytes: fileBytes.byteLength,
      pageCount: extracted.pageCount,
      extractedText: extracted.text,
      isPinned: Boolean(meta?.isPinned),
      notes: meta?.notes || '',
      createdAt: meta?.createdAt || now,
      lastOpenedAt: meta?.lastOpenedAt || now,
      blob: new Blob([fileBytes], { type: meta?.mimeType || decision.mimeType }),
    });
  }

  return imported;
}
