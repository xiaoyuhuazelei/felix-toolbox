/**
 * Inventory lock demo — pure async simulation (no DOM).
 *
 * Mirrors the FastAPI + SQLite reference service in backend-demos/:
 *   inventory(id = 1, stock, version)
 *   none         read stock → wait → write back the stale (stock - 1)   → lost updates / oversell
 *   pessimistic  a mutex (BEGIN IMMEDIATE) wraps check + decrement       → 3 ok, 2 out of stock
 *   optimistic   read (stock, version) → wait → swap only if version matches, retry on conflict
 *
 * Requests start together and await short timers, which is exactly how the
 * backend widens the race window with time.sleep so the outcome is repeatable.
 */

export type LockMode = 'none' | 'pessimistic' | 'optimistic';
export type OutcomeStatus = 'ok' | 'out_of_stock' | 'conflict';

export interface InventoryState {
  stock: number;
  version: number;
}

export interface RequestOutcome {
  index: number;
  ok: boolean;
  status: OutcomeStatus;
  attempts: number;
  remainingStock: number | null;
  message: string;
}

export interface BurstResult {
  mode: LockMode;
  outcomes: RequestOutcome[];
  final: InventoryState;
}

export const DEFAULT_STOCK = 3;
export const CONCURRENT_REQUESTS = 5;
export const MAX_ATTEMPTS = 8;

/** Read-to-write delay that widens the race window (milliseconds). */
export const RACE_WINDOW_MS = 100;
export const OPTIMISTIC_RACE_MS = 30;
export const LOCK_HOLD_MS = 20;

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

function createMutex(): <T>(task: () => Promise<T> | T) => Promise<T> {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T> | T): Promise<T> => {
    const next = tail.then(task, task);
    tail = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };
}

export interface BurstOptions {
  startStock?: number;
  startVersion?: number;
  requests?: number;
  raceMs?: number;
  optimisticMs?: number;
  holdMs?: number;
}

export async function runBurst(mode: LockMode, options: BurstOptions = {}): Promise<BurstResult> {
  const requests = options.requests ?? CONCURRENT_REQUESTS;
  const raceMs = options.raceMs ?? RACE_WINDOW_MS;
  const optimisticMs = options.optimisticMs ?? OPTIMISTIC_RACE_MS;
  const holdMs = options.holdMs ?? LOCK_HOLD_MS;

  const state: InventoryState = {
    stock: options.startStock ?? DEFAULT_STOCK,
    version: options.startVersion ?? 0,
  };

  const outOfStock = (index: number, attempts: number, message: string): RequestOutcome => ({
    index,
    ok: false,
    status: 'out_of_stock',
    attempts,
    remainingStock: null,
    message,
  });

  const succeed = (index: number, attempts: number, remaining: number): RequestOutcome => ({
    index,
    ok: true,
    status: 'ok',
    attempts,
    remainingStock: remaining,
    message: attempts > 1 ? `Order placed after ${attempts - 1} retried conflict(s)` : 'Order placed',
  });

  if (mode === 'pessimistic') {
    const withLock = createMutex();
    const tasks = Array.from({ length: requests }, (_, index) =>
      withLock(async (): Promise<RequestOutcome> => {
        await wait(holdMs); // inside the transaction, holding the write lock
        const stock = state.stock;
        if (stock <= 0) return outOfStock(index, 1, 'Out of stock');
        const remaining = stock - 1;
        state.stock = remaining;
        state.version += 1;
        return succeed(index, 1, remaining);
      }),
    );
    const outcomes = await Promise.all(tasks);
    return { mode, outcomes, final: { ...state } };
  }

  if (mode === 'optimistic') {
    const tasks = Array.from({ length: requests }, async (_, index): Promise<RequestOutcome> => {
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
        const stock = state.stock;
        const version = state.version;
        if (stock <= 0) {
          const message =
            attempt === 1
              ? 'Out of stock'
              : `Out of stock after ${attempt - 1} version conflict(s)`;
          return outOfStock(index, attempt, message);
        }

        await wait(optimisticMs); // business work between read and conditional update

        // Same guard as: UPDATE ... WHERE id = 1 AND version = ? AND stock > 0
        if (state.version === version && state.stock > 0) {
          state.stock = stock - 1;
          state.version = version + 1;
          return succeed(index, attempt, state.stock);
        }
        // version moved on: conflict, loop and re-read
      }
      return {
        index,
        ok: false,
        status: 'conflict',
        attempts: MAX_ATTEMPTS,
        remainingStock: null,
        message: `Gave up after ${MAX_ATTEMPTS} attempts`,
      };
    });
    const outcomes = await Promise.all(tasks);
    return { mode, outcomes, final: { ...state } };
  }

  // mode === 'none': every request reads before any of them writes
  const tasks = Array.from({ length: requests }, async (_, index): Promise<RequestOutcome> => {
    const seen = state.stock;
    if (seen <= 0) return outOfStock(index, 1, 'Out of stock');
    await wait(raceMs);
    const remaining = seen - 1; // computed from the stale read
    state.stock = remaining; // unconditional write back — overwrites concurrent writes
    return succeed(index, 1, remaining);
  });
  const outcomes = await Promise.all(tasks);
  return { mode, outcomes, final: { ...state } };
}
