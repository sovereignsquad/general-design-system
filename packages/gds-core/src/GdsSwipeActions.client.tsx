'use client';

import { ActionIcon, Box, Button, Group } from '@mantine/core';
import { useGdsReducedMotion, useGdsTranslation } from '@sovereignsquad/gds-theme';
import { useId, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { GdsIcons } from './icons';

/** Sideways finger travel in pixels at which releasing opens or closes the actions. */
export const GDS_SWIPE_THRESHOLD = 48;
/** Largest distance in pixels the row follows the finger. */
const SWIPE_MAX = 96;
/** Finger movement in pixels ignored before a gesture's direction is read. */
const DIRECTION_SLOP = 8;

/** One action of a {@link GdsSwipeActions} row. */
export interface GdsSwipeAction {
  id: string;
  /** Visible name of the action. */
  label: string;
  icon?: ReactNode;
  /** Styles the action as destructive. */
  destructive?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

/** Props for {@link GdsSwipeActions}. */
export interface GdsSwipeActionsProps {
  /** Name of the row, used to name its actions button. */
  label: string;
  actions: GdsSwipeAction[];
  /** The row. */
  children: ReactNode;
}

/**
 * A list row whose actions open with a button that is always visible, or with a sideways swipe on
 * a touch screen: toward the start of the line opens, the other way closes. A swipe never runs an
 * action by itself. The row only scrolls vertically, so a sideways swipe does not scroll or start
 * a pull to refresh. Escape closes the actions.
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
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const gesture = useRef<{ id: number; x: number; y: number; sideways: boolean; inward: number } | null>(null);
  const swiped = useRef(false);
  const [open, setOpen] = useState(false);
  const [offset, setOffset] = useState(0);

  const end = () => {
    gesture.current = null;
    setOffset(0);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    swiped.current = false;
    if (event.pointerType === 'mouse' || !event.isPrimary) return;
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, sideways: false, inward: 0 };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.sideways) {
      if (Math.abs(dx) < DIRECTION_SLOP && Math.abs(dy) < DIRECTION_SLOP) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        end();
        return;
      }
      current.sideways = true;
      swiped.current = true;
    }
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    // Positive when the finger moves toward the start of the line.
    current.inward = rtl ? dx : -dx;
    const travel = Math.max(0, Math.min(SWIPE_MAX, open ? -current.inward : current.inward));
    const towardStart = open ? -1 : 1;
    setOffset(travel * towardStart * (rtl ? 1 : -1));
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    if (current.sideways && current.inward >= GDS_SWIPE_THRESHOLD) setOpen(true);
    if (current.sideways && current.inward <= -GDS_SWIPE_THRESHOLD) setOpen(false);
    end();
  };

  // The click that follows a swipe must not open a link or press a button in the row.
  const onClickCapture = (event: MouseEvent) => {
    if (!swiped.current) return;
    swiped.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const close = () => {
    setOpen(false);
    toggleRef.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !open) return;
    event.stopPropagation();
    close();
  };

  return (
    <Group wrap="wrap" justify="flex-end" gap="inline-gap-xtight" data-gds-swipe-actions={open ? 'open' : 'closed'} onKeyDown={onKeyDown}>
      <Box
        flex={1}
        miw="min(12rem, 60%)"
        data-gds-swipe-row=""
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={end}
        onClickCapture={onClickCapture}
        style={{
          touchAction: 'pan-y',
          transform: offset && !prefersReducedMotion ? `translateX(${offset}px)` : undefined,
        }}
      >
        {children}
      </Box>
      <ActionIcon
        ref={toggleRef}
        variant="subtle"
        color="gray"
        size="var(--gds-control-height-md)"
        aria-label={t('gds.swipeActions.toggle', 'Actions for {item}').replace('{item}', () => label)}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <GdsIcons.More size="1.25rem" aria-hidden />
      </ActionIcon>
      {open ? (
        <Group id={panelId} gap="inline-gap-xtight" justify="flex-end">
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
