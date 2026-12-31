'use client';

import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react';

const subscribeToNothing = () => () => {};

/**
 * Whether this render has to match the server's HTML: on the server and in the render that
 * hydrates it. A component mounted later in the browser never sees `true`, so it can read
 * storage or the document at once.
 */
export function useGdsHydrating(): boolean {
  return useSyncExternalStore(subscribeToNothing, () => false, () => true);
}

/** `useLayoutEffect` in the browser. The server runs neither, and React 18 warns about the layout one. */
export const useBrowserLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;
