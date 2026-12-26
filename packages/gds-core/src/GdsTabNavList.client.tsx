'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** The tab list, which scrolls the current tab into its visible width. */
export function GdsTabNavList({ activeHref, children }: { activeHref?: string; children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = ref.current;
    const current = list?.querySelector('[aria-current="page"]');
    if (!list || !current) return;
    const box = list.getBoundingClientRect();
    const tab = current.getBoundingClientRect();
    // Scrolls the list only; `scrollIntoView` would also move the page.
    if (tab.left < box.left) list.scrollLeft -= box.left - tab.left;
    else if (tab.right > box.right) list.scrollLeft += tab.right - box.right;
  }, [activeHref]);

  return <ul ref={ref}>{children}</ul>;
}
