/**
 * GDS breakpoint alias keys (`xs`–`xxl`). A GDS-owned type extending Mantine's
 * breakpoint aliases without leaking a vendor type into the public surface.
 */
export type GdsBreakpointAlias = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';

/**
 * Canonical GDS breakpoint alias → min-width map (em units) — the single source
 * of truth for the responsive width rules GDS layout components apply via
 * `useMediaQuery`. It mirrors the named size-class vocabulary documented in
 * `docs/RESPONSIVE_AND_PLATFORM_GUIDANCE.md` (`compact` `< sm`, `medium` = `sm`,
 * `expanded` = `md`, `large` = `lg`, `xlarge` = `xl`, `wide` = `xxl`).
 *
 * Consumers building custom responsive chrome should resolve widths from this
 * map instead of hard-coding pixel breakpoints, so their layout switches on the
 * same boundaries GDS does. Used internally by `KanbanBoard`
 * (`useGdsKanbanOrientation`) and `DiscoveryShell`.
 */
export const gdsBreakpointByAlias: Record<GdsBreakpointAlias, string> = {
  xs: '36em',
  sm: '48em',
  md: '62em',
  lg: '75em',
  xl: '88em',
  xxl: '100em',
};

/** GDS viewport height classes with a boundary; the range between them is `regular`. */
export type GdsHeightBreakpointAlias = 'short' | 'tall';

/**
 * Height boundaries in em: `short` is a viewport at most this high (about 500px, a phone held
 * sideways), `tall` one at least this high (about 800px). CSS media queries cannot read custom
 * properties, so a stylesheet writes these values itself. `useGdsViewportHeight` reads this map.
 */
export const gdsHeightBreakpointByAlias: Record<GdsHeightBreakpointAlias, string> = {
  short: '31.25em',
  tall: '50em',
};
