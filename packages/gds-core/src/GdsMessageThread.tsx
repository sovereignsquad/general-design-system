'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { Avatar, Box, Button, Divider, Group, Stack, Text, VisuallyHidden, type StackProps } from '@mantine/core';
import { GDS_ACCENT_NAMES, useGdsReducedMotion, useGdsTranslation, type GdsAccentName } from '@sovereignsquad/gds-theme';
import { formatGdsDate } from './GdsI18nRuntime.shared';
import { GdsActionMenu, type GdsActionMenuItem } from './GdsActionMenu.client';
import { gdsResolvedAccentTokens } from './GdsBadge.shared';
import { useGdsPinchZoomed, useGdsSwipeGesture } from './useGdsSwipeGesture.client';

/** A reaction that can be put on a message. */
export interface GdsThreadReactionOption {
  id: string;
  /** Name in words, such as "Thumbs up"; used by assistive technology. */
  name: string;
  /** What is shown, such as an emoji or an icon. */
  symbol: ReactNode;
}

/** A reaction on a message. */
export interface GdsThreadReaction extends GdsThreadReactionOption {
  /** How many people reacted. */
  count: number;
  /** The current user is one of them. */
  reacted?: boolean;
}

/** A bubble colour: the sender sides, or a state, each a contrast-checked background and text pair. */
export type GdsThreadBubbleTone = 'self' | 'other' | 'info' | 'success' | 'warning' | 'danger';

/** One message in a {@link GdsMessageThread}. */
export interface GdsThreadMessage {
  /** Unique, stable id. */
  id: string;
  /** Id of the person who sent it; compared with `selfId`. */
  senderId: string;
  /** Sender's display name. */
  senderName: string;
  /** Sender's avatar image URL; initials are used without it. */
  senderAvatarSrc?: string;
  /** Message content. */
  content: ReactNode;
  /** When the message was sent. */
  createdAt: Date | number | string;
  /** A notice from the system: centred, without a sender header, and outside grouping. */
  system?: boolean;
  /** Replaces the sender's avatar. */
  avatar?: ReactNode;
  /** Actions of this message, behind one button. */
  actions?: GdsActionMenuItem[];
  /** Reactions already on the message. */
  reactions?: GdsThreadReaction[];
  /** Clips long content, such as a report, behind a "Show more" button. */
  collapsible?: boolean;
  /** Bubble colour. Defaults to the side: `self` or `other`. System messages have none. */
  tone?: GdsThreadBubbleTone;
  /** Colour of the sender's name. Defaults to a colour derived from `senderId`. */
  senderAccent?: GdsAccentName;
}

/** Props for {@link GdsMessageThread}. */
export interface GdsMessageThreadProps {
  /** Messages, oldest first. */
  messages: GdsThreadMessage[];
  /** Id of the current user; their messages are the `self` side. */
  selfId: string;
  /** Accessible name of the conversation. */
  ariaLabel: string;
  /**
   * Makes the thread its own scroll area of this block size. It then follows the newest message
   * only while the reader is at the end, keeps the reader's place through re-renders and older
   * messages, and offers a button back to the latest one.
   */
  height?: number | string;
  /** Remembers the reading position under this key and restores it when the thread is shown again. */
  restoreKey?: string;
  /** Reactions offered in each message's action menu. */
  reactionOptions?: GdsThreadReactionOption[];
  /** Called when a reaction is chosen or pressed again. */
  onReactionToggle?: (messageId: string, reactionId: string) => void;
  /** There are older messages; a button asks for them. */
  hasOlder?: boolean;
  /** Older messages are being fetched. */
  loadingOlder?: boolean;
  /** Called to fetch older messages. */
  onLoadOlder?: () => void;
  /** Widest a bubble gets, from the `--gds-message-bubble-width-*` tokens. */
  bubbleWidth?: 'default' | 'wide' | 'full';
  /**
   * Where the action button sits: `beside` the bubble, or `below` it in the row of reactions,
   * which leaves the bubble the full width. Defaults to `beside`.
   */
  actionsPlacement?: 'beside' | 'below';
  /**
   * On a touch screen, a swipe toward the start of the line opens a message's action menu. It
   * never runs an action. Messages without actions do not move. Off by default.
   */
  swipeActions?: boolean;
  /** Shows the current user's avatar in their message header. */
  showSelfAvatar?: boolean;
  /** `compact` draws system messages as one small line of muted text. Defaults to `bubble`. */
  systemVariant?: 'bubble' | 'compact';
}

const BUBBLE_WIDTHS = {
  default: 'var(--gds-message-bubble-width-default)',
  wide: 'var(--gds-message-bubble-width-wide)',
  full: 'var(--gds-message-bubble-width-full)',
} as const;

