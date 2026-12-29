'use client';

import { Box, Button, Group } from '@mantine/core';
import { useGdsReducedMotion, useGdsTranslation } from '@sovereignsquad/gds-theme';
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { GdsActionMenu, type GdsActionMenuItem } from './GdsActionMenu.client';
import { useGdsPinchZoomed, useGdsSwipeGesture } from './useGdsSwipeGesture.client';

export { GDS_SWIPE_THRESHOLD } from './useGdsSwipeGesture.client';

/** Props for {@link GdsSwipeActions}. */
export interface GdsSwipeActionsProps {
  /** Name of the row, used to name its actions button. */
  label: string;
  /** The actions, in the menu and in the swiped-open row. */
  actions: GdsActionMenuItem[];
  /** The row. */
  children: ReactNode;
}

/**
 * A list row with a {@link GdsActionMenu} that is always visible, and on a touch screen a sideways
 * swipe that shows the same actions as buttons: toward the start of the line shows them, the other
 * way hides them. A swipe never runs an action by itself. A sideways swipe does not scroll the page
 * or start a pull to refresh; pinch zoom keeps working, a zoomed page is not swiped, and a second
 * finger cancels the swipe. Escape hides the buttons.
 *
 * @example
 * ```tsx
 * <GdsSwipeActions label="Weekly report" actions={[{ id: 'archive', label: 'Archive', onSelect: archive }]}>
 *   <Text>Weekly report</Text>
 * </GdsSwipeActions>
 * ```
 */
export function GdsSwipeActions({ label, actions, children }: GdsSwipeActionsProps) {
  const { t } = useGdsTranslation();
  const { prefersReducedMotion } = useGdsReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const zoomed = useGdsPinchZoomed();
  const { offset, touchAction, handlers } = useGdsSwipeGesture({
    onSwipeStart: () => setOpen(true),
    onSwipeEnd: () => setOpen(false),
    reversed: open,
    zoomed,
  });

  const close = () => {
    setOpen(false);
    rootRef.current?.querySelector<HTMLElement>('[data-gds-action-menu]')?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !open) return;
    event.stopPropagation();
    close();
  };

  return (
    <Group ref={rootRef} wrap="wrap" justify="flex-end" gap="inline-gap-xtight" data-gds-swipe-actions={open ? 'open' : 'closed'} onKeyDown={onKeyDown}>
      <Box
        flex={1}
        miw="min(var(--gds-layout-wrap-basis, 12rem), 60%)"
        data-gds-swipe-row=""
        {...handlers}
        style={{
          touchAction,
          transform: offset && !prefersReducedMotion ? `translateX(${offset}px)` : undefined,
        }}
      >
        {children}
      </Box>
      <GdsActionMenu
        label={t('gds.swipeActions.toggle', 'Actions for {item}').replace('{item}', () => label)}
        actions={actions}
        onOpenChange={(menuOpen) => {
          if (menuOpen) setOpen(false);
        }}
      />
      {open ? (
        <Group gap="inline-gap-xtight" justify="flex-end" data-gds-swipe-panel="">
          {actions.map((action) => (
            <Button
              key={action.id}
              variant={action.destructive ? 'filled' : 'default'}
              color={action.destructive ? 'red' : undefined}
              mih="var(--gds-control-height-md)"
              leftSection={action.icon}
              disabled={action.disabled}
              onClick={() => {
                close();
                action.onSelect();
              }}
            >
              {action.label}
            </Button>
          ))}
        </Group>
      ) : null}
    </Group>
  );
}
