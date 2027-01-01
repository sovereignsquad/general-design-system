'use client';

import { type ComponentPropsWithoutRef, type CSSProperties, type ReactNode, createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { ActionIcon, Badge, Box, Group, Paper, Portal, ScrollArea, Stack, Text, UnstyledButton, VisuallyHidden } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { useGdsTranslation, type GdsAccentName } from '@sovereignsquad/gds-theme';
import type { MantineBreakpoint } from '@mantine/core';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useDroppable,
  type CollisionDetection,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core';
import { columnLaneAt, kanbanKeyboardSlot } from './kanbanLanes';
import { KANBAN_FIT_GAP, kanbanFitLayout } from './kanbanTracks';
import { GdsActionMenu, type GdsActionMenuItem } from './GdsActionMenu.client';
import { useCoarsePointer } from './useCoarsePointer.client';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GdsIcon } from './icons';
import { gdsBreakpointByAlias } from './breakpoints';
import { GdsTitle } from './GdsExampleScope.client';

/** A single card on the kanban board. */
export interface KanbanItem {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  status?: ReactNode;
  /** Accessible name for the move action when `title` is not plain text. */
  ariaLabel?: string;
  /** Named accent drawn as a stripe on the card's leading edge. Needs `accentLabel`. */
  accent?: GdsAccentName;
  /** What the accent means, shown on the card. Without it no stripe is drawn. */
  accentLabel?: string;
}

/** A column and the items it holds. */
export interface KanbanColumnData<TItem extends KanbanItem = KanbanItem> {
  id: string;
  /**
   * Column heading. A plain string renders as a governed `<GdsTitle>`; a
   * `ReactNode` (icon + label, a colored dot, a custom count pill, …) renders
   * verbatim. When `title` is not a plain string, set `ariaLabel` so move-menu
   * targets and drag announcements still have a meaningful accessible name.
   */
  title: ReactNode;
  items: TItem[];
  /**
   * Real total for server-paginated columns, where `items` holds only the
   * currently-loaded page. The header count badge prefers this when present and
   * falls back to `items.length` when omitted — so existing consumers see zero
   * behavior change on upgrade.
   */
  totalCount?: number;
  /** Accessible name for move-menu targets and drag announcements when `title` is not plain text. */
  ariaLabel?: string;
  /** Whether this column can be folded; overrides the board's `collapsible`. */
  collapsible?: boolean;
}

/** Board layout: a single `'stacked'` column per row, or side-by-side `'columns'`. */
export type KanbanOrientation = 'stacked' | 'columns';

/** Options for {@link useGdsKanbanOrientation}. */
export interface UseGdsKanbanOrientationOptions {
  /**
   * Width, at or below which a portrait viewport is treated as "mobile" (1-column stacked).
   * Portrait viewports wider than this (tablets) and any landscape viewport render multi-column.
   * Defaults to the `xs` alias (36em / ~576px).
   */
  stackedBreakpoint?: MantineBreakpoint;
}

/**
 * Resolves the governed kanban layout: portrait mobile renders a single stacked
 * column per row, everything else (landscape phones, tablets, desktop) renders
 * multi-column. Consumers never need custom CSS or local breakpoint logic.
 */
export function useGdsKanbanOrientation({
  stackedBreakpoint = 'xs',
}: UseGdsKanbanOrientationOptions = {}): KanbanOrientation {
  const isPortrait = useMediaQuery('(orientation: portrait)');
  const isNarrow = useMediaQuery(`(max-width: ${gdsBreakpointByAlias[stackedBreakpoint as keyof typeof gdsBreakpointByAlias]})`);
  return isPortrait && isNarrow ? 'stacked' : 'columns';
}

const FOCUS_RESTORE_DELAY = 50;
const WHEEL_REST = 150;

// Turned on again, snapping returns to the column it last stopped at; scrolling to the place reached
// makes it stop at the nearest one.
function resumeSnapping(viewport: HTMLElement) {
  const reached = viewport.scrollLeft;
  viewport.style.scrollSnapType = '';
  viewport.scrollLeft = reached;
}

type OnMoveItem = (itemId: string, fromColumnId: string, toColumnId: string, toIndex?: number) => void;

/** Decides whether a card may move from its column to another one. */
type CanMoveItem<TItem, TColumn> = (item: TItem, fromColumn: TColumn, toColumn: TColumn) => boolean;

/** Where a drag ended. */
export interface KanbanDragEndResult {
  itemId: string;
  fromColumnId: string;
  /** Column the card was released in, or `null` when it returned to its place. */
  toColumnId: string | null;
  /** True when the drag was cancelled or released where the card cannot go. */
  cancelled: boolean;
}

/**
 * Column sizing in the multi-column layout. `'content'` sizes each column by its content.
 * `'equal'` shares the available width evenly and narrows collapsed columns. `'fit'` does the same and
 * shows whole columns only: as many as are readable.
 */
export type KanbanColumnSizing = 'content' | 'equal' | 'fit';

/** Column-level footer renderer (pagination / "load more" / per-column actions). */
type RenderColumnFooter<TColumn> = (column: TColumn) => ReactNode;

/** Small decorative six-dot grip glyph for the drag handle. Not a semantic GDS icon —
 * this is a structural micro-affordance specific to the drag gesture, not a general
 * action, so it doesn't go through the `GdsIcon`/`GdsIcons` registry. */
function DragGripGlyph() {
  return (
    <svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true" focusable="false">
      {[2, 8].flatMap((x) =>
        [2, 8, 14].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.4} fill="currentColor" />),
      )}
    </svg>
  );
}

/** Decorative chevron for the collapse/expand toggle — points down when expanded,
 * right when collapsed. Structural affordance specific to the disclosure control,
 * so (like the drag grip) it is not a registry `GdsIcon`. */
