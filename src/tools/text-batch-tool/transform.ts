/**
 * Text Batch Tool — pure line pipeline (no DOM).
 *
 * Operations always run in the same order:
 *   trim → remove empty lines → change case → find & replace → deduplicate → sort → number
 */

export type CaseMode = 'keep' | 'lower' | 'upper' | 'title';
export type SortMode = 'none' | 'asc' | 'desc' | 'short' | 'long';

export interface TextOptions {
  trim: boolean;
  removeEmpty: boolean;
  caseMode: CaseMode;
  find: string;
  replace: string;
  useRegex: boolean;
  dedupe: boolean;
  sort: SortMode;
  number: boolean;
}

export interface TextStats {
  inputLines: number;
  outputLines: number;
  inputChars: number;
  outputChars: number;
}

export interface TransformResult {
  ok: boolean;
  output: string;
  error: string | null;
  stats: TextStats;
}

export const DEFAULT_OPTIONS: TextOptions = {
  trim: true,
  removeEmpty: true,
  caseMode: 'keep',
  find: '',
  replace: '',
  useRegex: false,
  dedupe: false,
  sort: 'none',
  number: false,
};

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

function toTitleCase(line: string): string {
  return line
    .toLowerCase()
    .replace(/(^|[^\p{L}\p{N}'])(\p{L})/gu, (_, before: string, ch: string) => before + ch.toUpperCase());
}

function applyCase(line: string, mode: CaseMode): string {
  switch (mode) {
    case 'lower':
      return line.toLowerCase();
    case 'upper':
      return line.toUpperCase();
    case 'title':
      return toTitleCase(line);
    default:
      return line;
  }
}

export function transformText(input: string, options: TextOptions): TransformResult {
  const normalized = input.replace(/\r\n?/g, '\n').replace(/\n$/, '');
  const rawLines = normalized === '' ? [] : normalized.split('\n');
  const inputLines = rawLines.length;
  const inputChars = input.length;

  const fail = (error: string): TransformResult => ({
    ok: false,
    output: '',
    error,
    stats: { inputLines, outputLines: 0, inputChars, outputChars: 0 },
  });

  let lines = rawLines;

  if (options.trim) {
    lines = lines.map((line) => line.trim());
  }

  if (options.removeEmpty) {
    lines = lines.filter((line) => line.trim() !== '');
  }

  if (options.caseMode !== 'keep') {
    lines = lines.map((line) => applyCase(line, options.caseMode));
  }

  if (options.find !== '') {
    if (options.useRegex) {
      let pattern: RegExp;
      try {
        pattern = new RegExp(options.find, 'g');
      } catch (error) {
        return fail(`Invalid regular expression: ${(error as Error).message}`);
      }
      lines = lines.map((line) => line.replace(pattern, options.replace));
    } else {
      lines = lines.map((line) => line.split(options.find).join(options.replace));
    }
  }

  if (options.dedupe) {
    const seen = new Set<string>();
    lines = lines.filter((line) => {
      if (seen.has(line)) return false;
      seen.add(line);
      return true;
    });
  }

  if (options.sort !== 'none') {
    const sorted = [...lines];
    switch (options.sort) {
      case 'asc':
        sorted.sort((a, b) => collator.compare(a, b));
        break;
      case 'desc':
        sorted.sort((a, b) => collator.compare(b, a));
        break;
      case 'short':
        sorted.sort((a, b) => a.length - b.length || collator.compare(a, b));
        break;
      case 'long':
        sorted.sort((a, b) => b.length - a.length || collator.compare(a, b));
        break;
      default:
        break;
    }
    lines = sorted;
  }

  if (options.number) {
    lines = lines.map((line, index) => `${index + 1}. ${line}`);
  }

  const output = lines.join('\n');

  return {
    ok: true,
    output,
    error: null,
    stats: {
      inputLines,
      outputLines: lines.length,
      inputChars,
      outputChars: output.length,
    },
  };
}

export function summarizeLineCount(lines: number): string {
  return `${lines} ${lines === 1 ? 'line' : 'lines'}`;
}
