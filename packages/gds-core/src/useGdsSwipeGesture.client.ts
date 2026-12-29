'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type PointerEvent } from 'react';

/** Sideways finger travel in pixels at which releasing counts as a swipe. */
export const GDS_SWIPE_THRESHOLD = 48;
/** Largest distance in pixels the surface follows the finger. */
const SWIPE_MAX = 96;
/** Finger movement in pixels ignored before a gesture's direction is read. */
const DIRECTION_SLOP = 8;

/** Controls that use a sideways drag themselves. */
const DRAG_CONTROLS = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="slider"], .leaflet-container';

const isZoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;

const subscribeZoom = (onChange: () => void) => {
  window.visualViewport?.addEventListener('resize', onChange);
  return () => window.visualViewport?.removeEventListener('resize', onChange);
};
const noSubscription = () => () => {};

/** Whether the page is pinch-zoomed. Reads `false` while `enabled` is off. */
export function useGdsPinchZoomed(enabled = true): boolean {
  return useSyncExternalStore(enabled ? subscribeZoom : noSubscription, () => enabled && isZoomed(), () => false);
}

/** Whether a drag starting on `target` belongs to a control or a sideways scroll area inside `surface`. */
function isDraggable(target: Element, surface: Element): boolean {
  for (let node: Element | null = target; node && node !== surface; node = node.parentElement) {
    if (node.matches(DRAG_CONTROLS)) return true;
    if (node.scrollWidth > node.clientWidth && /auto|scroll/.test(getComputedStyle(node).overflowX)) return true;
  }
  return false;
}

interface Gesture {
  id: number;
  x: number;
  y: number;
  sideways: boolean;
  /** Positive toward the start of the line. */
  inward: number;
}

interface SwipeOptions {
  /** A swipe past the threshold toward the start of the line. */
  onSwipeStart: () => void;
  /** The same toward the end of the line. */
  onSwipeEnd?: () => void;
  /** The surface also follows the finger toward the end of the line, not toward the start. */
  reversed?: boolean;
  /** The page is pinch-zoomed: every touch is left to the browser. */
  zoomed: boolean;
}

/**
 * One-finger sideways swipe on a touch or pen pointer. A second finger cancels it, a pinch zoomed
 * page is left alone, and the click that follows a swipe is dropped.
 */
export function useGdsSwipeGesture({ onSwipeStart, onSwipeEnd, reversed = false, zoomed }: SwipeOptions) {
  const gesture = useRef<Gesture | null>(null);
  const swiped = useRef(false);
  const unwatch = useRef<(() => void) | null>(null);
  const [offset, setOffset] = useState(0);

  const end = useCallback(() => {
    gesture.current = null;
    unwatch.current?.();
    unwatch.current = null;
    setOffset(0);
  }, []);
  useEffect(() => end, [end]);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    // Menus render in a portal, and their events still arrive here.
    const target = event.target as Element;
    if (!event.currentTarget.contains(target)) {
      swiped.current = false;
      return;
    }
    if (!event.isPrimary) {
      end();
      return;
    }
    swiped.current = false;
    if (event.pointerType === 'mouse' || isZoomed() || isDraggable(target, event.currentTarget)) return;
    end();
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, sideways: false, inward: 0 };
    // A second finger can land anywhere on the page.
    const cancelOnSecondPointer = (other: globalThis.PointerEvent) => {
      if (other.pointerId !== gesture.current?.id) end();
    };
    document.addEventListener('pointerdown', cancelOnSecondPointer, true);
    unwatch.current = () => document.removeEventListener('pointerdown', cancelOnSecondPointer, true);
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.sideways) {
      if (Math.abs(dx) < DIRECTION_SLOP && Math.abs(dy) < DIRECTION_SLOP) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        end();
        return;
      }
      current.sideways = true;
      swiped.current = true;
    }
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    current.inward = rtl ? dx : -dx;
    const travel = Math.max(0, Math.min(SWIPE_MAX, reversed ? -current.inward : current.inward));
    setOffset(travel * (reversed ? -1 : 1) * (rtl ? 1 : -1));
  };

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    end();
    if (!current.sideways) return;
    if (current.inward >= GDS_SWIPE_THRESHOLD) onSwipeStart();
    else if (current.inward <= -GDS_SWIPE_THRESHOLD) onSwipeEnd?.();
  };

  // A tap that follows a swipe must not open a link or press a button. A keyboard click has no detail.
  const onClickCapture = (event: MouseEvent) => {
    if (!swiped.current || event.detail === 0) return;
    swiped.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  return {
    offset,
    // Vertical scrolling and pinch zoom stay with the browser; a zoomed page also pans sideways.
    touchAction: zoomed ? undefined : 'pan-y pinch-zoom',
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: end, onClickCapture },
  };
}
