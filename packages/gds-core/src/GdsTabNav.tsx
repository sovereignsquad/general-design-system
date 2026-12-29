import type { ElementType, ReactNode } from 'react';
import { gdsDevWarnOnce } from '@sovereignsquad/gds-theme';
import { GdsTabNavList } from './GdsTabNavList.client';

/** One destination of a {@link GdsTabNav}. */
export interface GdsTabNavItem {
  href: string;
  label: ReactNode;
}

/** Props for {@link GdsTabNav}. */
export interface GdsTabNavProps {
  /** One tab per destination; each `href` is unique. */
  items: GdsTabNavItem[];
  /**
   * `href` of the current page, compared exactly. A trailing slash, query or hash makes a
   * different string, so pass it in the same form as the item's `href`.
   */
  activeHref?: string;
  /** Name of the navigation landmark. Each navigation landmark on a page needs its own name. */
  ariaLabel: string;
  /**
   * Element or router link each destination renders, `a` by default. It receives `href`,
   * `aria-current`, the `data-*` attributes and `children`.
   */
  linkComponent?: ElementType;
  /**
   * What happens to tabs that do not fit: `scroll` sideways (default), `wrap` whole tabs to more
   * lines, or `fit`: the tabs share one row and a long label breaks onto a second line inside its
   * tab. `fit` suits a few short names; a tab moves to another row only when a word would not fit.
   */
  overflow?: 'scroll' | 'wrap' | 'fit';
}

/**
 * Tabs that move between routes: a named `<nav>` of links, the current one marked with
 * `aria-current="page"`. Keyboard behaviour is that of links. Use `Tabs` for panels in one
 * page, and `GdsSegmentedControl` or `PillBar` for a choice held in state.
 *
 * @example
 * ```tsx
 * <GdsTabNav
 *   ariaLabel="Event workspace"
 *   activeHref={pathname}
 *   linkComponent={Link}
 *   items={[{ href: '/events/7', label: 'Overview' }, { href: '/events/7/queue', label: 'Queue' }]}
 * />
 * ```
 */
export function GdsTabNav({ items, activeHref, ariaLabel, linkComponent, overflow = 'scroll' }: GdsTabNavProps) {
  if (items.length === 0) return null;

  const hrefs = items.map((item) => item.href);
  if (new Set(hrefs).size !== hrefs.length) {
    gdsDevWarnOnce('GdsTabNav:duplicate-href', 'GdsTabNav: two items share an href. Give each destination one item.');
  }
  if (activeHref !== undefined && !hrefs.includes(activeHref)) {
    gdsDevWarnOnce(`GdsTabNav:unmatched:${activeHref}`, `GdsTabNav: activeHref "${activeHref}" matches no item. The match is exact.`);
  }

  const Link: ElementType = linkComponent ?? 'a';

  return (
    <nav aria-label={ariaLabel} data-gds-tab-nav={overflow}>
      <GdsTabNavList activeHref={activeHref}>
        {items.map((item, index) => {
          const active = item.href === activeHref;
          return (
            <li key={`${index}-${item.href}`}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                data-active={active ? 'true' : undefined}
                data-gds-tab-nav-link=""
                data-gds-link-tone="text"
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </GdsTabNavList>
    </nav>
  );
}
