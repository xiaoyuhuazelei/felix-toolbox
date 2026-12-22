/**
 * Cron Preview & Validator — pure logic (no DOM).
 *
 * Supports standard five-field cron expressions:
 *   minute hour day-of-month month day-of-week
 * plus common shortcuts (@hourly, @daily, @weekly, @monthly, @yearly).
 */

export type CronFieldKey = 'minute' | 'hour' | 'dom' | 'month' | 'dow';

export interface CronFieldInfo {
  key: CronFieldKey;
  label: string;
  raw: string;
  values: number[];
  meaning: string;
}

export interface CronError {
  field: string;
  message: string;
}

export interface ParsedCron {
  ok: true;
  /** Expanded five-field expression (aliases expanded). */
  source: string;
  fields: CronFieldInfo[];
  minute: number[];
  hour: number[];
  dom: number[];
  month: number[];
  dow: number[];
  domWild: boolean;
  dowWild: boolean;
  description: string;
}

export interface CronFailure {
  ok: false;
  errors: CronError[];
}

export type CronParseResult = ParsedCron | CronFailure;

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DOW_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface FieldSpec {
  key: CronFieldKey;
  label: string;
  min: number;
  max: number;
  /** For wildcards on day-of-week we expand 0–6 (7 is an alias for Sunday only as an explicit value). */
  wildMax?: number;
  names?: Map<string, number>;
}

function makeNameMap(names: string[], shortNames: string[], offset = 0): Map<string, number> {
  const map = new Map<string, number>();
  names.forEach((name, i) => {
    map.set(name.toUpperCase(), i + offset);
    map.set(shortNames[i].toUpperCase(), i + offset);
  });
  return map;
}

const SPECS: FieldSpec[] = [
  { key: 'minute', label: 'Minute', min: 0, max: 59 },
  { key: 'hour', label: 'Hour', min: 0, max: 23 },
  { key: 'dom', label: 'Day of month', min: 1, max: 31 },
  {
    key: 'month',
    label: 'Month',
    min: 1,
    max: 12,
    names: makeNameMap(MONTH_NAMES, MONTH_SHORT, 1),
  },
  {
    key: 'dow',
    label: 'Day of week',
    min: 0,
    max: 7,
    wildMax: 6,
    names: makeNameMap(DOW_NAMES, DOW_SHORT, 0),
  },
];

const ALIASES: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

const RANGES: Record<CronFieldKey, string> = {
  minute: '0–59',
  hour: '0–23',
  dom: '1–31',
  month: '1–12 (or JAN–DEC)',
  dow: '0–7 (or SUN–SAT, 0 and 7 = Sunday)',
};

function resolveAtom(token: string, spec: FieldSpec): number | string {
  if (spec.names && /^[A-Za-z]+$/.test(token)) {
    const upper = token.toUpperCase();
    const hit = spec.names.get(upper) ?? spec.names.get(upper.slice(0, 3));
    if (hit === undefined) {
      return `Unknown ${spec.label.toLowerCase()} name "${token}". Use ${RANGES[spec.key]}.`;
    }
    return hit;
  }

  if (!/^\d+$/.test(token)) {
    return `"${token}" is not a number or range. Allowed: ${RANGES[spec.key]}.`;
  }

  const n = Number(token);
  if (n < spec.min || n > spec.max) {
    return `Value ${n} is out of range for ${spec.label.toLowerCase()} (${RANGES[spec.key]}).`;
  }
  return n;
}

interface FieldResult {
  values: number[];
  wildcard: boolean;
}

