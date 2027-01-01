'use client';

import { useSyncExternalStore } from 'react';
import { gdsLayoutClassQuery, type GdsLayoutClass } from './breakpoints';

export type { GdsLayoutClass } from './breakpoints';

const matches = (query: string) => window.matchMedia?.(query).matches === true;

function read(): GdsLayoutClass {
  return matches(gdsLayoutClassQuery.full) ? 'full' : matches(gdsLayoutClassQuery.split) ? 'split' : 'stack';
}

function subscribe(onChange: () => void) {
  const lists = Object.values(gdsLayoutClassQuery).map((query) => window.matchMedia?.(query));
  lists.forEach((list) => list?.addEventListener('change', onChange));
  return () => lists.forEach((list) => list?.removeEventListener('change', onChange));
}

/**
 * The layout class of the viewport, from its width, height and orientation: `stack`, `split` or
 * `full` (see `gdsLayoutClassQuery`). The server render and hydration return `stack`; the measured
 * value follows before the first paint of the hydrated page, and when the device turns.
 *
 * Use it for behaviour. To place parts of a page use `GdsPaneLayout` and
 * `DiscoveryShell navigation="adaptive"`, which are right from the first paint of server markup.
 *
 * @example
 * ```tsx
 * const columns = useGdsLayoutClass() === 'stack' ? 1 : 3;
 * ```
 */
export function useGdsLayoutClass(): GdsLayoutClass {
  return useSyncExternalStore(subscribe, read, () => 'stack');
}
