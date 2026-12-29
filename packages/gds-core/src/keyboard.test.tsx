import { act, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { DiscoveryShell } from './DiscoveryShell';
import { useGdsKeyboard } from './useGdsKeyboard.client';
import { useGdsViewportFill } from './useGdsViewportFill.client';

const original = { viewport: window.visualViewport, matchMedia: window.matchMedia, width: window.innerWidth, height: window.innerHeight };
let viewport: EventTarget & { height: number; offsetTop: number; scale: number };
let coarse = true;

const windowSize = (width: number, height: number) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: height });
};
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const report = (next: Partial<typeof viewport>) => act(() => {
  Object.assign(viewport, next);
  viewport.dispatchEvent(new Event('resize'));
});
const add = <K extends 'input' | 'textarea' | 'button'>(tag: K, type?: string) => {
  const element = document.createElement(tag);
  if (type) element.setAttribute('type', type);
  element.dataset.added = '';
  document.body.append(element);
  return element;
};
const focus = (element: HTMLElement) => act(() => element.focus());

beforeEach(() => {
  vi.useFakeTimers();
  coarse = true;
  windowSize(390, 844);
  viewport = Object.assign(new EventTarget(), { height: 844, offsetTop: 0, scale: 1 });
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
  window.matchMedia = (query: string) => ({ ...original.matchMedia(query), matches: query === '(pointer: coarse)' && coarse });
});

afterEach(() => {
  document.querySelectorAll('[data-added]').forEach((element) => element.remove());
  window.matchMedia = original.matchMedia;
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: original.viewport });
  windowSize(original.width, original.height);
  vi.useRealTimers();
});

describe('useGdsKeyboard', () => {
  it('opens for a focused field on a touch screen and marks the page', () => {
    const { result, unmount } = renderHook(() => useGdsKeyboard());
    focus(add('textarea'));
    report({ height: 508, offsetTop: 100 });
    expect(result.current).toEqual({ open: true, visibleTop: 100, visibleHeight: 508, inset: 236 });
    expect(document.documentElement).toHaveAttribute('data-gds-keyboard', 'open');
    expect(document.documentElement.style.getPropertyValue('--gds-visible-viewport-height')).toBe('508px');
    expect(document.documentElement.style.getPropertyValue('--gds-visible-viewport-top')).toBe('100px');
    unmount();
    expect(document.documentElement).not.toHaveAttribute('data-gds-keyboard');
    expect(document.documentElement.style.getPropertyValue('--gds-visible-viewport-height')).toBe('');
  });

  it('stays closed with a mouse, for a control without a keyboard and for a toolbar-sized change', () => {
    const { result } = renderHook(() => useGdsKeyboard());
    coarse = false;
    focus(add('input'));
    report({ height: 400 });
    expect(result.current.open).toBe(false);
    coarse = true;
    report({ height: 844 });
    focus(add('input', 'checkbox'));
    report({ height: 500 });
    expect(result.current.open).toBe(false);
    report({ height: 844 });
    focus(add('input'));
    report({ height: 760 });
    expect(result.current.open).toBe(false);
  });

  it('opens when the browser resizes the page with the keyboard, as some Android browsers do', () => {
    const { result } = renderHook(() => useGdsKeyboard());
    focus(add('input'));
    windowSize(390, 508);
    report({ height: 508 });
    expect(result.current).toMatchObject({ open: true, inset: 0 });
    windowSize(390, 844);
    report({ height: 844 });
    expect(result.current.open).toBe(false);
  });

  it('picks up a report that sends no event', () => {
    const { result } = renderHook(() => useGdsKeyboard());
    focus(add('input'));
    viewport.height = 508;
    wait(450);
    expect(result.current.open).toBe(true);
  });

  it('picks up a late change that sends no event, and does nothing while nothing moves', () => {
    const { result } = renderHook(() => useGdsKeyboard());
    const node = document.createElement('div');
    const { result: fill } = renderHook(() => useGdsViewportFill());
    const measured = vi.spyOn(node, 'getBoundingClientRect');
    act(() => fill.current.ref(node));
    const field = add('textarea');
    focus(field);
    wait(5000);
    // One watch for both hooks, once the late reports are over.
    expect(vi.getTimerCount()).toBe(1);
    measured.mockClear();
    const before = result.current;
    wait(5000);
    expect(measured).not.toHaveBeenCalled();
    expect(result.current).toBe(before);

    Object.assign(viewport, { height: 508, offsetTop: 100 });
    wait(250);
    expect(result.current).toMatchObject({ open: true, visibleTop: 100, visibleHeight: 508 });
    expect(fill.current.keyboardInset).toBe(236);
    expect(measured).toHaveBeenCalledTimes(1);

    act(() => field.blur());
    wait(1000);
    expect(vi.getTimerCount()).toBe(0);
    measured.mockClear();
    Object.assign(viewport, { height: 600, offsetTop: 0 });
    wait(5000);
    expect(measured).not.toHaveBeenCalled();
  });

  it('holds while a button takes the focus, then closes although the viewport still reports short', () => {
    const { result } = renderHook(() => useGdsKeyboard());
    focus(add('input'));
    report({ height: 508, offsetTop: 40 });
    focus(add('button'));
    wait(100);
    expect(result.current.open).toBe(true);
    wait(900);
    expect(result.current).toEqual({ open: false, visibleTop: 0, visibleHeight: 844, inset: 0 });
  });

  it('closes when the keyboard is dismissed and the field keeps the focus', () => {
    const { result } = renderHook(() => useGdsKeyboard());
    focus(add('input'));
    report({ height: 508 });
    report({ height: 844 });
    expect(result.current.open).toBe(false);
  });

  it('keeps its answer through a pinch zoom and never opens from one', () => {
    const { result } = renderHook(() => useGdsKeyboard());
    focus(add('input'));
    report({ height: 300, scale: 2 });
    expect(result.current.open).toBe(false);
    report({ height: 508, scale: 1 });
    report({ height: 250, scale: 2 });
    expect(result.current).toMatchObject({ open: true, visibleHeight: 508 });
  });

  it('stays open through a turn of the phone and closes when the height returns', () => {
    const { result } = renderHook(() => useGdsKeyboard());
    focus(add('input'));
    windowSize(390, 508);
    report({ height: 508 });
    windowSize(844, 180);
    report({ height: 180 });
    expect(result.current.open).toBe(true);
    windowSize(844, 390);
    report({ height: 390 });
    expect(result.current.open).toBe(false);
  });

  it('measures nothing when disabled', () => {
    const { result } = renderHook(() => useGdsKeyboard({ enabled: false }));
    focus(add('input'));
    report({ height: 508 });
    expect(result.current.open).toBe(false);
    expect(document.documentElement).not.toHaveAttribute('data-gds-keyboard');
  });
});

