'use client';

import { forwardRef } from 'react';
import type { ReactNode } from 'react';
import { Box, Group, NavLink, Stack, Text, VisuallyHidden, createPolymorphicComponent } from '@mantine/core';
import { useUncontrolled } from '@mantine/hooks';
import type { NavLinkProps } from '@mantine/core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { getSemanticActionLabel, resolveSemanticActionConfig } from './vocabulary';
import { formatGdsCount } from './GdsCountAnchor';
import { GdsCountBadge } from './GdsCountBadge';
import { useGdsNavPresentation } from './NavPresentation.client';
import type { GdsVocabularyPack, SemanticActionId } from './vocabulary';

/** Props for {@link SidebarNav}, the `<nav>` container. */
export interface SidebarNavProps {
  children: ReactNode;
  /**
   * Accessible label for the nav landmark; defaults to the `gds.sidebarNav.ariaLabel` phrase
   * ("Primary navigation"). Give each `SidebarNav` on a page a distinct label, for example when a
   * shell renders one in `primaryNavigation` and another in `secondaryNavigation`.
   */
  ariaLabel?: string;
  /** Vertical gap between sections; defaults to `'stack-gap'`. */
  gap?: string | number;
}

/** Props for {@link SidebarNavSection}, a labeled group of nav items. */
export interface SidebarNavSectionProps {
  /** Optional group heading. */
  label?: ReactNode;
  children: ReactNode;
  /** When true, pushes the section to the bottom of the sidebar (via `margin-top: auto`). */
  pushToBottom?: boolean;
}

/** Props for {@link SidebarNavItem}; extends Mantine `NavLinkProps` but owns `label`/`leftSection`/`description`. */
export interface SidebarNavItemProps extends Omit<NavLinkProps, 'label' | 'leftSection' | 'description'> {
  /** Semantic action id; supplies a default label and icon from the vocabulary. */
  action?: SemanticActionId;
  /** Explicit label; overrides the label derived from `action`. */
  label?: ReactNode;
  description?: ReactNode;
  /** Content rendered in the item's right section. */
  badge?: ReactNode;
  /**
   * A count, such as unread messages. The pill takes its own place beside the label, or below the
   * icon in a rail, and the number joins the accessible name of an item with a text label. Zero shows
   * nothing. Replaces `badge`.
   */
  count?: number;
  /** Highest number shown before `{countCap}+`; defaults to 99. */
  countCap?: number;
  /** What is counted, in the accessible name after the number; defaults to "new". */
  countLabel?: string;
  /** Explicit leading icon; overrides the icon derived from `action`. */
  icon?: ReactNode;
  'aria-label'?: string;
  'aria-current'?: 'page' | 'step' | 'location' | 'date' | 'time' | 'true' | 'false';
  /** Vocabulary packs consulted to resolve `action` labels and icons. */
  vocabularyPacks?: GdsVocabularyPack[];
  /**
   * Nested items. An item with children is a disclosure: it renders as `<button type="button">`
   * with `aria-expanded`, toggles on click, Enter and Space, and indents its children by
   * `--gds-space-md`. Use `opened`/`onChange` to control it, or `defaultOpened`.
   */
  children?: ReactNode;
}

/**
 * Full-height sidebar navigation landmark that stacks its sections inside a labeled `<nav>`. This
 * is the content shell navigation slots expect (`primaryNavigation` and `secondaryNavigation` on
 * `DocsShell` and the `gds-admin` `AppShell`). Inside a shell sidebar it is a second, labelled
 * `<nav>` within the shell's unlabelled navbar `<nav>`.
 */
export function SidebarNav({ children, ariaLabel: ariaLabelProp, gap = 'stack-gap' }: SidebarNavProps) {
  const { t } = useGdsTranslation();
  const { orientation, adaptive } = useGdsNavPresentation();
  const ariaLabel = ariaLabelProp ?? t('gds.sidebarNav.ariaLabel', "Primary navigation");

  if (orientation === 'horizontal') {
    return (
      <Group component="nav" aria-label={ariaLabel} gap="inline-gap" wrap="nowrap" h="100%">
        {children}
      </Group>
    );
  }
  if (adaptive) {
    return (
      <Box component="nav" aria-label={ariaLabel} data-gds-nav-list="">
        {children}
      </Box>
    );
  }
  return (
    <Stack component="nav" aria-label={ariaLabel} gap={gap} h="100%">
      {children}
    </Stack>
  );
}

