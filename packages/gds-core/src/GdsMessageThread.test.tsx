import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithGds } from '../../../test-utils/render';
import { expectNoAxeViolations } from '../../../test-utils/axe';
import { GdsMessageThread, type GdsMessageThreadHandle, type GdsThreadMessage } from './GdsMessageThread';
import { GdsActionMenu } from './GdsActionMenu.client';

const messages: GdsThreadMessage[] = [
  { id: '1', senderId: 'ada', senderName: 'Ada', content: 'Morning', createdAt: '2026-01-01T09:00:00' },
  { id: '2', senderId: 'ada', senderName: 'Ada', content: 'Ready?', createdAt: '2026-01-01T09:01:00' },
  { id: '3', senderId: 'me', senderName: 'Me', content: 'Yes', createdAt: '2026-01-01T09:02:00' },
  { id: '4', senderId: 'ada', senderName: 'Ada', content: 'Next day', createdAt: '2026-01-02T09:00:00' },
];

describe('GdsMessageThread (#957)', () => {
  it('is a labelled log with self and other sides on the message roles', async () => {
    const { container } = renderWithGds(<GdsMessageThread ariaLabel="Chat with Ada" selfId="me" messages={messages} />);
    expect(screen.getByRole('log', { name: 'Chat with Ada' })).toBeTruthy();
    const self = container.querySelectorAll('[data-gds-message="self"]');
    const other = container.querySelectorAll('[data-gds-message="other"]');
    expect(self).toHaveLength(1);
    expect(other).toHaveLength(3);
    expect(self[0].querySelector('[style*="--gds-message-self-bg"]')).not.toBeNull();
    expect(other[0].querySelector('div[style*="message-other"]')).not.toBeNull();
    await expectNoAxeViolations(container);
  });

  it('groups consecutive messages from one sender and separates days', () => {
    const { container } = renderWithGds(<GdsMessageThread ariaLabel="Chat" selfId="me" messages={messages} />);
    expect(container.querySelectorAll('[data-gds-message-day]')).toHaveLength(2);
    const headers = [...container.querySelectorAll('[data-gds-message] > [aria-hidden="true"] p')].map((el) => el.textContent);
    // Ada (day 1), You, Ada again after the day separator: the second Ada message shares the first header.
    expect(headers).toEqual(['Ada', 'You', 'Ada']);
  });

  it('gives every message its sender and time for assistive technology', () => {
    renderWithGds(<GdsMessageThread ariaLabel="Chat" selfId="me" messages={messages} />);
    expect(screen.getByText(/^You, .+:$/)).toBeTruthy();
    expect(screen.getAllByText(/^Ada, .+:$/)).toHaveLength(3);
  });
});

