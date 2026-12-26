'use client';

import { useCallback, useEffect, useState } from 'react';

/** Options for {@link useGdsViewportFill}. */
export interface UseGdsViewportFillOptions {
  /** Set false to stop measuring; defaults to true. */
  enabled?: boolean;
}

/**
 * Measures the height left between an element's top and the bottom of the visible viewport,
 * following the on-screen keyboard and the browser bars through `visualViewport`. Attach `ref`
 * to the region and apply `height` to it; `height` is undefined on the server and until measured,
 * so give the region a `dvh` height as its starting value. A pinch zoom keeps the last value.
 *
 * @example
 * const { ref, height } = useGdsViewportFill();
 * return <div ref={ref} style={{ height: height ?? '100dvh' }}>...</div>;
 */
export function useGdsViewportFill<T extends HTMLElement = HTMLDivElement>({ enabled = true }: UseGdsViewportFillOptions = {}) {
  const [node, setNode] = useState<T | null>(null);
  const [height, setHeight] = useState<number>();
  const ref = useCallback((element: T | null) => setNode(element), []);

  useEffect(() => {
    if (!enabled || !node) {
      setHeight(undefined);
      return undefined;
    }
    const viewport = window.visualViewport;
    const measure = () => {
      if (viewport && viewport.scale > 1.01) return;
      const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
      setHeight(Math.max(0, Math.round(bottom - Math.max(0, node.getBoundingClientRect().top))));
    };
    measure();
    const targets: Array<[EventTarget | null | undefined, string]> = [
      [viewport, 'resize'], [viewport, 'scroll'], [window, 'resize'], [window, 'scroll'],
    ];
    targets.forEach(([target, type]) => target?.addEventListener(type, measure, { passive: true }));
    return () => targets.forEach(([target, type]) => target?.removeEventListener(type, measure));
  }, [enabled, node]);

  return { ref, height };
}