function parseField(raw: string, spec: FieldSpec): FieldResult | { error: string } {
  const wildcard = raw === '*' || raw === '?';
  if (raw === '?' && spec.key !== 'dom' && spec.key !== 'dow') {
    return { error: `"?" is only allowed in the day-of-month or day-of-week field.` };
  }

  const parts = raw.split(',');
  if (parts.some((part) => part === '')) {
    return { error: 'Empty list item — remove extra or trailing commas.' };
  }

  const values = new Set<number>();

  for (const part of parts) {
    const pieces = part.split('/');
    if (pieces.length > 2) {
      return { error: `"${part}" has more than one "/".` };
    }
    const [rangePart, stepPart] = pieces;

    let step = 1;
    if (stepPart !== undefined) {
      if (!/^\d+$/.test(stepPart)) {
        return { error: `Step "${stepPart}" must be a whole number (for example */15).` };
      }
      step = Number(stepPart);
      if (step < 1) {
        return { error: 'Step must be 1 or greater.' };
      }
    }

    let start: number;
    let end: number;

    if (rangePart === '*') {
      start = spec.min;
      end = spec.wildMax ?? spec.max;
    } else if (rangePart.includes('-')) {
      const bounds = rangePart.split('-');
      if (bounds.length !== 2 || bounds[0] === '' || bounds[1] === '') {
        return { error: `Invalid range "${rangePart}". Use a-b, for example 9-17.` };
      }
      const left = resolveAtom(bounds[0], spec);
      if (typeof left === 'string') return { error: left };
      const right = resolveAtom(bounds[1], spec);
      if (typeof right === 'string') return { error: right };
      if (left > right) {
        return { error: `Range "${rangePart}" starts after it ends.` };
      }
      start = left;
      end = right;
    } else {
      const atom = resolveAtom(rangePart, spec);
      if (typeof atom === 'string') return { error: atom };
      start = atom;
      // "a/n" is accepted as "from a to the end of the range, every n".
      end = stepPart !== undefined ? spec.wildMax ?? spec.max : atom;
    }

    for (let v = start; v <= end; v += step) {
      values.add(spec.key === 'dow' && v === 7 ? 0 : v);
    }
  }

  if (values.size === 0) {
    return { error: 'This field selects no values.' };
  }

  return { values: [...values].sort((a, b) => a - b), wildcard };
}

/* ---------- Formatting helpers ---------- */

const pad2 = (n: number) => String(n).padStart(2, '0');

