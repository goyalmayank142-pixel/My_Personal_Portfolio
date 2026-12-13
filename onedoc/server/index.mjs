import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { createVaultDatabase } from './db.mjs';

const MAX_BODY_BYTES = 60 * 1024 * 1024; // 60 MB

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function getBearerToken(req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim() || null;
}

export function createOneSecServer({ dataDir } = {}) {
  const vault = createVaultDatabase(dataDir);

  const server = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      });
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    try {
      // Health check
      if (req.method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, { ok: true, service: 'onesec-backend', storage: 'sqlite' });
        return;
      }

      // Auth routes
      if (req.method === 'POST' && pathname === '/api/auth/register') {
        const { email, password, name } = await readJsonBody(req);
        if (!email || !password || password.length < 6) {
          sendJson(res, 400, { error: 'Valid email and password (min 6 chars) are required.' });
          return;
        }
        const result = vault.registerUser(email, password, name || '');
        if (result.error) {
          sendJson(res, 409, { error: result.error });
          return;
        }
        sendJson(res, 201, result);
        return;
      }

      if (req.method === 'POST' && pathname === '/api/auth/login') {
        const { email, password } = await readJsonBody(req);
        if (!email || !password) {
          sendJson(res, 400, { error: 'Email and password are required.' });
          return;
        }
        const result = vault.loginUser(email, password);
        if (result.error) {
          sendJson(res, 401, { error: result.error });
          return;
        }
        sendJson(res, 200, result);
        return;
      }

      if (req.method === 'GET' && pathname === '/api/auth/me') {
        const user = vault.getUserByToken(getBearerToken(req));
        if (!user) {
          sendJson(res, 401, { error: 'Unauthorized' });
          return;
        }
        sendJson(res, 200, { user });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/auth/logout') {
        const token = getBearerToken(req);
        if (token) vault.logoutToken(token);
        sendJson(res, 200, { ok: true });
        return;
      }

      // Public shared document endpoints
      const sharedSubmitMatch = pathname.match(/^\/api\/shared\/([^/]+)\/submit$/);
      if (req.method === 'POST' && sharedSubmitMatch) {
        const shareToken = decodeURIComponent(sharedSubmitMatch[1]);
        const { values } = await readJsonBody(req);
        const result = vault.submitSharedForm(shareToken, values || {});
        if (!result) {
          sendJson(res, 404, { error: 'Shared form not found.' });
          return;
        }
        sendJson(res, 200, { ok: true, ...result });
        return;
      }

      const sharedMatch = pathname.match(/^\/api\/shared\/([^/]+)$/);
      if (req.method === 'GET' && sharedMatch) {
        const shareToken = decodeURIComponent(sharedMatch[1]);
        const shared = vault.getSharedDoc(shareToken);
        if (!shared || !shared.blob) {
          sendJson(res, 404, { error: 'Shared document not found.' });
          return;
        }
        sendJson(res, 200, {
          doc: shared.doc,
          blobBase64: shared.blob.toString('base64'),
        });
        return;
      }

      // Protected document routes
      const user = vault.getUserByToken(getBearerToken(req));
      if (!user) {
        sendJson(res, 401, { error: 'Authentication required.' });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/docs') {
        const docs = vault.listDocs(user.id);
        sendJson(res, 200, { docs });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/docs') {
        const body = await readJsonBody(req);
        if (!body.doc || !body.blobBase64) {
          sendJson(res, 400, { error: 'Missing doc metadata or blobBase64.' });
          return;
        }
        const buffer = Buffer.from(body.blobBase64, 'base64');
        const result = vault.saveDocWithDedupe(user.id, body.doc, buffer);
        sendJson(res, result.status === 'saved' ? 201 : 200, result);
        return;
      }

      if (req.method === 'DELETE' && pathname === '/api/docs') {
        vault.clearDocs(user.id);
        sendJson(res, 200, { ok: true });
        return;
      }

      const blobMatch = pathname.match(/^\/api\/docs\/([^/]+)\/blob$/);
      if (req.method === 'GET' && blobMatch) {
        const docId = decodeURIComponent(blobMatch[1]);
        const doc = vault.getDoc(user.id, docId);
        if (!doc) {
          sendJson(res, 404, { error: 'Document not found.' });
          return;
        }
        const blob = vault.readBlob(doc.sha256);
        if (!blob) {
          sendJson(res, 404, { error: 'Document blob missing.' });
          return;
        }
        res.writeHead(200, {
          'Content-Type': doc.mimeType || 'application/octet-stream',
          'Content-Length': blob.length,
          'Access-Control-Allow-Origin': '*',
        });
        res.end(blob);
        return;
      }

      const shareMatch = pathname.match(/^\/api\/docs\/([^/]+)\/share$/);
      if (shareMatch) {
        const docId = decodeURIComponent(shareMatch[1]);
        if (req.method === 'POST') {
          const shareToken = vault.createShareToken(user.id, docId);
          if (!shareToken) {
            sendJson(res, 404, { error: 'Document not found.' });
            return;
          }
          sendJson(res, 200, { shareToken });
          return;
        }
        if (req.method === 'DELETE') {
          vault.revokeShareToken(user.id, docId);
          sendJson(res, 200, { ok: true });
          return;
        }
      }

      const docMatch = pathname.match(/^\/api\/docs\/([^/]+)$/);
      if (docMatch) {
        const docId = decodeURIComponent(docMatch[1]);
        if (req.method === 'PUT') {
          const body = await readJsonBody(req);
          if (!body.doc) {
            sendJson(res, 400, { error: 'Missing doc metadata.' });
            return;
          }
          const buffer = body.blobBase64 ? Buffer.from(body.blobBase64, 'base64') : null;
          const result = vault.updateDoc(user.id, docId, body.doc, buffer);
          sendJson(res, 200, result);
          return;
        }
        if (req.method === 'DELETE') {
          const ok = vault.deleteDoc(user.id, docId);
          if (!ok) {
            sendJson(res, 404, { error: 'Document not found.' });
            return;
          }
          sendJson(res, 200, { ok: true });
          return;
        }
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      sendJson(res, 500, { error: err instanceof Error ? err.message : 'Internal server error' });
    }
  });

  return { server, vault };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 4000);
  const { server } = createOneSecServer();
  server.listen(port, () => {
    console.log(`OneSec backend running at http://localhost:${port}`);
  });
}
