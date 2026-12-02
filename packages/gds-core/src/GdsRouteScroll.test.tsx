import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { GdsRouteScroll } from './GdsRouteScroll.client';

describe('GdsRouteScroll', () => {
  let scrollTo: ReturnType<typeof vi.fn>;
  let scrollIntoView: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    scrollTo = vi.fn();
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
    scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView as unknown as typeof Element.prototype.scrollIntoView;
    window.sessionStorage.clear();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('starts a newly opened page at the top', () => {
    const { rerender } = render(<GdsRouteScroll pathname="/install" hash="" locationKey="a" navigationType="PUSH" />);
    scrollTo.mockClear();
    rerender(<GdsRouteScroll pathname="/foundations" hash="" locationKey="b" navigationType="PUSH" />);
    expect(scrollTo).toHaveBeenCalledWith({ left: 0, top: 0, behavior: 'auto' });
  });

  it('scrolls to a hash target once it renders and moves focus to it', async () => {
    render(<GdsRouteScroll pathname="/patterns/data" hash="#entry-admin-data-table" locationKey="a" navigationType="PUSH" waitMs={2000} />);
    expect(scrollIntoView).not.toHaveBeenCalled();
    const target = document.createElement('section');
    target.id = 'entry-admin-data-table';
    document.body.appendChild(target);
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'auto' }));
    expect(target.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(target);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('keeps a hash target aligned while the layout settles, until the reader scrolls', async () => {
    let onResize: () => void = () => {};
    const disconnect = vi.fn();
    const original = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      constructor(callback: () => void) {
        onResize = callback;
      }
      observe() {}
      disconnect = disconnect;
    } as unknown as typeof ResizeObserver;
    try {
      const target = document.createElement('section');
      target.id = 'entry-late';
      document.body.appendChild(target);
      render(<GdsRouteScroll pathname="/p" hash="#entry-late" locationKey="a" navigationType="PUSH" settleMs={5000} />);
      await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
      onResize();
      expect(scrollIntoView).toHaveBeenCalledTimes(2);
      window.dispatchEvent(new Event('wheel'));
      expect(disconnect).toHaveBeenCalled();
    } finally {
      globalThis.ResizeObserver = original;
    }
  });

  it('decodes an encoded hash', async () => {
    const target = document.createElement('div');
    target.id = 'entry a';
    document.body.appendChild(target);
    render(<GdsRouteScroll pathname="/x" hash="#entry%20a" locationKey="a" navigationType="PUSH" />);
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
  });

  it('returns to the saved position on Back', () => {
    window.sessionStorage.setItem('gds-route-scroll', JSON.stringify({ 'first /components': 1800 }));
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 5000 });
    render(<GdsRouteScroll pathname="/components" hash="" locationKey="first" navigationType="POP" />);
    expect(scrollTo).toHaveBeenCalledWith({ left: 0, top: 1800, behavior: 'auto' });
  });

  it('goes to the hash on a page opened by a link, not to a position saved by the previous document', async () => {
    // Both documents' first entries carry the router key "default"; the previous one saved 18626.
    window.sessionStorage.setItem('gds-route-scroll', JSON.stringify({ 'default /components': 18626, default: 18626 }));
    const entries = vi.spyOn(window.performance, 'getEntriesByType').mockReturnValue([{ type: 'navigate' } as unknown as PerformanceEntry]);
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 40000 });
    const target = document.createElement('section');
    target.id = 'entry-modals';
    document.body.appendChild(target);
    render(<GdsRouteScroll pathname="/patterns/feedback" hash="#entry-modals" locationKey="default" navigationType="POP" />);
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'auto' }));
    expect(scrollTo).not.toHaveBeenCalledWith({ left: 0, top: 18626, behavior: 'auto' });
    entries.mockRestore();
  });

  it('restores the saved position when the same page is reloaded', () => {
    window.sessionStorage.setItem('gds-route-scroll', JSON.stringify({ 'default /components': 2400 }));
    const entries = vi.spyOn(window.performance, 'getEntriesByType').mockReturnValue([{ type: 'reload' } as unknown as PerformanceEntry]);
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 5000 });
    render(<GdsRouteScroll pathname="/components" hash="" locationKey="default" navigationType="POP" />);
    expect(scrollTo).toHaveBeenCalledWith({ left: 0, top: 2400, behavior: 'auto' });
    entries.mockRestore();
  });

  it('takes over scroll restoration from the browser while mounted', () => {
    window.history.scrollRestoration = 'auto';
    const { unmount } = render(<GdsRouteScroll pathname="/" hash="" locationKey="a" navigationType="PUSH" />);
    expect(window.history.scrollRestoration).toBe('manual');
    unmount();
    expect(window.history.scrollRestoration).toBe('auto');
  });
});