describe('GdsMessageThread actions and reactions (issue 1153)', () => {
  it('offers message actions and reactions by keyboard and pointer', async () => {
    const onToggle = vi.fn();
    const onSelect = vi.fn();
    const { container } = renderWithGds(
      <GdsMessageThread
        ariaLabel="Chat"
        selfId="me"
        reactionOptions={[{ id: 'up', name: 'Thumbs up', symbol: '+1' }]}
        onReactionToggle={onToggle}
        messages={[{
          ...messages[0]!,
          actions: [{ id: 'reply', label: 'Reply', onSelect }],
          reactions: [{ id: 'up', name: 'Thumbs up', symbol: '+1', count: 2, reacted: true }],
        }]}
      />,
    );
    const chip = screen.getByRole('button', { name: 'Thumbs up, reactions: 2' });
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(chip);
    screen.getByRole('button', { name: /^Actions for message from Ada/ }).focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'React: Thumbs up', hidden: true }));
    expect(onToggle.mock.calls).toEqual([['1', 'up'], ['1', 'up']]);
    await expectNoAxeViolations(container);
  });

  it('sets system messages apart and gives a sender one colour', () => {
    const { container } = renderWithGds(
      <GdsMessageThread
        ariaLabel="Chat"
        selfId="me"
        messages={[messages[0]!, { ...messages[1]!, id: 's', system: true, content: 'Ada joined' }, messages[1]!]}
      />,
    );
    expect(container.querySelector('[data-gds-message="system"]')!.textContent).toContain('System message');
    const names = [...container.querySelectorAll<HTMLElement>('[data-gds-message] > [aria-hidden="true"] p')];
    // The notice breaks the group, so the sender is named again in the same colour.
    expect(names).toHaveLength(2);
    expect(names[0]!.getAttribute('style')).toContain('--gds-accent-');
    expect(names[1]!.getAttribute('style')).toBe(names[0]!.getAttribute('style'));
  });

  it('opens and closes long content', async () => {
    renderWithGds(<GdsMessageThread ariaLabel="Chat" selfId="me" messages={[{ ...messages[0]!, collapsible: true }]} />);
    const more = screen.getByRole('button', { name: 'Show more' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(more);
    expect(screen.getByRole('button', { name: 'Show less' }).getAttribute('aria-expanded')).toBe('true');
  });

  it('offers to open content that grows after it was drawn', () => {
    let resized = () => {};
    const Observer = window.ResizeObserver;
    window.ResizeObserver = class { constructor(callback: () => void) { resized = callback; } observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
    const heights = { client: 100, scroll: 100 };
    const client = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => heights.client);
    const scroll = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(() => heights.scroll);
    renderWithGds(<GdsMessageThread ariaLabel="Room" selfId="me" messages={[{ id: '1', senderId: 'a', senderName: 'Ann', createdAt: '2026-01-01T10:00:00', content: 'Long', collapsible: true }]} />);
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
    heights.scroll = 300;
    act(() => resized());
    expect(screen.getByRole('button', { name: 'Show more' })).toBeTruthy();
    client.mockRestore();
    scroll.mockRestore();
    window.ResizeObserver = Observer;
  });

  it('asks for older messages', async () => {
    const onLoadOlder = vi.fn();
    renderWithGds(<GdsMessageThread ariaLabel="Chat" selfId="me" messages={messages} hasOlder onLoadOlder={onLoadOlder} />);
    await userEvent.click(screen.getByRole('button', { name: 'Load older messages' }));
    expect(onLoadOlder).toHaveBeenCalledOnce();
  });
});

/** jsdom has no layout: every message is 100px tall in a 200px scroll area. */
function fakeLayout() {
  const viewportOf = (element: Element) => element.closest<HTMLElement>('[data-gds-message-viewport]');
  const messagesIn = (viewport: Element) => [...viewport.querySelectorAll('[data-gds-message-id]')];
  const tops = new WeakMap<Element, number>();
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200);
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return messagesIn(this).length * 100;
  });
  vi.spyOn(HTMLElement.prototype, 'scrollTop', 'get').mockImplementation(function (this: HTMLElement) {
    return tops.get(this) ?? 0;
  });
  vi.spyOn(HTMLElement.prototype, 'scrollTop', 'set').mockImplementation(function (this: HTMLElement, value: number) {
    tops.set(this, Math.max(0, Math.min(value, messagesIn(this).length * 100 - 200)));
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const viewport = viewportOf(this);
    const at = viewport && this !== viewport ? messagesIn(viewport).indexOf(this) * 100 - viewport.scrollTop : 0;
    const height = this === viewport ? 200 : 100;
    return { top: at, bottom: at + height, height } as DOMRect;
  });
}

