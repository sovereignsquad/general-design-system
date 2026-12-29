'use client';

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ActionIcon, Box, Group, Paper, Text, VisuallyHidden } from '@mantine/core';
import { useGdsReducedMotion, useGdsTranslation } from '@sovereignsquad/gds-theme';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { GdsIcons } from './icons';

/** One row of a {@link GdsSortableList}. */
export interface GdsSortableItem {
  /** Stable identity of the row. */
  id: string;
  /** Plain-text name, used in the control names and announcements. */
  label: string;
  /** Row body. The label is shown when omitted. */
  content?: ReactNode;
}

/** A completed move, described by the new position. */
export interface GdsSortableMove {
  /** The moved item. */
  id: string;
  /** Index before the move. */
  from: number;
  /** Index after the move. */
  to: number;
  /** Item now directly before the moved one, or `null` when it is first. */
  previousId: string | null;
  /** Item now directly after the moved one, or `null` when it is last. */
  nextId: string | null;
  /** Every id in the new order. */
  order: string[];
}

/** The move of the item at `from` to `to`, or `null` when nothing would change. */
export function gdsSortableMove(ids: readonly string[], from: number, to: number): GdsSortableMove | null {
  if (from === to || from < 0 || to < 0 || from >= ids.length || to >= ids.length) return null;
  const order = [...ids];
  const [id] = order.splice(from, 1);
  order.splice(to, 0, id);
  return { id, from, to, previousId: order[to - 1] ?? null, nextId: order[to + 1] ?? null, order };
}

/** Props for {@link GdsSortableList}. */
export interface GdsSortableListProps {
  /** Rows in their current order. */
  items: GdsSortableItem[];
  /** Called once per completed move. Reorder `items` in response. */
  onMove: (move: GdsSortableMove) => void;
  /** Accessible name of the list. */
  label: string;
  /** Turns reordering off and hides the move controls. */
  disabled?: boolean;
}

interface RowProps {
  item: GdsSortableItem;
  index: number;
  total: number;
  disabled: boolean;
  reducedMotion: boolean;
  onStep: (from: number, to: number) => void;
}

const CONTROL_SIZE = 'var(--gds-control-height-md)';

function SortableRow({ item, index, total, disabled, reducedMotion, onStep }: RowProps) {
  const { t } = useGdsTranslation();
  const sortable = useSortable({ id: item.id, disabled });
  const named = (text: string) => text.replace('{item}', () => item.label);

  const step = (to: number, direction: 'up' | 'down', name: string) => {
    const unavailable = to < 0 || to >= total;
    const Icon = direction === 'up' ? GdsIcons.ArrowUp : GdsIcons.ArrowDown;
    return (
      <ActionIcon
        variant="subtle"
        color="gray"
        size={CONTROL_SIZE}
        aria-label={name}
        // Stays focusable at either end, so focus is not dropped when a row reaches it.
        aria-disabled={unavailable || undefined}
        opacity={unavailable ? 'var(--gds-opacity-inactive, 0.4)' : undefined}
        data-gds-sortable-step={direction}
        onClick={() => onStep(index, to)}
      >
        <Icon size="1.25rem" data-gds-icon-size="action" aria-hidden />
      </ActionIcon>
    );
  };

  return (
    <Paper
      component="li"
      withBorder
      radius="var(--gds-radius-card)"
      p="card-padding-tight"
      ref={sortable.setNodeRef}
      data-gds-sortable-item={item.id}
      pos="relative"
      shadow={sortable.isDragging ? 'md' : undefined}
      style={{
        // Card surfaces can be translucent; the lifted row must hide the rows it passes over.
        backgroundColor: sortable.isDragging ? 'var(--gds-bg-card, var(--mantine-color-body))' : undefined,
        transform: CSS.Translate.toString(sortable.transform),
        transition: reducedMotion ? undefined : sortable.transition,
        zIndex: sortable.isDragging ? 1 : undefined,
      }}
    >
      <Group gap="inline-gap-xtight" wrap="wrap">
        {disabled ? null : (
          <ActionIcon
            variant="subtle"
            color="gray"
            size={CONTROL_SIZE}
            ref={sortable.setActivatorNodeRef}
            style={{ cursor: 'grab', touchAction: 'none' }}
            data-gds-pull-ignore=""
            {...sortable.attributes}
            {...sortable.listeners}
            aria-label={named(t('gds.sortable.reorder', 'Reorder {item}'))}
          >
            <GdsIcons.DragHandle size="1.25rem" data-gds-icon-size="action" aria-hidden />
          </ActionIcon>
        )}
        {/* A rem minimum moves the buttons to their own line when large text would squeeze the name. */}
        <Box flex={1} miw="min(6rem, 60%)">{item.content ?? <Text>{item.label}</Text>}</Box>
        {disabled ? null : (
          <Group gap={0} wrap="nowrap" ml="auto">
            {step(index - 1, 'up', named(t('gds.sortable.moveUp', 'Move {item} up')))}
            {step(index + 1, 'down', named(t('gds.sortable.moveDown', 'Move {item} down')))}
          </Group>
        )}
      </Group>
    </Paper>
  );
}

