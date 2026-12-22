/**
 * Simple HTTP Tester — pure logic (no DOM, no fetch).
 *
 * The site is static, so the default "Mock" mode echoes requests locally with
 * a deterministic response (no network, no CORS). The component's "Live" mode
 * performs a real fetch and feeds the raw result back through formatResponse().
 * Saved requests and the compose state live in localStorage.
 */

export const STORAGE_KEY = 'felix-simple-http-tester';
export const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
export type HttpMethod = (typeof METHODS)[number];

export interface KeyValue {
  key: string;
  value: string;
  enabled: boolean;
}

export interface RequestDraft {
  method: HttpMethod;
  url: string;
  headers: KeyValue[];
  query: KeyValue[];
  body: string;
}

export interface ResponseView {
  status: number;
  statusText: string;
  headers: [string, string][];
  body: string;
  durationMs: number;
  source: 'mock' | 'live';
  size: number;
}

export interface SavedRequest {
  id: string;
  name: string;
  request: RequestDraft;
}

export const DEFAULT_REQUEST: RequestDraft = {
  method: 'GET',
  url: 'https://example.com/api/health',
  headers: [{ key: 'Accept', value: 'application/json', enabled: true }],
  query: [{ key: '', value: '', enabled: true }],
  body: '',
};

export const MAX_HEADER_ROWS = 30;
export const MAX_QUERY_ROWS = 30;
export const MAX_SAVED = 20;

export function newSavedRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function newRow(key = '', value = ''): KeyValue {
  return { key, value, enabled: true };
}

/** Build the final URL by appending enabled query rows (ignores blank keys). */
export function buildUrl(draft: RequestDraft): string {
  const raw = draft.url.trim();
  if (!raw) return '';
  const active = draft.query.filter((row) => row.enabled && row.key.trim() !== '');
  if (active.length === 0) return raw;

  const separator = raw.includes('?') ? (raw.endsWith('?') || raw.endsWith('&') ? '' : '&') : '?';
  const queryString = active
    .map((row) => `${encodeURIComponent(row.key.trim())}=${encodeURIComponent(row.value)}`)
    .join('&');
  return `${raw}${separator}${queryString}`;
}

/** Enabled, non-empty header rows as a lowercase-keyed record. */
export function parseHeaders(draft: RequestDraft): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const row of draft.headers) {
    if (!row.enabled || !row.key.trim()) continue;
    headers[row.key.trim().toLowerCase()] = row.value;
  }
  return headers;
}

function isJsonContentType(draft: RequestDraft): boolean {
  const headers = parseHeaders(draft);
  return (headers['content-type'] ?? '').toLowerCase().includes('json');
}

export function hasBody(method: HttpMethod): boolean {
  return method === 'POST' || method === 'PUT' || method === 'PATCH';
}

/** Validate before sending. Returns null when the draft is good. */
export function validateRequest(draft: RequestDraft): string | null {
  const url = draft.url.trim();
  if (!url) return 'Enter a URL first.';
  try {
    // eslint-disable-next-line no-new
    new URL(url);
  } catch {
    return 'URL must be absolute, e.g. https://example.com/api.';
  }
  if (hasBody(draft.method) && draft.body.trim() && isJsonContentType(draft)) {
    try {
      JSON.parse(draft.body);
    } catch {
      return 'Body is marked as JSON but is not valid JSON.';
    }
  }
  return null;
}

export function statusText(status: number): string {
  const table: Record<number, string> = {
    200: 'OK',
    201: 'Created',
    202: 'Accepted',
    204: 'No Content',
    301: 'Moved Permanently',
    400: 'Bad Request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not Found',
    405: 'Method Not Allowed',
    409: 'Conflict',
    422: 'Unprocessable Entity',
    429: 'Too Many Requests',
    500: 'Internal Server Error',
    502: 'Bad Gateway',
    503: 'Service Unavailable',
  };
  return table[status] ?? 'Unknown';
}

function pathOf(url: string): string {
  try {
    return new URL(url).pathname.replace(/\/+$/, '') || '/';
  } catch {
    return '/';
  }
}

/**
 * Deterministic local echo response. No network, no CORS, stable timing so
 * the demo is reproducible. Special paths exercise common status codes.
 */
