/**
 * WCAG 2.x luminance and contrast math shared by every contrast verdict in this package.
 * Ratios are unrounded: a threshold is a minimum, so rounding happens only for display.
 */

function linearize(channel: number): number {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance (0-1) of opaque 0-255 sRGB channels. */
export function wcagLuminance({ r, g, b }: { r: number; g: number; b: number }): number {
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

/** Unrounded WCAG contrast ratio (1-21) between two relative luminances, in either order. */
export function wcagRatio(first: number, second: number): number {
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

/** Two-decimal display value of a ratio. */
export function roundContrastRatio(ratio: number): number {
  return Math.round(ratio * 100) / 100;
}

/**
 * Display value of a ratio judged against `required`: two decimals, rounded down when rounding
 * to nearest would print a failing ratio as meeting the threshold.
 */
export function displayContrastRatio(ratio: number, required: number): number {
  const rounded = roundContrastRatio(ratio);
  return ratio < required && rounded >= required ? Math.floor(ratio * 100) / 100 : rounded;
}
