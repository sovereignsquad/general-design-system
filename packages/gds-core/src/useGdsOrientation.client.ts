'use client';

import { useMediaQuery } from '@mantine/hooks';

/** Shape of the viewport: `landscape` when it is wider than high. */
export type GdsOrientation = 'portrait' | 'landscape';

/**
 * The shape of the viewport. The server render and the first client render return `portrait`; the
 * measured value follows after mount and when the device turns. An on-screen keyboard that shrinks
 * the viewport can turn `portrait` into `landscape`; for a phone held sideways check
 * `useGdsViewportHeight() === 'short'` as well.
 *
 * @example
 * ```tsx
 * const sideways = useGdsOrientation() === 'landscape';
 * ```
 */
export function useGdsOrientation(): GdsOrientation {
  return useMediaQuery('(orientation: landscape)', false) ? 'landscape' : 'portrait';
}