describe('GdsMessageThread reading position (issue 1153)', () => {
  afterEach(() => vi.restoreAllMocks());

  const many = (from: number, to: number): GdsThreadMessage[] => Array.from({ length: to - from }, (_, index) => ({
    id: `m${from + index}`, senderId: 'ada', senderName: 'Ada', content: `Message ${from + index}`, createdAt: '2026-01-01T09:00:00',
  }));
  const thread = (list: GdsThreadMessage[], restoreKey?: string) => (
    <GdsMessageThread ariaLabel="Chat" selfId="me" messages={list} height={200} restoreKey={restoreKey} />
  );
  const viewport = () => screen.getByRole('group', { name: 'Chat' });
  const scrollTo = (top: number) => {
    viewport().scrollTop = top;
    fireEvent.scroll(viewport());
  };

  it('follows the newest message only at the end and jumps back to it', async () => {
    fakeLayout();
    const { rerender } = renderWithGds(thread(many(0, 6)));
    expect(viewport().scrollTop).toBe(400);
    rerender(thread(many(0, 7)));
    expect(viewport().scrollTop).toBe(500);
    scrollTo(100);
    rerender(thread(many(0, 8)));
    expect(viewport().scrollTop).toBe(100);
    await userEvent.click(screen.getByRole('button', { name: 'Jump to latest' }));
    expect(viewport().scrollTop).toBe(600);
    expect(screen.queryByRole('button', { name: 'Jump to latest' })).toBeNull();
  });

  it('goes to the end for a message of the reader, and keeps the place for one of someone else', () => {
    fakeLayout();
    const own = (id: string): GdsThreadMessage => ({ ...many(0, 1)[0], id, senderId: 'me' });
    const { rerender } = renderWithGds(thread(many(0, 6)));
    scrollTo(100);
    rerender(thread(many(0, 7)));
    expect(viewport().scrollTop).toBe(100);
    expect(screen.getByRole('button', { name: 'Jump to latest' })).toBeInTheDocument();
    rerender(thread([...many(0, 7), own('sending')]));
    expect(viewport().scrollTop).toBe(600);
    expect(screen.queryByRole('button', { name: 'Jump to latest' })).toBeNull();

    // The saved message takes the place of the one being sent; the reader has moved on.
    scrollTo(100);
    rerender(thread([...many(0, 7), own('sent')]));
    expect(viewport().scrollTop).toBe(100);
    rerender(thread([...many(7, 9).map((message) => ({ ...message, id: `older-${message.id}` })), ...many(0, 7), own('sent')]));
    expect(screen.getByRole('button', { name: 'Jump to latest' })).toBeInTheDocument();
  });

  it('shows a message on request, focuses it and stops following', () => {
    fakeLayout();
    const ref = createRef<GdsMessageThreadHandle>();
    const { rerender } = renderWithGds(<GdsMessageThread ref={ref} ariaLabel="Chat" selfId="me" height={200} messages={many(0, 6)} />);
    const row = document.querySelectorAll<HTMLElement>('[data-gds-message-id]')[2]!;
    let found: boolean | undefined;
    act(() => { found = ref.current?.scrollToMessage(row.dataset.gdsMessageId!); });
    expect(found).toBe(true);
    expect(document.activeElement).toBe(row);
    const top = document.querySelector<HTMLElement>('[data-gds-message-viewport]')!.scrollTop;
    expect(top).toBe(150);
    expect(screen.getByRole('button', { name: 'Jump to latest' })).toBeTruthy();

    rerender(<GdsMessageThread ref={ref} ariaLabel="Chat" selfId="me" height={200} messages={many(0, 7)} />);
    expect(document.querySelector<HTMLElement>('[data-gds-message-viewport]')!.scrollTop).toBe(top);
    act(() => row.blur());
    expect(row.hasAttribute('tabindex')).toBe(false);
    expect(ref.current?.scrollToMessage('missing')).toBe(false);
  });

  it('leaves the focus in a text field when it shows a message', () => {
    const ref = createRef<GdsMessageThreadHandle>();
    renderWithGds(<><GdsMessageThread ref={ref} ariaLabel="Chat" selfId="me" messages={messages} /><input aria-label="Write" /></>);
    screen.getByLabelText('Write').focus();
    let found: boolean | undefined;
    act(() => { found = ref.current?.scrollToMessage('1'); });
    expect(found).toBe(true);
    expect(document.activeElement).toBe(screen.getByLabelText('Write'));
  });

  it('keeps the place when older messages arrive and when the thread is shown again', () => {
    fakeLayout();
    const first = renderWithGds(thread(many(5, 11), 'room'));
    scrollTo(100);
    first.rerender(thread(many(0, 11), 'room'));
    expect(viewport().scrollTop).toBe(600);
    first.unmount();
    renderWithGds(thread(many(0, 11), 'room'));
    expect(viewport().scrollTop).toBe(600);
  });
});

