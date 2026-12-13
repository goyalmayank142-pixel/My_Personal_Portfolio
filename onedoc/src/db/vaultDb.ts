import type { SaveIntakeResult, VaultDocument } from '../types/document';

const DB_NAME = 'onedoc_vault_db';
const DB_VERSION = 1;
const STORE_NAME = 'documents';

// In-memory fallback only when IndexedDB is unavailable (e.g., minimal test runner)
const memoryFallback = new Map<string, VaultDocument>();

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('sha256', 'sha256', { unique: true });
        store.createIndex('sector', 'sector', { unique: false });
        store.createIndex('lastOpenedAt', 'lastOpenedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllVaultDocs(): Promise<VaultDocument[]> {
  if (!hasIndexedDb()) {
    return Array.from(memoryFallback.values()).sort(
      (a, b) => b.lastOpenedAt - a.lastOpenedAt,
    );
  }
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const docs = (req.result as VaultDocument[]).sort(
        (a, b) => b.lastOpenedAt - a.lastOpenedAt,
      );
      resolve(docs);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function findBySha256(sha256: string): Promise<VaultDocument | null> {
  if (!hasIndexedDb()) {
    for (const doc of memoryFallback.values()) {
      if (doc.sha256 === sha256) return doc;
    }
    return null;
  }
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const index = tx.objectStore(STORE_NAME).index('sha256');
    const req = index.get(sha256);
    req.onsuccess = () => resolve((req.result as VaultDocument) || null);
    req.onerror = () => reject(req.error);
  });
}

export async function saveVaultDocWithDedupe(doc: VaultDocument): Promise<SaveIntakeResult> {
  const existing = await findBySha256(doc.sha256);
  if (existing) {
    const bumped: VaultDocument = {
      ...existing,
      lastOpenedAt: Date.now(),
    };
    await putVaultDoc(bumped);
    return { status: 'duplicate', doc: bumped };
  }
  await putVaultDoc(doc);
  return { status: 'saved', doc };
}

export async function putVaultDoc(doc: VaultDocument): Promise<void> {
  if (!hasIndexedDb()) {
    memoryFallback.set(doc.id, doc);
    return;
  }
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(doc);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteVaultDoc(id: string): Promise<void> {
  if (!hasIndexedDb()) {
    memoryFallback.delete(id);
    return;
  }
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllVaultDocs(): Promise<void> {
  if (!hasIndexedDb()) {
    memoryFallback.clear();
    return;
  }
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
