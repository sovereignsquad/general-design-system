/** Named icon sizes. Attribute fallbacks; `--gds-icon-size-*` applies through styles.css. */
export const gdsIconSizes = {
  xs: '0.875rem',
  sm: '1rem',
  md: '1.125rem',
  lg: '1.35rem',
  action: '1.25rem',
  xl: '1.5rem',
  '2xl': '1.75rem',
  '3xl': '3.5rem',
} as const;

/** Size attribute and named-size marker for an icon drawn by GDS. */
export function resolveGdsIconSizeProps(size: number | string): { size: string; 'data-gds-icon-size': string | undefined } {
  const named = typeof size === 'string' && Object.hasOwn(gdsIconSizes, size) ? (size as keyof typeof gdsIconSizes) : undefined;
  return { size: typeof size === 'number' ? `${size}px` : named ? gdsIconSizes[named] : size, 'data-gds-icon-size': named };
}
