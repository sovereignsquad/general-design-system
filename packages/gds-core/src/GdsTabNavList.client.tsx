'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** The tab list, which keeps the current tab in its visible width. */
export function GdsTabNavList({ activeHref, children }: { activeHref?: string; children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = ref.current;
    if (!list) return undefined;
    const show = () => {
      const current = list.querySelector('[aria-current="page"]');
      if (!current) return;
      const box = list.getBoundingClientRect();
      const tab = current.getBoundingClientRect();
      // Scrolls the list only; `scrollIntoView` would also move the page.
      if (tab.left < box.left) list.scrollLeft -= box.left - tab.left;
      else if (tab.right > box.right) list.scrollLeft += tab.right - box.right;
    };
    show();
    if (typeof ResizeObserver === 'undefined') return undefined;
    // A turned device gives the list another width.
    const observer = new ResizeObserver(show);
    observer.observe(list);
    return () => observer.disconnect();
  }, [activeHref]);

  return <ul ref={ref}>{children}</ul>;
}