export function buildMockResponse(draft: RequestDraft, now = new Date()): ResponseView {
  const finalUrl = buildUrl(draft);
  const headers = parseHeaders(draft);
  const path = pathOf(finalUrl || draft.url);

  let status = 200;
  let body: string;

  if (path === '/error/404') {
    status = 404;
    body = JSON.stringify({ error: 'Not Found', path }, null, 2);
  } else if (path === '/error/500') {
    status = 500;
    body = JSON.stringify({ error: 'Internal Server Error', path }, null, 2);
  } else if (path === '/error/401') {
    status = 401;
    body = JSON.stringify({ error: 'Unauthorized', path }, null, 2);
  } else if (path === '/health') {
    body = JSON.stringify({ status: 'ok', time: now.toISOString() }, null, 2);
  } else {
    body = JSON.stringify(
      {
        method: draft.method,
        url: finalUrl,
        headers,
        body: draft.body ? draft.body : null,
        receivedAt: now.toISOString(),
      },
      null,
      2,
    );
  }

  const responseHeaders: [string, string][] = [
    ['content-type', 'application/json; charset=utf-8'],
    ['x-powered-by', 'felix-http-tester/mock'],
    ['cache-control', 'no-store'],
  ];
  // Deterministic "timing" so assertions are stable; clearly labelled as simulated in the UI.
  const durationMs = 12 + (finalUrl.length + draft.body.length) % 76;
  return {
    status,
    statusText: statusText(status),
    headers: responseHeaders,
    body,
    durationMs,
    source: 'mock',
    size: new TextEncoder().encode(body).length,
  };
}

/** Format a raw fetch result into the shared view shape (used by Live mode). */
export function formatLiveResponse(
  status: number,
  headerEntries: [string, string][],
  body: string,
  durationMs: number,
): ResponseView {
  return {
    status,
    statusText: statusText(status),
    headers: headerEntries,
    body,
    durationMs,
    source: 'live',
    size: new TextEncoder().encode(body).length,
  };
}

/** Turn a fetch error into a response-looking view that the UI can render. */
export function formatFetchError(message: string, durationMs: number): ResponseView {
  return {
    status: 0,
    statusText: 'Request failed',
    headers: [],
    body: JSON.stringify({ error: message }, null, 2),
    durationMs,
    source: 'live',
    size: 0,
  };
}

/** Pretty-print a JSON body; leave plain text untouched. */
export function prettyBody(raw: string): { text: string; isJson: boolean } {
  try {
    return { text: JSON.stringify(JSON.parse(raw), null, 2), isJson: true };
  } catch {
    return { text: raw, isJson: false };
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

/** Example curl command for the current draft. */
export function curlCommand(draft: RequestDraft): string {
  const parts = [`curl -X ${draft.method} '${buildUrl(draft)}'`];
  for (const row of draft.headers) {
    if (row.enabled && row.key.trim()) {
      parts.push(`  -H '${row.key.trim()}: ${row.value}'`);
    }
  }
  if (hasBody(draft.method) && draft.body.trim()) {
    parts.push(`  -d '${draft.body.replace(/'/g, "'\\''")}'`);
  }
  return parts.join(' \\\n');
}

/** Defensive parse of saved requests. */
export function parseStoredRequests(raw: string | null): SavedRequest[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const saved: SavedRequest[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      if (typeof row.id !== 'string' || !row.id || seen.has(row.id)) continue;
      if (typeof row.name !== 'string' || !row.name.trim()) continue;
      const request = parseStoredDraft(row.request);
      if (!request) continue;
      seen.add(row.id);
      saved.push({ id: row.id, name: row.name.trim().slice(0, 60), request });
    }
    return saved.slice(0, MAX_SAVED);
  } catch {
    return [];
  }
}

function parseStoredDraft(value: unknown): RequestDraft | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  if (!METHODS.includes(row.method as HttpMethod)) return null;
  if (typeof row.url !== 'string' || typeof row.body !== 'string') return null;
  return {
    method: row.method as HttpMethod,
    url: row.url,
    headers: parseStoredRows(row.headers),
    query: parseStoredRows(row.query),
    body: row.body,
  };
}

function parseStoredRows(value: unknown): KeyValue[] {
  if (!Array.isArray(value)) return [];
  const rows: KeyValue[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    if (
      typeof row.key !== 'string' ||
      typeof row.value !== 'string' ||
      typeof row.enabled !== 'boolean'
    ) {
      continue;
    }
    rows.push({ key: row.key, value: row.value, enabled: row.enabled });
    if (rows.length >= MAX_HEADER_ROWS) break;
  }
  return rows.length ? rows : [newRow()];
}

export function serializeSavedRequests(saved: SavedRequest[]): string {
  return JSON.stringify(saved);
}
