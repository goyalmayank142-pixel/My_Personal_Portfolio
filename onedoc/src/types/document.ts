export type DocSector =
  | 'pdfs'
  | 'docs'
  | 'sheets'
  | 'slides'
  | 'text'
  | 'scans'
  | 'airpage'
  | 'airsheet'
  | 'forms'
  | 'dbsheet';

export type SourceTag =
  | 'Upload'
  | 'WhatsApp'
  | 'Chrome'
  | 'Email'
  | 'Laptop'
  | 'Scanner'
  | 'Created';

export interface VaultDocument {
  id: string;
  sha256: string;
  title: string;
  ext: string;
  mimeType: string;
  sector: DocSector;
  source: SourceTag;
  folder: string;
  sizeBytes: number;
  pageCount?: number;
  extractedText: string;
  isPinned: boolean;
  notes: string;
  createdAt: number;
  lastOpenedAt: number;
  blob: Blob;
  shareToken?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  createdAt: number;
}

export type GatekeeperDecision =
  | {
      status: 'allowed';
      sector: DocSector;
      ext: string;
      mimeType: string;
    }
  | {
      status: 'needs_scan_confirm';
      ext: string;
      mimeType: string;
      reason: string;
    }
  | {
      status: 'blocked';
      reason: string;
    };

export interface SaveIntakeResult {
  status: 'saved' | 'duplicate';
  doc: VaultDocument;
}
