import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { ChatThread } from './ChatSurface';
import { DiscoveryShell } from './DiscoveryShell';
import { GdsAnchoredLayout } from './GdsAnchoredLayout.client';

// jsdom has no layout: the scroll area is 200px tall over 1000px of content.
let heights = { client: 200, scroll: 1000 };
beforeEach(() => {
  heights = { client: 200, scroll: 1000 };
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => heights.client);
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(() => heights.scroll);
});
afterEach(() => vi.restoreAllMocks());

const region = () => document.querySelector<HTMLElement>('[data-gds-anchored-scroll]')!;
const jump = () => screen.queryByRole('button', { name: 'Jump to latest' });
const scrollTo = (top: number) => act(() => {
  region().scrollTop = top;
  fireEvent.scroll(region());
});

describe('GdsAnchoredLayout', () => {
  it('places the bottom block after the scrolling part', () => {
    renderWithGds(<GdsAnchoredLayout label="Messages" bottom={<button type="button">Send</button>}>Content</GdsAnchoredLayout>);
    const scroller = screen.getByRole('region', { name: 'Messages' });
    expect(scroller).toBe(region());
    expect(scroller).not.toContainElement(screen.getByRole('button', { name: 'Send' }));
    expect(scroller.style.overflowY).toBe('auto');
    expect(scroller.tabIndex).toBe(0);
  });

  it('opens at the end with followLatest and offers the way back outside the scrolling part', () => {
    renderWithGds(<GdsAnchoredLayout followLatest>Content</GdsAnchoredLayout>);
    expect(region().scrollTop).toBe(1000);
    expect(jump()).toBeNull();
    scrollTo(100);
    expect(region()).not.toContainElement(jump());
    act(() => jump()!.click());
    expect(region().scrollTop).toBe(1000);
    expect(jump()).toBeNull();
    expect(document.activeElement).toBe(region());
  });

  it('leaves the focus in a text field when going to the end', () => {
    renderWithGds(<GdsAnchoredLayout followLatest bottom={<textarea aria-label="Message" />}>Content</GdsAnchoredLayout>);
    scrollTo(100);
    const field = screen.getByLabelText('Message');
    act(() => field.focus());
    expect(fireEvent.mouseDown(jump()!)).toBe(false);
    act(() => jump()!.click());
    expect(document.activeElement).toBe(field);
  });

  it('does not move the reader, or offer the way back, without followLatest', () => {
    renderWithGds(<GdsAnchoredLayout>Content</GdsAnchoredLayout>);
    expect(region().scrollTop).toBe(0);
    scrollTo(100);
    expect(jump()).toBeNull();
  });

  it('goes to the end again for a new followKey', () => {
    const view = renderWithGds(<GdsAnchoredLayout followLatest followKey="a">Content</GdsAnchoredLayout>);
    scrollTo(100);
    view.rerender(<GdsAnchoredLayout followLatest followKey="a">More</GdsAnchoredLayout>);
    expect(region().scrollTop).toBe(100);
    view.rerender(<GdsAnchoredLayout followLatest followKey="b">More</GdsAnchoredLayout>);
    expect(region().scrollTop).toBe(1000);
    expect(jump()).toBeNull();
  });
});

describe('ChatThread in the anchored layout', () => {
  const first = { id: '1', role: 'user' as const, content: 'One' };
  const reply = { id: '2', role: 'assistant' as const, content: 'Two' };

  it('holds the composer at the bottom and goes to the end when the reader sends', () => {
    const view = renderWithGds(<ChatThread messages={[first]} onSend={() => {}} />);
    expect(document.querySelector('[data-gds-anchored-bottom] textarea')).not.toBeNull();
    scrollTo(100);
    view.rerender(<ChatThread messages={[first, reply]} onSend={() => {}} />);
    expect(region().scrollTop).toBe(100);
    expect(jump()).not.toBeNull();
    view.rerender(<ChatThread messages={[first, reply, { ...first, id: '3' }]} onSend={() => {}} />);
    expect(region().scrollTop).toBe(1000);
  });
});

