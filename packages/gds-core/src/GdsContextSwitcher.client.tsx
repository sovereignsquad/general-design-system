'use client';

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Box, Button, NavLink, Stack, VisuallyHidden } from '@mantine/core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { formatGdsCount } from './GdsCountAnchor';
import { GdsCountBadge } from './GdsCountBadge';
import { GdsIcons } from './icons';
import { GdsSheet } from './OverlayManager.client';

/** One context, such as a workspace or a space, in {@link GdsContextSwitcher}. */
export interface GdsContextSwitcherItem {
  id: string;
  label: string;
  /** Second line under the label. */
  secondary?: ReactNode;
  /** Avatar or icon before the label. */
  mark?: ReactNode;
  /** Marks the entry as having something unread. The phone button adds up the `count` of these entries. */
  unread?: boolean;
  /** Number shown at the end of the entry, such as its new messages. Nothing shows at 0. */
  count?: number;
  /** What `count` counts, for assistive technology, e.g. `new messages`. */
  countLabel?: string;
}

/** Props for {@link GdsContextSwitcher}. */
export interface GdsContextSwitcherProps {
  /** The contexts, in display order. */
  items: readonly GdsContextSwitcherItem[];
  /** `id` of the current context. */
  value: string;
  /** Called with the `id` of the chosen context. */
  onChange: (id: string) => void;
  /**
   * `rail` lists the contexts in place and is hidden below `breakpoint`; `button` shows the
   * current one and opens a bottom sheet, and is hidden from `breakpoint` up. Render one of
   * each: the rail in the sidebar, the button in the header.
   */
  presentation: 'rail' | 'button';
  /**
   * Width at which the rail replaces the button; defaults to `sm`. `none` shows either one at every
   * width, for a header or a sidebar that stands alone.
   */
  breakpoint?: 'xs' | 'sm' | 'md' | 'lg' | 'none';
  /** Names the list, the button and the sheet. */
  label?: string;
  /**
   * Content under the entries, such as a button that adds a context. A function receives `close`,
   * which closes the sheet of the `button` presentation.
   */
  footer?: ReactNode | ((close: () => void) => ReactNode);
  /**
   * Text before the current context on the button, such as the organisation it belongs to. It is
   * shortened before the context is.
   */
  prefix?: string;
}

function ContextList({ items, value, onSelect, label }: {
  items: readonly GdsContextSwitcherItem[];
  value: string;
  onSelect: (id: string) => void;
  label: string;
}) {
  const { t } = useGdsTranslation();
  const list = useRef<HTMLDivElement>(null);
  const current = items.some((item) => item.id === value) ? value : items[0]?.id;
  const [focused, setFocused] = useState<string>();
  const tabStop = items.some((item) => item.id === focused) ? focused : current;

  const move = (event: KeyboardEvent) => {
    const entries = Array.from(list.current?.querySelectorAll<HTMLElement>('[data-gds-context]') ?? []);
    const index = entries.indexOf(event.target as HTMLElement);
    const next = {
      ArrowDown: (index + 1) % entries.length,
      ArrowUp: (index - 1 + entries.length) % entries.length,
      Home: 0,
      End: entries.length - 1,
    }[event.key];
    if (index < 0 || next === undefined) return;
    event.preventDefault();
    entries[next].focus();
  };

  return (
    <Stack ref={list} component="nav" gap="stack-gap-xtight" aria-label={label} onKeyDown={move}>
      {items.map((item) => (
        <NavLink
          key={item.id}
          component="button"
          type="button"
          data-gds-context={item.id}
          active={item.id === value}
          aria-current={item.id === value ? 'true' : undefined}
          tabIndex={item.id === tabStop ? 0 : -1}
          label={item.label}
          description={item.secondary}
          leftSection={item.mark}
          rightSection={item.count ? (
            <>
              <GdsCountBadge value={item.count} label={item.countLabel ?? ''} tone={item.unread ? 'info' : 'neutral'} live={false} />
              {item.unread ? <VisuallyHidden>{t('gds.contextSwitcher.unread', 'Unread')}</VisuallyHidden> : null}
            </>
          ) : item.unread ? (
            <Box component="span" data-gds-context-unread="">
              <VisuallyHidden>{t('gds.contextSwitcher.unread', 'Unread')}</VisuallyHidden>
            </Box>
          ) : undefined}
          onFocus={() => setFocused(item.id)}
          onClick={() => onSelect(item.id)}
        />
      ))}
    </Stack>
  );
}

