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

/**
 * How much a screen can show side by side. `stack`: one part at a time, a phone held upright.
 * `split`: two parts, a phone held sideways or a tablet held upright. `full`: everything the page
 * has, a tablet held sideways or a desktop.
 */
export type GdsLayoutClass = 'stack' | 'split' | 'full';

/**
 * Media queries of the layout classes. `split` also matches where `full` does, and `stack` is where
 * neither matches. Every width is a breakpoint of `gdsBreakpointByAlias` except `30em`: a phone held
 * upright is always narrower, also when its keyboard makes the viewport wider than high, and a phone
 * held sideways is always wider. A `short` screen becomes `full` only from `lg` up. Media queries
 * cannot read custom properties, so `styles.css` repeats these values.
 */
export const gdsLayoutClassQuery: Record<Exclude<GdsLayoutClass, 'stack'>, string> = {
  split: '(min-width: 36em), (min-width: 30em) and (orientation: landscape)',
  full: '(min-width: 75em), (min-width: 62em) and (orientation: landscape) and (min-height: 31.26em)',
};
