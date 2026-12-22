/**
 * Timestamp & Timezone Converter — pure logic (no DOM).
 *
 * Accepts Unix seconds, Unix milliseconds, ISO 8601, a plain date,
 * or a readable date string; returns one Date plus what format was detected.
 */

export type TimestampKind = 'seconds' | 'milliseconds' | 'iso' | 'text';

export interface TimestampOk {
  ok: true;
  date: Date;
  kind: TimestampKind;
}

export interface TimestampFailure {
  ok: false;
  error: string;
}

export type TimestampParseResult = TimestampOk | TimestampFailure;

export const KIND_LABELS: Record<TimestampKind, string> = {
  seconds: 'Unix seconds',
  milliseconds: 'Unix milliseconds',
  iso: 'ISO 8601',
  text: 'Date text',
};

export const WORLD_ZONES: { id: string; label: string }[] = [
  { id: 'UTC', label: 'UTC' },
  { id: 'Europe/London', label: 'London' },
  { id: 'Europe/Berlin', label: 'Berlin' },
  { id: 'America/New_York', label: 'New York' },
  { id: 'America/Los_Angeles', label: 'Los Angeles' },
  { id: 'Asia/Shanghai', label: 'Shanghai' },
  { id: 'Asia/Tokyo', label: 'Tokyo' },
  { id: 'Australia/Sydney', label: 'Sydney' },
];

const SAMPLE = '1700000000';

export function parseTimestamp(raw: string): TimestampParseResult {
  const value = raw.trim();
  if (!value) {
    return { ok: false, error: 'Enter a timestamp or date to convert.' };
  }

  // 1. Pure integer → Unix seconds or milliseconds.
  if (/^[+-]?\d+$/.test(value)) {
    const digits = value.replace(/^[+-]/, '');
    const negative = value.startsWith('-');
    if (digits.length > 14) {
      return {
        ok: false,
        error: 'Too many digits. Use Unix seconds (10 digits) or Unix milliseconds (13 digits).',
      };
    }
    let ms: number;
    let kind: TimestampKind;
    if (digits.length >= 12) {
      ms = Number(digits);
      kind = 'milliseconds';
    } else {
      ms = Number(digits) * 1000;
      kind = 'seconds';
    }
    if (negative) ms = -ms;
    if (!Number.isFinite(ms) || Math.abs(ms) > 8.64e15) {
      return { ok: false, error: 'That value is outside the range that can be shown as a date.' };
    }
    const date = new Date(ms);
    if (Number.isNaN(date.getTime())) {
      return { ok: false, error: 'That value is outside the range that can be shown as a date.' };
    }
    return { ok: true, date, kind };
  }

  // 2. Date only: YYYY-MM-DD → local midnight.
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    const date = new Date(year, month - 1, day, 0, 0, 0, 0);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
      return { ok: false, error: 'That date does not exist. Check the month and day.' };
    }
    return { ok: true, date, kind: 'iso' };
  }

  // 3. ISO date-time (with optional seconds, fraction, and offset).
  const iso =
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:?\d{2})?$/i.exec(
      value,
    );
  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]);
    const day = Number(iso[3]);
    const hour = Number(iso[4]);
    const minute = Number(iso[5]);
    const second = iso[6] ? Number(iso[6]) : 0;
    const ms = iso[7] ? Number(`${iso[7]}00`.slice(0, 3)) : 0;
    const zone = iso[8];

    if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
      return { ok: false, error: 'That date or time is out of range.' };
    }

    if (zone) {
      let offsetMinutes = 0;
      if (zone.toUpperCase() !== 'Z') {
        const m = /^([+-])(\d{2}):?(\d{2})$/.exec(zone);
        if (!m) return { ok: false, error: 'The timezone offset looks wrong. Use +08:00 or Z.' };
        const oh = Number(m[2]);
        const om = Number(m[3]);
        if (oh > 23 || om > 59) {
          return { ok: false, error: 'The timezone offset looks wrong. Use +08:00 or Z.' };
        }
        offsetMinutes = (m[1] === '-' ? -1 : 1) * (oh * 60 + om);
      }
      const utcMs = Date.UTC(year, month - 1, day, hour, minute, second, ms) - offsetMinutes * 60000;
      const back = new Date(utcMs + offsetMinutes * 60000);
      if (
        back.getUTCFullYear() !== year ||
        back.getUTCMonth() !== month - 1 ||
        back.getUTCDate() !== day
      ) {
        return { ok: false, error: 'That date does not exist. Check the month and day.' };
      }
      return { ok: true, date: new Date(utcMs), kind: 'iso' };
    }

    const date = new Date(year, month - 1, day, hour, minute, second, ms);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
      return { ok: false, error: 'That date does not exist. Check the month and day.' };
    }
    return { ok: true, date, kind: 'iso' };
  }

  // 4. Readable date strings such as "Dec 22, 2026 16:50" or RFC 2822.
  if (/\d/.test(value) && /[a-z]/i.test(value)) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return { ok: true, date: parsed, kind: 'text' };
    }
  }

  return {
    ok: false,
    error: `Could not read that value. Try Unix seconds (${SAMPLE}), Unix milliseconds, an ISO date (2026-12-22T16:50:00+08:00), or a date like Dec 22, 2026 16:50.`,
  };
}

/** Current Unix time in seconds as a string, for the input field. */
export function nowSecondsString(): string {
  return String(Math.floor(Date.now() / 1000));
}

/** UTC offset for a timezone at a given instant, e.g. "UTC+08:00". */
export function offsetLabel(date: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'longOffset',
    }).formatToParts(date);
    const raw = parts.find((part) => part.type === 'timeZoneName')?.value ?? '';
    if (!raw || raw === 'GMT' || raw === 'UTC') return 'UTC+00:00';
    return raw.replace('GMT', 'UTC');
  } catch {
    return 'UTC';
  }
}

export interface ZoneDisplay {
  date: string;
  time: string;
  offset: string;
}

/** Format a date inside a specific IANA timezone. */
export function formatInZone(date: Date, timeZone: string): ZoneDisplay {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const map: Record<string, string> = {};
  formatter.formatToParts(date).forEach((part) => {
    map[part.type] = part.value;
  });
  return {
    date: `${map.weekday}, ${map.month} ${map.day}, ${map.year}`,
    time: `${map.hour}:${map.minute}:${map.second}`,
    offset: offsetLabel(date, timeZone),
  };
}
