

/**
 * Fixed, mobile-only bottom tab navigation rendered from `PublicNavItem[]`.
 * Theme-tokened (active = brand accent, inactive = secondary text, surface =
 * white), safe-area aware, with an optional raised center action. Used by
 * `PublicShell`/`DiscoveryShell` when `mobileNavigationMode="bottom-tab"`.
 */

/** Maximum number of tabs the bottom tab bar renders. */
export const BOTTOM_TAB_MAX_ITEMS = 5;

/** Bar height in pixels, excluding the safe-area inset — the fallback behind `--gds-layout-bottom-bar-height`. */
export const BOTTOM_TAB_HEIGHT = 64;

/** Height the fixed bar takes: its own, scaled with the text, and the bottom safe-area inset. */
export const GDS_BOTTOM_TAB_BAR_SIZE = `calc(var(--gds-layout-bottom-bar-height, ${BOTTOM_TAB_HEIGHT}px) * var(--gds-text-scale, 1) + env(safe-area-inset-bottom, 0px))`;