/** Groups sidebar items under an optional heading; `pushToBottom` anchors the group to the bottom of the sidebar. */
export function SidebarNavSection({ label, children, pushToBottom = false }: SidebarNavSectionProps) {
  const { orientation, rail, adaptive } = useGdsNavPresentation();
  if (adaptive) {
    return (
      <Box data-gds-nav-section={pushToBottom ? 'end' : ''}>
        {label ? <Text size="xs" fw={700} c="dimmed" data-gds-nav-heading="">{label}</Text> : null}
        {children}
      </Box>
    );
  }
  // In a bar or a rail the heading has no room; it stays as text for assistive technology.
  if (orientation === 'horizontal') {
    return (
      <Group gap="inline-gap-tight" wrap="nowrap" ms={pushToBottom ? 'auto' : undefined}>
        {label ? <VisuallyHidden>{label}</VisuallyHidden> : null}
        {children}
      </Group>
    );
  }
  if (rail) {
    return (
      <Stack gap="text-gap-tight" mt={pushToBottom ? 'auto' : undefined}>
        {label ? <VisuallyHidden>{label}</VisuallyHidden> : null}
        {children}
      </Stack>
    );
  }
  return (
    <Stack gap="stack-gap-xtight" mt={pushToBottom ? 'auto' : undefined}>
      {label ? (
        <Text size="xs" fw={700} c="dimmed" data-gds-nav-heading="">
          {label}
        </Text>
      ) : null}
      <Stack gap="text-gap-tight">
        {children}
      </Stack>
    </Stack>
  );
}

const _SidebarNavItem = forwardRef<HTMLAnchorElement, SidebarNavItemProps>(
  ({
    action,
    label,
    description,
    badge: badgeProp,
    count,
    countCap,
    countLabel: countLabelProp,
    icon,
    'aria-label': ariaLabel,
    'aria-current': ariaCurrent,
    vocabularyPacks = [],
    children,
    opened: openedProp,
    defaultOpened,
    onChange,
    childrenOffset = 'var(--gds-space-md)',
    ...props
  }, ref) => {
    const { t } = useGdsTranslation();
    const { orientation, rail } = useGdsNavPresentation();
    const hasChildren = Boolean(children);
    const [opened, setOpened] = useUncontrolled({ value: openedProp, defaultValue: defaultOpened, finalValue: false, onChange });
    // A parent with children is a disclosure button, not a link without href.
    const disclosureProps: Record<string, unknown> = hasChildren
      ? { component: 'button', type: 'button', 'aria-expanded': opened, opened, onChange: setOpened }
      : {};
    const config = action ? resolveSemanticActionConfig(action, vocabularyPacks) : null;
    const Icon = config?.icon;
    const resolvedLabel = label ?? (action ? getSemanticActionLabel(action, t, vocabularyPacks) : undefined);
    const leftSection = icon ?? (Icon ? <Icon size="1rem" stroke={1.5} /> : undefined);
    // An icon-only rail item keeps its label as text for assistive technology; one without an icon keeps it visible.
    const iconOnly = rail && Boolean(leftSection);
    const counted = formatGdsCount(count, countCap);
    const countLabel = countLabelProp ?? t('gds.bottomTabBar.countLabel', 'new');
    const pill = counted.count > 0
      ? <GdsCountBadge value={counted.count} cap={countCap} label={countLabel} live={false} size="sm" />
      : null;
    const badge = count === undefined ? badgeProp : pill;
    const textLabel = typeof resolvedLabel === 'string' ? resolvedLabel : undefined;
    const name = textLabel && pill ? `${textLabel}, ${counted.display} ${countLabel}` : textLabel;

    return (
      <NavLink
        ref={ref}
        label={iconOnly ? <VisuallyHidden>{resolvedLabel}</VisuallyHidden> : resolvedLabel}
        description={iconOnly ? undefined : description}
        leftSection={leftSection}
        rightSection={iconOnly ? pill ?? undefined : badge ? <Box>{badge}</Box> : props.rightSection}
        w={orientation === 'horizontal' ? 'auto' : undefined}
        styles={iconOnly
          ? { root: { justifyContent: 'center', ...(pill ? { flexDirection: 'column' } : undefined) }, section: { marginInline: 0 }, body: { flex: '0 0 auto' } }
          : orientation === 'horizontal' ? { label: { whiteSpace: 'nowrap' } } : undefined}
        aria-label={ariaLabel ?? name}
        aria-current={props.active ? 'page' : ariaCurrent}
        childrenOffset={childrenOffset}
        {...disclosureProps}
        {...props}
      >
        {children}
      </NavLink>
    );
  },
);

/**
 * Polymorphic sidebar nav item built on Mantine `NavLink`. Resolves its label and
 * leading icon from a semantic `action` (via the vocabulary/translation) unless
 * overridden, mirrors the active state into `aria-current="page"`, and renders any
 * `badge` in the right section. Renders as an `<a>` by default.
 *
 * Pick the element by what the item does. A routed item passes `href` (or `component={Link}`
 * with `href`). An item that switches in-memory view state passes `component="button"` and
 * `onClick`, and renders `<button type="button">`. `active` sets `aria-current="page"` on both.
 * An item with only `onClick` renders an `<a>` without `href`, which is not in the tab order and
 * exposes no link or button role; `data-gds-nav-close` does not make it reachable.
 *
 * @example
 * ```tsx
 * <SidebarNavItem href="/records" label="Records" active={pathname === '/records'} />
 * <SidebarNavItem component="button" label="Map" active={view === 'map'} onClick={() => setView('map')} />
 * ```
 */
export const SidebarNavItem = createPolymorphicComponent<'a', SidebarNavItemProps>(_SidebarNavItem);