/**
 * An ordered list that can be rearranged by dragging the handle, with the Move up and Move down
 * buttons, or from the keyboard: Space or Enter on the handle picks a row up, the arrow keys move
 * it, Space or Enter drops it and Escape cancels. Every move is announced, and dragging near the
 * edge of a scrolling container scrolls it.
 *
 * @example
 * ```tsx
 * <GdsSortableList label="Playlist" items={tracks} onMove={({ id, previousId, nextId, order }) => save(order)} />
 * ```
 */
export function GdsSortableList({ items, onMove, label, disabled = false }: GdsSortableListProps) {
  const { t } = useGdsTranslation();
  const { prefersReducedMotion } = useGdsReducedMotion();
  const listRef = useRef<HTMLUListElement>(null);
  const refocus = useRef<{ id: string; direction: string } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = items.map((item) => item.id);

  const fill = (text: string, id: string, at: number) =>
    text
      .replace('{item}', () => items.find((item) => item.id === id)?.label ?? id)
      .replace('{position}', String(at + 1))
      .replace('{total}', String(items.length));
  const movedText = (id: string, at: number) => fill(t('gds.sortable.moved', '{item} moved to position {position} of {total}'), id, at);

  // Reordering re-inserts the row, which drops focus from the button that was pressed.
  useEffect(() => {
    const pending = refocus.current;
    refocus.current = null;
    if (!pending || (document.activeElement && document.activeElement !== document.body)) return;
    const rows = Array.from(listRef.current?.children ?? []);
    rows
      .find((row) => row.getAttribute('data-gds-sortable-item') === pending.id)
      ?.querySelector<HTMLElement>(`[data-gds-sortable-step="${pending.direction}"]`)
      ?.focus();
  });

  const onStep = (from: number, to: number) => {
    const move = gdsSortableMove(ids, from, to);
    if (!move) return;
    refocus.current = { id: move.id, direction: to < from ? 'up' : 'down' };
    setAnnouncement(movedText(move.id, to));
    onMove(move);
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const move = over ? gdsSortableMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))) : null;
    if (move) onMove(move);
  };

  const positionOf = (id: unknown) => ids.indexOf(String(id));
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      fill(t('gds.sortable.pickedUp', 'Picked up {item}, position {position} of {total}'), String(active.id), positionOf(active.id)),
    onDragOver: ({ active, over }) =>
      over ? fill(t('gds.sortable.over', '{item} is at position {position} of {total}'), String(active.id), positionOf(over.id)) : undefined,
    onDragEnd: ({ active, over }) => movedText(String(active.id), positionOf(over?.id ?? active.id)),
    onDragCancel: ({ active }) =>
      fill(t('gds.sortable.cancelled', 'Reordering cancelled. {item} is back at position {position} of {total}'), String(active.id), positionOf(active.id)),
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable: t(
            'gds.sortable.instructions',
            'Press Space or Enter to pick up the item, use the arrow keys to move it, press Space or Enter to drop it, or press Escape to cancel.',
          ),
        },
      }}
      onDragStart={() => setAnnouncement('')}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <Box
          component="ul"
          ref={listRef}
          aria-label={label}
          m={0}
          p={0}
          style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 'var(--gds-space-stack-gap-xtight)' }}
        >
          {items.map((item, index) => (
            <SortableRow
              key={item.id}
              item={item}
              index={index}
              total={items.length}
              disabled={disabled}
              reducedMotion={prefersReducedMotion}
              onStep={onStep}
            />
          ))}
        </Box>
      </SortableContext>
      <VisuallyHidden role="status">{announcement}</VisuallyHidden>
    </DndContext>
  );
}