describe('GdsMessageThread date text', () => {
  it('writes times and days with the given functions, in every place', () => {
    const { container } = renderWithGds(
      <GdsMessageThread
        ariaLabel="Chat"
        selfId="me"
        formatTime={(date) => `${date.getHours()}h${date.getMinutes()}`}
        formatDay={() => 'This week'}
        messages={messages.map((message) => ({ ...message, actions: [{ id: 'pin', label: 'Pin', onSelect: () => {} }] }))}
      />,
    );
    // Both days read the same, so one separator covers them.
    expect([...container.querySelectorAll('[data-gds-message-day]')].map((day) => day.textContent)).toEqual(['This week']);
    expect(screen.getAllByText('9h0')).toHaveLength(2);
    expect(screen.getByText('You, 9h2:')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Actions for message from You, 9h2' })).toBeTruthy();
  });
});

describe('GdsMessageThread presentation (issue 1222)', () => {
  const bubbles = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>('[data-gds-message-bubble]')];
  const notice: GdsThreadMessage = { id: 's', senderId: 'x', senderName: 'X', system: true, content: 'Ada joined', createdAt: '2026-01-01T09:00:00' };

  it('takes a bubble tone, a sender colour and a bubble width', async () => {
    const { container } = renderWithGds(
      <GdsMessageThread ariaLabel="Chat" selfId="me" bubbleWidth="full" messages={[{ ...messages[0]!, tone: 'warning', senderAccent: 'forest' }]} />,
    );
    const bubble = bubbles(container)[0]!;
    expect(bubble.getAttribute('data-gds-message-bubble')).toBe('warning');
    expect(bubble.style.background).toBe('var(--gds-badge-soft-warning)');
    expect(bubble.style.color).toBe('var(--gds-badge-soft-warning-fg)');
    expect(bubble.style.maxInlineSize).toBe('var(--gds-message-bubble-width-full)');
    expect(container.querySelector('[data-gds-message] p[style]')!.getAttribute('style')).toContain('--gds-accent-forest-base');
    await expectNoAxeViolations(container);
  });

  it('keeps the earlier width and system bubble without the new props', () => {
    const { container } = renderWithGds(<GdsMessageThread ariaLabel="Chat" selfId="me" messages={[messages[0]!, notice]} />);
    expect(bubbles(container)[0]!.style.maxInlineSize).toBe('var(--gds-message-bubble-width-default)');
    expect(bubbles(container)[1]!.style.padding).not.toBe('');
    expect(screen.getByText(/^System message, .+:$/).parentElement!.querySelectorAll('p')).toHaveLength(1);
  });

  it('draws a system message as a compact line', async () => {
    const { container } = renderWithGds(<GdsMessageThread ariaLabel="Chat" selfId="me" systemVariant="compact" messages={[notice]} />);
    expect(bubbles(container)[0]!.style.padding).toBe('');
    expect(bubbles(container)[0]!.querySelector('p')).toBeNull();
    expect(screen.getByText(/^System message, .+:$/)).toBeTruthy();
    await expectNoAxeViolations(container);
  });

  it('puts actions below the bubble and shows the own avatar', async () => {
    const { container } = renderWithGds(
      <GdsMessageThread
        ariaLabel="Chat"
        selfId="me"
        actionsPlacement="below"
        showSelfAvatar
        messages={[{ ...messages[2]!, avatar: <span data-testid="own" />, actions: [{ id: 'copy', label: 'Copy', onSelect: () => {} }] }]}
      />,
    );
    expect(screen.getByTestId('own')).toBeTruthy();
    const trigger = screen.getByRole('button', { name: /^Actions for message from You/ });
    expect(bubbles(container)[0]!.parentElement!.getAttribute('data-gds-message')).toBe('self');
    expect(bubbles(container)[0]!.compareDocumentPosition(trigger) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await expectNoAxeViolations(container);
  });
});

describe('GdsMessageThread bubble (issue 1234)', () => {
  it('is positioned, so the hidden sender label stays inside the scrolling thread', () => {
    const { container } = renderWithGds(<GdsMessageThread ariaLabel="Chat" selfId="me" messages={messages} />);
    container.querySelectorAll<HTMLElement>('[data-gds-message-bubble]').forEach((bubble) => {
      expect(bubble.style.position).toBe('relative');
    });
  });
});

describe('GdsMessageThread swipe actions', () => {
  const onSelect = vi.fn();
  const withActions: GdsThreadMessage[] = [
    { ...messages[0]!, content: <pre style={{ overflowX: 'auto' }}>code</pre>, actions: [{ id: 'reply', label: 'Reply', onSelect }] },
    messages[1]!,
  ];
  const setup = (swipeActions = true) => {
    const { container } = renderWithGds(<GdsMessageThread ariaLabel="Chat" selfId="me" messages={withActions} swipeActions={swipeActions} />);
    const rows = [...container.querySelectorAll<HTMLElement>('[data-gds-message]')];
    const swipe = (element: Element, dx: number, dy = 0) => {
      const base = { pointerId: 1, pointerType: 'touch', isPrimary: true };
      fireEvent.pointerDown(element, { ...base, clientX: 200, clientY: 100 });
      fireEvent.pointerMove(element, { ...base, clientX: 200 + dx, clientY: 100 + dy });
      fireEvent.pointerUp(element, { ...base, clientX: 200 + dx, clientY: 100 + dy });
    };
    return { rows, swipe };
  };
  const trigger = () => screen.getByRole('button', { name: /^Actions for message from Ada/ });

  it('opens the menu on a swipe toward the start and runs nothing', async () => {
    const { rows, swipe } = setup();
    expect(rows[0]!.style.touchAction).toBe('pan-y pinch-zoom');
    swipe(rows[0]!, -80);
    expect(await screen.findByRole('menu', { hidden: true })).toBeTruthy();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(onSelect).not.toHaveBeenCalled();
  });

  it.each(['beside', 'below'] as const)('opens the message menu, not one in the content, with actions %s', (actionsPlacement) => {
    const inner = <GdsActionMenu label="Card menu" actions={[{ id: 'open', label: 'Open', onSelect }]} />;
    const { container } = renderWithGds(
      <GdsMessageThread ariaLabel="Chat" selfId="me" messages={[{ ...withActions[0]!, content: inner }]} actionsPlacement={actionsPlacement} swipeActions />,
    );
    const row = container.querySelector<HTMLElement>('[data-gds-message]')!;
    const base = { pointerId: 1, pointerType: 'touch', isPrimary: true, clientY: 100 };
    fireEvent.pointerDown(row, { ...base, clientX: 200 });
    fireEvent.pointerMove(row, { ...base, clientX: 120 });
    fireEvent.pointerUp(row, { ...base, clientX: 120 });
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('button', { name: 'Card menu', hidden: true }).getAttribute('aria-expanded')).toBe('false');
  });

  it('ignores a swipe toward the end, a short or vertical one, and one on a sideways scroll area', () => {
    const { rows, swipe } = setup();
    swipe(rows[0]!, 80);
    swipe(rows[0]!, -30);
    swipe(rows[0]!, -80, 120);
    const code = rows[0]!.querySelector('pre')!;
    Object.defineProperty(code, 'scrollWidth', { value: 400 });
    Object.defineProperty(code, 'clientWidth', { value: 100 });
    swipe(code, -80);
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });

  it('mirrors under right-to-left', () => {
    const { rows, swipe } = setup();
    rows[0]!.style.direction = 'rtl';
    swipe(rows[0]!, -80);
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    swipe(rows[0]!, 80);
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
  });

  it('is off by default, and off for a message without actions', () => {
    const off = setup(false);
    off.swipe(off.rows[0]!, -80);
    expect(off.rows[0]!.style.touchAction).toBeFalsy();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });

  it('leaves a message without actions alone', () => {
    const { rows } = setup();
    expect(rows[1]!.hasAttribute('data-gds-message-swipe')).toBe(false);
    expect(rows[1]!.style.touchAction).toBeFalsy();
  });
});
