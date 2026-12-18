import type { ReactNode } from 'react';
import { Anchor, Group } from '@mantine/core';

/** A single public navigation entry. */
export interface PublicNavItem {
  id: string;
  label: string;
  /**
   * Link target. Omit it to render the item as a button that only reports selection
   * (`onNavItemSelect`), for in-app tab state or an example with no destination.
   */
  href?: string;
  /** Opens the link in a new tab with `rel="noreferrer"`. */
  external?: boolean;
  /** Optional icon, used by surfaces that render icons (e.g. bottom-tab nav). */
  icon?: ReactNode;
  /** Disabled items are dimmed and non-interactive in icon-based surfaces. */
  disabled?: boolean;
}

/** Props for the `PublicNav` component. */
export interface PublicNavProps {
  items: PublicNavItem[];
  /** Id of the currently active item, marked with `aria-current="page"`. */
  activeId?: string;
  /** Overrides link rendering per item; receives the item and its active state. */
  renderLink?: (item: PublicNavItem, active: boolean) => ReactNode;
  /** Called with the item id when an item is activated. */
  onNavItemSelect?: (id: string) => void;
}

/** Horizontal primary navigation landmark for public pages; renders governed anchors by default, or a custom link per item via `renderLink`, marking the active item with `aria-current`. */
export function PublicNav({ items, activeId, renderLink, onNavItemSelect }: PublicNavProps) {
  return (
    <Group component="nav" aria-label="Primary" gap="inline-gap-loose" wrap="nowrap">
      {items.map((item) => {
        const active = item.id === activeId;
        if (renderLink) {
          return <span key={item.id}>{renderLink(item, active)}</span>;
        }

        const shared = {
          onClick: () => onNavItemSelect?.(item.id),
          'aria-current': active ? ('page' as const) : undefined,
          c: active ? 'var(--mantine-color-text)' : 'dimmed',
          fw: active ? 700 : 500,
          underline: 'never' as const,
          'data-gds-link-tone': 'text',
        };
        return item.href ? (
          <Anchor
            key={item.id}
            href={item.href}
            target={item.external ? '_blank' : undefined}
            rel={item.external ? 'noreferrer' : undefined}
            {...shared}
          >
            {item.label}
          </Anchor>
        ) : (
          <Anchor key={item.id} component="button" type="button" {...shared}>
            {item.label}
          </Anchor>
        );
      })}
    </Group>
  );
}
