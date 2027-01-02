'use client';

import { ActionIcon, Box, Group, Loader, Text, VisuallyHidden } from '@mantine/core';
import { useGdsReducedMotion, useGdsTranslation } from '@sovereignsquad/gds-theme';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { GDS_ERROR_TEXT_COLOR } from './error-text';
import { GdsIcons } from './icons';
import { isGdsPinchZoomed } from './pinch-zoom';

/** Indicator travel in pixels at which releasing starts a refresh. Travel is half the finger distance. */
export const GDS_PULL_THRESHOLD = 70;
/** Largest indicator travel in pixels. */
export const GDS_PULL_MAX = 120;

/** Finger movement in pixels ignored before a gesture's direction is read. */
const DIRECTION_SLOP = 3;

const BLOCKED_SURFACES = [
  'input', 'textarea', 'select', 'form', 'dialog', '[contenteditable]:not([contenteditable="false"])',
  '[role="dialog"]', '[role="alertdialog"]', '[role="menu"]', '[role="listbox"]', '[role="combobox"]',
  '[role="textbox"]', '[role="slider"]', '.leaflet-container', '[data-gds-pull-ignore]',
].join(',');

const NON_TYPING_INPUTS = new Set(['button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit']);

/** Indicator travel in pixels for a downward finger distance. */
export function gdsPullOffset(distance: number): number {
  return distance <= 0 ? 0 : Math.min(GDS_PULL_MAX, Math.round(distance * 0.5));
}

function isTyping(element: Element | null): boolean {
  if (!element) return false;
  if (element instanceof HTMLInputElement) return !NON_TYPING_INPUTS.has(element.type);
  return element.matches('textarea, select, [contenteditable]:not([contenteditable="false"])');
}

/** Whether every element from `target` up to `boundary` (or the document root) is scrolled to its top. */
function isAtTop(target: Element, boundary: Element | null): boolean {
  for (let node: Element | null = target; node; node = node.parentElement) {
    if (node.scrollTop > 0) return false;
    if (node === boundary) return true;
  }
  return true;
}

type Reload = () => unknown;

const ReloadRegistry = createContext<((reload: { current: Reload }) => () => void) | null>(null);

/**
 * Adds a reload to the nearest {@link GdsPullToRefresh} for as long as the component is mounted.
 *
 * A refresh runs `onRefresh` and every registered reload together, and ends when all of them
 * have settled. A rejected one is reported as a failed refresh. The latest `reload` of each
 * render is the one called. Without a `GdsPullToRefresh` above, the hook does nothing.
 *
 * @example
 * ```tsx
 * function Messages() {
 *   const { items, reload } = useMessages();
 *   useGdsRefreshReload(reload);
 *   return <MessageList items={items} />;
 * }
 * ```
 */
export function useGdsRefreshReload(reload: () => unknown): void {
  const register = useContext(ReloadRegistry);
  const latest = useRef(reload);
  latest.current = reload;
  useEffect(() => register?.(latest), [register]);
}

/** Props for {@link GdsPullToRefresh}. */
export interface GdsPullToRefreshProps {
  /**
   * Reloads the content. The indicator stays until the returned promise settles, and no second
   * refresh starts before then. A rejection is announced as a failure and passed to `onRefreshError`.
   * Omit it when the children register their own reloads with `useGdsRefreshReload`.
   */
  onRefresh?: () => unknown;
  /** The refreshable content, usually a list. */
  children: ReactNode;
  /** Header above the list. A pull that starts here counts even when the list is scrolled. */
  header?: ReactNode;
  /** Bounds the list height and makes it the scroll container. Without it the page scrolls. */
  maxBodyHeight?: string | number;
  /** Shows the refreshing state for a refresh started elsewhere, and blocks a new one while `true`. */
  refreshing?: boolean;
  /**
   * `shown` (the default) gives the refresh button its place beside the header with a mouse. `focus`
   * hides it until the keyboard reaches it, as on a touch screen, so a list without a header starts
   * at the top: use it where the application has its own refresh button.
   */
  refreshControl?: 'shown' | 'focus';
  /** Turns off the gesture and the refresh control. */
  disabled?: boolean;
  /** Called with the rejection reason when `onRefresh` fails. */
  onRefreshError?: (error: unknown) => void;
  /** Accessible name of the scrolling list when `maxBodyHeight` is set. Localized "List" by default. */
  bodyLabel?: string;
  /** Accessible name of the refresh control. Localized "Refresh" by default. */
  refreshLabel?: string;
  /** Announced when a refresh starts. */
  refreshingLabel?: string;
  /** Announced when a refresh ends. */
  refreshedLabel?: string;
  /** Shown and announced when a refresh fails. */
  failedLabel?: string;
}

