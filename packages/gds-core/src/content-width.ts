import type { GdsContentWidthMode } from '@sovereignsquad/gds-theme';

/** Mantine `Container` size for each declared content width mode. */
const CONTENT_WIDTH_CONTAINER_SIZE: Record<Exclude<GdsContentWidthMode, 'auto'>, string> = {
  narrow: 'sm',
  standard: 'md',
  wide: 'xl',
  full: '100%',
};

/**
 * Mantine `Container` size for a content width mode; `auto` resolves to the shell's own default.
 * Any other value (a Mantine size name or a number) passes through.
 */
export function resolveGdsContentContainerSize<T extends string | number>(
  value: GdsContentWidthMode | T,
  autoSize: string | number,
): string | number {
  if (value === 'auto') return autoSize;
  return typeof value === 'string' && value in CONTENT_WIDTH_CONTAINER_SIZE
    ? CONTENT_WIDTH_CONTAINER_SIZE[value as Exclude<GdsContentWidthMode, 'auto'>]
    : value;
}
