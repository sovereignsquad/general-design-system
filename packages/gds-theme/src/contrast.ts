/**
 * Consumer WCAG contrast checker.
 *
 * Surfaces the same WCAG 2.x contrast math GDS uses in CI
 * (`verify:token-contrast-scoring`) as a small, pure, server-safe API so a
 * consumer can validate *their own* token pairs — brand colors, custom surface
 * tokens — against the WCAG AA/AAA thresholds before shipping, instead of
 * eyeballing them or re-implementing the formula.
 *
 * Pure data: no React, no DOM. Accepts `#hex` (3- or 6-digit) and
 * `rgb()`/`rgba()` strings; a translucent foreground is composited over the
 * background (or white) so the scored color is the one a user actually sees.
 * Verdicts compare the unrounded ratio; two-decimal values are for display.
 */

import { roundContrastRatio, wcagLuminance, wcagRatio } from './wcag';

/** WCAG conformance level: `'AA'` (4.5:1 / 3:1) or `'AAA'` (7:1 / 4.5:1). */
export type GdsContrastLevel = 'AA' | 'AAA';

/** Text size bucket: `'normal'` (< 18pt / < 14pt bold) or `'large'`. */
export type GdsContrastTextSize = 'normal' | 'large';

/** Outcome of a single `checkGdsContrast` call: the measured ratio, the threshold, and whether it passes. */
export interface GdsContrastResult {
  /** WCAG contrast ratio, 1–21, rounded to 2 decimals for display. */
  ratio: number;
  /** The unrounded ratio, the value `passes` is decided from. */
  exactRatio: number;
  /** The threshold the pair was checked against for the given level + size. */
  required: number;
  /** `true` when `exactRatio >= required`. A failing pair can show `ratio === required`. */
  passes: boolean;
  /** The level checked. */
  level: GdsContrastLevel;
  /** The text size checked. */
  size: GdsContrastTextSize;
}

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

const THRESHOLDS: Record<GdsContrastLevel, Record<GdsContrastTextSize, number>> = {
  AA: { normal: 4.5, large: 3 },
  AAA: { normal: 7, large: 4.5 },
};

function parseColor(value: string): Rgba | null {
  if (typeof value !== 'string') return null;
  const v = value.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
  }
  const rgba = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)\s*(?:[,/]\s*([\d.]+))?\s*\)$/i.exec(v);
  if (rgba) {
    return { r: +rgba[1], g: +rgba[2], b: +rgba[3], a: rgba[4] === undefined ? 1 : +rgba[4] };
  }
  return null;
}

function composite(fg: Rgba, bg: Rgba): Rgba {
  const a = fg.a;
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
    a: 1,
  };
}

/**
 * Returns the WCAG 2.x contrast ratio (1–21, rounded to 2 decimals) between a
 * foreground and background color. A translucent foreground (`rgba(...)` with
 * alpha < 1) is composited over the background before scoring, so the ratio
 * reflects what a user actually sees.
 *
 * The result is a display value. To compare against a threshold, use
 * {@link checkGdsContrast} or {@link getGdsExactContrastRatio}: 4.4989:1 returns `4.5` here.
 *
 * @throws if either color cannot be parsed (`#hex`, `rgb()`, `rgba()` only).
 *
 * @example
 * ```ts
 * getGdsContrastRatio('#767676', '#ffffff'); // 4.54
 * ```
 */
export function getGdsContrastRatio(foreground: string, background: string): number {
  return roundContrastRatio(measureRatio('getGdsContrastRatio', foreground, background));
}

/**
 * Returns the unrounded WCAG 2.x contrast ratio (1–21), parsing and compositing exactly as
 * {@link getGdsContrastRatio} does. Use this value for pass/fail decisions.
 *
 * @throws if either color cannot be parsed (`#hex`, `rgb()`, `rgba()` only).
 *
 * @example
 * ```ts
 * getGdsExactContrastRatio('#0078d7', '#ffffff') >= 4.5; // false (4.4989…)
 * ```
 */
export function getGdsExactContrastRatio(foreground: string, background: string): number {
  return measureRatio('getGdsExactContrastRatio', foreground, background);
}

/**
 * Returns the WCAG 2.x relative luminance (0–1) of a color. A translucent color is composited
 * over `background` (white by default) first.
 *
 * @throws if either color cannot be parsed (`#hex`, `rgb()`, `rgba()` only).
 *
 * @example
 * ```ts
 * getGdsRelativeLuminance('#ffffff'); // 1
 * ```
 */
