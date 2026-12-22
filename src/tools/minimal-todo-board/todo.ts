/**
 * Minimal Todo Board — pure logic (no DOM, no storage).
 *
 * Three fixed columns (todo / doing / done). The board is an ordered task
 * array; filtering by column preserves the order inside each column. The
 * browser component mirrors a tiny SQLite table (id, title, column, position)
 * and persists the array in localStorage.
 */

export const COLUMNS = ['todo', 'doing', 'done'] as const;
export type Column = (typeof COLUMNS)[number];

export const STORAGE_KEY = 'felix-minimal-todo-board';
export const MAX_TITLE_LENGTH = 200;
const MAX_TASKS = 200;

export interface Task {
  id: string;
  title: string;
  column: Column;
  createdAt: string;
}

export interface Board {
  tasks: Task[];
}

export type BoardResult = { ok: true; board: Board } | { ok: false; error: string };

export function newTaskId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formatTimestamp(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

export function emptyBoard(): Board {
  return { tasks: [] };
}

/** Defensive parse: drop malformed rows, unknown columns, and duplicate ids. */
export function parseStoredBoard(raw: string | null): Board {
  if (!raw) return emptyBoard();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return emptyBoard();

    const seen = new Set<string>();
    const tasks: Task[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      if (
        typeof row.id !== 'string' ||
        row.id === '' ||
        typeof row.title !== 'string' ||
        row.title.trim() === '' ||
        typeof row.createdAt !== 'string' ||
        !COLUMNS.includes(row.column as Column)
      ) {
        continue;
      }
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      tasks.push({
        id: row.id,
        title: row.title.slice(0, MAX_TITLE_LENGTH),
        column: row.column as Column,
        createdAt: row.createdAt,
      });
    }
    return { tasks: tasks.slice(0, MAX_TASKS) };
  } catch {
    return emptyBoard();
  }
}

export function serializeBoard(board: Board): string {
  return JSON.stringify(board.tasks);
}

function cleanTitle(rawTitle: string): string | null {
  const title = rawTitle.trim();
  if (!title) return null;
  if (title.length > MAX_TITLE_LENGTH) return null;
  return title;
}

export function addTask(board: Board, rawTitle: string, now = new Date()): BoardResult {
  const title = cleanTitle(rawTitle);
  if (!title) {
    return { ok: false, error: 'Enter a task title (1–200 characters).' };
  }
  if (board.tasks.length >= MAX_TASKS) {
    return { ok: false, error: `Board is full (${MAX_TASKS} tasks). Delete a few to add more.` };
  }
  const task: Task = {
    id: newTaskId(),
    title,
    column: 'todo',
    createdAt: formatTimestamp(now),
  };
  return { ok: true, board: { tasks: [...board.tasks, task] } };
}

export function renameTask(board: Board, id: string, rawTitle: string): BoardResult {
  const title = cleanTitle(rawTitle);
  if (!title) return { ok: false, error: 'Enter a task title (1–200 characters).' };

  const index = board.tasks.findIndex((task) => task.id === id);
  if (index < 0) return { ok: false, error: 'Task no longer exists.' };

  const tasks = [...board.tasks];
  tasks[index] = { ...tasks[index], title };
  return { ok: true, board: { tasks } };
}

export function removeTask(board: Board, id: string): BoardResult {
  if (!board.tasks.some((task) => task.id === id)) {
    return { ok: false, error: 'Task no longer exists.' };
  }
  return { ok: true, board: { tasks: board.tasks.filter((task) => task.id !== id) } };
}

/**
 * Move a task to a column, optionally at a given position in that column.
 * `index` is interpreted after the task has been removed from the board.
 */
export function moveTask(board: Board, id: string, column: Column, index?: number): BoardResult {
  const source = board.tasks.findIndex((task) => task.id === id);
  if (source < 0) return { ok: false, error: 'Task no longer exists.' };
  if (!COLUMNS.includes(column)) return { ok: false, error: 'Unknown column.' };

  const tasks = board.tasks.filter((task) => task.id !== id);
  const target = Math.max(0, Math.min(index ?? tasks.length, tasks.length));
  tasks.splice(target, 0, { ...board.tasks[source], column });
  return { ok: true, board: { tasks } };
}

export function clearDone(board: Board): BoardResult {
  return { ok: true, board: { tasks: board.tasks.filter((task) => task.column !== 'done') } };
}

export function countByColumn(board: Board, column: Column): number {
  return board.tasks.filter((task) => task.column === column).length;
}
