'use client';

import { useEffect, useLayoutEffect, useState } from 'react';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Part of the viewport height above which a header scrolls away with the page. */
const TALL_HEADER = 1 / 3;

const NONE = { height: 0, tall: false };

/**
 * Height in pixels of a shell header's content, or 0 while `enabled` is false. Enlarged header
 * content wraps, and the fixed header needs a height before the page can be laid out below it.
 * `tall` is set where it takes more than a third of the viewport height.
 */
export function useGdsHeaderContentHeight(enabled: boolean) {
  const [content, contentRef] = useState<HTMLElement | null>(null);
  const [measured, setMeasured] = useState(NONE);

  useIsomorphicLayoutEffect(() => {
    if (!enabled || !content) {
      setMeasured(NONE);
      return undefined;
    }
    const measure = () => {
      const height = content.offsetHeight;
      const tall = height > window.innerHeight * TALL_HEADER;
      setMeasured((current) => (current.height === height && current.tall === tall ? current : { height, tall }));
    };
    measure();
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(content);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [enabled, content]);

  return { contentRef, ...measured };
}