/**
 * Pull to refresh for touch screens, with a refresh button for keyboard, mouse and screen readers.
 * On touch-only pointers, and with `refreshControl="focus"`, the button is visually hidden until it is
 * focused from a keyboard.
 *
 * A pull starts on the header, or on a list whose scroll containers are all at their top. It never
 * starts while a text field has focus, or on a form, field, dialog, menu, listbox, combobox,
 * slider, map or an element marked `data-gds-pull-ignore`, or while the page is pinch-zoomed. A
 * sideways or upward first movement ends the gesture. Releasing past the threshold calls
 * `onRefresh`, and every reload registered with `useGdsRefreshReload`, once.
 *
 * `--gds-pull-to-refresh-offset`, readable inside the content, is the height of the header row and
 * a failure message above it, so a page that fills the screen can leave them room. The indicator
 * is not counted: it pushes the content down while it shows.
 *
 * Under `prefers-reduced-motion` the content does not follow the finger and nothing spins.
 *
 * @example
 * ```tsx
 * <GdsPullToRefresh header={<Title order={2}>Inbox</Title>} onRefresh={reload} maxBodyHeight="60dvh">
 *   <MessageList />
 * </GdsPullToRefresh>
 * ```
 */
export function GdsPullToRefresh({
  onRefresh, children, header, maxBodyHeight, refreshing = false, refreshControl = 'shown', disabled = false, onRefreshError,
  bodyLabel, refreshLabel, refreshingLabel, refreshedLabel, failedLabel,
}: GdsPullToRefreshProps) {
  const { t } = useGdsTranslation();
  const { prefersReducedMotion } = useGdsReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const failedRef = useRef<HTMLParagraphElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const runningRef = useRef(false);
  const reloadsRef = useRef(new Set<{ current: Reload }>());
  const register = useCallback((reload: { current: Reload }) => {
    reloadsRef.current.add(reload);
    return () => {
      reloadsRef.current.delete(reload);
    };
  }, []);
  const [offset, setOffset] = useState(0);
  const [running, setRunning] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hasRefreshed, setHasRefreshed] = useState(false);
  const busy = running || refreshing;

  useEffect(() => {
    if (busy) setHasRefreshed(true);
  }, [busy]);

  const refresh = async () => {
    if (runningRef.current || refreshing || disabled) return;
    runningRef.current = true;
    setRunning(true);
    setFailed(false);
    setHasRefreshed(true);
    try {
      const reloads = [onRefresh, ...[...reloadsRef.current].map((reload) => reload.current)];
      // Every reload settles before the refresh ends; the first rejection is the reported one.
      const results = await Promise.allSettled(reloads.map(async (reload) => reload?.()));
      const rejected = results.find((result) => result.status === 'rejected');
      if (rejected) throw rejected.reason;
    } catch (error) {
      setFailed(true);
      onRefreshError?.(error);
    } finally {
      runningRef.current = false;
      setRunning(false);
    }
  };

  // Written to the element: the offset changes nothing this component renders.
  const writeOffset = useCallback(() => {
    const above = (headerRef.current?.offsetHeight ?? 0) + (failedRef.current?.offsetHeight ?? 0);
    bodyRef.current?.style.setProperty('--gds-pull-to-refresh-offset', `${above}px`);
  }, []);
  useLayoutEffect(writeOffset);
  useEffect(() => {
    if (!headerRef.current || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(writeOffset);
    observer.observe(headerRef.current);
    return () => observer.disconnect();
  }, [writeOffset]);

  const latest = useRef({ refresh, busy, disabled, bounded: maxBodyHeight !== undefined });
  latest.current = { refresh, busy, disabled, bounded: maxBodyHeight !== undefined };
  const releaseRef = useRef<(() => void) | null>(null);

  const endGesture = useCallback(() => {
    releaseRef.current?.();
    releaseRef.current = null;
    setOffset(0);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const start = (event: TouchEvent) => {
      endGesture();
      const { busy: isBusy, disabled: isDisabled, bounded } = latest.current;
      const target = event.target;
      if (isBusy || isDisabled || isGdsPinchZoomed() || event.touches.length !== 1 || !(target instanceof Element)) return;
      if (isTyping(document.activeElement) || target.closest(BLOCKED_SURFACES)) return;
      const fromHeader = Boolean(headerRef.current?.contains(target));
      const atTop = () => fromHeader || isAtTop(target, bounded ? bodyRef.current : null);
      if (!atTop()) return;

      const startX = event.touches[0].clientX;
      const startY = event.touches[0].clientY;
      let pulling = false;
      let distance = 0;

      const move = (moveEvent: Event) => {
        const touch = (moveEvent as TouchEvent).touches;
        if (touch.length !== 1 || isGdsPinchZoomed() || (!pulling && moveEvent.defaultPrevented) || !atTop()) {
          endGesture();
          return;
        }
        const dx = touch[0].clientX - startX;
        distance = touch[0].clientY - startY;
        if (!pulling) {
          if (Math.abs(dx) < DIRECTION_SLOP && Math.abs(distance) < DIRECTION_SLOP) {
            // Keeps the browser from starting its own scroll or reload before the direction is known.
            if (distance > 0 && distance >= Math.abs(dx) && moveEvent.cancelable) moveEvent.preventDefault();
            return;
          }
          if (distance <= Math.abs(dx)) {
            endGesture();
            return;
          }
          pulling = true;
        }
        if (distance <= 0) {
          endGesture();
          return;
        }
        if (moveEvent.cancelable) moveEvent.preventDefault();
        setOffset(gdsPullOffset(distance));
      };
      const end = () => {
        const release = pulling && gdsPullOffset(distance) >= GDS_PULL_THRESHOLD;
        endGesture();
        if (release) void latest.current.refresh();
      };

      // Bound to the touched node: its events keep arriving if the list re-renders and detaches it.
      target.addEventListener('touchmove', move, { passive: false });
      target.addEventListener('touchend', end);
      target.addEventListener('touchcancel', endGesture);
      releaseRef.current = () => {
        target.removeEventListener('touchmove', move);
        target.removeEventListener('touchend', end);
        target.removeEventListener('touchcancel', endGesture);
      };
    };

    // A non-passive listener present before the touch lands: without it the browser scrolls
    // without waiting for the handler added in `start`, and `preventDefault` has no effect.
    const holdsScroll = () => {};
    root.addEventListener('touchmove', holdsScroll, { passive: false });
    root.addEventListener('touchstart', start, { passive: true });
    return () => {
      root.removeEventListener('touchmove', holdsScroll);
      root.removeEventListener('touchstart', start);
      releaseRef.current?.();
      releaseRef.current = null;
    };
  }, [endGesture]);

  const controlLabel = refreshLabel ?? t('gds.action.refresh', 'Refresh');
  const busyText = refreshingLabel ?? t('gds.pullToRefresh.refreshing', 'Refreshing…');
  const doneText = refreshedLabel ?? t('gds.pullToRefresh.refreshed', 'Content refreshed');
  const failedText = failedLabel ?? t('gds.pullToRefresh.failed', 'Could not refresh');
  const announcement = busy ? busyText : failed ? failedText : hasRefreshed ? doneText : '';

  const pulling = offset > 0 && !busy;
  const armed = pulling && offset >= GDS_PULL_THRESHOLD;
  const open = pulling || busy;
  const height = !open ? 0 : busy || prefersReducedMotion ? 'var(--gds-control-height-md)' : offset;

  return (
    <Box ref={rootRef} data-gds-pull-to-refresh={busy ? 'refreshing' : armed ? 'armed' : pulling ? 'pulling' : 'idle'}>
      <Group ref={headerRef} justify="space-between" wrap="nowrap" gap="inline-gap" data-gds-pull-header="">
        <Box miw={0} flex={1}>
          <ReloadRegistry.Provider value={register}>{header}</ReloadRegistry.Provider>
        </Box>
        <ActionIcon
          data-gds-pull-control={refreshControl}
          variant="subtle"
          size="var(--gds-control-height-md)"
          aria-label={controlLabel}
          aria-disabled={busy || undefined}
          disabled={disabled}
          onClick={() => void refresh()}
        >
          <GdsIcons.Refresh size="1.25rem" aria-hidden />
        </ActionIcon>
      </Group>
      <Group
        justify="center"
        align="center"
        aria-hidden
        data-gds-pull-indicator=""
        style={{
          height,
          overflow: 'hidden',
          opacity: busy ? 1 : Math.min(1, offset / GDS_PULL_THRESHOLD),
          // No transition while the finger drives the height, or under reduced motion.
          transition: pulling || prefersReducedMotion
            ? undefined
            : 'height var(--gds-motion-duration-fast) var(--gds-motion-ease-standard)',
        }}
      >
        {busy && !prefersReducedMotion ? <Loader size="sm" /> : null}
        {open && !(busy && !prefersReducedMotion) ? (
          <GdsIcons.Refresh
            size="1.25rem"
            style={prefersReducedMotion ? undefined : { transform: `rotate(${Math.round((offset / GDS_PULL_THRESHOLD) * 360)}deg)` }}
          />
        ) : null}
        {busy && prefersReducedMotion ? <Text size="sm">{busyText}</Text> : null}
      </Group>
      <VisuallyHidden role="status">{announcement}</VisuallyHidden>
      {failed && !busy ? <Text ref={failedRef} size="sm" c={GDS_ERROR_TEXT_COLOR} aria-hidden>{failedText}</Text> : null}
      <Box
        ref={bodyRef}
        mah={maxBodyHeight}
        data-gds-pull-body=""
        // A bounded list scrolls, so keyboard users need to focus it (WCAG 2.1.1).
        {...(maxBodyHeight === undefined ? {} : { tabIndex: 0, role: 'group', 'aria-label': bodyLabel ?? t('gds.action.list', 'List') })}
        style={maxBodyHeight === undefined ? undefined : { overflowY: 'auto', overscrollBehaviorY: 'contain' }}
      >
        <ReloadRegistry.Provider value={register}>{children}</ReloadRegistry.Provider>
      </Box>
    </Box>
  );
}
