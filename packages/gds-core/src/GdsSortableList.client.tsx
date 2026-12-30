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
  type PointerSensorProps,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ActionIcon, Box, Group, Menu, Paper, Text, VisuallyHidden, type PaperProps } from '@mantine/core';
import { useGdsAccessibilityMode, useGdsReducedMotion, useGdsTranslation } from '@sovereignsquad/gds-theme';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { GDS_ERROR_TEXT_COLOR } from './error-text';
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

/** Look of a row's surface: Mantine `Paper` style props, a class, a style and `data-*` attributes. */
export type GdsSortableRowProps = Pick<PaperProps, 'p' | 'px' | 'py' | 'bg' | 'radius' | 'shadow' | 'withBorder' | 'className' | 'style'>
  & { [attribute: `data-${string}`]: unknown };

/** The state of a row, for {@link GdsSortableListProps.rowProps}. */
export interface GdsSortableRowState {
  /** Position in the order shown. */
  index: number;
  /** The row is picked up. */
  dragging: boolean;
}

/** Props for {@link GdsSortableList}. */
export interface GdsSortableListProps {
  /** Rows in their current order. */
  items: GdsSortableItem[];
  /**
   * Called once per completed move. Reorder `items` in response.
   *
   * To save the order first, return a promise and reorder `items` before it resolves. The list shows
   * the new order meanwhile and announces the move when the promise resolves. When it rejects, the row
   * goes back and the failure is shown and announced. A move made while another is being saved waits
   * for it, and is then reported against the order that was saved.
   */
  onMove: (move: GdsSortableMove) => unknown;
  /** Called with the reason when the promise of `onMove` rejects. */
  onMoveError?: (error: unknown, move: GdsSortableMove) => void;
  /** Called when a row is picked up, by pointer, touch or keyboard. */
  onDragStart?: (id: string) => void;
  /** Called when a picked up row is put back without a move, such as with Escape. */
  onDragCancel?: (id: string) => void;
  /** Called when a picked up row is dropped, after `onMove` unless the move waits for another to be saved. `move` is `null` when it did not move. */
  onDragEnd?: (id: string, move: GdsSortableMove | null) => void;
  /** Accessible name of the list. */
  label: string;
  /** Turns reordering off and hides the move controls. */
  disabled?: boolean;
  /**
   * `buttons` shows Move up and Move down on every row. `menu` leaves them out and opens them as a menu
   * when the handle is tapped or clicked. The keyboard moves are the same. Defaults to `buttons`.
   */
  moveControls?: 'buttons' | 'menu';
  /** Style of every row, or a function of the row and its state. */
  rowProps?: GdsSortableRowProps | ((item: GdsSortableItem, state: GdsSortableRowState) => GdsSortableRowProps);
}

/** In accessibility mode a second finger puts the row back, so that a pinch from the handle can zoom. */
class HandleSensor extends PointerSensor {
  constructor(props: PointerSensorProps) {
    super(props);
    const { pointerId, pointerType } = props.event as globalThis.PointerEvent;
    if (pointerType !== 'touch' || document.documentElement.getAttribute('data-gds-accessibility-mode') !== 'on') return;
    const stop = () => {
      document.removeEventListener('pointerdown', onSecondFinger, true);
      document.removeEventListener('pointerup', stop);
      document.removeEventListener('pointercancel', stop);
    };
    const onSecondFinger = (event: globalThis.PointerEvent) => {
      // The sensor listens on the document.
      if (event.pointerId !== pointerId) document.dispatchEvent(new Event('pointercancel'));
    };
    document.addEventListener('pointerdown', onSecondFinger, true);
    document.addEventListener('pointerup', stop);
    document.addEventListener('pointercancel', stop);
  }
}

type PendingMove = Pick<GdsSortableMove, 'id' | 'previousId' | 'nextId'>;

