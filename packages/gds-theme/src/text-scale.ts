/**
 * A pixel size that grows with the accessibility text size (`--gds-text-scale`), for widths and
 * other lengths that do not follow the root font size. A number is read as px. A `rem` or `em`
 * length already follows the root font size and is returned unchanged.
 *
 * For control heights use `--gds-control-height-md-scaled` or `-lg-scaled`, which also hold the
 * 44px target floor.
 */
export function gdsScaleWithText(value: number | string): string {
  if (typeof value === 'string' && /\d(?:r?em)\b/.test(value)) return value;
  return `calc(${typeof value === 'number' ? `${value}px` : value} * var(--gds-text-scale, 1))`;
}