// Named in full so the token reachability gate sees each one.
const BUBBLE_COLOURS = {
  self: { background: 'var(--gds-message-self-bg)', color: 'var(--gds-message-self-fg)' },
  other: { background: 'var(--gds-message-other-bg)', color: 'var(--gds-message-other-fg)' },
  info: { background: 'var(--gds-badge-soft-info)', color: 'var(--gds-badge-soft-info-fg)' },
  success: { background: 'var(--gds-badge-soft-success)', color: 'var(--gds-badge-soft-success-fg)' },
  warning: { background: 'var(--gds-badge-soft-warning)', color: 'var(--gds-badge-soft-warning-fg)' },
  danger: { background: 'var(--gds-badge-soft-danger)', color: 'var(--gds-badge-soft-danger-fg)' },
} as const;

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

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

/** Keeps the reader's place in a scroll area whose content changes. */
function useReadingPosition(enabled: boolean, restoreKey?: string) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [atEnd, setAtEnd] = useState(true);
  const position = useRef<{ atEnd: boolean; anchor?: Anchor }>({ atEnd: true });

  const remember = () => {
    const viewport = viewportRef.current;
    if (!viewport) return;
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
  const toEnd = () => {
    position.current = { atEnd: true };
    hold();
    viewportRef.current?.focus();
  };

  useLayoutEffect(() => {
    position.current = (restoreKey ? savedPositions.get(restoreKey) : undefined) ?? { atEnd: true };
  }, [restoreKey]);
  useLayoutEffect(() => {
    if (enabled) hold();
  });
  // Images and fonts change heights without a render.
  const holdRef = useRef(hold);
  holdRef.current = hold;
  useEffect(() => {
    if (!enabled || !contentRef.current || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => holdRef.current());
    observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, [enabled]);

  /** Stops following, so content that grows under the reader does not move them. */
  const unpin = () => {
    const viewport = viewportRef.current;
    if (viewport) position.current = { atEnd: false, anchor: readAnchor(viewport) };
  };

  return { viewportRef, contentRef, atEnd, remember, toEnd, unpin };
}

const accentFor = (senderId: string) => {
  let hash = 0;
  for (const character of senderId) hash = (hash * 31 + character.codePointAt(0)!) >>> 0;
  return GDS_ACCENT_NAMES[hash % GDS_ACCENT_NAMES.length]!;
};

/** Background and text of a sender's colour, from a contrast-checked accent pair. */
const senderColours = (senderId: string, chosen?: GdsAccentName) => {
  const accent = chosen ?? accentFor(senderId);
  return {
    background: `var(--gds-accent-${accent}-base, ${gdsResolvedAccentTokens[`--gds-accent-${accent}-base`]})`,
    color: `var(--gds-accent-${accent}-base-on, var(--gds-accent-${accent}-on, var(--mantine-color-white)))`,
  };
};

function CollapsibleContent({ children, more, less, onExpand }: { children: ReactNode; more: string; less: string; onExpand: () => void }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  // Content shorter than the clip needs no button. Without layout the height reads 0.
  const [clipped, setClipped] = useState(true);
  const bodyRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const content = contentRef.current;
    if (open || !content) return undefined;
    const measure = () => setClipped(content.clientHeight === 0 || content.scrollHeight > content.clientHeight);
    measure();
    // An image that loads or a narrower viewport changes the height without a new render.
    if (typeof ResizeObserver === 'undefined' || !bodyRef.current) return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(bodyRef.current);
    return () => observer.disconnect();
  }, [open, children]);
  const returnTo = useRef<number | null>(null);
  const viewport = () => rootRef.current?.closest<HTMLElement>('[data-gds-message-viewport]') ?? document.scrollingElement;
  const toggle = () => {
    if (!open) returnTo.current = viewport()?.scrollTop ?? null;
    onExpand();
    setOpen(!open);
  };
  useLayoutEffect(() => {
    const scroller = viewport();
    if (open || returnTo.current === null || !scroller) return;
    scroller.scrollTop = returnTo.current;
    returnTo.current = null;
    scroller.dispatchEvent(new Event('scroll'));
  }, [open]);
  return (
    <Box ref={rootRef}>
      <Box
        ref={contentRef}
        id={id}
        // Focus reaching clipped content shows it.
        onFocus={() => setOpen(true)}
        style={open ? undefined : { maxBlockSize: '8lh', overflow: 'hidden' }}
      >
        <Box ref={bodyRef}>{children}</Box>
      </Box>
      {clipped ? (
        <Button variant="subtle" color="inherit" mih="var(--gds-control-height-md)" px={0} aria-expanded={open} aria-controls={id} onClick={toggle}>
          {open ? less : more}
        </Button>
      ) : null}
    </Box>
  );
}

