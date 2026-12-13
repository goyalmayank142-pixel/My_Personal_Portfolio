import type { AuthUser, SaveIntakeResult, VaultDocument } from '../types/document';

const TOKEN_KEY = 'onesec_auth_token';

export function getAuthToken(): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function checkBackendHealth(): Promise<boolean> {
  try {
    const res = await fetch('/api/health');
    return res.ok;
  } catch {
    return false;
  }
}

export async function registerAccount(
  email: string,
  password: string,
  name: string,
): Promise<{ user: AuthUser; token: string }> {
  const data = await apiFetch<{ user: AuthUser; token: string }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, name }),
  });
  setAuthToken(data.token);
  return data;
}

export async function loginAccount(
  email: string,
  password: string,
): Promise<{ user: AuthUser; token: string }> {
  const data = await apiFetch<{ user: AuthUser; token: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAuthToken(data.token);
  return data;
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  if (!getAuthToken()) return null;
  try {
    const data = await apiFetch<{ user: AuthUser }>('/api/auth/me');
    return data.user;
  } catch {
    setAuthToken(null);
    return null;
  }
}

export async function logoutAccount(): Promise<void> {
  try {
    if (getAuthToken()) {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    }
  } finally {
    setAuthToken(null);
  }
}

type DocMeta = Omit<VaultDocument, 'blob'>;

function stripBlob(doc: VaultDocument): DocMeta {
  const { blob: _blob, ...meta } = doc;
  return meta;
}

export async function fetchCloudDocs(): Promise<VaultDocument[]> {
  const { docs } = await apiFetch<{ docs: DocMeta[] }>('/api/docs');
  const token = getAuthToken();
  const hydrated = await Promise.all(
    docs.map(async (meta) => {
      const res = await fetch(`/api/docs/${encodeURIComponent(meta.id)}/blob`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const blob = res.ok
        ? await res.blob()
        : new Blob([], { type: meta.mimeType || 'application/octet-stream' });
      return { ...meta, blob };
    }),
  );
  return hydrated;
}

export async function saveCloudDocWithDedupe(doc: VaultDocument): Promise<SaveIntakeResult> {
  const blobBase64 = await blobToBase64(doc.blob);
  const res = await apiFetch<{ status: 'saved' | 'duplicate'; doc: DocMeta }>('/api/docs', {
    method: 'POST',
    body: JSON.stringify({ doc: stripBlob(doc), blobBase64 }),
  });
  return {
    status: res.status,
    doc: { ...res.doc, blob: doc.blob },
  };
}

export async function updateCloudDoc(doc: VaultDocument): Promise<void> {
  const blobBase64 = await blobToBase64(doc.blob);
  await apiFetch(`/api/docs/${encodeURIComponent(doc.id)}`, {
    method: 'PUT',
    body: JSON.stringify({ doc: stripBlob(doc), blobBase64 }),
  });
}

export async function deleteCloudDoc(id: string): Promise<void> {
  await apiFetch(`/api/docs/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function clearCloudDocs(): Promise<void> {
  await apiFetch('/api/docs', { method: 'DELETE' });
}

export async function createCloudShareLink(docId: string): Promise<string> {
  const { shareToken } = await apiFetch<{ shareToken: string }>(
    `/api/docs/${encodeURIComponent(docId)}/share`,
    { method: 'POST' },
  );
  return shareToken;
}

export async function revokeCloudShareLink(docId: string): Promise<void> {
  await apiFetch(`/api/docs/${encodeURIComponent(docId)}/share`, {
    method: 'DELETE',
  });
}

export async function fetchSharedDocument(shareToken: string): Promise<VaultDocument> {
  const data = await apiFetch<{ doc: DocMeta; blobBase64: string }>(
    `/api/shared/${encodeURIComponent(shareToken)}`,
  );
  return {
    ...data.doc,
    blob: base64ToBlob(data.blobBase64, data.doc.mimeType),
  };
}

export async function submitSharedForm(
  shareToken: string,
  values: Record<string, string>,
): Promise<{ responseCount: number }> {
  return apiFetch<{ responseCount: number }>(
    `/api/shared/${encodeURIComponent(shareToken)}/submit`,
    {
      method: 'POST',
      body: JSON.stringify({ values }),
    },
  );
}
