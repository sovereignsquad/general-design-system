'use client';

import { useMediaQuery } from '@mantine/hooks';

/** Accuracy of the primary pointer: a finger is `coarse`, a mouse, trackpad or pen is `fine`. */
export type GdsPointer = 'coarse' | 'fine';

/**
 * The accuracy of the device's primary pointer. The server render and the first client render
 * return `fine`; the measured value follows after mount, and follows a change of pointer. A device
 * with a touch screen and a mouse can report `fine`, so keep touch targets at full size either way.
 *
 * @example
 * ```tsx
 * const touch = useGdsPointer() === 'coarse';
 * ```
 */
export function useGdsPointer(): GdsPointer {
  return useMediaQuery('(pointer: coarse)', false) ? 'coarse' : 'fine';
}