/**
 * Switches between contexts: a rail of entries on wide screens, a button opening a sheet on
 * phones. The button shows the unread `count` of the other entries, or a dot when they have none, and
 * keeps the current name on one line. Each entry takes a second line, a count and an unread mark;
 * arrow keys, Home and End move between entries.
 *
 * @example
 * <GdsContextSwitcher presentation="rail" items={spaces} value={spaceId} onChange={setSpaceId} />
 */
export function GdsContextSwitcher({ items, value, onChange, presentation, breakpoint = 'sm', label: labelProp, footer, prefix }: GdsContextSwitcherProps) {
  const { t } = useGdsTranslation();
  const label = labelProp ?? t('gds.contextSwitcher.label', 'Switch context');
  const [opened, setOpened] = useState(false);
  const swapAt = breakpoint === 'none' ? undefined : breakpoint;
  const unreadNoteId = useId();
  const sheetId = useId();
  const under = typeof footer === 'function' ? footer(() => setOpened(false)) : footer;

  if (presentation === 'rail') {
    return (
      <Box visibleFrom={swapAt} data-gds-context-switcher="rail">
        <ContextList items={items} value={value} onSelect={onChange} label={label} />
        {under ? <Box mt="stack-gap-xtight" data-gds-context-footer="">{under}</Box> : null}
      </Box>
    );
  }

  const current = items.find((item) => item.id === value);
  const unreadItems = items.filter((item) => item.unread && item.id !== value);
  const unreadElsewhere = unreadItems.length > 0;
  const counted = unreadItems.filter((item) => item.count);
  const unreadCount = counted.reduce((sum, item) => sum + (item.count ?? 0), 0);
  // Entries that count different things have no common name for the total.
  const countLabel = counted.every((item) => item.countLabel === counted[0].countLabel) ? counted[0]?.countLabel : undefined;
  const unreadText = t('gds.contextSwitcher.unread', 'Unread');

  return (
    <Box hiddenFrom={swapAt} data-gds-context-switcher="button" miw={0}>
      <Button
        variant="subtle"
        maw="100%"
        leftSection={current?.mark}
        rightSection={(
          <>
            <GdsIcons.ChevronDown size="1rem" aria-hidden />
            {unreadCount ? (
              <Box component="span" data-gds-context-total="" aria-hidden>
                <GdsCountBadge value={unreadCount} label="" tone="info" live={false} />
              </Box>
            ) : unreadElsewhere ? <Box component="span" data-gds-context-unread="" aria-hidden /> : null}
          </>
        )}
        aria-label={current ? `${label}: ${prefix ? `${prefix} ` : ''}${current.label}` : label}
        aria-haspopup="dialog"
        aria-expanded={opened}
        aria-describedby={unreadElsewhere ? unreadNoteId : undefined}
        onClick={() => setOpened(true)}
      >
        {current ? (
          <span data-gds-context-current="">
            {prefix ? <span data-gds-context-prefix="">{prefix}</span> : null}
            <span data-gds-context-name="">{current.label}</span>
          </span>
        ) : null}
      </Button>
      {unreadElsewhere ? <VisuallyHidden id={unreadNoteId}>{unreadCount ? `${unreadText}: ${[formatGdsCount(unreadCount).display, countLabel].filter(Boolean).join(' ')}` : unreadText}</VisuallyHidden> : null}
      <GdsSheet id={`gds-context-sheet-${sheetId}`} opened={opened} onClose={() => setOpened(false)} title={label}>
        <ContextList
          items={items}
          value={value}
          label={label}
          onSelect={(id) => {
            setOpened(false);
            onChange(id);
          }}
        />
        {under ? <Box mt="stack-gap-tight" data-gds-context-footer="">{under}</Box> : null}
      </GdsSheet>
    </Box>
  );
}
