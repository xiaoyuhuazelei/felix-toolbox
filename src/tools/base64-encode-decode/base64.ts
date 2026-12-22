/**
 * Base64 Encode / Decode — pure logic (no DOM).
 * Text is handled as UTF-8; URL-safe Base64 and data: URLs are supported on decode.
 */

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function encodeText(text: string, urlSafe: boolean): string {
  const bytes = new TextEncoder().encode(text);
  const base64 = bytesToBase64(bytes);
  if (!urlSafe) return base64;
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export interface DecodeResult {
  ok: boolean;
  text: string;
  byteLength: number;
  /** MIME type when the input was a data: URL. */
  dataUrlMime?: string;
  error?: string;
}

export function decodeBase64(raw: string): DecodeResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, text: '', byteLength: 0 };

  let payload = trimmed;
  let dataUrlMime: string | undefined;

  const dataUrl = /^data:([^,]*?);base64,([\s\S]*)$/i.exec(trimmed);
  if (dataUrl) {
    dataUrlMime = dataUrl[1] || 'application/octet-stream';
    payload = dataUrl[2];
  }

  payload = payload.replace(/\s+/g, '');
  if (!payload) return { ok: true, text: '', byteLength: 0, dataUrlMime };

  // Accept the URL-safe alphabet too, then validate.
  payload = payload.replace(/-/g, '+').replace(/_/g, '/');
  const noPad = payload.replace(/=+$/, '');

  if (/[^A-Za-z0-9+/]/.test(noPad)) {
    return {
      ok: false,
      text: '',
      byteLength: 0,
      error: 'Contains characters that are not valid Base64. Only A–Z, a–z, 0–9, +, /, and trailing = padding are allowed.',
    };
  }

  if (noPad.length % 4 === 1) {
    return {
      ok: false,
      text: '',
      byteLength: 0,
      error: 'The Base64 looks truncated (invalid length). Check that the whole value was pasted.',
    };
  }

  const padded = noPad + '='.repeat((4 - (noPad.length % 4)) % 4);

  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    return {
      ok: false,
      text: '',
      byteLength: 0,
      error: 'This is not valid Base64. Check the value and try again.',
    };
  }

  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }

  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return { ok: true, text, byteLength: bytes.length, dataUrlMime };
  } catch {
    return {
      ok: false,
      text: '',
      byteLength: bytes.length,
      error: 'The Base64 is valid, but it decodes to binary data rather than UTF-8 text. This tool only shows text results.',
    };
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
