'use client';

import type { ReactNode } from 'react';
import { ActionIcon, Menu } from '@mantine/core';
import { GDS_ERROR_TEXT_COLOR } from './error-text';
import { GdsIcons } from './icons';
import { useCoarsePointer } from './useCoarsePointer.client';

/** One entry of a {@link GdsActionMenu}. */
export interface GdsActionMenuItem {
  /** Unique, stable id. */
  id: string;
  label: string;
  /** Rich row content shown instead of `label`. */
  content?: ReactNode;
  /** Decorative icon before the label. */
  icon?: ReactNode;
  /** Marks an action that removes or cannot be undone. Say so in the label too. */
  destructive?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

/** Props for {@link GdsActionMenu}. */
export interface GdsActionMenuProps {
  /** Accessible name of the trigger. Name the row, for example "Actions for Ana". */
  label: string;
  /** Actions in the order shown. */
  actions: GdsActionMenuItem[];
  /** Trigger icon; defaults to the "more" icon. */
  icon?: ReactNode;
  /** Disables the trigger. */
  disabled?: boolean;
  /** Called when the menu opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /**
   * `'compact'` draws a small grey trigger for dense cards where the pointer is fine. On a touch
   * screen the trigger keeps the 44px target. Defaults to `'default'`.
   */
  density?: 'default' | 'compact';
  /** The trigger and the menu rows grow with the reader's text size. Off by default. */
  growWithText?: boolean;
}


/**
 * One button that opens a row's actions. Arrow keys, Home, End, Enter and Escape work, focus
 * returns to the button, and the menu flips and shifts to stay inside the viewport. A menu longer
 * than the room on its side of the button scrolls.
 */
export function GdsActionMenu({ label, actions, icon, disabled = false, onOpenChange, density = 'default', growWithText = false }: GdsActionMenuProps) {
  const coarse = useCoarsePointer();
  const compact = density === 'compact';
  const small = compact && !coarse;
  const height = growWithText ? 'var(--gds-control-height-md-scaled)' : 'var(--gds-control-height-md)';
  // Opening moves focus to the first action that can be chosen.
  const first = actions.find((action) => !action.disabled)?.id;
  return (
    <Menu
      withinPortal
      position="bottom-end"
      shadow="md"
      returnFocus
      withInitialFocusPlaceholder={false}
      onChange={onOpenChange}
      disabled={disabled}
      middlewares={{
        flip: true,
        shift: true,
        size: {
          apply: ({ availableHeight, elements }) => {
            elements.floating.style.maxHeight = `calc(${Math.max(0, availableHeight)}px - var(--gds-space-xs))`;
          },
        },
      }}
    >
      <Menu.Target>
        <ActionIcon
          variant="subtle"
          color={compact ? 'gray' : undefined}
          size={small ? 'sm' : undefined}
          data-gds-target-exception={small ? 'dense-toolbar' : undefined}
          aria-label={label}
          disabled={disabled}
          style={small ? undefined : { minInlineSize: height, minBlockSize: height }}
          data-gds-action-menu=""
        >
          {icon ?? <GdsIcons.More size="1.1rem" />}
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown style={{ maxInlineSize: 'calc(100vw - 2 * var(--gds-space-xs))', overflowY: 'auto', overscrollBehavior: 'contain' }}>
        {actions.map((action) => (
          <Menu.Item
            key={action.id}
            data-autofocus={action.id === first || undefined}
            leftSection={action.icon ? <span aria-hidden="true">{action.icon}</span> : undefined}
            disabled={action.disabled}
            c={action.destructive ? GDS_ERROR_TEXT_COLOR : undefined}
            data-destructive={action.destructive || undefined}
            onClick={action.onSelect}
            style={{ minBlockSize: height }}
          >
            {action.content ?? action.label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