describe('DiscoveryShell contentLayout="anchored"', () => {
  const main = () => document.querySelector('main')!;

  it('gives the content the height between the header and the footer', () => {
    renderWithGds(<DiscoveryShell contentLayout="anchored" sidebar={<a href="/">Home</a>}><p>Content</p></DiscoveryShell>);
    expect(main()).toHaveStyle({ position: 'fixed', top: '0px', right: '0px', bottom: '0px', left: '0px' });
    expect(main().style.overflow).toBe('clip');
    expect(main()).toHaveAttribute('data-gds-content-layout', 'anchored');
    expect(main().querySelector('[data-gds-anchored-content]')).toHaveTextContent('Content');
  });

  describe('a page the browser left scrolled', () => {
    let top = 0;
    let page = 844;
    const back = vi.fn((_x: number, y: number) => { top = y; });
    const original = Object.getOwnPropertyDescriptor(window, 'scrollY');
    const leftAt = (value: number, target: EventTarget, type: string) => act(() => {
      top = value;
      target.dispatchEvent(new Event(type));
    });
    beforeEach(() => {
      top = 0;
      page = 844;
      back.mockClear();
      Object.defineProperty(window, 'scrollY', { configurable: true, get: () => top });
      vi.spyOn(window, 'scrollTo').mockImplementation(back as unknown as typeof window.scrollTo);
      vi.spyOn(document.documentElement, 'clientHeight', 'get').mockImplementation(() => 764);
      vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockImplementation(() => page);
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function offset(this: HTMLElement) { return this.tagName === 'MAIN' ? 844 : 0; });
    });
    afterEach(() => { if (original) Object.defineProperty(window, 'scrollY', original); });
    const shell = (contentLayout?: 'anchored') => renderWithGds(<DiscoveryShell contentLayout={contentLayout} sidebar={<a href="/">Home</a>}><input aria-label="Name" /></DiscoveryShell>);

    it('goes back to the top at any time, without a keyboard', () => {
      top = 80;
      shell('anchored');
      expect(top).toBe(0);
      for (const [target, type] of [[window, 'scroll'], [window, 'pageshow'], [document, 'visibilitychange']] as const) {
        leftAt(80, target, type);
        expect(top, type).toBe(0);
      }
    });

    it('stays while a field has the focus, when there is more to scroll to, and in a page-layout shell', () => {
      const view = shell('anchored');
      const field = screen.getByLabelText('Name');
      act(() => field.focus());
      leftAt(80, window, 'scroll');
      expect(top).toBe(80);
      act(() => field.blur());
      expect(top).toBe(0);
      page = 900;
      leftAt(80, window, 'scroll');
      expect(top).toBe(80);
      view.unmount();
      page = 844;
      shell();
      leftAt(80, window, 'scroll');
      expect(top).toBe(80);
    });
  });

  it('keeps absolutely placed content inside the parts that scroll', () => {
    renderWithGds(<DiscoveryShell contentLayout="anchored" sidebar={<a href="/">Home</a>}><GdsAnchoredLayout>Content</GdsAnchoredLayout></DiscoveryShell>);
    expect(main().querySelector<HTMLElement>('[data-gds-anchored-content]')!.style.position).toBe('relative');
    expect(region().style.position).toBe('relative');
  });

  it('leaves the tab stops of the navigation to its links', () => {
    const { container } = renderWithGds(<DiscoveryShell navigation="top" sidebar={<a href="/">Home</a>}>Content</DiscoveryShell>);
    const viewport = container.querySelector('[data-gds-top-navigation] .mantine-ScrollArea-viewport');
    expect(viewport).not.toBeNull();
    expect(viewport).not.toHaveAttribute('tabindex');
  });

  it('leaves a page-layout shell as it was', () => {
    renderWithGds(<DiscoveryShell sidebar={<a href="/">Home</a>}><p>Content</p></DiscoveryShell>);
    expect(main().style.position).toBe('');
    expect(main().querySelector('[data-gds-anchored-content]')).toBeNull();
  });
});