/** One message row; with `swipe`, a swipe toward the start of the line presses its action button. */
function MessageRow({ swipe, zoomed, still, ...props }: StackProps & ComponentPropsWithoutRef<'div'> & { swipe: boolean; zoomed: boolean; still: boolean }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const { offset, touchAction, handlers } = useGdsSwipeGesture({
    // The row's own trigger is two levels down; a menu inside the message's content is deeper.
    onSwipeStart: () => rowRef.current?.querySelector<HTMLElement>(':scope > div > [data-gds-action-menu]')?.click(),
    zoomed,
  });
  return (
    <Stack
      ref={rowRef}
      {...props}
      {...(swipe ? handlers : undefined)}
      data-gds-message-swipe={swipe ? '' : undefined}
      style={swipe ? { touchAction, transform: offset && !still ? `translateX(${offset}px)` : undefined } : undefined}
    />
  );
}

/**
 * Conversation between people, as a `role="log"` region. The current user's messages align to
 * the end on `--gds-message-self-bg`; other people's align to the start on
 * `--gds-message-other-bg` with the sender's name, in that sender's colour, and avatar.
 * Consecutive messages from one sender share one header. A separator with the locale-formatted
 * date starts each day. A message's `tone` and `senderAccent` change its colours; links and
 * Markdown in a tinted bubble take the bubble's text colour. Every message carries the sender
 * and time for assistive technology. For
 * user and assistant chat use `ChatThread`, which this does not change.
 */
