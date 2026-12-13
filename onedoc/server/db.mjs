import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATA_DIR = path.join(__dirname, 'data');

export function createVaultDatabase(dataDir = DEFAULT_DATA_DIR) {
  fs.mkdirSync(dataDir, { recursive: true });
  const blobsDir = path.join(dataDir, 'blobs');
  fs.mkdirSync(blobsDir, { recursive: true });

  const dbPath = path.join(dataDir, 'onesec.db');
  const db = new DatabaseSync(dbPath);

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      sha256 TEXT NOT NULL,
      title TEXT NOT NULL,
      ext TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      sector TEXT NOT NULL,
      source TEXT NOT NULL,
      folder TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      page_count INTEGER,
      extracted_text TEXT NOT NULL DEFAULT '',
      is_pinned INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL,
      last_opened_at INTEGER NOT NULL,
      share_token TEXT UNIQUE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_docs_user_sha
      ON documents(user_id, sha256);
    CREATE INDEX IF NOT EXISTS idx_docs_user_opened
      ON documents(user_id, last_opened_at DESC);
  `);

  function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return { salt, hash };
  }

  function verifyPassword(password, salt, expectedHash) {
    const { hash } = hashPassword(password, salt);
    const a = Buffer.from(hash, 'hex');
    const b = Buffer.from(expectedHash, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  function blobPath(sha256) {
    const safe = sha256.replace(/[^a-f0-9]/gi, '');
    return path.join(blobsDir, safe);
  }

  function writeBlob(sha256, buffer) {
    const target = blobPath(sha256);
    if (!fs.existsSync(target)) {
      fs.writeFileSync(target, buffer);
    }
  }

  function readBlob(sha256) {
    const target = blobPath(sha256);
    if (!fs.existsSync(target)) return null;
    return fs.readFileSync(target);
  }

  function cleanupBlobIfUnused(sha256) {
    const row = db
      .prepare('SELECT COUNT(*) AS cnt FROM documents WHERE sha256 = ?')
      .get(sha256);
    if (row && row.cnt === 0) {
      const target = blobPath(sha256);
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
    }
  }

  function rowToDoc(row) {
    if (!row) return null;
    return {
      id: row.id,
      sha256: row.sha256,
      title: row.title,
      ext: row.ext,
      mimeType: row.mime_type,
      sector: row.sector,
      source: row.source,
      folder: row.folder,
      sizeBytes: row.size_bytes,
      pageCount: row.page_count ?? undefined,
      extractedText: row.extracted_text,
      isPinned: Boolean(row.is_pinned),
      notes: row.notes,
      createdAt: row.created_at,
      lastOpenedAt: row.last_opened_at,
      shareToken: row.share_token ?? undefined,
    };
  }

  return {
    db,
    registerUser(email, password, name) {
      const cleanEmail = email.trim().toLowerCase();
      const existing = db
        .prepare('SELECT id FROM users WHERE email = ?')
        .get(cleanEmail);
      if (existing) {
        return { error: 'An account with this email already exists.' };
      }
      const id = crypto.randomUUID();
      const { salt, hash } = hashPassword(password);
      const createdAt = Date.now();
      db.prepare(
        'INSERT INTO users (id, email, name, password_hash, salt, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      ).run(id, cleanEmail, name.trim() || cleanEmail.split('@')[0], hash, salt, createdAt);

      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000;
      db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(
        token,
        id,
        expiresAt,
      );

      return {
        user: { id, email: cleanEmail, name: name.trim() || cleanEmail.split('@')[0], createdAt },
        token,
      };
    },

    loginUser(email, password) {
      const cleanEmail = email.trim().toLowerCase();
      const user = db
        .prepare('SELECT * FROM users WHERE email = ?')
        .get(cleanEmail);
      if (!user || !verifyPassword(password, user.salt, user.password_hash)) {
        return { error: 'Invalid email or password.' };
      }
      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000;
      db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(
        token,
        user.id,
        expiresAt,
      );
      return {
        user: { id: user.id, email: user.email, name: user.name, createdAt: user.created_at },
        token,
      };
    },

    getUserByToken(token) {
      if (!token) return null;
      const row = db
        .prepare(
          `SELECT u.id, u.email, u.name, u.created_at, s.expires_at
           FROM sessions s
           JOIN users u ON u.id = s.user_id
           WHERE s.token = ?`,
        )
        .get(token);
      if (!row) return null;
      if (row.expires_at < Date.now()) {
        db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
        return null;
      }
      return { id: row.id, email: row.email, name: row.name, createdAt: row.created_at };
    },

    logoutToken(token) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    },

    listDocs(userId) {
      const rows = db
        .prepare('SELECT * FROM documents WHERE user_id = ? ORDER BY last_opened_at DESC')
        .all(userId);
      return rows.map(rowToDoc);
    },

    getDoc(userId, docId) {
      const row = db
        .prepare('SELECT * FROM documents WHERE user_id = ? AND id = ?')
        .get(userId, docId);
      return rowToDoc(row);
    },

    saveDocWithDedupe(userId, docMeta, blobBuffer) {
      const existing = db
        .prepare('SELECT * FROM documents WHERE user_id = ? AND sha256 = ?')
        .get(userId, docMeta.sha256);

      if (existing) {
        const now = Date.now();
        db.prepare('UPDATE documents SET last_opened_at = ? WHERE id = ?').run(now, existing.id);
        writeBlob(existing.sha256, blobBuffer);
        return {
          status: 'duplicate',
          doc: rowToDoc({ ...existing, last_opened_at: now }),
        };
      }

      writeBlob(docMeta.sha256, blobBuffer);
      db.prepare(
        `INSERT INTO documents (
          id, user_id, sha256, title, ext, mime_type, sector, source, folder,
          size_bytes, page_count, extracted_text, is_pinned, notes, created_at, last_opened_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        docMeta.id,
        userId,
        docMeta.sha256,
        docMeta.title,
        docMeta.ext,
        docMeta.mimeType,
        docMeta.sector,
        docMeta.source,
        docMeta.folder,
        docMeta.sizeBytes,
        docMeta.pageCount ?? null,
        docMeta.extractedText || '',
        docMeta.isPinned ? 1 : 0,
        docMeta.notes || '',
        docMeta.createdAt,
        docMeta.lastOpenedAt,
      );

      return { status: 'saved', doc: this.getDoc(userId, docMeta.id) };
    },

    updateDoc(userId, docId, docMeta, blobBuffer) {
      const existing = db
        .prepare('SELECT * FROM documents WHERE user_id = ? AND id = ?')
        .get(userId, docId);
      if (!existing) {
        return this.saveDocWithDedupe(userId, { ...docMeta, id: docId }, blobBuffer);
      }

      if (blobBuffer) {
        writeBlob(docMeta.sha256, blobBuffer);
      }

      db.prepare(
        `UPDATE documents SET
          sha256 = ?, title = ?, ext = ?, mime_type = ?, sector = ?, source = ?, folder = ?,
          size_bytes = ?, page_count = ?, extracted_text = ?, is_pinned = ?, notes = ?, last_opened_at = ?
         WHERE id = ? AND user_id = ?`,
      ).run(
        docMeta.sha256,
        docMeta.title,
        docMeta.ext,
        docMeta.mimeType,
        docMeta.sector,
        docMeta.source,
        docMeta.folder,
        docMeta.sizeBytes,
        docMeta.pageCount ?? null,
        docMeta.extractedText || '',
        docMeta.isPinned ? 1 : 0,
        docMeta.notes || '',
        docMeta.lastOpenedAt,
        docId,
        userId,
      );

      if (existing.sha256 !== docMeta.sha256) {
        cleanupBlobIfUnused(existing.sha256);
      }

      return { status: 'updated', doc: this.getDoc(userId, docId) };
    },

    deleteDoc(userId, docId) {
      const existing = db
        .prepare('SELECT sha256 FROM documents WHERE user_id = ? AND id = ?')
        .get(userId, docId);
      if (!existing) return false;
      db.prepare('DELETE FROM documents WHERE user_id = ? AND id = ?').run(userId, docId);
      cleanupBlobIfUnused(existing.sha256);
      return true;
    },

    clearDocs(userId) {
      const rows = db
        .prepare('SELECT sha256 FROM documents WHERE user_id = ?')
        .all(userId);
      db.prepare('DELETE FROM documents WHERE user_id = ?').run(userId);
      for (const r of rows) {
        cleanupBlobIfUnused(r.sha256);
      }
    },

    createShareToken(userId, docId) {
      const existing = this.getDoc(userId, docId);
      if (!existing) return null;
      if (existing.shareToken) return existing.shareToken;
      const token = crypto.randomBytes(12).toString('base64url');
      db.prepare('UPDATE documents SET share_token = ? WHERE id = ? AND user_id = ?').run(
        token,
        docId,
        userId,
      );
      return token;
    },

    revokeShareToken(userId, docId) {
      db.prepare('UPDATE documents SET share_token = NULL WHERE id = ? AND user_id = ?').run(
        docId,
        userId,
      );
    },

    getSharedDoc(shareToken) {
      const row = db
        .prepare('SELECT * FROM documents WHERE share_token = ?')
        .get(shareToken);
      if (!row) return null;
      const blob = readBlob(row.sha256);
      return { doc: rowToDoc(row), blob };
    },

    submitSharedForm(shareToken, submissionValues) {
      const row = db
        .prepare('SELECT * FROM documents WHERE share_token = ?')
        .get(shareToken);
      if (!row || row.ext !== 'odform') return null;

      const blob = readBlob(row.sha256);
      if (!blob) return null;

      const form = JSON.parse(blob.toString('utf8'));
      const responses = Array.isArray(form.responses) ? form.responses : [];
      responses.push({
        id: crypto.randomUUID(),
        submittedAt: new Date().toISOString(),
        values: submissionValues,
      });
      form.responses = responses;

      const nextBuf = Buffer.from(JSON.stringify(form, null, 2), 'utf8');
      const nextSha = crypto.createHash('sha256').update(nextBuf).digest('hex');
      writeBlob(nextSha, nextBuf);

      const oldSha = row.sha256;
      db.prepare(
        'UPDATE documents SET sha256 = ?, size_bytes = ?, last_opened_at = ? WHERE id = ?',
      ).run(nextSha, nextBuf.length, Date.now(), row.id);

      if (oldSha !== nextSha) {
        cleanupBlobIfUnused(oldSha);
      }

      return { responseCount: responses.length };
    },

    readBlob,
    close() {
      db.close();
    },
  };
}
