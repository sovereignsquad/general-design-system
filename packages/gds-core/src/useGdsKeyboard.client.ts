'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { gdsHeightBreakpointByAlias } from './breakpoints';
import { isGdsPinchZoomed } from './pinch-zoom';

/** What {@link useGdsKeyboard} reports. Sizes are CSS pixels of the layout viewport. */
export interface GdsKeyboardState {
  /** True while an on-screen keyboard is open for a focused field. */
  open: boolean;
  /** Distance from the top of the layout viewport to the top of the visible area. */
  visibleTop: number;
  /** Height of the visible area; undefined on the server and until measured. */
  visibleHeight: number | undefined;
  /** How much of the layout viewport is covered from below. */
  inset: number;
}

/** Options for {@link useGdsKeyboard}. */
export interface UseGdsKeyboardOptions {
  /** Set false to stop measuring; defaults to true. */
  enabled?: boolean;
}

/** The store's state: the public one plus what the shell needs to place itself. */
export interface GdsKeyboardSnapshot extends GdsKeyboardState {
  /** The focused text field while the keyboard is open. */
  field: Element | null;
  /** A screen of the `short` height class without the keyboard, wider than high: a phone held sideways. */
  shortLandscape: boolean;
}

// Browser toolbars and a hardware keyboard's accessory row take less than this; keyboards take more.
const KEYBOARD_THRESHOLD_PX = 120;
// Media queries read em against the browser's 16px default. The height without the keyboard is
// compared, which a media query cannot give in a browser that resizes the page.
const SHORT_SCREEN_PX = parseFloat(gdsHeightBreakpointByAlias.short) * 16;
// A tap on a button blurs the field before its click arrives, so the state is held this long.
const BLUR_GRACE_MS = 400;
// Phone browsers can report the new viewport late, or send no event at all.
const LATE_REPORT_MS = [100, 450, 1000];
// iOS can move the visible area later still, with no event.
const WATCH_MS = 250;
const NO_KEYBOARD_INPUTS = new Set(['button', 'checkbox', 'color', 'date', 'datetime-local', 'file', 'hidden', 'image', 'month', 'radio', 'range', 'reset', 'submit', 'time', 'week']);

const CLOSED: GdsKeyboardSnapshot = { open: false, visibleTop: 0, visibleHeight: undefined, inset: 0, field: null, shortLandscape: false };

let lastBlurAt: number | undefined;

function activeElement(): Element | null {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return element;
}

function focusedField(): HTMLElement | null {
  const element = activeElement();
  if (!(element instanceof HTMLElement) || element.getAttribute('inputmode') === 'none') return null;
  if (element instanceof HTMLInputElement) return NO_KEYBOARD_INPUTS.has(element.type) || element.readOnly ? null : element;
  if (element instanceof HTMLTextAreaElement) return element.readOnly ? null : element;
  return element.isContentEditable || element.getAttribute('contenteditable') === 'true' || element.getAttribute('contenteditable') === '' ? element : null;
}

const touch = () => window.matchMedia?.('(pointer: coarse)').matches === true;

/**
 * The visible part of the layout viewport. On a touch screen, a short report that outlives the
 * field that opened the keyboard is stale (seen on iOS) and is read as the whole viewport.
 */
export function readGdsVisibleViewport(): { top: number; height: number } {
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop ?? 0;
  const height = viewport?.height ?? window.innerHeight;
  const stale = lastBlurAt !== undefined
    && Date.now() - lastBlurAt >= BLUR_GRACE_MS
    && window.innerHeight - top - height > KEYBOARD_THRESHOLD_PX
    && !focusedField()
    // A field inside a frame is not visible from here.
    && activeElement()?.tagName !== 'IFRAME'
    && touch();
  return stale ? { top: 0, height: window.innerHeight } : { top, height };
}

const watchers = new Set<() => void>();
let watch: number | undefined;
let watched = '';

function visibleArea(): string {
  const viewport = window.visualViewport;
  return [viewport?.width ?? window.innerWidth, viewport?.height ?? window.innerHeight, viewport?.offsetTop ?? 0, viewport?.scale ?? 1].join(' ');
}

function stopWatch() {
  window.clearInterval(watch);
  watch = undefined;
}

/** One watch for every subscriber: compares the visible area while a touch device's text field has the focus. */
function startWatch() {
  if (watch !== undefined || watchers.size === 0 || !touch() || !focusedField()) return;
  watched = visibleArea();
  watch = window.setInterval(() => {
    if (!focusedField()) {
      stopWatch();
      return;
    }
    const area = visibleArea();
    if (area === watched) return;
    watched = area;
    watchers.forEach((measure) => measure());
  }, WATCH_MS);
}

/**
 * Calls `measure` on every change of the visible viewport or the focus, again for late reports, and
 * for a change without an event while a text field has the focus.
 */
export function subscribeGdsViewport(measure: () => void): () => void {
  let timers: number[] = [];
  const settle = () => {
    measure();
    timers.forEach((timer) => window.clearTimeout(timer));
    timers = LATE_REPORT_MS.map((delay) => window.setTimeout(measure, delay));
  };
  const focus = () => {
    settle();
    startWatch();
  };
  const blur = () => {
    lastBlurAt = Date.now();
    stopWatch();
    settle();
  };
  const targets: Array<[EventTarget | null | undefined, string, () => void]> = [
    [window.visualViewport, 'resize', settle],
    [window.visualViewport, 'scroll', measure],
    [window, 'resize', settle],
    [window, 'orientationchange', settle],
    [window, 'scroll', measure],
    [document, 'focusin', focus],
    [document, 'focusout', blur],
  ];
  targets.forEach(([target, type, listener]) => target?.addEventListener(type, listener, { passive: true }));
  watchers.add(measure);
  startWatch();
  return () => {
    watchers.delete(measure);
    if (watchers.size === 0) stopWatch();
    timers.forEach((timer) => window.clearTimeout(timer));
    targets.forEach(([target, type, listener]) => target?.removeEventListener(type, listener));
  };
}