function ColumnDisclosureGlyph({ collapsed }: { collapsed: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      aria-hidden="true"
      focusable="false"
      style={{ transform: collapsed ? 'rotate(-90deg)' : 'none', transition: 'transform var(--gds-motion-duration-fast, 120ms) var(--gds-motion-ease-standard, ease)' }}
    >
      <path d="M2.5 4.5 L6 8 L9.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Resolves a plain-text accessible name for a column whose `title` may be a ReactNode. */
function columnTitleText(column: KanbanColumnData | undefined): string {
  if (!column) return '';
  return column.ariaLabel ?? (typeof column.title === 'string' ? column.title : column.id);
}

const TOUCH_TARGET = 'var(--gds-control-height-md)';

/** Opens a card's details. */
type OnOpenItem = (itemId: string, columnId: string) => void;

interface KanbanOpenAction {
  ariaLabel?: string;
  /** Whether the details are open, or `undefined` when the board does not know. */
  expanded?: boolean;
  open: () => void;
}

const KanbanOpenContext = createContext<KanbanOpenAction | null>(null);

/** Props for {@link KanbanItemTitle}. */
export interface KanbanItemTitleProps {
  /** The title. Links in it stay links. */
  children: ReactNode;
  /** `id` of the button, for a panel that returns the focus to it. */
  id?: string;
  /** Announces that the button opens a dialog (`aria-haspopup="dialog"`). Set it when `onOpenItem` shows the card in a dialog or a modal drawer. */
  opensDialog?: boolean;
}

/**
 * The title of a card that a `renderItem` draws itself. With the board's `onOpenItem` the title is a real
 * button; without it, only its content is rendered. Use it inside `renderItem`.
 */
export function KanbanItemTitle({ children, id, opensDialog = false }: KanbanItemTitleProps) {
  const action = useContext(KanbanOpenContext);
  const coarse = useCoarsePointer();
  const textId = useId();
  if (!action) return <>{children}</>;
  // The button lies over the title, not around it: a link inside a button is invalid and not reachable.
  return (
    <Box data-gds-kanban-item-title="" mih={coarse ? TOUCH_TARGET : undefined}>
      <UnstyledButton
        id={id}
        data-gds-kanban-open=""
        aria-label={action.ariaLabel}
        aria-labelledby={action.ariaLabel ? undefined : textId}
        aria-expanded={action.expanded}
        aria-haspopup={opensDialog ? 'dialog' : undefined}
        onClick={action.open}
      />
      <div id={textId}>{children}</div>
    </Box>
  );
}

/** Props for {@link KanbanCard}. */
export interface KanbanCardProps<
  TItem extends KanbanItem = KanbanItem,
  TColumn extends KanbanColumnData<TItem> = KanbanColumnData<TItem>,
> {
  item: TItem;
  column: TColumn;
  columns: TColumn[];
  /** Called on a menu-driven or drag-driven move. `toIndex` is set by drag and by reordering. */
  onMoveItem?: OnMoveItem;
  renderItem?: (item: TItem, column: TColumn) => ReactNode;
  /** Renders an additional pointer/touch/keyboard drag handle alongside the Move menu. */
  enableDrag?: boolean;
  /**
   * Icon for the "move to column" **menu** trigger. Defaults to a `More`
   * (vertical-dots) glyph — a "tap to open a menu" affordance that deliberately
   * does NOT imply free drag, since this control is a tap-to-open destination
   * picker, not a drag handle (the drag handle is separate and gated by
   * `enableDrag`). Override only if your icon set has a better "pick a
   * destination" glyph; avoid drag-implying icons here.
   */
  moveMenuIcon?: ReactNode;
  /** Overrides the verb in the move-menu trigger's accessible label (default `"Move"`); the item name is still appended when available. */
  moveMenuLabel?: string;
  /** Limits the columns offered by the move menu. The menu is omitted when none is allowed. */
  canMoveItem?: CanMoveItem<TItem, TColumn>;
  /** Adds Move up, Move down, Move to top and Move to bottom to the move menu. */
  reorderable?: boolean;
  /** Makes the title a button that opens the card. See `KanbanBoardProps.onOpenItem`. */
  onOpenItem?: OnOpenItem;
  /** The card whose details are open. */
  openItemId?: string | null;
}

/**
 * A single governed kanban card: renders the item body, an always-available
 * "move to column" menu (the accessible-equivalent reorder path), and, when
 * `enableDrag` is set, an accessible drag handle built on `@dnd-kit`.
 */
export function KanbanCard<
  TItem extends KanbanItem = KanbanItem,
  TColumn extends KanbanColumnData<TItem> = KanbanColumnData<TItem>,
>({ item, column, columns, onMoveItem, renderItem, enableDrag, moveMenuIcon, moveMenuLabel, canMoveItem, reorderable, onOpenItem, openItemId }: KanbanCardProps<TItem, TColumn>) {
  const { t } = useGdsTranslation();
  const coarse = useCoarsePointer();
  const moveTargets = columns.filter(
    (candidate) => candidate.id !== column.id && (canMoveItem?.(item, column, candidate) ?? true),
  );
  const accessibleName = item.ariaLabel ?? (typeof item.title === 'string' ? item.title : undefined);
  const moveVerb = moveMenuLabel ?? t('gds.kanban.moveItem', 'Move');
  const moveLabel = accessibleName ? `${moveVerb}: ${accessibleName}` : moveVerb;
  const dragHandleLabel = accessibleName
    ? `${t('gds.kanban.dragHandle', 'Drag to reorder')}: ${accessibleName}`
    : t('gds.kanban.dragHandle', 'Drag to reorder');

  const index = column.items.findIndex((candidate) => candidate.id === item.id);
  const last = column.items.length - 1;
  const actions: GdsActionMenuItem[] = [];
  if (onMoveItem) {
    if (reorderable) {
      const step = (id: string, label: string, toIndex: number, available: boolean) => {
        if (available) actions.push({ id, label, onSelect: () => onMoveItem(item.id, column.id, column.id, toIndex) });
      };
      step('step:up', t('gds.kanban.moveUp', 'Move up'), index - 1, index > 0);
      step('step:down', t('gds.kanban.moveDown', 'Move down'), index + 1, index >= 0 && index < last);
      step('step:top', t('gds.kanban.moveToTop', 'Move to top'), 0, index > 0);
      step('step:bottom', t('gds.kanban.moveToBottom', 'Move to bottom'), last, index >= 0 && index < last);
    }
    const moveTo = t('gds.kanban.moveTo', 'Move to');
    for (const target of moveTargets) {
      actions.push({
        id: `column:${target.id}`,
        label: `${moveTo} ${columnTitleText(target)}`,
        content: <>{moveTo} {target.title}</>,
        onSelect: () => onMoveItem(item.id, column.id, target.id),
      });
    }
  }

  const accent = item.accent && item.accentLabel ? item.accent : undefined;
  const openAction: KanbanOpenAction | null = onOpenItem
    ? {
        ariaLabel: item.ariaLabel,
        expanded: openItemId === undefined ? undefined : openItemId === item.id,
        open: () => onOpenItem(item.id, column.id),
      }
    : null;

  const sortable = useSortable({ id: item.id, disabled: !enableDrag });
  const dragStyle = enableDrag
    ? {
        transform: CSS.Transform.toString(sortable.transform),
        transition: sortable.transition,
        opacity: sortable.isDragging ? 'var(--gds-opacity-inactive, 0.4)' : 1,
      }
    : undefined;

  return (
    <Paper
      withBorder
      radius="var(--gds-radius-card)"
      p="card-padding-tight"
      data-gds-kanban-card={item.id}
      data-gds-kanban-accent={accent}
      ref={enableDrag ? sortable.setNodeRef : undefined}
      style={{
        ...dragStyle,
        ...(accent ? { borderInlineStart: `var(--gds-stroke-width-accent) solid var(--gds-accent-${accent}-base)` } : undefined),
      }}
    >
      <Stack gap="text-gap">
        <Group justify="space-between" align="flex-start" gap="inline-gap-xtight" wrap="nowrap" data-gds-kanban-card-row="">
          {enableDrag ? (
            <ActionIcon
              variant="subtle"
              color="gray"
              size={coarse ? TOUCH_TARGET : 'sm'}
              data-gds-target-exception={coarse ? undefined : 'dense-toolbar'}
              data-gds-kanban-drag-handle=""
              aria-label={dragHandleLabel}
              ref={sortable.setActivatorNodeRef}
              style={{ cursor: 'grab', touchAction: 'none', flexShrink: 0 }}
              {...sortable.listeners}
              {...sortable.attributes}
            >
              <DragGripGlyph />
            </ActionIcon>
          ) : null}
          <Box style={{ minWidth: 0, flex: 1 }} data-gds-kanban-card-body="">
            <KanbanOpenContext.Provider value={openAction}>
              {renderItem ? (
                renderItem(item, column)
              ) : (
                <Stack gap="text-gap-xtight">
                  <KanbanItemTitle>
                    {typeof item.title === 'string' ? (
                      <Text fw={600} size="sm">
                        {item.title}
                      </Text>
                    ) : (
                      item.title
                    )}
                  </KanbanItemTitle>
                  {item.description ? (
                    <Text size="xs" c="dimmed">
                      {item.description}
                    </Text>
                  ) : null}
                </Stack>
              )}
            </KanbanOpenContext.Provider>
          </Box>
          {actions.length > 0 ? (
            <GdsActionMenu
              label={moveLabel}
              actions={actions}
              icon={moveMenuIcon ?? <GdsIcon icon="More" decorative />}
              density="compact"
            />
          ) : null}
        </Group>
        {item.status ? (
          <Badge variant="light" size="sm">
            {item.status}
          </Badge>
        ) : null}
        {accent ? <Text size="xs">{item.accentLabel}</Text> : null}
      </Stack>
    </Paper>
  );
}

/** The column's vertical stack; `plain` hands its children to the column itself. */
function ColumnContent({ plain, children }: { plain: boolean; children: ReactNode }) {
  return plain ? <>{children}</> : <Stack gap="stack-gap-tight">{children}</Stack>;
}

// Covers the column's top and side padding, painted like the column over an opaque base.
function stickyHeaderStyle(blocked: boolean): CSSProperties {
  return {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 1,
    marginBlockStart: 'calc(-1 * var(--gds-space-card-padding))',
    marginInline: 'calc(-1 * var(--gds-space-card-padding))',
    paddingBlock: 'var(--gds-space-card-padding) var(--gds-space-text-gap)',
    marginBlockEnd: 'calc(-1 * var(--gds-space-text-gap))',
    paddingInline: 'var(--gds-space-card-padding)',
    borderRadius: 'inherit',
    backgroundColor: blocked ? 'var(--mantine-color-default-hover)' : 'var(--gds-bg-card, var(--mantine-color-body))',
    backgroundImage: 'inherit',
  };
}

// How far before a column the scrolling of a `columnSizing="fit"` board stops for it.
const KanbanStopContext = createContext<string | undefined>(undefined);

/** Props for {@link KanbanColumn}. */
export interface KanbanColumnProps<
  TItem extends KanbanItem = KanbanItem,
  TColumn extends KanbanColumnData<TItem> = KanbanColumnData<TItem>,
> {
  column: TColumn;
  columns: TColumn[];
  onMoveItem?: OnMoveItem;
  renderItem?: (item: TItem, column: TColumn) => ReactNode;
  emptyLabel?: ReactNode;
  width?: number | string;
  enableDrag?: boolean;
  moveMenuIcon?: ReactNode;
  moveMenuLabel?: string;
  /** Static element rendered below the card list, inside the column (pagination / "load more" / per-column actions). */
  footer?: ReactNode;
  /** Function form of `footer`, receiving the column; takes precedence over `footer` when both are set. */
  renderFooter?: RenderColumnFooter<TColumn>;
  /**
   * Renders a header disclosure toggle that collapses the column body (cards +
   * footer) to just its title and count. Off by default — existing consumers
   * see no toggle. A collapsed column is a drag drop target only with `dropOnCollapsed`.
   */
  collapsible?: boolean;
  /** Controlled collapsed state. Omit for uncontrolled (the column manages its own state). */
  collapsed?: boolean;
  /** Notified when the disclosure toggle changes the collapsed state. */
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Limits the columns each card's move menu offers. */
  canMoveItem?: CanMoveItem<TItem, TColumn>;
  /**
   * `'equal'` and `'fit'` let the surrounding track set the width and render a collapsed column as a
   * narrow strip with a vertical title. Defaults to `'content'`.
   */
  columnSizing?: KanbanColumnSizing;
  /** Marks the column as closed to the card being dragged. */
  dropBlocked?: boolean;
  /** Adds the reorder actions to each card's move menu. */
  reorderable?: boolean;
  /** Lets a collapsed column accept a dragged card, which joins the end. */
  dropOnCollapsed?: boolean;
  /** Keeps the header in view while the surrounding board scrolls its cards. */
  stickyHeader?: boolean;
  /** Makes each card's title a button that opens the card. See `KanbanBoardProps.onOpenItem`. */
  onOpenItem?: OnOpenItem;
  /** The card whose details are open. */
  openItemId?: string | null;
}

/**
 * A single kanban column: header with title and count badge, the card list (a
 * droppable region when drag is enabled), an optional footer, and an optional
 * collapse/expand disclosure toggle.
 */
export function KanbanColumn<
  TItem extends KanbanItem = KanbanItem,
  TColumn extends KanbanColumnData<TItem> = KanbanColumnData<TItem>,
>({
  column,
  columns,
  onMoveItem,
  renderItem,
  emptyLabel,
  width,
  enableDrag,
  moveMenuIcon,
  moveMenuLabel,
  footer,
  renderFooter,
  collapsible = false,
  collapsed,
  onCollapsedChange,
  canMoveItem,
  columnSizing = 'content',
  dropBlocked = false,
  reorderable,
  dropOnCollapsed = false,
  stickyHeader = false,
  onOpenItem,
  openItemId,
}: KanbanColumnProps<TItem, TColumn>) {
  const { t } = useGdsTranslation();
  const coarse = useCoarsePointer();
  const stop = useContext(KanbanStopContext);
  const isControlledCollapse = collapsed !== undefined;
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const foldable = column.collapsible ?? collapsible;
  const resolvedCollapsed = foldable ? (isControlledCollapse ? Boolean(collapsed) : internalCollapsed) : false;
  const bodyId = useId();
  // A droppable region keyed by the column id itself, so dropping on an empty column
  // (or in the empty space below the last card) resolves to this column even though
  // there's no sibling card to land "over".
  const droppable = useDroppable({ id: column.id, disabled: !enableDrag || (resolvedCollapsed && !dropOnCollapsed) });
  const collapsedTarget = Boolean(enableDrag) && resolvedCollapsed && dropOnCollapsed;
  const receiving = collapsedTarget && droppable.isOver && !dropBlocked;

  function handleToggleCollapsed() {
    const next = !resolvedCollapsed;
    if (!isControlledCollapse) {
      setInternalCollapsed(next);
    }
    onCollapsedChange?.(next);
  }

  const columnName = columnTitleText(column);
  const toggleVerb = resolvedCollapsed
    ? t('gds.kanban.expandColumn', 'Expand column')
    : t('gds.kanban.collapseColumn', 'Collapse column');
  const toggleLabel = columnName ? `${toggleVerb}: ${columnName}` : toggleVerb;

  const count = column.totalCount ?? column.items.length;

  const cards = column.items.length ? (
    <Stack gap="stack-gap-xtight" ref={enableDrag ? droppable.setNodeRef : undefined} data-gds-kanban-drop-zone={column.id}>
      {column.items.map((item) => (
        <KanbanCard<TItem, TColumn>
          key={item.id}
          item={item}
          column={column}
          columns={columns}
          onMoveItem={onMoveItem}
          renderItem={renderItem}
          enableDrag={enableDrag}
          moveMenuIcon={moveMenuIcon}
          moveMenuLabel={moveMenuLabel}
          canMoveItem={canMoveItem}
          reorderable={reorderable}
          onOpenItem={onOpenItem}
          openItemId={openItemId}
        />
      ))}
    </Stack>
  ) : (
    <Text
      size="xs"
      c="dimmed"
      ref={enableDrag ? droppable.setNodeRef : undefined}
      data-gds-kanban-drop-zone={column.id}
    >
      {emptyLabel ?? t('gds.kanban.emptyColumn', 'No items')}
    </Text>
  );

  const footerNode = renderFooter ? renderFooter(column) : footer;

  const body = (
    <>
      {enableDrag ? (
        <SortableContext items={column.items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
          {cards}
        </SortableContext>
      ) : (
        cards
      )}
      {footerNode != null && footerNode !== false ? (
        <Box data-gds-kanban-footer={column.id}>{footerNode}</Box>
      ) : null}
    </>
  );

  const equal = columnSizing !== 'content';
  const narrow = equal && resolvedCollapsed;
  const sticky = stickyHeader && !narrow;

  const toggle = foldable ? (
    <ActionIcon
      variant="subtle"
      color="gray"
      size={coarse ? TOUCH_TARGET : 'sm'}
      data-gds-target-exception={coarse ? undefined : 'dense-toolbar'}
      data-gds-kanban-column-toggle=""
      aria-label={toggleLabel}
      aria-expanded={!resolvedCollapsed}
      aria-controls={bodyId}
      onClick={handleToggleCollapsed}
      style={{ flexShrink: 0 }}
    >
      <ColumnDisclosureGlyph collapsed={resolvedCollapsed} />
    </ActionIcon>
  ) : null;

  return (
    <Paper
      withBorder
      p="card-padding"
      ref={collapsedTarget ? droppable.setNodeRef : undefined}
      data-gds-kanban-drop-zone={collapsedTarget ? column.id : undefined}
      bg={dropBlocked ? 'var(--mantine-color-default-hover)' : undefined}
      style={{
        ...(equal ? { minWidth: 0, overflowWrap: 'anywhere' } : width ? { minWidth: width, flex: '0 0 auto' } : undefined),
        // The header is a direct child, so it sticks over the column's height and inherits its paint.
        ...(sticky ? { display: 'flex', flexDirection: 'column', gap: 'var(--gds-space-stack-gap-tight)' } : undefined),
        ...(dropBlocked ? { borderStyle: 'dashed' } : undefined),
        scrollMarginInlineStart: stop,
        ...(receiving ? { borderColor: 'var(--mantine-primary-color-filled)' } : undefined),
      }}
      data-gds-kanban-column={column.id}
      data-gds-kanban-column-collapsed={resolvedCollapsed ? 'true' : undefined}
      data-gds-kanban-drop-blocked={dropBlocked ? 'true' : undefined}
    >
      <ColumnContent plain={sticky}>
        {narrow ? (
          <Stack gap="stack-gap-tight" align="center" data-gds-kanban-column-header={column.id}>
            {toggle}
            <Badge variant="light">{count}</Badge>
            <Box style={{ writingMode: 'vertical-rl', whiteSpace: 'nowrap', overflowWrap: 'normal' }}>
              <GdsTitle order={4}>{column.title}</GdsTitle>
            </Box>
          </Stack>
        ) : (
          <Group
            justify="space-between"
            align="center"
            wrap="nowrap"
            data-gds-kanban-column-header={column.id}
            data-gds-kanban-sticky-header={sticky ? '' : undefined}
            style={sticky ? stickyHeaderStyle(dropBlocked) : undefined}
          >
            <Group gap="inline-gap-xtight" wrap="nowrap" style={{ minWidth: 0 }}>
              {toggle}
              <GdsTitle order={4}>{column.title}</GdsTitle>
            </Group>
            <Badge variant="light" style={equal ? { flexShrink: 0 } : undefined}>{count}</Badge>
          </Group>
        )}
        {foldable ? (
          <div id={bodyId} hidden={resolvedCollapsed} data-gds-kanban-column-body={column.id}>
            {resolvedCollapsed ? null : <Stack gap="stack-gap-tight">{body}</Stack>}
          </div>
        ) : (
          body
        )}
      </ColumnContent>
    </Paper>
  );
}

/** Props for {@link KanbanBoard}. */
export interface KanbanBoardProps<
  TItem extends KanbanItem = KanbanItem,
  TColumn extends KanbanColumnData<TItem> = KanbanColumnData<TItem>,
> {
  title?: ReactNode;
  columns: TColumn[];
  /** Called when a card's move menu selects a target column, or (with `enableDrag`) when a
   * drag gesture completes. `toIndex` is set by drag and by `reorderable` menu moves (where
   * `fromColumnId` equals `toColumnId` and `toIndex` is the card's new position); a menu move to
   * another column appends to its end. Omit to render a read-only board. */
  onMoveItem?: OnMoveItem;
  /** Custom card body renderer. The card shell, border, and move action remain governed. */
  renderItem?: (item: TItem, column: TColumn) => ReactNode;
  emptyColumnLabel?: ReactNode;
  /**
   * `'auto'` (default) resolves the governed responsive rule via `useGdsKanbanOrientation`:
   * portrait mobile stacks columns vertically; landscape, tablet, and desktop render
   * multi-column with horizontal scroll. Force `'stacked'`/`'columns'` only for fixed layouts
   * (e.g. a dedicated mobile-only or desktop-only route).
   */
  orientation?: 'auto' | KanbanOrientation;
  /**
   * Minimum column width in multi-column layout. Defaults to `'17.5rem'` (scales with root font size),
   * and with `columnSizing="fit"` to `--gds-layout-board-column-width-min`, the least readable width.
   * `'compact'` is the narrower `--gds-layout-board-column-width-compact`, for a board with many columns.
   */
  columnWidth?: number | string;
  /**
   * Wheel-gesture routing over the multi-column horizontal scroll area.
   * Defaults to `'none'`: no interception — a wheel/trackpad gesture behaves natively
   * (a vertical gesture chains to the page), fully backward compatible.
   *
   * `'header'` opts into Linear-style zone routing on **fine-pointer (desktop)** only:
   * a wheel gesture whose target is a column **header** (`data-gds-kanban-column-header`)
   * pans the columns horizontally regardless of gesture shape, while a gesture anywhere
   * else (a card, empty space) is never captured and scrolls the page as usual. Inert in
   * `'stacked'` orientation (there is no horizontal scroll area). RTL-aware.
   */
  columnPanZone?: 'header' | 'none';
  /** Accessible name for the board region. Defaults to `title` (if a string) or a governed fallback. */
  boardLabel?: string;
  /**
   * Opt-in pointer/touch/keyboard drag-and-drop, in addition to (never instead of) the
   * "Move to column" menu, which stays rendered and fully functional either way — it is
   * the guaranteed accessible-equivalent fallback, not a mode that disappears when drag is
   * enabled. Defaults to `false`: existing consumers see zero behavior change on upgrade.
   * No native HTML5 `draggable`/`dragstart` is used (that remains prohibited — it cannot be
   * operated by keyboard or screen-reader users); this is built on `@dnd-kit`'s pointer and
   * keyboard sensors, which ship their own accessible keyboard-drag path independent of the
   * Move menu. Requires `onMoveItem`; has no effect on a read-only board.
   */
  enableDrag?: boolean;
  /**
   * Icon for each card's "move to column" **menu** trigger. Defaults to a `More`
   * (vertical-dots) glyph — a "tap to open a menu" affordance that intentionally
   * does not imply free drag. The move menu is a tap-to-open destination picker
   * (always available, the accessible-equivalent fallback), distinct from the
   * `enableDrag` drag **handle**, which is the only control that implies physical
   * dragging — so this icon stays the same whether `enableDrag` is on or off.
   * Override only with another non-drag "pick a destination" glyph.
   */
  moveMenuIcon?: ReactNode;
  /** Overrides the verb in each move-menu trigger's accessible label (default `"Move"`); the item name is still appended when available. */
  moveMenuLabel?: string;
  /** Per-column footer renderer, applied to every column (pagination / "load more" / per-column actions). */
  renderColumnFooter?: RenderColumnFooter<TColumn>;
  /**
   * Enables the per-column collapse/expand disclosure toggle on every column; `column.collapsible`
   * overrides it. Off by default. Pair with `collapsedColumnIds` + `onCollapsedChange` to control
   * collapsed state, or leave those unset for uncontrolled per-column state.
   */
  collapsible?: boolean;
  /** Controlled set of collapsed column ids. Omit for uncontrolled (the board manages its own state). */
  collapsedColumnIds?: string[];
  /** Notified with the column id and its new collapsed state whenever a column's toggle changes. */
  onCollapsedChange?: (columnId: string, collapsed: boolean) => void;
  /**
   * Fills the height of the surrounding container: columns stretch to the same height and the
   * horizontal scrollbar sits at the bottom of the board, however few cards there are. The
   * container needs a definite height (or be a flex column). Columns taller than the board
   * scroll inside it. No effect in `'stacked'` orientation. Off by default.
   */
  fillHeight?: boolean;
  /**
   * `'equal'` gives every expanded column the same share of the board width, never narrower
   * than `columnWidth` (the board scrolls sideways below that), and narrows collapsed columns.
   * `'fit'` shares the width the same way and never cuts a column off: where not all of them fit at
   * `columnWidth`, as many whole columns as do fill the board, and scrolling stops where whole columns fill it. In a
   * narrow column the buttons of a card sit under its text. Add `fillHeight`, so the scrollbar that
   * leads to the other columns is always on screen.
   * Defaults to `'content'`. No effect in `'stacked'` orientation.
   */
  columnSizing?: KanbanColumnSizing;
  /**
   * Per-card drop rules. Called for moves between columns: disallowed targets are left out of
   * the move menu, and a card dragged onto one returns to where it was. Reordering within a
   * column is not affected. This is a presentation rule; enforce permissions on the server.
   */
  canMoveItem?: CanMoveItem<TItem, TColumn>;
  /**
   * Adds Move up, Move down, Move to top and Move to bottom to each card's move menu. They call
   * `onMoveItem` with the card's own column, so the handler must reorder within a column.
   * Positions count the cards in `column.items`. Off by default.
   */
  reorderable?: boolean;
  /** Lets a collapsed column accept a dragged card, which joins the end. Drop rules apply. Off by default. */
  dropOnCollapsed?: boolean;
  /**
   * With `fillHeight`, keeps each column header in view while its cards scroll under it. No effect
   * without `fillHeight` or in `'stacked'` orientation. Off by default.
   */
  stickyColumnHeaders?: boolean;
  /**
   * Opens a card's details. Each card title becomes a button, and links in the title still work. A
   * `renderItem` puts its title in `KanbanItemTitle`, which is that button.
   */
  onOpenItem?: OnOpenItem;
  /** The card whose details are open, or `null`: tells assistive technology whether each card is open. */
  openItemId?: string | null;
  /** Called when a drag begins, for example to pause data refreshing. */
  onDragStart?: (itemId: string, fromColumnId: string) => void;
  /**
   * Called once for every drag that started, after any `onMoveItem` call. It reports `cancelled`
   * when the card is removed before the release (at the release), or when drag is turned off or
   * the board unmounts mid-drag.
   */
  onDragEnd?: (result: KanbanDragEndResult) => void;
}

function findColumnByItemId<TColumn extends KanbanColumnData>(
  columns: TColumn[],
  itemId: string,
): TColumn | undefined {
  return columns.find((column) => column.items.some((item) => item.id === itemId));
}

function itemTitleText(item: KanbanItem | undefined) {
  if (!item) return '';
  return item.ariaLabel ?? (typeof item.title === 'string' ? item.title : item.id);
}

/**
 * Governed responsive kanban board. Portrait mobile viewports render one stacked column
 * per row; landscape, tablet, and desktop viewports render multi-column with horizontal
 * scroll — resolved automatically via `useGdsKanbanOrientation`, no consumer CSS required.
 * Reordering always offers a keyboard-accessible "move to column" menu per card. Native
 * HTML5 drag-and-drop is never used (it cannot be operated by keyboard or screen-reader
 * users); an opt-in pointer/touch/keyboard drag affordance (`enableDrag`) is available
 * alongside it, built on `@dnd-kit`'s accessible sensors rather than native `draggable`.
 */
export function KanbanBoard<
  TItem extends KanbanItem = KanbanItem,
  TColumn extends KanbanColumnData<TItem> = KanbanColumnData<TItem>,
>({
  title,
  columns,
  onMoveItem,
  renderItem,
  emptyColumnLabel,
  orientation = 'auto',
  columnWidth: columnWidthProp,
  columnPanZone = 'none',
  boardLabel,
  enableDrag = false,
  moveMenuIcon,
  moveMenuLabel,
  renderColumnFooter,
  collapsible = false,
  collapsedColumnIds,
  onCollapsedChange,
  fillHeight = false,
  columnSizing = 'content',
  canMoveItem,
  reorderable = false,
  dropOnCollapsed = false,
  stickyColumnHeaders = false,
  onOpenItem,
  openItemId,
  onDragStart,
  onDragEnd,
}: KanbanBoardProps<TItem, TColumn>) {
  const { t } = useGdsTranslation();
  const columnWidth = columnWidthProp === 'compact'
    ? 'var(--gds-layout-board-column-width-compact, 14rem)'
    : columnWidthProp ?? (columnSizing === 'fit' ? 'var(--gds-layout-board-column-width-min, 10rem)' : '17.5rem');
  const autoOrientation = useGdsKanbanOrientation();
  const resolvedOrientation = orientation === 'auto' ? autoOrientation : orientation;
  const regionLabel = boardLabel ?? (typeof title === 'string' ? title : t('gds.kanban.boardLabel', 'Kanban board'));
  const [activeItem, setActiveItem] = useState<{ item: TItem; column: TColumn } | null>(null);
  const [internalCollapsedIds, setInternalCollapsedIds] = useState<string[]>([]);
  const isCollapseControlled = collapsedColumnIds !== undefined;
  const collapsedIds = isCollapseControlled ? collapsedColumnIds : internalCollapsedIds;

  // Zone-based wheel routing (#464): when `columnPanZone === 'header'`, a wheel gesture
  // originating over a column header pans the horizontal scroll area, while gestures over
  // cards/empty space fall through to native scroll chaining. One non-passive listener on
  // the viewport (so it can `preventDefault`), fine-pointer only, columns orientation only.
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || columnPanZone !== 'header' || resolvedOrientation === 'stacked') {
      return undefined;
    }
    if (typeof window === 'undefined' || !window.matchMedia?.('(pointer: fine)').matches) {
      return undefined;
    }
    let settle: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (event: WheelEvent) => {
      const target = event.target as Element | null;
      if (!target?.closest?.('[data-gds-kanban-column-header]')) {
        return; // Not the header zone — leave native scroll chaining untouched.
      }
      const delta = event.deltaY !== 0 ? event.deltaY : event.deltaX;
      if (delta === 0) return;
      const rtl = getComputedStyle(viewport).direction === 'rtl';
      if (columnSizing === 'fit') {
        // Snapping would undo each step shorter than half a column; it resumes when the wheel rests.
        viewport.style.scrollSnapType = 'none';
        clearTimeout(settle);
        settle = setTimeout(resumeSnapping, WHEEL_REST, viewport);
      }
      viewport.scrollLeft += rtl ? -delta : delta;
      event.preventDefault();
    };
    viewport.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      if (settle !== undefined) {
        clearTimeout(settle);
        resumeSnapping(viewport);
      }
      viewport.removeEventListener('wheel', onWheel);
    };
  }, [columnPanZone, columnSizing, resolvedOrientation]);

  function handleColumnCollapsedChange(columnId: string, next: boolean) {
    if (!isCollapseControlled) {
      setInternalCollapsedIds((prev) =>
        next ? (prev.includes(columnId) ? prev : [...prev, columnId]) : prev.filter((id) => id !== columnId),
      );
    }
    onCollapsedChange?.(columnId, next);
  }

  // Set by the arrow keys while dragging, so one press resolves to exactly one place.
  const keyboardTarget = useRef<string | null>(null);
  const activeId = useRef<string | null>(null);
  const dragInFlight = useRef<{ itemId: string; fromColumnId: string } | null>(null);
  const overColumnId = useRef<string | null>(null);
  // The keyboard sensor keeps the getter it started with, so the getter reads the columns here.
  const columnsRef = useRef(columns);
  useEffect(() => {
    columnsRef.current = columns;
  });

  const keyboardCoordinates: KeyboardCoordinateGetter = (event, { context }) => {
    if (!event.code.startsWith('Arrow')) return undefined;
    event.preventDefault();
    const { collisionRect, droppableRects } = context;
    const elements = Array.from(boardRef.current?.querySelectorAll('[data-gds-kanban-column]') ?? []);
    const stacked = resolvedOrientation === 'stacked';
    if (!stacked) elements.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    const slotColumns = elements.flatMap((element) => {
      const column = columnsRef.current.find((candidate) => candidate.id === element.getAttribute('data-gds-kanban-column'));
      if (!column) return [];
      const collapsed = element.getAttribute('data-gds-kanban-column-collapsed') === 'true';
      if (collapsed && !dropOnCollapsed) return [];
      return [{ id: column.id, itemIds: column.items.map((item) => item.id), collapsed }];
    });
    const next = kanbanKeyboardSlot(slotColumns, activeId.current ?? '', keyboardTarget.current ?? '', event.code, stacked);
    if (!next || !collisionRect) return undefined;
    const column = slotColumns.find((candidate) => candidate.id === next);
    const endOfList = column && !column.collapsed && column.itemIds.length;
    const rect = droppableRects.get(endOfList ? column.itemIds[column.itemIds.length - 1] : next);
    if (!rect) return undefined;
    keyboardTarget.current = next;
    return { x: rect.left + (rect.width - collisionRect.width) / 2, y: endOfList ? rect.bottom : rect.top };
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: keyboardCoordinates }),
  );

  // A moved card remounts or shifts in the list; focus follows it and menu moves are announced.
  const pendingMove = useRef<{ itemId: string; columnId: string; index: number; announce: boolean } | null>(null);
  const [announcement, setAnnouncement] = useState('');

  function expectMove(itemId: string, announce: boolean) {
    const column = findColumnByItemId(columns, itemId);
    if (!column) return;
    const index = column.items.findIndex((candidate) => candidate.id === itemId);
    pendingMove.current = { itemId, columnId: column.id, index, announce };
    setAnnouncement('');
  }

  const moveFromMenu: OnMoveItem | undefined = onMoveItem
    ? (itemId, fromColumnId, toColumnId, toIndex) => {
        expectMove(itemId, true);
        if (toIndex === undefined) onMoveItem(itemId, fromColumnId, toColumnId);
        else onMoveItem(itemId, fromColumnId, toColumnId, toIndex);
      }
    : undefined;

  useEffect(() => {
    const pending = pendingMove.current;
    if (!pending) return;
    const column = findColumnByItemId(columns, pending.itemId);
    if (!column) return;
    const index = column.items.findIndex((candidate) => candidate.id === pending.itemId);
    if (column.id === pending.columnId && index === pending.index) return;
    pendingMove.current = null;
    if (pending.announce) {
      const name = itemTitleText(column.items[index]);
      setAnnouncement(
        column.id === pending.columnId
          ? t('gds.sortable.moved', '{item} moved to position {position} of {total}')
              .replace('{item}', () => name)
              .replace('{position}', String(index + 1))
              .replace('{total}', String(column.items.length))
          : `${name} ${t('gds.kanban.announceDropped', 'was moved to')} ${columnTitleText(column)}`,
      );
    }
    // Waits for the menu or the drag to hand focus back before looking for a lost focus.
    window.setTimeout(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      const find = (attribute: string, value: string) =>
        Array.from(boardRef.current?.querySelectorAll(`[${attribute}]`) ?? []).find(
          (element) => element.getAttribute(attribute) === value,
        );
      const card = find('data-gds-kanban-card', pending.itemId);
      const control = card
        ? card.querySelector<HTMLElement>(pending.announce ? '[data-gds-action-menu]' : '[data-gds-kanban-drag-handle]')
        : find('data-gds-kanban-column', column.id)?.querySelector<HTMLElement>('[data-gds-kanban-column-toggle]');
      control?.focus();
    }, FOCUS_RESTORE_DELAY);
  });

  const dragActive = enableDrag && Boolean(onMoveItem);

  function isDropBlocked(column: TColumn) {
    if (!activeItem || !canMoveItem || column.id === activeItem.column.id) return false;
    return !canMoveItem(activeItem.item, activeItem.column, column);
  }

  // With drop rules, a release resolves only within the lane of the column under the card, so a
  // closed column never hands the card to its neighbour.
  const collisionWithinColumn: CollisionDetection = (args) => {
    const point = args.pointerCoordinates ?? {
      x: args.collisionRect.left + args.collisionRect.width / 2,
      y: args.collisionRect.top + args.collisionRect.height / 2,
    };
    const board = boardRef.current;
    if (!board) return [];
    const elements = Array.from(board.querySelectorAll('[data-gds-kanban-column]'));
    const index = columnLaneAt(
      point,
      board.getBoundingClientRect(),
      elements.map((candidate) => candidate.getBoundingClientRect()),
      resolvedOrientation === 'stacked',
    );
    const element = elements[index];
    const column = columns.find((candidate) => candidate.id === element?.getAttribute('data-gds-kanban-column'));
    if (!column) return [];
    const ids = new Set([column.id, ...column.items.map((item) => item.id)]);
    return closestCenter({
      ...args,
      droppableContainers: args.droppableContainers.filter((container) => ids.has(String(container.id))),
    });
  };

  const collisionDetection: CollisionDetection = (args) => {
    if (!args.pointerCoordinates && keyboardTarget.current) return [{ id: keyboardTarget.current }];
    return canMoveItem || dropOnCollapsed ? collisionWithinColumn(args) : closestCenter(args);
  };

  function handleDragStart(event: DragStartEvent) {
    activeId.current = String(event.active.id);
    keyboardTarget.current = activeId.current;
    pendingMove.current = null;
    setAnnouncement('');
    const fromColumn = findColumnByItemId(columns, String(event.active.id));
    const item = fromColumn?.items.find((candidate) => candidate.id === event.active.id);
    if (fromColumn && item) {
      setActiveItem({ item, column: fromColumn });
      dragInFlight.current = { itemId: item.id, fromColumnId: fromColumn.id };
      overColumnId.current = fromColumn.id;
      onDragStart?.(item.id, fromColumn.id);
    }
  }

  // Reports each drag once, however it ends.
  function finishDrag(toColumnId: string | null, fromColumnId?: string) {
    const drag = dragInFlight.current;
    if (!drag) return;
    dragInFlight.current = null;
    keyboardTarget.current = null;
    setActiveItem(null);
    onDragEnd?.({
      itemId: drag.itemId,
      fromColumnId: fromColumnId ?? drag.fromColumnId,
      toColumnId,
      cancelled: toColumnId === null,
    });
  }

  const finishDragRef = useRef(finishDrag);
  useEffect(() => {
    finishDragRef.current = finishDrag;
  });
  // Turning drag off or unmounting removes the drag context, which then reports nothing.
  useEffect(() => {
    if (!dragActive) finishDragRef.current(null);
  }, [dragActive]);
  useEffect(() => () => finishDragRef.current(null), []);

  function handleDragCancel() {
    finishDrag(null);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    const itemId = String(active.id);
    // A release can still arrive after the drag was ended by turning drag off or unmounting.
    if (!dragInFlight.current) return;
    const fromColumn = findColumnByItemId(columns, itemId);
    if (!fromColumn) {
      finishDrag(null);
      return;
    }

    const overId = over ? String(over.id) : null;
    const overIsColumn = columns.some((column) => column.id === overId);
    const toColumn = overIsColumn
      ? columns.find((column) => column.id === overId)
      : overId
        ? findColumnByItemId(columns, overId)
        : undefined;
    if (!onMoveItem || !toColumn || isDropBlocked(toColumn)) {
      finishDrag(null, fromColumn.id);
      return;
    }

    const fromIndex = fromColumn.items.findIndex((candidate) => candidate.id === itemId);
    const sameColumn = fromColumn.id === toColumn.id;
    // Releasing below the last card of the card's own column means last place, not one past it.
    const end = toColumn.items.length - (sameColumn ? 1 : 0);
    const overIndex = toColumn.items.findIndex((candidate) => candidate.id === overId);
    const toIndex = overIsColumn || overIndex < 0 ? end : overIndex;

    if (!sameColumn || toIndex !== fromIndex) {
      expectMove(itemId, false);
      onMoveItem(itemId, fromColumn.id, toColumn.id, toIndex);
    }
    finishDrag(toColumn.id, fromColumn.id);
  }

  // Localized live-region announcements for the dnd-kit keyboard/pointer drag path,
  // read from title/column names instead of raw ids so they're actually meaningful to
  // screen-reader users (dnd-kit's own defaults announce "item {id}" verbatim).
  // Names the card as it was picked up, which still works once it has been removed.
  const cancelledText = () =>
    `${t('gds.kanban.announceCancelled', 'Reordering cancelled for')} ${itemTitleText(activeItem?.item)}`;
  const announcements: Announcements = {
    onDragStart: ({ active }) => {
      const item = findColumnByItemId(columns, String(active.id))?.items.find((candidate) => candidate.id === active.id);
      return `${t('gds.kanban.announcePickedUp', 'Picked up')} ${itemTitleText(item)}`;
    },
    onDragOver: ({ active, over }) => {
      const item = findColumnByItemId(columns, String(active.id))?.items.find((candidate) => candidate.id === active.id);
      if (!over) {
        return `${itemTitleText(item)} ${t('gds.kanban.announceOverNone', 'is no longer over a column')}`;
      }
      const overId = String(over.id);
      const column = columns.find((candidate) => candidate.id === overId) ?? findColumnByItemId(columns, overId);
      if (column && isDropBlocked(column)) {
        return `${itemTitleText(item)} ${t('gds.kanban.announceBlocked', 'cannot be moved to')} ${columnTitleText(column)}`;
      }
      const overIndex = column?.items.findIndex((candidate) => candidate.id === overId) ?? -1;
      const withinColumn = column?.id === overColumnId.current && overIndex >= 0 && over.id !== active.id;
      overColumnId.current = column?.id ?? null;
      // Moving within a column names the place, so consecutive presses are not the same sentence.
      if (column && withinColumn) {
        const inOwnColumn = column.items.some((candidate) => candidate.id === active.id);
        return t('gds.sortable.over', '{item} is at position {position} of {total}')
          .replace('{item}', () => itemTitleText(item))
          .replace('{position}', String(overIndex + 1))
          .replace('{total}', String(column.items.length + (inOwnColumn ? 0 : 1)));
      }
      return `${itemTitleText(item)} ${t('gds.kanban.announceOverColumn', 'is over')} ${columnTitleText(column)}`;
    },
    onDragEnd: ({ active, over }) => {
      const item = findColumnByItemId(columns, String(active.id))?.items.find((candidate) => candidate.id === active.id);
      const overId = over ? String(over.id) : undefined;
      const column = overId
        ? columns.find((candidate) => candidate.id === overId) ?? findColumnByItemId(columns, overId)
        : undefined;
      if (!item) return cancelledText();
      if (!column || isDropBlocked(column)) {
        return `${itemTitleText(item)} ${t('gds.kanban.announceDroppedNone', 'was returned to its original position')}`;
      }
      return `${itemTitleText(item)} ${t('gds.kanban.announceDropped', 'was moved to')} ${columnTitleText(column)}`;
    },
    onDragCancel: () => cancelledText(),
  };
  const screenReaderInstructions = {
    draggable: t(
      'gds.kanban.dragInstructions',
      'To pick up a card, press the space bar. While dragging, use the arrow keys to move the card between and within columns. Press space again to drop the card, or press escape to cancel.',
    ),
  };

  const fills = fillHeight && resolvedOrientation !== 'stacked';
  const sticky = stickyColumnHeaders && fills;

  // A focused card must not end up hidden behind a sticky header.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!sticky || !viewport) return undefined;
    const headers = Array.from(viewport.querySelectorAll<HTMLElement>('[data-gds-kanban-sticky-header]'));
    const measure = () => {
      viewport.style.scrollPaddingBlockStart = `${Math.max(0, ...headers.map((header) => header.offsetHeight))}px`;
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    headers.forEach((header) => observer?.observe(header));
    return () => {
      observer?.disconnect();
      viewport.style.scrollPaddingBlockStart = '';
    };
  });

  const fits = columnSizing === 'fit' && resolvedOrientation !== 'stacked';
  const dragging = activeItem !== null;
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!fits || !dragging || !viewport) return undefined;
    viewport.style.scrollSnapType = 'none';
    return () => resumeSnapping(viewport);
  }, [fits, dragging]);
  const equalColumns = columnSizing !== 'content' && resolvedOrientation !== 'stacked';
  const minimumTrack = typeof columnWidth === 'number' ? `${columnWidth}px` : columnWidth;
  const folded = columns.map((column) => Boolean(column.collapsible ?? collapsible) && collapsedIds.includes(column.id));
  const fit = fits ? kanbanFitLayout(folded, minimumTrack) : undefined;
  const equalTracks = folded.map((isFolded) => (isFolded ? 'min-content' : `minmax(${minimumTrack}, 1fr)`)).join(' ');
  const trackStyle = {
    display: 'grid',
    gridTemplateColumns: fit?.tracks ?? equalTracks,
    ...fit?.properties,
  } as CSSProperties;

  const columnList = (width: number | string | undefined) =>
    columns.map((column, index) => (
      <KanbanStopContext.Provider key={column.id} value={fit?.offsets[index]}>
        <KanbanColumn<TItem, TColumn>
          column={column}
          columns={columns}
          onMoveItem={moveFromMenu}
          reorderable={reorderable}
          dropOnCollapsed={dropOnCollapsed}
          renderItem={renderItem}
          emptyLabel={emptyColumnLabel}
          enableDrag={dragActive}
          width={width}
          moveMenuIcon={moveMenuIcon}
          moveMenuLabel={moveMenuLabel}
          renderFooter={renderColumnFooter}
          collapsible={collapsible}
          collapsed={(column.collapsible ?? collapsible) ? collapsedIds.includes(column.id) : undefined}
          onCollapsedChange={(next) => handleColumnCollapsedChange(column.id, next)}
          canMoveItem={canMoveItem}
          columnSizing={equalColumns ? columnSizing : 'content'}
          dropBlocked={isDropBlocked(column)}
          stickyHeader={sticky}
          onOpenItem={onOpenItem}
          openItemId={openItemId}
        />
      </KanbanStopContext.Provider>
    ));

  const board = (
    <Stack
      gap="stack-gap"
      ref={boardRef}
      role="region"
      aria-label={regionLabel}
      data-gds-kanban-orientation={resolvedOrientation}
      data-gds-kanban-fill-height={fills ? 'true' : undefined}
      h={fills ? '100%' : undefined}
      flex={fills ? 1 : undefined}
      mih={fills ? 0 : undefined}
    >
      <VisuallyHidden role="status">{announcement}</VisuallyHidden>
      {title ? typeof title === 'string' ? <GdsTitle order={3}>{title}</GdsTitle> : title : null}
      {resolvedOrientation === 'stacked' ? (
        <Stack gap="stack-gap-loose">{columnList(undefined)}</Stack>
      ) : (
        <ScrollArea
          type="auto"
          scrollbarSize={8}
          offsetScrollbars
          scrollbars={fits && !fills ? 'x' : 'xy'}
          viewportRef={viewportRef}
          viewportProps={fits ? { 'data-gds-kanban-fit': '' } as ComponentPropsWithoutRef<'div'> : undefined}
          flex={fills ? 1 : undefined}
          mih={fills ? 0 : undefined}
          // Mantine wraps the content in an unnamed div; a one-cell grid viewport stretches it.
          styles={fills ? { viewport: { display: 'grid' } } : undefined}
        >
          <Group
            gap={fits ? KANBAN_FIT_GAP : 'inline-gap'}
            wrap="nowrap"
            align={fills ? 'stretch' : 'flex-start'}
            mih={fills ? '100%' : undefined}
            data-gds-kanban-column-sizing={equalColumns ? columnSizing : undefined}
            style={equalColumns ? trackStyle : undefined}
          >
            {columnList(equalColumns ? undefined : columnWidth)}
          </Group>
        </ScrollArea>
      )}
    </Stack>
  );

  if (!dragActive) {
    return board;
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      accessibility={{ announcements, screenReaderInstructions }}
      onDragStart={handleDragStart}
      onDragCancel={handleDragCancel}
      onDragEnd={handleDragEnd}
    >
      {board}
      {/* A transformed or contained ancestor would offset the fixed preview, and with it the drop target. */}
      <Portal>
        <DragOverlay>
          {activeItem ? (
            <Paper withBorder radius="var(--gds-radius-card)" p="card-padding-tight" shadow="md">
              <Stack gap="text-gap-xtight">
                {typeof activeItem.item.title === 'string' ? (
                  <Text fw={600} size="sm">
                    {activeItem.item.title}
                  </Text>
                ) : (
                  activeItem.item.title
                )}
              </Stack>
            </Paper>
          ) : null}
        </DragOverlay>
      </Portal>
    </DndContext>
  );
}
