'use client';

import { useCallback, useEffect, useState, type CSSProperties } from 'react';

/** Options for {@link useGdsViewportFill}. */
export interface UseGdsViewportFillOptions {
  /** Set false to stop measuring; defaults to true. */
  enabled?: boolean;
  /**
   * Least height of the region, in px or as a CSS length, returned in `style`. When less room is
   * left the region keeps this height and the page scrolls. The named value is
   * `var(--gds-layout-pane-min-height)`.
   */
  minHeight?: number | string;
}

/**
 * Measures the height left between an element's top and the bottom of the visible viewport,
 * following the on-screen keyboard and the browser bars through `visualViewport`. Attach `ref`
 * to the region and apply `height` to it; `height` is undefined on the server and until measured,
 * so give the region a `dvh` height as its starting value. `keyboardInset` is how much of the
 * layout viewport is covered from below, usually by the on-screen keyboard. A pinch zoom keeps the
 * last values. `style` holds both heights, with the full viewport until measured; `height` itself is the
 * room left, whatever `minHeight` says.
 *
 * @example
 * const { ref, style } = useGdsViewportFill({ minHeight: 'var(--gds-layout-pane-min-height)' });
 * return <div ref={ref} style={{ ...style, overflowY: 'auto' }}>...</div>;
 */
export function useGdsViewportFill<T extends HTMLElement = HTMLDivElement>({ enabled = true, minHeight }: UseGdsViewportFillOptions = {}) {
  const [node, setNode] = useState<T | null>(null);
  const [height, setHeight] = useState<number>();
  const [keyboardInset, setKeyboardInset] = useState(0);
  const ref = useCallback((element: T | null) => setNode(element), []);

  useEffect(() => {
    if (!enabled || !node) {
      setHeight(undefined);
      setKeyboardInset(0);
      return undefined;
    }
    const viewport = window.visualViewport;
    const measure = () => {
      if (viewport && viewport.scale > 1.01) return;
      const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
      setHeight(Math.max(0, Math.round(bottom - Math.max(0, node.getBoundingClientRect().top))));
      setKeyboardInset(Math.max(0, Math.round(window.innerHeight - bottom)));
    };
    measure();
    const targets: Array<[EventTarget | null | undefined, string]> = [
      [viewport, 'resize'], [viewport, 'scroll'], [window, 'resize'], [window, 'scroll'],
    ];
    targets.forEach(([target, type]) => target?.addEventListener(type, measure, { passive: true }));
    return () => targets.forEach(([target, type]) => target?.removeEventListener(type, measure));
  }, [enabled, node]);

  const style: CSSProperties = { height: height ?? 'var(--gds-viewport-height, 100dvh)', minHeight };

  return { ref, height, keyboardInset, style };
}