describe('useGdsViewportFill and a stale report', () => {
  it('returns to the full height after the field is left', () => {
    const element = document.createElement('div');
    element.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
    const { result } = renderHook(() => useGdsViewportFill());
    act(() => result.current.ref(element));
    const input = add('input');
    focus(input);
    report({ height: 508 });
    expect(result.current.height).toBe(508);
    act(() => input.blur());
    wait(1000);
    expect(result.current).toMatchObject({ height: 844, keyboardInset: 0 });
  });
});

describe('DiscoveryShell keyboardBehavior', () => {
  const part = (selector: string) => document.querySelector<HTMLElement>(selector)!;
  const shell = (keyboardBehavior?: 'none' | 'hide-bottom-bar' | 'fit', footer = <button type="button">Tab</button>) => renderWithGds(
    <DiscoveryShell keyboardBehavior={keyboardBehavior} header={<input aria-label="Search" />} sidebar="nav" footer={footer}>
      <textarea aria-label="Message" />
    </DiscoveryShell>,
  );
  const open = (name = 'Message', height = 508) => {
    focus(screen.getByLabelText(name));
    report({ height, offsetTop: 100 });
  };

  it('does nothing by default', () => {
    shell();
    open();
    expect(part('footer').style.visibility).toBe('');
    expect(part('header').style.top).toBe('');
    expect(document.documentElement).not.toHaveAttribute('data-gds-keyboard');
  });

  it('hides only the bottom bar with hide-bottom-bar', () => {
    shell('hide-bottom-bar');
    open();
    expect(part('footer').style.visibility).toBe('hidden');
    expect(part('header').style.top).toBe('');
    report({ height: 844, offsetTop: 0 });
    expect(part('footer').style.visibility).toBe('');
  });

  it('keeps the header and the field in the visible area with fit', () => {
    const reveal = vi.fn();
    Element.prototype.scrollIntoView = reveal;
    shell('fit');
    open();
    expect(part('header').style.top).toBe('100px');
    expect(part('header').style.visibility).toBe('');
    expect(part('footer').style.visibility).toBe('hidden');
    expect(part('main').style.paddingBottom).toContain('236px');
    expect(part('main').style.transition).toBe('none');
    expect(document.documentElement.style.getPropertyValue('scroll-padding-top')).toContain('100px');
    expect(document.documentElement.style.getPropertyValue('scroll-padding-bottom')).toContain('236px');
    expect(reveal).toHaveBeenCalledWith({ block: 'nearest' });
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it('keeps a footer that holds the focused field, above the keyboard', () => {
    shell('fit', <input aria-label="Reply" />);
    open('Reply');
    expect(part('footer').style.visibility).toBe('');
    expect(part('footer').style.bottom).toBe('236px');
  });

  it('hides the header on a phone held sideways, unless the field is in it', () => {
    windowSize(844, 390);
    viewport.height = 390;
    shell('fit');
    open('Message', 180);
    expect(part('header').style.visibility).toBe('hidden');
    open('Search', 180);
    expect(part('header').style.visibility).toBe('');
  });
});
