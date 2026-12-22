/**
 * Idempotency demo — pure logic (no DOM, no storage).
 *
 * Mirrors the FastAPI + SQLite reference service in backend-demos/:
 *   orders(id, idempotency_key UNIQUE, amount, created_at)
 * The UNIQUE constraint on idempotency_key is what makes a repeated
 * request return the existing order instead of inserting a duplicate.
 *
 * The state-change scene uses the same mechanism: a processed-requests
 * lookup returns the cached result, so a repeated payment changes status,
 * writes a ledger entry and sends a notification exactly once.
 */

export const ORDER_AMOUNT = 99;
export const STORAGE_KEY = 'felix-idempotency-orders';

export interface Order {
  id: number;
  idempotency_key: string;
  amount: number;
  created_at: string;
}

export type SubmitResult =
  | { ok: true; created: boolean; duplicate: boolean; order: Order; orders: Order[] }
  | { ok: false; error: string };

/** Client-side request key: UUID when available, timestamp + random fallback otherwise. */
export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `key-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formatTimestamp(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

/**
 * Attempt to insert an order with the given key.
 * - Key already present → return the existing order, orders unchanged.
 * - Key is new → append a row with the next id.
 */
export function submitOrder(
  orders: Order[],
  rawKey: string,
  amount = ORDER_AMOUNT,
  now = new Date(),
): SubmitResult {
  const key = rawKey.trim();
  if (!key) return { ok: false, error: 'idempotency_key is empty.' };

  const existing = orders.find((order) => order.idempotency_key === key);
  if (existing) {
    return { ok: true, created: false, duplicate: true, order: existing, orders };
  }

  const nextId = orders.reduce((max, order) => Math.max(max, order.id), 0) + 1;
  const order: Order = {
    id: nextId,
    idempotency_key: key,
    amount,
    created_at: formatTimestamp(now),
  };
  return { ok: true, created: true, duplicate: false, order, orders: [...orders, order] };
}

/** Parse persisted rows defensively; drops malformed or duplicate-key entries. */
export function parseStoredOrders(raw: string | null): Order[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const seen = new Set<string>();
    const orders: Order[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      const key = row.idempotency_key;
      if (
        typeof key !== 'string' ||
        key.trim() === '' ||
        typeof row.id !== 'number' ||
        typeof row.amount !== 'number' ||
        typeof row.created_at !== 'string'
      ) {
        continue;
      }
      if (seen.has(key)) continue;
      seen.add(key);
      orders.push({ id: row.id, idempotency_key: key, amount: row.amount, created_at: row.created_at });
    }
    return orders.sort((a, b) => a.id - b.id);
  } catch {
    return [];
  }
}

/* ------------------------------------------------------------------ */
/* State-change scene: pay an order (pending → paid)                    */
/* ------------------------------------------------------------------ */

export const PAYMENT_STORAGE_KEY = 'felix-idempotency-payment';

export type OrderStatus = 'pending' | 'paid';

/** Cached result of a key that was already processed — the backend response on a retry. */
export interface ProcessedPayment {
  key: string;
  status: OrderStatus;
  ledgerCount: number;
  notificationCount: number;
  processedAt: string;
}

export interface PaymentState {
  status: OrderStatus;
  ledgerCount: number;
  notificationCount: number;
  /** Mirrors a processed-requests table keyed by idempotency_key. */
  processed: ProcessedPayment[];
}

export type PaymentResult =
  | { ok: true; applied: boolean; outcome: ProcessedPayment; state: PaymentState }
  | { ok: false; error: string };

export function createPaymentState(): PaymentState {
  return { status: 'pending', ledgerCount: 0, notificationCount: 0, processed: [] };
}

/**
 * Apply a payment request.
 * - Key already processed → return the cached outcome; no status change,
 *   no new ledger entry, no new notification (the "one side effect" rule).
 * - Fresh key → move the order to paid and record one ledger entry + one notification.
 */
export function payOrder(state: PaymentState, rawKey: string, now = new Date()): PaymentResult {
  const key = rawKey.trim();
  if (!key) return { ok: false, error: 'idempotency_key is empty.' };

  const cached = state.processed.find((item) => item.key === key);
  if (cached) {
    return { ok: true, applied: false, outcome: cached, state };
  }

  const outcome: ProcessedPayment = {
    key,
    status: 'paid',
    ledgerCount: state.ledgerCount + 1,
    notificationCount: state.notificationCount + 1,
    processedAt: formatTimestamp(now),
  };
  return {
    ok: true,
    applied: true,
    outcome,
    state: {
      status: 'paid',
      ledgerCount: outcome.ledgerCount,
      notificationCount: outcome.notificationCount,
      processed: [...state.processed, outcome],
    },
  };
}

/** Parse persisted payment state defensively; drops malformed or duplicate-key entries. */
export function parseStoredPayment(raw: string | null): PaymentState {
  const empty = createPaymentState();
  if (!raw) return empty;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    const row = parsed as Record<string, unknown>;
    if (row.status !== 'pending' && row.status !== 'paid') return empty;
    if (typeof row.ledgerCount !== 'number' || typeof row.notificationCount !== 'number') return empty;
    if (!Array.isArray(row.processed)) return empty;

    const seen = new Set<string>();
    const processed: ProcessedPayment[] = [];
    for (const item of row.processed) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Record<string, unknown>;
      if (
        typeof entry.key !== 'string' ||
        entry.key.trim() === '' ||
        (entry.status !== 'pending' && entry.status !== 'paid') ||
        typeof entry.ledgerCount !== 'number' ||
        typeof entry.notificationCount !== 'number' ||
        typeof entry.processedAt !== 'string'
      ) {
        continue;
      }
      if (seen.has(entry.key)) continue;
      seen.add(entry.key);
      processed.push({
        key: entry.key,
        status: entry.status,
        ledgerCount: entry.ledgerCount,
        notificationCount: entry.notificationCount,
        processedAt: entry.processedAt,
      });
    }
    return {
      status: row.status,
      ledgerCount: row.ledgerCount,
      notificationCount: row.notificationCount,
      processed,
    };
  } catch {
    return empty;
  }
}
