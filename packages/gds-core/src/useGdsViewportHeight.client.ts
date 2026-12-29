'use client';

import { useMediaQuery } from '@mantine/hooks';
import { gdsHeightBreakpointByAlias } from './breakpoints';

/** Height class of the viewport. */
export type GdsViewportHeight = 'short' | 'regular' | 'tall';

/**
 * The height class of the viewport, from `gdsHeightBreakpointByAlias`: `short` (a phone held
 * sideways), `regular` or `tall`. The server render and the first client render return `regular`;
 * the measured value follows after mount.
 *
 * @example
 * ```tsx
 * const short = useGdsViewportHeight() === 'short';
 * ```
 */
export function useGdsViewportHeight(): GdsViewportHeight {
  const short = useMediaQuery(`(max-height: ${gdsHeightBreakpointByAlias.short})`, false);
  const tall = useMediaQuery(`(min-height: ${gdsHeightBreakpointByAlias.tall})`, false);
  return short ? 'short' : tall ? 'tall' : 'regular';
}