/** `ids` with a move applied that is not in them yet. The neighbours may have moved since. */
function withMove(ids: string[], { id, previousId, nextId }: PendingMove): string[] {
  if (!ids.includes(id)) return ids;
  const rest = ids.filter((other) => other !== id);
  const after = previousId === null ? 0 : rest.indexOf(previousId) + 1;
  const at = previousId === null || after > 0 ? after : nextId === null ? rest.length : rest.indexOf(nextId);
  return at < 0 ? ids : [...rest.slice(0, at), id, ...rest.slice(at)];
}

interface RowProps {
  item: GdsSortableItem;
  index: number;
  total: number;
  disabled: boolean;
  reducedMotion: boolean;
  menu: boolean;
  /** Why the last move of this row was not saved. */
  failure?: string;
  rowProps: GdsSortableListProps['rowProps'];
  onStep: (from: number, to: number) => void;
}

const CONTROL_SIZE = 'var(--gds-control-height-md)';

function SortableRow({ item, index, total, disabled, reducedMotion, menu, failure, rowProps, onStep }: RowProps) {
  const { t } = useGdsTranslation();
  const accessibilityMode = useGdsAccessibilityMode().enabled;
  const sortable = useSortable({ id: item.id, disabled });
  const named = (text: string) => text.replace('{item}', () => item.label);
  const upName = named(t('gds.sortable.moveUp', 'Move {item} up'));
  const downName = named(t('gds.sortable.moveDown', 'Move {item} down'));
  const { style: rowStyle, bg, ...surface } = (typeof rowProps === 'function' ? rowProps(item, { index, dragging: sortable.isDragging }) : rowProps) ?? {};
  // React drops a `background` when `backgroundColor` beside it is removed, so a row with its own
  // background switches that property.
  const ownBackground = bg !== undefined || (rowStyle && typeof rowStyle === 'object' && 'background' in rowStyle);
  const lifted = 'var(--gds-bg-card, var(--mantine-color-body))';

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

  const handle = (
    <ActionIcon
      variant="subtle"
      color="gray"
      size={CONTROL_SIZE}
      ref={sortable.setActivatorNodeRef}
      style={{ cursor: 'grab', touchAction: accessibilityMode ? 'pinch-zoom' : 'none' }}
      data-gds-pull-ignore=""
      data-gds-sortable-handle=""
      {...sortable.attributes}
      {...sortable.listeners}
      aria-label={named(t('gds.sortable.reorder', 'Reorder {item}'))}
    >
      <GdsIcons.DragHandle size="1.25rem" data-gds-icon-size="action" aria-hidden />
    </ActionIcon>
  );
  const menuItem = (to: number, direction: 'up' | 'down', name: string) => {
    const Icon = direction === 'up' ? GdsIcons.ArrowUp : GdsIcons.ArrowDown;
    return (
      <Menu.Item
        leftSection={<Icon size="1.25rem" data-gds-icon-size="action" aria-hidden />}
        disabled={to < 0 || to >= total}
        onClick={() => onStep(index, to)}
        style={{ minBlockSize: CONTROL_SIZE }}
      >
        {name}
      </Menu.Item>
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
      {...surface}
      bg={sortable.isDragging ? undefined : bg}
      shadow={sortable.isDragging ? 'md' : surface.shadow}
      style={[rowStyle, {
        // Card surfaces can be translucent; the lifted row must hide the rows it passes over.
        ...(sortable.isDragging ? { [ownBackground ? 'background' : 'backgroundColor']: lifted } : undefined),
        transform: CSS.Translate.toString(sortable.transform),
        transition: reducedMotion ? undefined : sortable.transition,
        zIndex: sortable.isDragging ? 1 : undefined,
      }]}
    >
      <Group gap="inline-gap-xtight" wrap="wrap">
        {disabled || menu ? null : handle}
        {menu && !disabled ? (
          <Menu withinPortal position="bottom-start" shadow="md" returnFocus withInitialFocusPlaceholder={false}>
            <Menu.Target>{handle}</Menu.Target>
            <Menu.Dropdown style={{ maxInlineSize: 'calc(100vw - 2 * var(--gds-space-xs))' }}>
              {menuItem(index - 1, 'up', upName)}
              {menuItem(index + 1, 'down', downName)}
            </Menu.Dropdown>
          </Menu>
        ) : null}
        {/* A rem minimum moves the buttons to their own line when large text would squeeze the name. */}
        <Box flex={1} miw="min(6rem, 60%)">{item.content ?? <Text>{item.label}</Text>}</Box>
        {disabled || menu ? null : (
          <Group gap={0} wrap="nowrap" ml="auto">
            {step(index - 1, 'up', upName)}
            {step(index + 1, 'down', downName)}
          </Group>
        )}
      </Group>
      {failure ? <Text size="sm" c={GDS_ERROR_TEXT_COLOR} aria-hidden data-gds-sortable-failure="">{failure}</Text> : null}
    </Paper>
  );
}

/**
 * An ordered list that can be rearranged by dragging the handle, with the Move up and Move down
 * buttons, or from the keyboard: Space or Enter on the handle picks a row up, the arrow keys move
 * it, Space or Enter drops it and Escape cancels. Every move is announced, and dragging near the
 * edge of a scrolling container scrolls it.
 *
 * In accessibility mode two fingers zoom the page also when the first one is on the handle; the row
 * then goes back.
 *
 * @example
 * ```tsx
 * <GdsSortableList
 *   label="Playlist"
 *   items={tracks}
 *   onMove={async ({ order }) => {
 *     await save(order);
 *     setTracks((current) => order.map((id) => current.find((track) => track.id === id)!));
 *   }}
 * />
 * ```
 */
export function GdsSortableList({
  items: savedItems, onMove, onMoveError, onDragStart, onDragCancel, onDragEnd: onDrop, label, disabled = false,
  moveControls = 'buttons', rowProps,
}: GdsSortableListProps) {
  const { t } = useGdsTranslation();
  const { prefersReducedMotion } = useGdsReducedMotion();
  const listRef = useRef<HTMLUListElement>(null);
  const refocus = useRef<{ id: string; control: string } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [pending, setPending] = useState<PendingMove[]>([]);
  const [failure, setFailure] = useState<{ id: string; text: string } | null>(null);
  const saving = useRef(false);
  const sensors = useSensors(
    useSensor(HandleSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  // Moves that are being saved are shown over the order the caller holds.
  const savedIds = savedItems.map((item) => item.id);
  const ids = pending.reduce(withMove, savedIds);
  const items = pending.length ? ids.map((id) => savedItems.find((item) => item.id === id)!) : savedItems;
  const queue = useRef<PendingMove[]>([]);
  const running = useRef<PendingMove | null>(null);
  const mounted = useRef(true);
  const latest = useRef<{ savedIds: string[]; saveNext: () => void }>({ savedIds, saveNext: () => {} });

  const fill = (text: string, id: string, at: number) =>
    text
      .replace('{item}', () => items.find((item) => item.id === id)?.label ?? id)
      .replace('{position}', String(at + 1))
      .replace('{total}', String(items.length));
  const movedText = (id: string, at: number) => fill(t('gds.sortable.moved', '{item} moved to position {position} of {total}'), id, at);

  // Reordering re-inserts the row, which drops focus from the button that was pressed.
  useEffect(() => {
    const target = refocus.current;
    refocus.current = null;
    const active = document.activeElement;
    // A closing move menu still holds the focus at this point.
    if (!target || (active && active !== document.body && !active.closest('[role="menu"]'))) return;
    const rows = Array.from(listRef.current?.children ?? []);
    rows
      .find((row) => row.getAttribute('data-gds-sortable-item') === target.id)
      ?.querySelector<HTMLElement>(target.control)
      ?.focus();
  });

  const track = (entry: PendingMove, move: GdsSortableMove, result: Promise<unknown>) => {
    running.current = entry;
    const settle = (saved: boolean, text: (order: string[]) => string) => {
      running.current = null;
      queue.current = queue.current.filter((other) => other !== entry);
      if (!mounted.current) {
        // `items` no longer arrives, so the order that is saved is kept here.
        if (saved) latest.current.savedIds = withMove(latest.current.savedIds, entry);
        latest.current.saveNext();
        return;
      }
      // Going back re-inserts rows, which drops focus from the control in use.
      const active = document.activeElement;
      const row = active?.closest('[data-gds-sortable-item]');
      const direction = active?.getAttribute('data-gds-sortable-step');
      if (row && listRef.current?.contains(row) && (direction || active?.hasAttribute('data-gds-sortable-handle'))) {
        refocus.current = {
          id: row.getAttribute('data-gds-sortable-item')!,
          control: direction ? `[data-gds-sortable-step="${direction}"]` : '[data-gds-sortable-handle]',
        };
      }
      setPending(queue.current);
      setAnnouncement(text(queue.current.reduce(withMove, latest.current.savedIds)));
    };
    result.then(
      () => settle(true, () => movedText(move.id, move.to)),
      (error: unknown) => {
        settle(false, (order) => {
          const text = fill(t('gds.sortable.notSaved', 'The move was not saved. {item} is back at position {position} of {total}'), move.id, order.indexOf(move.id));
          setFailure({ id: move.id, text });
          return text;
        });
        onMoveError?.(error, move);
      },
    );
  };

  /** Starts the next waiting move, against the order that is saved by now. */
  const saveNext = () => {
    while (!running.current && queue.current.length > 0) {
      const entry = queue.current[0]!;
      const base = latest.current.savedIds;
      const move = gdsSortableMove(base, base.indexOf(entry.id), withMove(base, entry).indexOf(entry.id));
      if (move) {
        track(entry, move, new Promise((resolve) => { resolve(onMove(move)); }));
      } else {
        // The row is already there, or gone.
        queue.current = queue.current.slice(1);
        if (mounted.current) setPending(queue.current);
      }
    }
  };
  latest.current = { savedIds, saveNext };
  // Runs after the render that brings the saved order in `items`.
  useEffect(() => latest.current.saveNext());
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      latest.current.saveNext();
    };
  }, []);

  /** Reports a move. Returns whether it is being saved, so that nothing is announced yet. */
  const report = (move: GdsSortableMove): boolean => {
    setFailure(null);
    const entry: PendingMove = { id: move.id, previousId: move.previousId, nextId: move.nextId };
    if (queue.current.length === 0) {
      const result = onMove(move);
      if (!(result instanceof Promise)) return false;
      track(entry, move, result);
    }
    queue.current = [...queue.current, entry];
    setAnnouncement('');
    setPending(queue.current);
    return true;
  };

  const onStep = (from: number, to: number) => {
    const move = gdsSortableMove(ids, from, to);
    if (!move) return;
    refocus.current = {
      id: move.id,
      control: moveControls === 'menu' ? '[data-gds-sortable-handle]' : `[data-gds-sortable-step="${to < from ? 'up' : 'down'}"]`,
    };
    if (!report(move)) setAnnouncement(movedText(move.id, to));
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const move = over ? gdsSortableMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))) : null;
    saving.current = move ? report(move) : false;
    onDrop?.(String(active.id), move);
  };

  const positionOf = (id: unknown) => ids.indexOf(String(id));
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      fill(t('gds.sortable.pickedUp', 'Picked up {item}, position {position} of {total}'), String(active.id), positionOf(active.id)),
    onDragOver: ({ active, over }) =>
      over ? fill(t('gds.sortable.over', '{item} is at position {position} of {total}'), String(active.id), positionOf(over.id)) : undefined,
    // Runs after the list's own `onDragEnd`; a move being saved is announced when it is saved.
    onDragEnd: ({ active, over }) => (saving.current ? '' : movedText(String(active.id), positionOf(over?.id ?? active.id))),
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
      onDragStart={({ active }) => {
        setAnnouncement('');
        setFailure(null);
        onDragStart?.(String(active.id));
      }}
      onDragCancel={({ active }) => {
        onDragCancel?.(String(active.id));
      }}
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
              menu={moveControls === 'menu'}
              failure={failure?.id === item.id ? failure.text : undefined}
              rowProps={rowProps}
              onStep={onStep}
            />
          ))}
        </Box>
      </SortableContext>
      <VisuallyHidden role="status">{announcement}</VisuallyHidden>
    </DndContext>
  );
}