export function getGdsRelativeLuminance(color: string, background = '#ffffff'): number {
  const parsed = parseColor(color);
  const bg = parseColor(background);
  if (!parsed) throw new Error(`getGdsRelativeLuminance: could not parse color "${color}".`);
  if (!bg) throw new Error(`getGdsRelativeLuminance: could not parse background color "${background}".`);
  return wcagLuminance(parsed.a < 1 ? composite(parsed, bg) : parsed);
}

function measureRatio(caller: string, foreground: string, background: string): number {
  const bg = parseColor(background);
  const fgRaw = parseColor(foreground);
  if (!bg) throw new Error(`${caller}: could not parse background color "${background}".`);
  if (!fgRaw) throw new Error(`${caller}: could not parse foreground color "${foreground}".`);

  const fg = fgRaw.a < 1 ? composite(fgRaw, bg) : fgRaw;
  return wcagRatio(wcagLuminance(fg), wcagLuminance(bg));
}

/**
 * Checks a foreground/background pair against a WCAG threshold and reports the
 * ratio, the required minimum, and whether it passes. Defaults to the GDS
 * baseline: **AA, normal text (4.5:1)** — the same bar `verify:token-contrast-scoring`
 * hard-gates GDS's own readable-text token pairs at.
 *
 * Thresholds: AA `normal` 4.5 / `large` 3; AAA `normal` 7 / `large` 4.5.
 *
 * @example
 * ```ts
 * checkGdsContrast('#5f6d82', '#eef2ff');
 * // { ratio: 4.7, exactRatio: 4.69…, required: 4.5, passes: true, level: 'AA', size: 'normal' }
 * ```
 */
export function checkGdsContrast(
  foreground: string,
  background: string,
  options: { level?: GdsContrastLevel; size?: GdsContrastTextSize } = {},
): GdsContrastResult {
  const level = options.level ?? 'AA';
  const size = options.size ?? 'normal';
  const required = THRESHOLDS[level][size];
  const exactRatio = getGdsExactContrastRatio(foreground, background);
  return { ratio: roundContrastRatio(exactRatio), exactRatio, required, passes: exactRatio >= required, level, size };
}

/** Options for {@link pickGdsAutoForeground}. */
export interface GdsAutoForegroundOptions {
  /** WCAG conformance level to require; defaults to `'AA'`. */
  level?: GdsContrastLevel;
  /** Text size bucket to require; defaults to `'normal'` (the stricter 4.5:1 bar — a badge's foreground is usually a label or icon, not a decorative fill). */
  size?: GdsContrastTextSize;
  /** Candidate foreground colors to try, in preference order; defaults to `['#ffffff', '#000000']`. */
  candidates?: string[];
}

/**
 * Picks a foreground color that reads clearly against `background`, trying
 * each of `options.candidates` in order and returning the first one that
 * clears the requested WCAG threshold. If none clear the bar outright (a rare
 * mid-luminance `background`), returns whichever candidate scored the highest
 * ratio, so a badge's text/icon is always the *best available* choice rather
 * than an arbitrary default.
 *
 * This exists because neither of the two obvious alternatives works for GDS's
 * token system: Mantine's own `autoContrast` is a structural dead end for
 * `var(--gds-*, fallback)` colors (`isLightColor` returns `false` for any
 * `var(...)` input, so it can never even attempt a real comparison), and
 * `getGdsContrastRatio` — while it does the correct math — throws on
 * unparseable input, which would crash a badge render over a caller-supplied
 * color GDS doesn't control. This function never throws: an unparseable
 * `background` (or an unparseable candidate) falls back to the first
 * candidate rather than propagating the error.
 *
 * @example
 * ```ts
 * pickGdsAutoForeground('#155724'); // '#ffffff' — white clears AA on that dark green
 * pickGdsAutoForeground('#f5f5f5'); // '#000000' — black clears AA on that near-white
 * pickGdsAutoForeground('not-a-color'); // '#ffffff' — unparseable input, safe default
 * ```
 */
export function pickGdsAutoForeground(background: string, options: GdsAutoForegroundOptions = {}): string {
  const level = options.level ?? 'AA';
  const size = options.size ?? 'normal';
  const candidates = options.candidates ?? ['#ffffff', '#000000'];
  const required = THRESHOLDS[level][size];

  let best = candidates[0];
  let bestRatio = -1;

  for (const candidate of candidates) {
    let ratio: number;
    try {
      ratio = getGdsExactContrastRatio(candidate, background);
    } catch {
      return candidates[0];
    }
    if (ratio >= required) {
      return candidate;
    }
    if (ratio > bestRatio) {
      bestRatio = ratio;
      best = candidate;
    }
  }

  return best;
}