/**
 * Returns a page that has nothing to scroll to its top whenever the browser leaves it scrolled. The
 * page stays where it is while a text field has the focus, while pinch-zoomed, and when it holds more
 * than its `main` region.
 */
export function keepGdsPageAtTop(): () => void {
  const rest = () => {
    if (!(window.scrollY > 0) || focusedField() || isGdsPinchZoomed()) return;
    const root = document.documentElement;
    // iOS can report either height without the status bar.
    const page = Math.max(root.clientHeight, document.querySelector('main')?.offsetHeight ?? 0);
    if (root.scrollHeight - page <= 1) window.scrollTo(0, 0);
  };
  rest();
  const unsubscribeViewport = subscribeGdsViewport(rest);
  // Coming back from the background sends no scroll or resize.
  window.addEventListener('pageshow', rest);
  document.addEventListener('visibilitychange', rest);
  // The keyboard's closing animation can scroll the page late.
  const late = LATE_REPORT_MS.map((delay) => window.setTimeout(rest, delay));
  return () => {
    unsubscribeViewport();
    window.removeEventListener('pageshow', rest);
    document.removeEventListener('visibilitychange', rest);
    late.forEach((timer) => window.clearTimeout(timer));
  };
}

let snapshot = CLOSED;
// The visible height with no keyboard, for the current window width.
let full: { width: number; height: number } | undefined;
const listeners = new Set<() => void>();
let unsubscribe: (() => void) | undefined;

function writeDocument() {
  const root = document.documentElement;
  if (snapshot.open) {
    root.setAttribute('data-gds-keyboard', 'open');
    root.style.setProperty('--gds-visible-viewport-top', `${snapshot.visibleTop}px`);
    root.style.setProperty('--gds-visible-viewport-height', `${snapshot.visibleHeight}px`);
  } else {
    root.removeAttribute('data-gds-keyboard');
    root.style.removeProperty('--gds-visible-viewport-top');
    root.style.removeProperty('--gds-visible-viewport-height');
  }
}

function detect(): Pick<GdsKeyboardSnapshot, 'open' | 'field' | 'shortLandscape'> {
  const field = focusedField();
  // Pinch zoom shrinks the visual viewport too: keep the last answer while a field has focus.
  if (isGdsPinchZoomed()) return field && snapshot.open ? { open: true, field, shortLandscape: snapshot.shortLandscape } : { open: false, field: null, shortLandscape: false };
  const { height } = readGdsVisibleViewport();
  const width = window.innerWidth;
  const whole = Math.max(window.innerHeight, height);
  const held = !field && snapshot.open && lastBlurAt !== undefined && Date.now() - lastBlurAt < BLUR_GRACE_MS;
  if (!full || full.width !== width) {
    // Turning the phone with the keyboard up leaves no keyboard-free height for the new width, and
    // a browser that resizes the page reports none: the keyboard is taken to be still open.
    full = { width, height: snapshot.open && field ? Math.max(whole, height + KEYBOARD_THRESHOLD_PX + 1) : whole };
  } else {
    full.height = field || held ? Math.max(full.height, whole) : whole;
  }
  const open = touch() && Boolean(field || held) && full.height - height > KEYBOARD_THRESHOLD_PX;
  return {
    open,
    field: open ? field ?? snapshot.field : null,
    shortLandscape: open && full.width > full.height && full.height <= SHORT_SCREEN_PX,
  };
}

function measure() {
  const visible = readGdsVisibleViewport();
  const next: GdsKeyboardSnapshot = {
    ...detect(),
    visibleTop: Math.round(visible.top),
    visibleHeight: Math.round(visible.height),
    inset: Math.max(0, Math.round(window.innerHeight - visible.top - visible.height)),
  };
  if (isGdsPinchZoomed() && next.open) return;
  if ((Object.keys(next) as Array<keyof GdsKeyboardSnapshot>).every((key) => next[key] === snapshot[key])) return;
  snapshot = next;
  writeDocument();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!unsubscribe) {
    unsubscribe = subscribeGdsViewport(measure);
    measure();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    unsubscribe?.();
    unsubscribe = undefined;
    full = undefined;
    lastBlurAt = undefined;
    snapshot = CLOSED;
    writeDocument();
  };
}

const idle = () => () => {};
const closed = () => CLOSED;

/** The full store state, for GDS shells. */
export function useGdsKeyboardSnapshot(enabled: boolean): GdsKeyboardSnapshot {
  const read = useCallback(() => snapshot, []);
  return useSyncExternalStore(enabled ? subscribe : idle, enabled ? read : closed, closed);
}

/**
 * Reports the on-screen keyboard of a touch device: a focused text field and a visible viewport
 * more than 120px shorter than without it. A mouse or trackpad never reports it open. While any
 * component uses the hook, an open keyboard also sets `data-gds-keyboard="open"` on `<html>`,
 * with `--gds-visible-viewport-top` and `--gds-visible-viewport-height`. A pinch zoom keeps the
 * last values.
 *
 * @example
 * const { open } = useGdsKeyboard();
 * return open ? null : <Legend />;
 */
export function useGdsKeyboard({ enabled = true }: UseGdsKeyboardOptions = {}): GdsKeyboardState {
  const { open, visibleTop, visibleHeight, inset } = useGdsKeyboardSnapshot(enabled);
  return { open, visibleTop, visibleHeight, inset };
}