export function GdsMessageThread({
  messages, selfId, ariaLabel, height, restoreKey, reactionOptions = [], onReactionToggle,
  hasOlder = false, loadingOlder = false, onLoadOlder,
  bubbleWidth = 'default', actionsPlacement = 'beside', showSelfAvatar = false, systemVariant = 'bubble',
  swipeActions = false,
}: GdsMessageThreadProps) {
  const { t, locale } = useGdsTranslation();
  const { prefersReducedMotion } = useGdsReducedMotion();
  const zoomed = useGdsPinchZoomed(swipeActions);
  const youLabel = t('gds.messageThread.you', 'You');
  const scrolls = height !== undefined;
  const { viewportRef, contentRef, atEnd, remember, toEnd, unpin } = useReadingPosition(scrolls, restoreKey);

  const rows: ReactNode[] = [];
  let previousDay = '';
  let previousSender = '';
  for (const message of messages) {
    const date = new Date(message.createdAt);
    const day = dayKey(date);
    if (day !== previousDay) {
      rows.push(
        <Divider
          key={`day-${day}`}
          role="separator"
          label={formatGdsDate(date, { locale, dateStyle: 'medium' })}
          labelPosition="center"
          data-gds-message-day=""
        />,
      );
      previousDay = day;
      previousSender = '';
    }
    const isSelf = !message.system && message.senderId === selfId;
    const showHeader = !message.system && message.senderId !== previousSender;
    previousSender = message.system ? '' : message.senderId;
    const time = formatGdsDate(date, { locale, timeStyle: 'short' });
    const sender = message.system ? t('gds.messageThread.system', 'System message') : isSelf ? youLabel : message.senderName;
    const colours = senderColours(message.senderId, message.senderAccent);
    const notice = Boolean(message.system) && systemVariant === 'compact';
    const tone = message.system ? undefined : message.tone ?? (isSelf ? 'self' : 'other');
    const actions: GdsActionMenuItem[] = [
      ...(onReactionToggle ? reactionOptions.map((option) => ({
        id: `gds-reaction-${option.id}`,
        label: t('gds.messageThread.react', 'React: {name}').replace('{name}', option.name),
        icon: option.symbol,
        onSelect: () => onReactionToggle(message.id, option.id),
      })) : []),
      ...(message.actions ?? []),
    ];

    const bubble = (
      <Box
        data-gds-message-bubble={tone ?? 'system'}
        fz={notice ? 'xs' : undefined}
        ta={notice ? 'center' : undefined}
        c={notice ? 'dimmed' : undefined}
        style={{
          // Contains the absolutely positioned sender label within the scrolling thread.
          position: 'relative',
          minInlineSize: 0,
          maxInlineSize: message.system ? '100%' : BUBBLE_WIDTHS[bubbleWidth],
          overflowWrap: 'break-word',
          padding: notice ? undefined : 'var(--gds-space-card-padding-xtight) var(--gds-space-card-padding-tight)',
          borderRadius: 'var(--gds-radius-card)',
          ...(tone ? BUBBLE_COLOURS[tone] : undefined),
          border: notice || (tone && tone !== 'other') ? undefined : 'calc(var(--gds-focus-ring-width) / 2) solid var(--gds-border-subtle)',
        }}
      >
        <VisuallyHidden>{`${sender}, ${time}: `}</VisuallyHidden>
        {message.collapsible ? (
          <CollapsibleContent onExpand={unpin} more={t('gds.messageThread.showMore', 'Show more')} less={t('gds.messageThread.showLess', 'Show less')}>
            {message.content}
          </CollapsibleContent>
        ) : <Box>{message.content}</Box>}
        {notice ? null : <Text size="xs" aria-hidden="true" ta={isSelf ? 'end' : 'start'}>{time}</Text>}
      </Box>
    );
    const menu = actions.length > 0 ? (
      <GdsActionMenu
        label={t('gds.messageThread.actions', 'Actions for message from {name}, {time}').replace('{name}', sender).replace('{time}', time)}
        actions={actions}
      />
    ) : null;
    const besideMenu = actionsPlacement === 'beside' ? menu : null;
    const belowMenu = actionsPlacement === 'below' ? menu : null;

    const avatar = message.avatar ?? <Avatar src={message.senderAvatarSrc} name={message.senderName} size="sm" />;

    rows.push(
      <MessageRow
        key={message.id}
        swipe={swipeActions && actions.length > 0}
        zoomed={zoomed}
        still={prefersReducedMotion}
        gap="text-gap-tight"
        align={message.system ? 'center' : isSelf ? 'flex-end' : 'flex-start'}
        data-gds-message={message.system ? 'system' : isSelf ? 'self' : 'other'}
        data-gds-message-id={message.id}
      >
        {showHeader ? (
          <Group gap="inline-gap-xtight" wrap="nowrap" aria-hidden="true">
            {isSelf ? null : avatar}
            <Text size="xs" fw={600} px={isSelf ? undefined : 'inline-gap-xtight'} style={isSelf ? undefined : { ...colours, borderRadius: 'var(--gds-radius-sm)' }}>
              {sender}
            </Text>
            {isSelf && showSelfAvatar ? avatar : null}
          </Group>
        ) : null}
        {besideMenu ? (
          <Group gap="inline-gap-xtight" wrap="nowrap" align="flex-start" justify={message.system ? 'center' : isSelf ? 'flex-end' : 'flex-start'} w="100%">
            {isSelf ? besideMenu : null}
            {bubble}
            {isSelf ? null : besideMenu}
          </Group>
        ) : bubble}
        {message.reactions?.length || belowMenu ? (
          <Group gap="inline-gap-xtight">
            {message.reactions?.map((reaction) => (
              <Button
                key={reaction.id}
                variant={reaction.reacted ? 'filled' : 'default'}
                mih="var(--gds-control-height-md)"
                aria-pressed={Boolean(reaction.reacted)}
                aria-label={t('gds.messageThread.reactionCount', '{name}, reactions: {count}').replace('{name}', reaction.name).replace('{count}', String(reaction.count))}
                disabled={!onReactionToggle}
                onClick={() => onReactionToggle?.(message.id, reaction.id)}
              >
                <span aria-hidden="true">{reaction.symbol} {reaction.count}</span>
              </Button>
            ))}
            {belowMenu}
          </Group>
        ) : null}
      </MessageRow>,
    );
  }

  const older = hasOlder && onLoadOlder ? (
    <Button variant="default" mih="var(--gds-control-height-md)" loading={loadingOlder} onClick={onLoadOlder} style={{ alignSelf: 'center', flexShrink: 0 }}>
      {t('gds.messageThread.loadOlder', 'Load older messages')}
    </Button>
  ) : null;
  const log = (
    <Stack gap="stack-gap-tight" role="log" aria-label={ariaLabel} aria-live="polite" aria-busy={loadingOlder || undefined} data-gds-message-thread="">
      {rows}
    </Stack>
  );
  if (!scrolls) {
    return older ? <Stack gap="stack-gap-tight">{older}{log}</Stack> : log;
  }
  return (
    <Box style={{ position: 'relative', display: 'flex', flexDirection: 'column', blockSize: height, minBlockSize: 0 }}>
      <Box
        ref={viewportRef}
        role="group"
        aria-label={ariaLabel}
        tabIndex={0}
        onScroll={remember}
        data-gds-message-viewport=""
        data-gds-pull-ignore=""
        style={{ flex: 1, minBlockSize: 0, overflowY: 'auto', overflowAnchor: 'none', overscrollBehavior: 'contain' }}
      >
        <Stack ref={contentRef} gap="stack-gap-tight">{older}{log}</Stack>
      </Box>
      {atEnd ? null : (
        <Button
          mih="var(--gds-control-height-md)"
          onClick={toEnd}
          style={{ position: 'absolute', insetBlockEnd: 'var(--gds-space-panel-padding-tight)', insetInline: 0, marginInline: 'auto', inlineSize: 'fit-content' }}
        >
          {t('gds.messageThread.jumpToLatest', 'Jump to latest')}
        </Button>
      )}
    </Box>
  );
}
