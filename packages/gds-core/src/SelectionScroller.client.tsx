'use client';

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Box, Group } from '@mantine/core';
import type { GdsSelectionOption } from './ChoiceChip';

const FADE = 'var(--gds-space-xl)';

/**
 * Fades the edge of a horizontal scroller that has more content beyond it, so a chip cut off at
 * the edge reads as "scroll for more". Follows the writing direction.
 */
function useOverflowFade(ref: RefObject<HTMLDivElement | null>) {
  const [edges, setEdges] = useState({ start: false, end: false, rtl: false });

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const update = () => {
      const hidden = element.scrollWidth - element.clientWidth;
      // RTL scrollLeft runs from 0 down to -hidden.
      const scrolled = Math.abs(element.scrollLeft);
      const next = { start: scrolled > 1, end: hidden - scrolled > 1, rtl: getComputedStyle(element).direction === 'rtl' };
      setEdges((current) => (current.start === next.start && current.end === next.end && current.rtl === next.rtl ? current : next));
    };
    update();
    element.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(element);
    if (element.firstElementChild) observer?.observe(element.firstElementChild);
    return () => {
      element.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, [ref]);

  if (!edges.start && !edges.end) return { ...edges, image: undefined };
  const left = edges.rtl ? edges.end : edges.start;
  const right = edges.rtl ? edges.start : edges.end;
  const image = `linear-gradient(to right, ${left ? 'transparent' : 'black'}, black ${FADE}, black calc(100% - ${FADE}), ${right ? 'transparent' : 'black'})`;
  return { ...edges, image };
}

/**
 * The scrolling `radiogroup` behind `PillBar`, `SoftChipGroup` and the other chip groups: roving
 * tabindex, and a faded edge wherever more chips are scrolled out of view.
 */
export function SelectionScroller<T extends string>({
  ariaLabel,
  className,
  options,
  value,
  onChange,
  children,
}: {
  ariaLabel: string;
  className?: string;
  options: GdsSelectionOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  children: ReactNode;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  // Roving tabindex: arrows move selection/focus among enabled radios (wrapping);
  // Home/End jump to the ends. One tab stop per group.
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
    const backward = event.key === 'ArrowLeft' || event.key === 'ArrowUp';
    const home = event.key === 'Home';
    const end = event.key === 'End';
    if (!forward && !backward && !home && !end) {
      return;
    }
    const enabled = options.filter((option) => !option.disabled);
    if (enabled.length === 0) {
      return;
    }
    event.preventDefault();
    const currentIndex = Math.max(
      0,
      enabled.findIndex((option) => option.value === value),
    );
    let nextIndex = currentIndex;
    if (forward) nextIndex = (currentIndex + 1) % enabled.length;
    if (backward) nextIndex = (currentIndex - 1 + enabled.length) % enabled.length;
    if (home) nextIndex = 0;
    if (end) nextIndex = enabled.length - 1;
    const nextValue = enabled[nextIndex].value;
    onChange(nextValue);
    const group = event.currentTarget;
    const radio = group.querySelector<HTMLElement>(`[role="radio"][data-gds-selection-value="${nextValue}"]`);
    radio?.focus();
  };

  const fadeMask = useOverflowFade(scrollerRef);

  return (
    <Box
      ref={scrollerRef}
      role="radiogroup"
      aria-label={ariaLabel}
      className={className}
      onKeyDown={handleKeyDown}
      data-gds-overflow-start={fadeMask.start || undefined}
      data-gds-overflow-end={fadeMask.end || undefined}
      style={{
        maskImage: fadeMask.image,
        WebkitMaskImage: fadeMask.image,
        overflowX: 'auto',
        // The scroller clips on both axes; room for the focus and selection ring keeps it whole.
        padding: 'calc(var(--gds-focus-ring-width) + var(--gds-focus-ring-offset))',
        scrollbarWidth: 'thin',
        WebkitOverflowScrolling: 'touch',
      }}
    >
      <Group gap="inline-gap-xtight" wrap="nowrap" style={{ minWidth: 'max-content' }}>
        {children}
      </Group>
    </Box>
  );
}
