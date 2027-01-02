'use client';

import { forwardRef, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { Avatar, Box, Button, Divider, Group, Stack, Text, VisuallyHidden, type StackProps } from '@mantine/core';
import { GDS_ACCENT_NAMES, useGdsReducedMotion, useGdsTranslation, type GdsAccentName } from '@sovereignsquad/gds-theme';
import { formatGdsDate, isGdsDateOnly, toGdsLocalDate } from './GdsI18nRuntime.shared';
import { GdsActionMenu, type GdsActionMenuItem } from './GdsActionMenu.client';
import { gdsResolvedAccentTokens } from './GdsBadge.shared';
import { GdsJumpToLatest } from './GdsJumpToLatest.client';
import { useGdsPinchZoomed, useGdsSwipeGesture } from './useGdsSwipeGesture.client';
import { useReadingPosition } from './useReadingPosition.client';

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
  /** When the message was sent. A date-only `yyyy-mm-dd` string is that day in every time zone. */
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
   * only while the reader is at the end or when the reader sends it, keeps the reader's place through re-renders and older
   * messages, and offers a button back to the latest one, in its own row below the messages.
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
  /** Writes a message's time. Defaults to the short time of the GDS locale. */
  formatTime?: (date: Date) => string;
  /**
   * Writes the date of a day separator, such as "Today". A new separator starts where the text
   * changes. Defaults to the date of the GDS locale, with one separator for each day.
   */
  formatDay?: (date: Date) => string;
}

/** What a `ref` on {@link GdsMessageThread} gives. */
export interface GdsMessageThreadHandle {
  /**
   * Shows a message in the middle of the visible part, or from its start when it is taller, and
   * moves the focus to it unless a text field has the focus. The thread then stops following the
   * newest message. Returns `false` when the message is not among `messages`: load it first.
   */
  scrollToMessage: (id: string) => boolean;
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
 *
 * @example
 * ```tsx
 * const thread = useRef<GdsMessageThreadHandle>(null);
 * <GdsMessageThread ref={thread} messages={messages} selfId={me} ariaLabel="Release planning" height="100%" />
 * <Button onClick={() => thread.current?.scrollToMessage(replyToId)}>Show the original message</Button>
 * ```
 */
export const GdsMessageThread = forwardRef<GdsMessageThreadHandle, GdsMessageThreadProps>(function GdsMessageThread({
  messages, selfId, ariaLabel, height, restoreKey, reactionOptions = [], onReactionToggle,
  hasOlder = false, loadingOlder = false, onLoadOlder,
  bubbleWidth = 'default', actionsPlacement = 'beside', showSelfAvatar = false, systemVariant = 'bubble',
  swipeActions = false, formatTime, formatDay,
}, ref) {
  const { t, locale } = useGdsTranslation();
  const { prefersReducedMotion } = useGdsReducedMotion();
  const zoomed = useGdsPinchZoomed(swipeActions);
  const youLabel = t('gds.messageThread.you', 'You');
  const scrolls = height !== undefined;
  const { viewportRef, contentRef, atEnd, remember, follow, toEnd, unpin, show } = useReadingPosition(scrolls, restoreKey);
  const lastId = useRef<string>(undefined);
  useLayoutEffect(() => {
    const seen = messages.findIndex((message) => message.id === lastId.current);
    lastId.current = messages.at(-1)?.id;
    // The reader's own new message ends the reading of older ones.
    if (scrolls && seen >= 0 && messages.slice(seen + 1).some((message) => !message.system && message.senderId === selfId)) follow();
  });
  const logRef = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => ({
    scrollToMessage: (id) => {
      const message = [...(logRef.current?.querySelectorAll<HTMLElement>('[data-gds-message-id]') ?? [])].find((row) => row.dataset.gdsMessageId === id);
      if (!message) return false;
      show(message);
      return true;
    },
  }));

  const rows: ReactNode[] = [];
  let previousDay = '';
  let previousSender = '';
  for (const message of messages) {
    const date = toGdsLocalDate(message.createdAt);
    const day = formatDay ? formatDay(date) : dayKey(date);
    if (day !== previousDay) {
      rows.push(
        <Divider
          key={formatDay ? `day-${dayKey(date)}-${day}` : `day-${day}`}
          role="separator"
          label={formatDay ? day : formatGdsDate(message.createdAt, { locale, dateStyle: 'medium' })}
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
    // A message with a day and no time names the day.
    const time = isGdsDateOnly(message.createdAt) ? formatGdsDate(message.createdAt, { locale, dateStyle: 'medium' }) : formatTime ? formatTime(date) : formatGdsDate(date, { locale, timeStyle: 'short' });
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
    <Stack ref={logRef} gap="stack-gap-tight" role="log" aria-label={ariaLabel} aria-live="polite" aria-busy={loadingOlder || undefined} data-gds-message-thread="">
      {rows}
    </Stack>
  );
  if (!scrolls) {
    return older ? <Stack gap="stack-gap-tight">{older}{log}</Stack> : log;
  }
  return (
    <Box style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gds-space-stack-gap-tight)', blockSize: height, minBlockSize: 0 }}>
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
      {atEnd ? null : <GdsJumpToLatest onJump={toEnd} />}
    </Box>
  );
});
