/**
 * Snippet Notes — pure logic (no DOM, no storage).
 *
 * A notebook is a flat list of notes: quotes, passages, or code snippets,
 * each with a source, tags and a timestamp. The browser component mirrors
 * a tiny SQLite table (id, kind, content, source, tags, created_at) and
 * persists the list in localStorage.
 */

export const STORAGE_KEY = 'felix-snippet-notes';
export const KINDS = ['quote', 'passage', 'code'] as const;
export type NoteKind = (typeof KINDS)[number];

export const MAX_CONTENT_LENGTH = 4000;
export const MAX_SOURCE_LENGTH = 200;
export const MAX_TAGS = 8;
export const MAX_TAG_LENGTH = 30;
export const MAX_NOTES = 200;

export interface Note {
  id: string;
  kind: NoteKind;
  content: string;
  source: string;
  tags: string[];
  createdAt: string;
}

export interface Notebook {
  notes: Note[];
}

export interface NoteInput {
  kind: NoteKind;
  content: string;
  source: string;
  tags: string;
}

export interface NoteFilter {
  query: string;
  tag: string;
  kind: NoteKind | 'all';
}

export type NotebookResult = { ok: true; notebook: Notebook } | { ok: false; error: string };

export function newNoteId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formatTimestamp(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

export function emptyNotebook(): Notebook {
  return { notes: [] };
}

/** Split a comma-separated tag string into clean, unique tags. */
export function parseTags(raw: string): string[] {
  const tags: string[] = [];
  const seen = new Set<string>();
  for (const part of raw.split(/[,，]/)) {
    const tag = part.trim().replace(/^#/, '').slice(0, MAX_TAG_LENGTH);
    if (!tag || seen.has(tag.toLowerCase())) continue;
    seen.add(tag.toLowerCase());
    tags.push(tag);
    if (tags.length >= MAX_TAGS) break;
  }
  return tags;
}

/** Defensive parse: drop malformed rows, unknown kinds, duplicate ids and oversized notes. */
export function parseStoredNotes(raw: string | null): Notebook {
  if (!raw) return emptyNotebook();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return emptyNotebook();

    const seen = new Set<string>();
    const notes: Note[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      if (
        typeof row.id !== 'string' ||
        row.id === '' ||
        !KINDS.includes(row.kind as NoteKind) ||
        typeof row.content !== 'string' ||
        row.content.trim() === '' ||
        typeof row.source !== 'string' ||
        typeof row.createdAt !== 'string' ||
        !Array.isArray(row.tags)
      ) {
        continue;
      }
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      const tags = row.tags
        .filter((tag): tag is string => typeof tag === 'string' && tag.trim() !== '')
        .map((tag) => tag.slice(0, MAX_TAG_LENGTH))
        .slice(0, MAX_TAGS);
      notes.push({
        id: row.id,
        kind: row.kind as NoteKind,
        content: row.content.slice(0, MAX_CONTENT_LENGTH),
        source: row.source.slice(0, MAX_SOURCE_LENGTH),
        tags,
        createdAt: row.createdAt,
      });
    }
    return { notes: notes.slice(0, MAX_NOTES) };
  } catch {
    return emptyNotebook();
  }
}

export function serializeNotebook(notebook: Notebook): string {
  return JSON.stringify(notebook.notes);
}

function cleanInput(input: NoteInput): { kind: NoteKind; content: string; source: string; tags: string[] } | null {
  const content = input.content.trim();
  if (!content || content.length > MAX_CONTENT_LENGTH) return null;
  if (!KINDS.includes(input.kind)) return null;
  return {
    kind: input.kind,
    content,
    source: input.source.trim().slice(0, MAX_SOURCE_LENGTH),
    tags: parseTags(input.tags),
  };
}

export function addNote(notebook: Notebook, input: NoteInput, now = new Date()): NotebookResult {
  const clean = cleanInput(input);
  if (!clean) {
    return { ok: false, error: `Enter 1–${MAX_CONTENT_LENGTH} characters and pick a valid kind.` };
  }
  if (notebook.notes.length >= MAX_NOTES) {
    return { ok: false, error: `Notebook is full (${MAX_NOTES} notes). Delete a few to add more.` };
  }
  const note: Note = {
    id: newNoteId(),
    ...clean,
    createdAt: formatTimestamp(now),
  };
  return { ok: true, notebook: { notes: [...notebook.notes, note] } };
}

export function updateNote(notebook: Notebook, id: string, input: NoteInput): NotebookResult {
  const clean = cleanInput(input);
  if (!clean) {
    return { ok: false, error: `Enter 1–${MAX_CONTENT_LENGTH} characters and pick a valid kind.` };
  }
  const index = notebook.notes.findIndex((note) => note.id === id);
  if (index < 0) return { ok: false, error: 'Note no longer exists.' };

  const notes = [...notebook.notes];
  notes[index] = { ...notes[index], ...clean };
  return { ok: true, notebook: { notes } };
}

export function removeNote(notebook: Notebook, id: string): NotebookResult {
  if (!notebook.notes.some((note) => note.id === id)) {
    return { ok: false, error: 'Note no longer exists.' };
  }
  return { ok: true, notebook: { notes: notebook.notes.filter((note) => note.id !== id) } };
}

/** Search by keyword across content, source and tags; optionally narrow by tag and kind. */
export function filterNotes(notebook: Notebook, filter: NoteFilter): Note[] {
  const query = filter.query.trim().toLowerCase();
  const tag = filter.tag.trim().toLowerCase();
  return notebook.notes.filter((note) => {
    if (filter.kind !== 'all' && note.kind !== filter.kind) return false;
    if (tag && !note.tags.some((item) => item.toLowerCase() === tag)) return false;
    if (!query) return true;
    const haystack = [note.content, note.source, note.tags.join(' ')].join(' ').toLowerCase();
    return haystack.includes(query);
  });
}

/** All tags with their counts, most used first. */
export function allTags(notebook: Notebook): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const note of notebook.notes) {
    for (const tag of note.tags) {
      const key = tag.toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return Array.from(counts, ([tag, count]) => ({ tag, count })).sort(
    (a, b) => b.count - a.count || a.tag.localeCompare(b.tag),
  );
}

export function exportMarkdown(notebook: Notebook, now = new Date()): string {
  const lines = [
    '# Snippet Notes',
    '',
    `> Exported ${formatTimestamp(now)} · ${notebook.notes.length} notes`,
    '',
  ];
  notebook.notes.forEach((note, index) => {
    lines.push(`## ${index + 1}. ${note.kind}${note.source ? ` — ${note.source}` : ''}`, '');
    lines.push('```text', note.content, '```', '');
    if (note.tags.length) lines.push(`Tags: ${note.tags.map((tag) => `\`${tag}\``).join(', ')}`);
    lines.push(`Saved: ${note.createdAt}`, '');
  });
  return lines.join('\n');
}

export function exportJson(notebook: Notebook): string {
  return JSON.stringify(notebook.notes, null, 2);
}