export function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function joinList(items: string[], conjunction = 'and'): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} ${conjunction} ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, ${conjunction} ${items[items.length - 1]}`;
}

function isContiguous(values: number[]): boolean {
  if (values.length < 2) return false;
  for (let i = 1; i < values.length; i += 1) {
    if (values[i] !== values[i - 1] + 1) return false;
  }
  return true;
}

function describeField(key: CronFieldKey, raw: string, values: number[]): string {
  const isWildcard = raw === '*' || raw === '?';

  if (isWildcard) {
    switch (key) {
      case 'minute':
        return 'Every minute';
      case 'hour':
        return 'Every hour';
      case 'dom':
        return 'Every day of the month';
      case 'month':
        return 'Every month';
      default:
        return 'Every day of the week';
    }
  }

  const stepOnly = /^\*\/(\d+)$/.exec(raw);
  if (stepOnly) {
    const n = Number(stepOnly[1]);
    switch (key) {
      case 'minute':
        return n === 1 ? 'Every minute' : `Every ${n} minutes`;
      case 'hour':
        return n === 1 ? 'Every hour' : `Every ${n} hours`;
      case 'dom':
        return n === 1 ? 'Every day of the month' : `Every ${n} days of the month`;
      case 'month':
        return n === 1 ? 'Every month' : `Every ${n} months`;
      default:
        return n === 1 ? 'Every day of the week' : `Every ${n} days of the week`;
    }
  }

  if (values.length === 1) {
    const v = values[0];
    switch (key) {
      case 'minute':
        return `At minute ${v}`;
      case 'hour':
        return `At hour ${pad2(v)}`;
      case 'dom':
        return `Day ${v} of the month`;
      case 'month':
        return MONTH_NAMES[v - 1];
      default:
        return DOW_NAMES[v];
    }
  }

  if (/^[A-Za-z0-9]+-[A-Za-z0-9]+$/.test(raw) && isContiguous(values)) {
    switch (key) {
      case 'minute':
        return `Minutes ${values[0]} through ${values[values.length - 1]}`;
      case 'hour':
        return `Hours ${pad2(values[0])} through ${pad2(values[values.length - 1])}`;
      case 'dom':
        return `Days ${values[0]} through ${values[values.length - 1]} of the month`;
      case 'month':
        return `${MONTH_SHORT[values[0] - 1]} through ${MONTH_SHORT[values[values.length - 1] - 1]}`;
      default:
        return `${DOW_SHORT[values[0]]} through ${DOW_SHORT[values[values.length - 1]]}`;
    }
  }

  if (key === 'dow') {
    return joinList(values.map((v) => DOW_SHORT[v]));
  }
  if (key === 'month') {
    return joinList(values.map((v) => MONTH_SHORT[v - 1]));
  }
  if (values.length > 10) {
    switch (key) {
      case 'minute':
        return `${values.length} selected minutes`;
      case 'hour':
        return `${values.length} selected hours`;
      default:
        return `${values.length} selected days`;
    }
  }
  switch (key) {
    case 'minute':
      return `At minutes ${joinList(values.map(String))}`;
    case 'hour':
      return `Hours ${joinList(values.map(pad2))}`;
    default:
      return `Days ${joinList(values.map(String))} of the month`;
  }
}

/* ---------- Human description ---------- */

function describeTime(rawMin: string, rawHour: string, mins: number[], hours: number[]): string {
  const minWild = rawMin === '*';
  const hourWild = rawHour === '*';
  const minStep = /^\*\/(\d+)$/.exec(rawMin);
  const hourRange = /^(\d+)-(\d+)$/.exec(rawHour);

  if (minWild && hourWild) return 'Every minute';

  if (hourWild) {
    if (minStep) {
      const n = Number(minStep[1]);
      return n === 1 ? 'Every minute' : `Every ${n} minutes`;
    }
    if (mins.length === 1) return `At minute ${mins[0]} of every hour`;
    return `At minutes ${joinList(mins.map(String))} of every hour`;
  }

  if (minWild) {
    if (hours.length === 1) return `Every minute during hour ${pad2(hours[0])}`;
    if (hourRange && hours.length > 2) {
      return `Every minute between ${pad2(hours[0])}:00 and ${pad2(hours[hours.length - 1])}:59`;
    }
    return `Every minute during hours ${joinList(hours.map(pad2))}`;
  }

  if (minStep) {
    const n = Number(minStep[1]);
    const every = n === 1 ? 'Every minute' : `Every ${n} minutes`;
    if (hours.length === 1) return `${every} during hour ${pad2(hours[0])}`;
    if (hourRange && hours.length > 2) {
      return `${every} between ${pad2(hours[0])}:00 and ${pad2(hours[hours.length - 1])}:59`;
    }
    return `${every} during hours ${joinList(hours.map(pad2))}`;
  }

  // Both minute and hour are specific.
  if (mins.length * hours.length <= 6) {
    const pairs: string[] = [];
    for (const h of hours) {
      for (const m of mins) {
        pairs.push(`${pad2(h)}:${pad2(m)}`);
      }
    }
    return `At ${joinList(pairs)}`;
  }
  if (hours.length === 1) {
    return `At minutes ${joinList(mins.map(String))} during hour ${pad2(hours[0])}`;
  }
  return `At minutes ${joinList(mins.map(String))} during hours ${joinList(hours.map(pad2))}`;
}

function describeDom(raw: string, values: number[]): string {
  const step = /^\*\/(\d+)$/.exec(raw);
  if (step) {
    const n = Number(step[1]);
    return n === 1 ? 'every day of the month' : `every ${n} days of the month`;
  }
  if (values.length === 1) return `on the ${ordinal(values[0])} of the month`;
  if (/^[A-Za-z0-9]+-[A-Za-z0-9]+$/.test(raw) && isContiguous(values) && values.length > 2) {
    return `on days ${values[0]} through ${values[values.length - 1]} of the month`;
  }
  if (/^[\d,]+$/.test(raw) && values.length <= 6) {
    return `on the ${joinList(values.map(ordinal))} of the month`;
  }
  return `on days ${joinList(values.map(String))} of the month`;
}

function describeDow(raw: string, values: number[]): string {
  const step = /^\*\/(\d+)$/.exec(raw);
  if (step) {
    const n = Number(step[1]);
    if (n === 1) return 'every day of the week';
    if (values.length <= 4) return `on ${joinList(values.map((v) => DOW_NAMES[v]))}`;
    return `every ${n} days of the week`;
  }
  if (values.length === 1) return `on ${DOW_NAMES[values[0]]}`;
  if (/^[A-Za-z0-9]+-[A-Za-z0-9]+$/.test(raw) && isContiguous(values) && values.length > 2) {
    return `on ${DOW_NAMES[values[0]]} through ${DOW_NAMES[values[values.length - 1]]}`;
  }
  return `on ${joinList(values.map((v) => DOW_NAMES[v]))}`;
}

function describeMonth(raw: string, values: number[]): string {
  const step = /^\*\/(\d+)$/.exec(raw);
  if (step) {
    const n = Number(step[1]);
    return n === 1 ? 'every month' : `every ${n} months`;
  }
  if (values.length === 1) return `in ${MONTH_NAMES[values[0] - 1]}`;
  if (/^[A-Za-z0-9]+-[A-Za-z0-9]+$/.test(raw) && isContiguous(values) && values.length > 2) {
    return `in ${MONTH_NAMES[values[0] - 1]} through ${MONTH_NAMES[values[values.length - 1] - 1]}`;
  }
  return `in ${joinList(values.map((v) => MONTH_SHORT[v - 1]))}`;}

function buildDescription(
  rawMin: string,
  rawHour: string,
  rawDom: string,
  rawDow: string,
  rawMonth: string,
  parsed: {
    minute: number[];
    hour: number[];
    dom: number[];
    month: number[];
    dow: number[];
  },
): string {
  const time = describeTime(rawMin, rawHour, parsed.minute, parsed.hour);
  const domWild = rawDom === '*' || rawDom === '?';
  const dowWild = rawDow === '*' || rawDow === '?';
  const monthWild = rawMonth === '*';

  let day = '';
  if (!domWild && !dowWild) {
    day = `${describeDom(rawDom, parsed.dom)} and ${describeDow(rawDow, parsed.dow)} (whichever matches)`;
  } else if (!domWild) {
    day = describeDom(rawDom, parsed.dom);
  } else if (!dowWild) {
    day = describeDow(rawDow, parsed.dow);
  }

  const month = monthWild ? '' : describeMonth(rawMonth, parsed.month);

  const sentence = [time, day, month].filter(Boolean).join(' ');
  const finished = sentence.endsWith('.') ? sentence : `${sentence}.`;
  return finished.charAt(0).toUpperCase() + finished.slice(1);
}

/* ---------- Public API ---------- */

export function parseCron(expression: string): CronParseResult {
  const trimmed = expression.trim();
  if (!trimmed) {
    return { ok: false, errors: [{ field: 'Expression', message: 'Enter a cron expression with five fields, for example */15 9-17 * * 1-5.' }] };
  }

  let expanded = trimmed;
  if (trimmed.startsWith('@')) {
    const alias = ALIASES[trimmed.toLowerCase()];
    if (!alias) {
      return {
        ok: false,
        errors: [
          {
            field: 'Shortcut',
            message: `Unknown shortcut "${trimmed}". Try @hourly, @daily, @weekly, @monthly, or @yearly.`,
          },
        ],
      };
    }
    expanded = alias;
  }

  // A few people paste the old six-field form with seconds; give a specific hint.
  const tokens = expanded.split(/\s+/);
  if (tokens.length !== 5) {
    return {
      ok: false,
      errors: [
        {
          field: 'Expression',
          message:
            tokens.length === 6
              ? 'Found 6 fields. This tool expects standard five-field cron (minute hour day-of-month month day-of-week) — remove the seconds field.'
              : `Expected 5 fields (minute hour day-of-month month day-of-week), got ${tokens.length}.`,
        },
      ],
    };
  }

  const errors: CronError[] = [];
  const rawByKey: Record<CronFieldKey, string> = {
    minute: tokens[0],
    hour: tokens[1],
    dom: tokens[2],
    month: tokens[3],
    dow: tokens[4],
  };
  const results: Partial<Record<CronFieldKey, FieldResult>> = {};

  for (const spec of SPECS) {
    const raw = rawByKey[spec.key];
    const result = parseField(raw, spec);
    if ('error' in result) {
      errors.push({ field: spec.label, message: result.error });
    } else {
      results[spec.key] = result;
    }
  }

  if (errors.length > 0) return { ok: false, errors };

  const minute = results.minute!.values;
  const hour = results.hour!.values;
  const dom = results.dom!.values;
  const month = results.month!.values;
  const dow = results.dow!.values;

  const fields: CronFieldInfo[] = SPECS.map((spec) => ({
    key: spec.key,
    label: spec.label,
    raw: rawByKey[spec.key],
    values: results[spec.key]!.values,
    meaning: describeField(spec.key, rawByKey[spec.key], results[spec.key]!.values),
  }));

  return {
    ok: true,
    source: tokens.join(' '),
    fields,
    minute,
    hour,
    dom,
    month,
    dow,
    domWild: rawByKey.dom === '*' || rawByKey.dom === '?',
    dowWild: rawByKey.dow === '*' || rawByKey.dow === '?',
    description: buildDescription(
      rawByKey.minute,
      rawByKey.hour,
      rawByKey.dom,
      rawByKey.dow,
      rawByKey.month,
      { minute, hour, dom, month, dow },
    ),
  };
}

/**
 * Return the next `count` run times strictly after `from`, in local time.
 * Searches up to five years ahead; returns an empty array if the schedule never matches.
 */
export function nextRuns(parsed: ParsedCron, from: Date, count = 8): Date[] {
  const minOk = new Uint8Array(60);
  const hourOk = new Uint8Array(24);
  const domOk = new Uint8Array(32);
  const monthOk = new Uint8Array(13);
  const dowOk = new Uint8Array(7);

  parsed.minute.forEach((v) => {
    minOk[v] = 1;
  });
  parsed.hour.forEach((v) => {
    hourOk[v] = 1;
  });
  parsed.dom.forEach((v) => {
    domOk[v] = 1;
  });
  parsed.month.forEach((v) => {
    monthOk[v] = 1;
  });
  parsed.dow.forEach((v) => {
    dowOk[v] = 1;
  });

  const start = new Date(from.getTime());
  start.setSeconds(0, 0);
  start.setMinutes(start.getMinutes() + 1); // next run is at least one whole minute away
  const startMs = start.getTime();

  const runs: Date[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const maxDays = 366 * 5 + 2;

  for (let d = 0; d < maxDays && runs.length < count; d += 1) {
    const year = cursor.getFullYear();
    const month = cursor.getMonth() + 1;
    const day = cursor.getDate();

    if (monthOk[month]) {
      const domMatch = domOk[day] === 1;
      const dowMatch = dowOk[cursor.getDay()] === 1;
      const dayMatches =
        parsed.domWild && parsed.dowWild
          ? true
          : parsed.domWild
            ? dowMatch
            : parsed.dowWild
              ? domMatch
              : domMatch || dowMatch;

      if (dayMatches) {
        for (const h of parsed.hour) {
          for (const m of parsed.minute) {
            const candidate = new Date(year, month - 1, day, h, m, 0, 0);
            if (candidate.getTime() >= startMs) {
              runs.push(candidate);
              if (runs.length >= count) break;
            }
          }
          if (runs.length >= count) break;
        }
      }
    }

    cursor.setDate(cursor.getDate() + 1);
  }

  return runs;
}

/** Format a timezone's current UTC offset for display, e.g. "UTC+08:00". */
export function formatOffsetLabel(date: Date, timeZone: string): string {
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

/** Short human relative-time hint such as "in 12 min" or "in 2 d 3 hr". */
export function relativeHint(fromMs: number, toMs: number): string {
  const diff = Math.max(0, toMs - fromMs);
  const totalMin = Math.round(diff / 60000);
  if (totalMin < 1) return 'in under a minute';
  if (totalMin < 60) return `in ${totalMin} min`;
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours < 24) return mins === 0 ? `in ${hours} hr` : `in ${hours} hr ${mins} min`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours === 0 ? `in ${days} d` : `in ${days} d ${remHours} hr`;
}
