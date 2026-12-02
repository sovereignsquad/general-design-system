'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';

/** How the current location was reached, in the History API's terms (react-router's `useNavigationType`). */
export type GdsNavigationType = 'POP' | 'PUSH' | 'REPLACE';

/** Props for {@link GdsRouteScroll}. Pass the router's current location; the component renders nothing. */
export interface GdsRouteScrollProps {
  /** Current path, without the hash. */
  pathname: string;
  /** Current hash including `#`, or an empty string. */
  hash: string;
  /** A key unique to this history entry (react-router's `location.key`). */
  locationKey: string;
  /** How the location was reached; `POP` (Back/Forward) restores the entry's saved position. */
  navigationType: GdsNavigationType;
  /** How long to wait for a hash target or a restored position to render, in ms. Default 3000. */
  waitMs?: number;
  /** After scrolling to a hash target, how long to keep it aligned while the layout above it settles, in ms. Default 1000. */
  settleMs?: number;
}

const STORAGE_KEY = 'gds-route-scroll';
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

function readPositions(): Record<string, number> {
  try {
    return JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

function writePosition(key: string, top: number) {
  try {
    const positions = readPositions();
    positions[key] = top;
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(positions));
  } catch {
    /* storage unavailable: Back starts at the top */
  }
}

// A router gives every document's first entry the same key ("default" in react-router), so the
// saved position is keyed by entry and path: two documents never share a slot.
function positionKey(locationKey: string, pathname: string) {
  return `${locationKey} ${pathname}`;
}

// True when this document was opened by following a link or typing an address, not by a reload
// or Back/Forward. Its first POP is then an arrival, not a return, and has no position to restore.
function documentOpenedByNavigation(): boolean {
  try {
    const [entry] = window.performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    return entry?.type === 'navigate';
  } catch {
    return false;
  }
}

function hashTarget(hash: string): HTMLElement | null {
  if (!hash || hash === '#') return null;
  let id = hash.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch {
    /* keep the raw id */
  }
  return document.getElementById(id);
}

/**
 * Scroll behaviour for client-side route changes, which the browser does not provide for a
 * single-page app: a new page starts at the top, a `#id` location scrolls to that element once
 * it has rendered and moves focus to it, and Back/Forward return to the position the entry was
 * left at. Render it once inside the router with the current location.
 */
export function GdsRouteScroll({ pathname, hash, locationKey, navigationType, waitMs = 3000, settleMs = 1000 }: GdsRouteScrollProps) {
  const currentKey = useRef(positionKey(locationKey, pathname));
  const firstRun = useRef(true);

  useEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        writePosition(currentKey.current, window.scrollY);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
      window.history.scrollRestoration = previous;
    };
  }, []);

  useIsoLayoutEffect(() => {
    currentKey.current = positionKey(locationKey, pathname);
    const arrival = firstRun.current && documentOpenedByNavigation();
    firstRun.current = false;
    const saved = navigationType === 'POP' && !arrival ? readPositions()[currentKey.current] : undefined;
    const deadline = Date.now() + waitMs;
    let timer = 0;
    let cancelled = false;
    let stopSettling = () => {};

    // Late layout above the target (fonts, lazy content) moves it after the jump; re-align on
    // each resize until the settle period ends or the reader scrolls by hand.
    const keepAligned = (target: HTMLElement) => {
      if (settleMs <= 0 || typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(() => target.scrollIntoView({ block: 'start', behavior: 'auto' }));
      const stop = () => {
        observer.disconnect();
        window.clearTimeout(settleTimer);
        for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) window.removeEventListener(type, stop);
      };
      const settleTimer = window.setTimeout(stop, settleMs);
      for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) window.addEventListener(type, stop, { passive: true });
      observer.observe(document.body);
      stopSettling = stop;
    };

    const attempt = () => {
      if (cancelled) return;
      if (saved !== undefined) {
        const reachable = document.documentElement.scrollHeight - window.innerHeight >= saved;
        if (reachable || Date.now() >= deadline) {
          window.scrollTo({ left: 0, top: saved, behavior: 'auto' });
          return;
        }
      } else if (hash) {
        const target = hashTarget(hash);
        if (target) {
          target.scrollIntoView({ block: 'start', behavior: 'auto' });
          if (!target.hasAttribute('tabindex') && target.tabIndex < 0) target.setAttribute('tabindex', '-1');
          target.focus({ preventScroll: true });
          keepAligned(target);
          return;
        }
        if (Date.now() >= deadline) return;
      } else {
        window.scrollTo({ left: 0, top: 0, behavior: 'auto' });
        return;
      }
      timer = window.setTimeout(attempt, 50);
    };

    attempt();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      stopSettling();
    };
  }, [pathname, hash, locationKey, navigationType, waitMs, settleMs]);

  return null;
}
