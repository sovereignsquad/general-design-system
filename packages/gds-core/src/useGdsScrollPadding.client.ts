'use client';

import { useEffect } from 'react';

/**
 * Keeps fragment jumps, `scrollIntoView` and focused controls clear of a bar fixed to one edge of
 * the page (WCAG 2.4.11): sets the document's scroll padding to the bar's height plus a small gap,
 * and restores the previous value afterwards. `undefined` leaves the document alone.
 */
export function useGdsScrollPadding(edge: 'top' | 'bottom', covered: string | undefined): void {
  useEffect(() => {
    if (!covered) return undefined;
    const property = `scroll-padding-${edge}`;
    const rootStyle = document.documentElement.style;
    const previous = rootStyle.getPropertyValue(property);
    rootStyle.setProperty(property, `calc(${covered} + var(--gds-space-xs, 0.5rem))`);
    return () => {
      if (previous) rootStyle.setProperty(property, previous);
      else rootStyle.removeProperty(property);
    };
  }, [edge, covered]);
}
