'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** Distance from the end, in pixels, that still counts as reading the latest message. */
const END_SLACK = 24;

const savedPositions = new Map<string, { atEnd: boolean; anchor?: Anchor }>();

interface Anchor {
  id: string;
  /** Block offset of the message from the top of the scroll area. */
  offset: number;
}

const messageElements = (viewport: HTMLElement) => [...viewport.querySelectorAll<HTMLElement>('[data-gds-message-id]')];

function readAnchor(viewport: HTMLElement): Anchor | undefined {
  const top = viewport.getBoundingClientRect().top;
  const first = messageElements(viewport).find((element) => element.getBoundingClientRect().bottom > top);
  return first ? { id: first.dataset.gdsMessageId!, offset: first.getBoundingClientRect().top - top } : undefined;
}

function restoreAnchor(viewport: HTMLElement, anchor: Anchor) {
  const element = messageElements(viewport).find((candidate) => candidate.dataset.gdsMessageId === anchor.id);
  if (element) viewport.scrollTop += element.getBoundingClientRect().top - viewport.getBoundingClientRect().top - anchor.offset;
}

const typing = () => document.activeElement?.matches('input, textarea, [contenteditable]:not([contenteditable="false"])') === true;

/**
 * Keeps the reader's place in a scroll area whose content changes: at the end it follows the end,
 * elsewhere it holds the first visible `data-gds-message-id` where it was.
 */
export function useReadingPosition(enabled: boolean, restoreKey?: string) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [atEnd, setAtEnd] = useState(true);
  const position = useRef<{ atEnd: boolean; anchor?: Anchor }>({ atEnd: true });
  const sizes = useRef('');

  const remember = () => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    // A size change is not the reader scrolling: the scroll event of an earlier move to the end
    // can arrive after the area shrank, before the resize observer runs.
    const size = `${viewport.clientHeight} ${viewport.scrollHeight}`;
    if (position.current.atEnd && sizes.current && sizes.current !== size) viewport.scrollTop = viewport.scrollHeight;
    sizes.current = size;
    const end = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <= END_SLACK;
    position.current = { atEnd: end, anchor: readAnchor(viewport) };
    if (restoreKey) savedPositions.set(restoreKey, position.current);
    setAtEnd(end);
  };
  const hold = () => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    if (position.current.atEnd) viewport.scrollTop = viewport.scrollHeight;
    else if (position.current.anchor) restoreAnchor(viewport, position.current.anchor);
    remember();
  };
  /** Goes to the end and follows it again. */
  const follow = () => {
    position.current = { atEnd: true };
    hold();
  };
  const toEnd = () => {
    follow();
    // Focus stays in a text field, so that the on-screen keyboard stays open.
    if (!typing()) viewportRef.current?.focus();
  };

  useLayoutEffect(() => {
    position.current = (restoreKey ? savedPositions.get(restoreKey) : undefined) ?? { atEnd: true };
  }, [restoreKey]);
  useLayoutEffect(() => {
    if (enabled) hold();
  });
  // Images, fonts, a rotation and the keyboard change sizes without a render.
  const holdRef = useRef(hold);
  holdRef.current = hold;
  useEffect(() => {
    if (!enabled || !contentRef.current || !viewportRef.current || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => holdRef.current());
    observer.observe(contentRef.current);
    observer.observe(viewportRef.current);
    return () => observer.disconnect();
  }, [enabled]);

  /** Stops following, so content that grows under the reader does not move them. */
  const unpin = () => {
    const viewport = viewportRef.current;
    if (viewport) position.current = { atEnd: false, anchor: readAnchor(viewport) };
  };

  /** Brings `element` into view, in the scroll area or in the page, and focuses it. */
  const show = (element: HTMLElement) => {
    const viewport = enabled ? viewportRef.current : null;
    if (viewport) {
      const area = viewport.getBoundingClientRect();
      const box = element.getBoundingClientRect();
      position.current = { atEnd: false };
      viewport.scrollTop += box.top - area.top - Math.max(0, (area.height - box.height) / 2);
      remember();
      element.scrollIntoView?.({ block: 'nearest' });
    } else {
      element.scrollIntoView?.({ block: element.offsetHeight > window.innerHeight ? 'start' : 'center' });
    }
    if (typing()) return;
    element.tabIndex = -1;
    element.addEventListener('blur', () => element.removeAttribute('tabindex'), { once: true });
    element.focus({ preventScroll: true });
  };

  return { viewportRef, contentRef, atEnd, remember, follow, toEnd, unpin, show };
}
