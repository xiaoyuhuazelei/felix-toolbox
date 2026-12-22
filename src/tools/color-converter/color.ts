/**
 * Color Converter — pure color math (no DOM).
 * Parses HEX / rgb() / hsl() / oklch(); converts to HEX, RGB, HSL, OKLCH; WCAG contrast.
 */

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSL {
  h: number;
  s: number;
  l: number;
}

export interface OKLCH {
  l: number;
  c: number;
  h: number;
}

export type ColorParseResult = { ok: true; rgb: RGB } | { ok: false; error: string };

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const roundChannel = (value: number): number => clamp(Math.round(value), 0, 255);

export const WHITE: RGB = { r: 255, g: 255, b: 255 };
export const NEAR_BLACK: RGB = { r: 13, g: 17, b: 22 };

export function hexToRgb(input: string): RGB | null {
  let hex = input.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    hex = hex
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
  };
}

export function rgbToHex(rgb: RGB): string {
  return (
    '#' +
    [rgb.r, rgb.g, rgb.b]
      .map((v) => roundChannel(v).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function formatRgb(rgb: RGB): string {
  return `rgb(${roundChannel(rgb.r)}, ${roundChannel(rgb.g)}, ${roundChannel(rgb.b)})`;
}

export function rgbToHsl(rgb: RGB): HSL {
  const r = clamp(rgb.r, 0, 255) / 255;
  const g = clamp(rgb.g, 0, 255) / 255;
  const b = clamp(rgb.b, 0, 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }

  return { h: (h + 360) % 360, s: s * 100, l: l * 100 };
}

export function hslToRgb(h: number, s: number, l: number): RGB {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 100) / 100;
  const light = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hue < 60) [r1, g1, b1] = [c, x, 0];
  else if (hue < 120) [r1, g1, b1] = [x, c, 0];
  else if (hue < 180) [r1, g1, b1] = [0, c, x];
  else if (hue < 240) [r1, g1, b1] = [0, x, c];
  else if (hue < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  return {
    r: roundChannel((r1 + m) * 255),
    g: roundChannel((g1 + m) * 255),
    b: roundChannel((b1 + m) * 255),
  };
}

export function formatHsl(rgb: RGB): string {
  const hsl = rgbToHsl(rgb);
  return `hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%)`;
}

function srgbToLinear(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(channel: number): number {
  return channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055;
}

export function rgbToOklch(rgb: RGB): OKLCH {
  const r = srgbToLinear(clamp(rgb.r, 0, 255) / 255);
  const g = srgbToLinear(clamp(rgb.g, 0, 255) / 255);
  const b = srgbToLinear(clamp(rgb.b, 0, 255) / 255);

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const bb = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const c = Math.sqrt(a * a + bb * bb);
  let h = (Math.atan2(bb, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  if (c < 0.0001) h = 0;

  return { l: L, c, h };
}

export function formatOklch(rgb: RGB): string {
  const o = rgbToOklch(rgb);
  return `oklch(${o.l.toFixed(3)} ${o.c.toFixed(3)} ${Math.round(o.h)})`;
}

function oklchToRgb(l: number, c: number, h: number): RGB | null {
  const rad = (h * Math.PI) / 180;
  const a = c * Math.cos(rad);
  const b = c * Math.sin(rad);

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;

  const l3 = l_ ** 3;
  const m3 = m_ ** 3;
  const s3 = s_ ** 3;

  const r = 4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const g = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const bl = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3;

  if ([r, g, bl].some((v) => v < -0.002 || v > 1.002)) return null;

  return {
    r: roundChannel(linearToSrgb(clamp(r, 0, 1)) * 255),
    g: roundChannel(linearToSrgb(clamp(g, 0, 1)) * 255),
    b: roundChannel(linearToSrgb(clamp(bl, 0, 1)) * 255),
  };
}

export function parseColor(input: string): ColorParseResult {
  const value = input.trim();
  if (!value) {
    return { ok: false, error: 'Enter a color such as #2F5FD0, rgb(47, 95, 208), or hsl(223, 62%, 50%).' };
  }

  // HEX (with or without #)
  if (/^#?[0-9a-f]{3}$/i.test(value) || /^#?[0-9a-f]{6}$/i.test(value)) {
    const rgb = hexToRgb(value);
    if (rgb) return { ok: true, rgb };
  }

  // rgb() / rgba()
  const rgbMatch =
    /^rgba?\(\s*([\d.]+%?)(?:\s*,\s*|\s+)([\d.]+%?)(?:\s*,\s*|\s+)([\d.]+%?)(?:\s*[,/]\s*[\d.]+%?)?\s*\)$/i.exec(
      value,
    );
  if (rgbMatch) {
    const channels = [rgbMatch[1], rgbMatch[2], rgbMatch[3]].map((token) =>
      token.endsWith('%') ? (Number.parseFloat(token) / 100) * 255 : Number.parseFloat(token),
    );
    if (channels.some((n) => !Number.isFinite(n) || n < 0 || n > 255)) {
      return { ok: false, error: 'RGB channels must be between 0 and 255 (or 0% and 100%).' };
    }
    return { ok: true, rgb: { r: roundChannel(channels[0]), g: roundChannel(channels[1]), b: roundChannel(channels[2]) } };
  }

  // hsl() / hsla()
  const hslMatch =
    /^hsla?\(\s*(-?[\d.]+)(?:deg)?(?:\s*,\s*|\s+)([\d.]+)%(?:\s*,\s*|\s+)([\d.]+)%(?:\s*[,/]\s*[\d.]+%?)?\s*\)$/i.exec(
      value,
    );
  if (hslMatch) {
    const h = Number.parseFloat(hslMatch[1]);
    const s = Number.parseFloat(hslMatch[2]);
    const l = Number.parseFloat(hslMatch[3]);
    if (![h, s, l].every(Number.isFinite) || s < 0 || s > 100 || l < 0 || l > 100) {
      return { ok: false, error: 'HSL saturation and lightness must be between 0% and 100%.' };
    }
    return { ok: true, rgb: hslToRgb(h, s, l) };
  }

  // oklch()
  const oklchMatch =
    /^oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+(-?[\d.]+)(?:deg)?(?:\s*\/\s*[\d.]+%?)?\s*\)$/i.exec(value);
  if (oklchMatch) {
    const rawL = oklchMatch[1];
    const l = rawL.endsWith('%') ? Number.parseFloat(rawL) / 100 : Number.parseFloat(rawL);
    const c = Number.parseFloat(oklchMatch[2]);
    const h = Number.parseFloat(oklchMatch[3]);
    if (![l, c, h].every(Number.isFinite) || l < 0 || l > 1 || c < 0) {
      return { ok: false, error: 'OKLCH lightness runs from 0 to 1, chroma from 0 upward.' };
    }
    const rgb = oklchToRgb(l, c, h);
    if (!rgb) {
      return { ok: false, error: 'That oklch() color is outside the sRGB gamut, so it cannot be shown as HEX/RGB exactly.' };
    }
    return { ok: true, rgb };
  }

  return {
    ok: false,
    error: 'Could not read that color. Try #2F5FD0, #2f5, rgb(47, 95, 208), hsl(223, 62%, 50%), or oklch(0.523 0.171 264).',
  };
}

export function relativeLuminance(rgb: RGB): number {
  const r = srgbToLinear(clamp(rgb.r, 0, 255) / 255);
  const g = srgbToLinear(clamp(rgb.g, 0, 255) / 255);
  const b = srgbToLinear(clamp(rgb.b, 0, 255) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: RGB, b: RGB): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

export function readableInk(rgb: RGB): '#0d1116' | '#ffffff' {
  return relativeLuminance(rgb) > 0.42 ? '#0d1116' : '#ffffff';
}
