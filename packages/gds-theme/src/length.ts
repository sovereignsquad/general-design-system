/** Options for {@link resolveGdsLengthPx}. */
export interface GdsLengthPxOptions {
  /** Root font size in px that `rem` resolves against. Defaults to 16, the browser default. */
  rootFontPx?: number;
  /** Value of `var(--mantine-scale)`. Defaults to 1. */
  scale?: number;
}

const factorPattern = /^(-?\d*\.?\d+)(px|rem)?$/;

/**
 * The pixel size of a GDS length token at a given root font size and Mantine scale: `0`, `12px`,
 * `0.75rem`, or a product inside `calc()` such as `calc(0.75rem * var(--mantine-scale))` or
 * `calc(1rem * 0.7023)`. Returns `null` for anything else (sums, `clamp()`, other variables).
 */
export function resolveGdsLengthPx(value: string, { rootFontPx = 16, scale = 1 }: GdsLengthPxOptions = {}): number | null {
  const trimmed = value.trim();
  const body = /^calc\((.*)\)$/.exec(trimmed)?.[1] ?? trimmed;
  let product = 1;
  let unit: 'px' | 'rem' | null = null;

  for (const raw of body.split('*')) {
    const factor = raw.trim();
    if (factor === 'var(--mantine-scale)') {
      product *= scale;
      continue;
    }
    const match = factorPattern.exec(factor);
    if (!match) return null;
    if (match[2]) {
      if (unit) return null;
      unit = match[2] as 'px' | 'rem';
    }
    product *= parseFloat(match[1]);
  }

  if (unit === 'rem') product *= rootFontPx;
  else if (unit === null && product !== 0) return null;
  return Math.round(product * 100) / 100;
}

/** `resolveGdsLengthPx` as display text ("10px"), or the value unchanged when it does not resolve. */
export function formatGdsLengthPx(value: string, options?: GdsLengthPxOptions): string {
  const px = resolveGdsLengthPx(value, options);
  return px === null ? value : `${px}px`;
}
