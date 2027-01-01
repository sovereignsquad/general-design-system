// The theme-axis mechanism: a theme controls not just colours but sizing, shapes, margins,
// motion and reactions, through one mechanism rather than ad hoc fields per concern.
//
// An axis is a validated value object plus a token namespace. Adding an axis is a type, a
// default, a validator and an entry in `resolveAxisTokens`.

import type { GdsThemePresetId } from './theme-presets';
import { getGdsFontLanes, resolveGdsFontLane, toGdsCssFontStack } from './font-lanes';
import { resolveGdsAccentTokens, type GdsAccentAxis } from './accent-axis';
import { resolveGdsLengthPx } from './length';

/** Canonical radius steps. Fixed key set — a theme sets values, it never adds keys. */
export type GdsRadiusStep = 'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'pill';

/**
 * Semantic surface families that may override the step scale.
 *
 * Lets a theme say "cards are softer than inputs" without a component knowing which step
 * that means; component source asks for `card`, not `lg`.
 */
export type GdsRadiusRole =
  | 'card' | 'panel' | 'surface'
  | 'button' | 'input' | 'chip'
  | 'badge' | 'pin'
  | 'modal' | 'drawer' | 'sheet'
  | 'image' | 'avatar' | 'thumbnail';

/**
 * A named role map on the shape axis. `default` is what GDS components render without a
 * profile; `operations` tightens dense utility surfaces; `workspace` softens cards, overlays
 * and sheets. See {@link GDS_SHAPE_PROFILES}.
 */
export type GdsShapeProfile = 'default' | 'operations' | 'workspace';

/** A theme's corner-geometry decisions. */
export interface GdsShapeAxis {
  /** The step scale. Values are CSS lengths; `pill` is conventionally a very large radius. */
  scale: Record<GdsRadiusStep, string>;
  /** Role map applied beneath {@link GdsShapeAxis.roles}. Defaults to `default`. */
  profile?: GdsShapeProfile;
  /** Per-role overrides. A role resolves to its override, else its profile step, else {@link GdsShapeAxis.defaultStep}. */
  roles?: Partial<Record<GdsRadiusRole, GdsRadiusStep | string>>;
  /** Step used by any role without an explicit override. Defaults to `md`. */
  defaultStep?: GdsRadiusStep;
}

/** Spacing steps. Fixed key set — a theme sets values, never keys. */
export type GdsSpaceStep = 'none' | '3xs' | '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';

/** Control size names, matching Mantine's size vocabulary. */
export type GdsControlSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

/** How tightly a theme packs its layout. */
export type GdsDensityMode = 'compact' | 'comfortable' | 'spacious';

/**
 * Where a component spends space. Component source asks for a role, never a step, so a theme
 * can open up card padding without moving the gap between a title and its description.
 *
 * - `card-padding`: inset of a Card or Paper.
 * - `panel-padding`: inset of an unframed region, toolbar or list row container.
 * - `pill-padding`: block inset of a pill-shaped label.
 * - `section-gap`: space between page sections and the margin around a block.
 * - `stack-gap`: space between stacked blocks inside one region.
 * - `inline-gap`: space between items laid out in a row.
 * - `grid-gap`: gutter of a card or tile grid.
 * - `form-row-gap`: space between the rows of a form.
 * - `list-item-padding`: inset of a table cell or list item.
 * - `page-gutter`: inline inset of page content from the viewport edge.
 * - `text-gap`: space between tightly related elements, such as a title and its description or an icon and its label.
 */
export type GdsSpaceRole =
  | 'card-padding' | 'panel-padding' | 'pill-padding'
  | 'section-gap' | 'stack-gap' | 'inline-gap' | 'grid-gap' | 'form-row-gap'
  | 'list-item-padding' | 'page-gutter' | 'text-gap';

/** How far a use of a space role sits from the role's `default`, tightest first. */
export type GdsSpaceTier = '2xtight' | 'xtight' | 'tight' | 'default' | 'loose' | 'xloose' | '2xloose';

/** A role and tier as one name: `stack-gap` is the `default` tier, `stack-gap-tight` the `tight` one. */
export type GdsSpaceRoleKey = GdsSpaceRole | `${GdsSpaceRole}-${Exclude<GdsSpaceTier, 'default'>}`;

/** A theme's spacing and control-sizing decisions. */
export interface GdsDensityAxis {
  /** Base spacing scale at `comfortable`. */
  scale: Record<GdsSpaceStep, string>;
  /** Control heights at `comfortable`: Button, every Input-based field, and ActionIcon's `input-*` sizes. */
  controlHeights: Record<GdsControlSize, string>;
  /** Button inline padding at `comfortable`; scaled by the density factor. */
  controlPaddingX?: Partial<Record<GdsControlSize, string>>;
  /**
   * Label font size of Button, Input-based fields, SegmentedControl and Chip. Input fields never
   * render below 16px regardless, so mobile browsers do not zoom on focus.
   */
  controlFontSizes?: Partial<Record<GdsControlSize, string>>;
  /** Icon glyph size inside Button sections. */
  controlIconSizes?: Partial<Record<GdsControlSize, string>>;
  /** Space between a Button's label and its section icons; scaled by the density factor. */
  controlGaps?: Partial<Record<GdsControlSize, string>>;
  /**
   * Unitless multiplier on Mantine's own per-size dimensions for controls with no shared height:
   * ActionIcon, CloseButton, Checkbox, Radio, Switch, Chip, Badge and Pill. `1` keeps Mantine's
   * sizes; must be between 0.5 and 2.
   */
  controlScale?: Partial<Record<GdsControlSize, number>>;
  /**
   * Per-role, per-tier overrides of {@link GDS_DEFAULT_SPACE_ROLES}. A value is a spacing step,
   * which follows the scale and the density factor, or a CSS length, which is scaled by the
   * density factor.
   */
  spaceRoles?: Partial<Record<GdsSpaceRole, Partial<Record<GdsSpaceTier, GdsSpaceStep | string>>>>;
  /** Resolved density. Defaults to `comfortable`. */
  mode?: GdsDensityMode;
  /** Multipliers applied to the scale when `mode` is not `comfortable`. */
  factors?: { compact: number; spacious: number };
}

/** A Mantine `Container` size name. */
export type GdsContainerSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
/** Every {@link GdsContainerSize}, narrowest first. */
export const GDS_CONTAINER_SIZES: readonly GdsContainerSize[] = ['xs', 'sm', 'md', 'lg', 'xl'];

/**
 * A theme's shell-geometry decisions: sidebar, header, footer and bottom-bar sizing, content
 * width, list-rail width, and how far content sits above a fixed bottom bar.
 *
 * Scheme-independent — geometry does not fork light/dark — and every field is a CSS length
 * string so `calc()`/`var()` stay expressible. A theme declares only the fields it wants to
 * change; the resolver merges the rest from {@link GDS_DEFAULT_LAYOUT_AXIS}.
 */
export interface GdsLayoutAxis {
  /** Desktop sidebar width. */
  sidebarWidth?: string;
  /** Compact shell header height: the app shells' default header. */
  headerHeight?: string;
  /** Tall shell header height, used where the header style is `tall` or a header carries a second line. */
  headerHeightTall?: string;
  /** Shell footer height, used when a footer is rendered. */
  footerHeight?: string;
  /**
   * Sidebar nav-item row height. A value below {@link GDS_MIN_TARGET_PX} is legal only through
   * the recorded {@link GDS_LAYOUT_DIMENSION_EXCEPTIONS.navItemHeight} exception — read its
   * rationale, including the consumer hit-target obligation, before declaring one.
   */
  navItemHeight?: string;
  /** Max width of the main content column. */
  contentMaxWidth?: string;
  /** Width of the list rail in a list+map (or list+detail) browse split. */
  listRailWidth?: string;
  /** Smallest height of `GdsBrowseCanvas`. */
  browseCanvasMinHeight?: string;
  /** Mobile bottom-tab-bar height, excluding the safe-area inset. */
  bottomBarHeight?: string;
  /** Bottom padding owed to content stacked above a fixed bottom bar, so nothing hides behind it. */
  contentBottomPadding?: string;
  /**
   * A {@link GdsRadiusStep} name (resolved to that step's token) or a literal CSS value.
   * Defaults to the shape axis's `sheet` role, not a step, so a lane that repoints `sheet`
   * gets matching bottom-sheet geometry for free instead of declaring the radius twice.
   */
  sheetTopRadius?: GdsRadiusStep | string;
  /** Width of a page's side rail, such as an on-page contents list. */
  sideRailWidth?: string;
  /** Max width of a reading column (article body, long-form docs). */
  readingMaxWidth?: string;
  /** Width of the navigation column when the sidebar style is `rail` (icons only). */
  railWidth?: string;
  /** Max width of the supporting line under a page title. */
  ledeMaxWidth?: string;
  /** Max width of a single form column, such as a sign-in card. */
  formMaxWidth?: string;
  /** Height of a bottom sheet, for a drawer `size`. */
  sheetHeight?: string;
  /** Tallest a notice fixed over content may grow before it scrolls. */
  noticeMaxHeight?: string;
  /** Tallest a short scrolling list or menu may grow before it scrolls. */
  menuMaxHeight?: string;
  /** Lowest a shell's default header may be. An explicit `headerHeight` is not held to it. */
  headerMinHeight?: string;
  /** Least height of a scrolling pane, such as a message list or a board. */
  paneMinHeight?: string;
  /** Width of a wide logo in a header or footer. */
  logoWidth?: string;
  /** Widths of the `Container` sizes. */
  containerWidths?: Partial<Record<GdsContainerSize, string>>;
  /** Side rail width between the phone and desktop layouts, such as an upright tablet. */
  sideRailWidthCompact?: string;
  /** Width of the list and information panes of a `GdsPaneLayout`; a percentage is of the layout. */
  paneWidth?: string;
  /** Width of the section list of a `GdsPaneLayout variant="sections"`; a percentage is of the layout. */
  sectionListWidth?: string;
  /** Least width of a card in `GdsGrid minColumnWidth="card"`; one more column shows wherever it fits. */
  cardMinWidth?: string;
  /** Width below which text beside other content takes its own row. */
  wrapBasis?: string;
  /** Least width of a field in a row of fields. */
  fieldMinWidth?: string;
  /** Column width of a `KanbanBoard` with `columnWidth="compact"`. */
  boardColumnWidthCompact?: string;
  /** Least readable column width of a `KanbanBoard` with `columnSizing="fit"`. */
  boardColumnWidthMin?: string;
  /** Where navigation sits, how the header aligns and how wide content runs. See {@link GdsLayoutStructure}. */
  structure?: Partial<GdsLayoutStructure>;
}

/**
 * Where a shell places its primary navigation at desktop width. On phone width every placement
 * opens the navigation from the header toggle, or from a bottom bar (see {@link GdsPhoneNavigation}).
 *
 * - `sidebar`: a fixed column at the inline start.
 * - `sidebar-end`: a fixed column at the inline end.
 * - `top`: a horizontal bar under the header; content takes the full width.
 * - `drawer`: hidden behind the header toggle at every width; content takes the full width.
 */
export type GdsNavigationPlacement = 'sidebar' | 'sidebar-end' | 'top' | 'drawer';

/**
 * How a navigation column renders at desktop width: `full` with labels, `rail` with icons only
 * at {@link GdsLayoutAxis.railWidth}, or `hidden` until the header toggle opens it.
 */
export type GdsSidebarStyle = 'full' | 'rail' | 'hidden';

/** How a shell header lays out its brand: at the inline start, or centred between the toggle and the actions. */
export type GdsHeaderAlign = 'start' | 'center';

/**
 * Shell header height: `compact` (`--gds-layout-header-height`), `tall`
 * (`--gds-layout-header-height-tall`), or `auto`, each shell's own default (compact for
 * `DiscoveryShell`, `DocsShell` and the admin `AppShell`, tall for `PublicShell`).
 */
export type GdsHeaderStyle = 'auto' | 'compact' | 'tall';

/**
 * Phone-width navigation: `drawer` from the header toggle, `bottom-bar` in a bar fixed to the
 * bottom edge above the safe area, or `auto`, each shell's own default.
 */
export type GdsPhoneNavigation = 'auto' | 'drawer' | 'bottom-bar';

/**
 * How wide a shell's content column runs: `narrow` 720px, `standard` 960px, `wide` 1320px,
 * `full` the whole main area, or `auto`, each shell's own default (`full` for `DocsShell`, 1140px
 * for `PublicShell` and `ArticleShell`).
 */
export type GdsContentWidthMode = 'auto' | 'narrow' | 'standard' | 'wide' | 'full';

/** A theme's page-structure decisions, read by the shells at render time. */
export interface GdsLayoutStructure {
  navigation: GdsNavigationPlacement;
  sidebarStyle: GdsSidebarStyle;
  headerAlign: GdsHeaderAlign;
  headerStyle: GdsHeaderStyle;
  phoneNavigation: GdsPhoneNavigation;
  contentWidth: GdsContentWidthMode;
  /** Column count of the page grid that templates lay out on; an integer from 1 to 24. */
  gridColumns: number;
}

/** Font lane roles a theme assigns. */
export type GdsFontLaneRole = 'display' | 'body' | 'mono';

/** Text size steps. */
export type GdsTextSizeStep = '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';

/** Named font weights. */
export type GdsWeightName = 'regular' | 'medium' | 'semibold' | 'bold';

/** A per-step font-style treatment. Closed to the two values CSS `font-style` supports meaningfully for a variable-less lane. */
export type GdsFontStyle = 'normal' | 'italic';

/** A theme's typographic decisions. */
export interface GdsTypographyAxis {
  /** Registered font-lane id per role. */
  lanes: Record<GdsFontLaneRole, string>;
  /** Modular scale. Steps are DERIVED from base and ratio unless overridden. */
  scale: { base: string; ratio: number; overrides?: Partial<Record<GdsTextSizeStep, string>> };
  weights: Record<GdsWeightName, number>;
  lineHeights?: Partial<Record<GdsTextSizeStep, number>>;
  /** Per-step letter-spacing. Validated at resolution time — `normal`, a signed px/rem/em/ch length, or a `var()` reference. */
  tracking?: Partial<Record<GdsTextSizeStep, string>>;
  /** Letter spacing of a one-time code. Emitted as `--gds-tracking-code`; same forms as `tracking`. */
  codeTracking?: string;
  /** Per-step italic display treatment. Emitted only for steps a theme declares — a consumer reads `var(--gds-font-style-<step>, normal)`. */
  fontStyles?: Partial<Record<GdsTextSizeStep, GdsFontStyle>>;
  /** How each text role is set: casing, tracking, weight and style. Merged over {@link GDS_DEFAULT_TEXT_TREATMENTS}. */
  treatments?: Partial<Record<GdsTextRole, Partial<GdsTextTreatment>>>;
  /** Size, line height and weight per heading level. Merged over {@link GDS_DEFAULT_HEADING_SCALE}. */
  headings?: Partial<Record<GdsHeadingLevel, Partial<GdsHeadingSpec>>>;
  /**
   * Size an enlarged heading stops growing at, as a px, rem, vw, vi or cqi length. Default `10vw`.
   * Never below the theme's largest heading at 100% text, so on a phone an enlarged heading is at
   * most that size and headings at 100% are unchanged. `100vw` lifts the limit.
   */
  headingMaxSize?: string;
  /** The headline of a poster hero. Merged over {@link GDS_DEFAULT_POSTER_TITLE}. */
  posterTitle?: Partial<GdsPosterTitleSpec>;
}

/** How the headline of a poster hero is set. Emitted as `--gds-poster-title-*`. */
export interface GdsPosterTitleSpec {
  /** Largest size, as a rem or px length. The headline shrinks below it with the width of the hero. */
  size: string;
  /** Unitless line height, 0.8 to 2. Scripts with tall or joined letters take their own. */
  lineHeight: number;
  /** Letter spacing: `normal` or a signed px/rem/em length. Scripts with joined letters always take `normal`. */
  tracking: string;
  /** Font weight, 100 to 900. */
  weight: number;
}

/** A heading level, `h1` to `h6`. */
export type GdsHeadingLevel = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

/** How a heading level is sized. */
export interface GdsHeadingSpec {
  /** A text step of the axis's scale, or a rem/px length. The largest size when `minSize` is set. */
  size: GdsTextSizeStep | string;
  /**
   * Smallest size, as a text step or a rem/px length. The heading grows from it on a phone
   * (360px wide) to `size` on a desktop (1200px wide). Without it the heading has one size.
   *
   * It also makes `lineHeight` apply to the title role of that size: `PageTitle` (`h1`),
   * `SectionTitle` (`h2`) and `CardTitle` (`h4`), which otherwise keep their own line height.
   */
  minSize?: GdsTextSizeStep | string;
  /** Unitless line height, 1.0 to 2.5. */
  lineHeight: number;
  /** Font weight, 100 to 900 in steps of 100. A heading text treatment's `weight` replaces it on every level. */
  weight: number;
}

/**
 * A text role a theme styles as a whole.
 *
 * - `heading`: `Title` and h1-h6.
 * - `label`: field labels, disclosure controls and inline links that act as controls.
 * - `button`: the label of a `Button`.
 * - `overline`: a short caption set above a heading, such as an eyebrow or section kicker.
 */
export type GdsTextRole = 'heading' | 'label' | 'button' | 'overline';

/** CSS `text-transform` values a treatment may use. */
export type GdsTextTransform = 'none' | 'uppercase' | 'lowercase' | 'capitalize';

/** How a text role is set. */
export interface GdsTextTreatment {
  transform: GdsTextTransform;
  /** Letter spacing: `normal`, a signed px/rem/em length, or a `var()` reference. */
  tracking: string;
  /** A weight name from the axis's `weights`, or a CSS weight from 100 to 900. */
  weight: GdsWeightName | number;
  style: GdsFontStyle;
}

/** Elevation steps, flat to highest. */
export type GdsElevationStep = 0 | 1 | 2 | 3 | 4;

/** How a step expresses elevation: nothing, a border, or a shadow. */
export type GdsElevationValue = { kind: 'none' } | { kind: 'border'; value: string } | { kind: 'shadow'; value: string };

/** Surface families that may pin a specific elevation step. */
export type GdsElevationRole = 'card' | 'panel' | 'modal' | 'drawer' | 'sheet' | 'menu' | 'tooltip' | 'sidebar' | 'pin';

/**
 * A theme's elevation decisions.
 *
 * A role may pin a shared {@link GdsElevationStep}, or declare its own {@link GdsElevationValue}
 * directly — mirroring how {@link GdsShapeAxis.roles} lets a radius role carry a literal value.
 * A directional shadow (a sidebar cast sideways onto the page canvas, a map pin's drop shadow)
 * expresses a kind, not a rank, so it lives on the role rather than corrupting the shared,
 * monotonic step ramp every other surface resolves through.
 */
export interface GdsElevationAxis {
  steps: Record<GdsElevationStep, GdsElevationValue>;
  defaultStep?: GdsElevationStep;
  roles?: Partial<Record<GdsElevationRole, GdsElevationStep | GdsElevationValue>>;
}

/**
 * A theme's motion decisions: partial overrides of the shipped scale.
 *
 * Uses the shipped token names (`base`/`entrance`/`emphasis` in `motion.ts`), not
 * `normal`/`enter`/`emphasized`. Renaming would break every consumer of
 * `--gds-motion-duration-base`; the axis changes these values, not their names.
 */
export interface GdsMotionAxis {
  /** Millisecond overrides, keyed by shipped duration token. */
  durations?: Partial<Record<'instant' | 'fast' | 'base' | 'slow' | 'slower', number>>;
  /** CSS timing-function overrides, keyed by shipped easing token. */
  easings?: Partial<Record<'standard' | 'entrance' | 'exit' | 'emphasis' | 'linear', string>>;
  /**
   * `system` honours the OS setting; `reduce`/`no-motion` force reduction.
   *
   * There is deliberately NO value meaning "ignore the user's reduced-motion preference".
   * A theme may make motion calmer than the user asked for; it may never make it louder.
   */
  reducedMotionPolicy?: 'system' | 'reduce' | 'no-motion';
}

/** How strongly a surface responds to interaction. */
export type GdsReactionIntensity = 'none' | 'subtle' | 'standard' | 'pronounced';

/** Focus-ring geometry and colour role. */
export interface GdsFocusRingSpec {
  /** CSS length, validated >= 2px. */
  width: string;
  offset: string;
  style: 'solid' | 'dashed' | 'double';
  /** A semantic colour ROLE name, never a literal — resolved against the token set. */
  colorRole: string;
}

/** A theme's interaction-feedback decisions. */
export interface GdsReactionAxis {
  hover?: GdsReactionIntensity;
  active?: GdsReactionIntensity;
  pressed?: GdsReactionIntensity;
  focusRing?: Partial<GdsFocusRingSpec>;
  /** Opacity of an item that is being dragged, or a control that has nothing to do now. Above 0, at most 1. */
  inactiveOpacity?: number;
  /** Which properties may transition. Restricting scope is a performance and a11y lever. */
  transitionScope?: Array<'color' | 'background' | 'border' | 'shadow' | 'transform' | 'opacity'>;
}

/** Line style of a surface stroke. */
export type GdsStrokeStyle = 'solid' | 'dashed' | 'dotted';
/** Where a card carries an accent stripe. */
export type GdsAccentStripe = 'none' | 'block-start' | 'inline-start';
/** How a card header (`[data-gds-card-header]`) sets itself off from the body. */
export type GdsCardHeaderTreatment = 'plain' | 'rule' | 'band';
/** How the items of a default-variant Accordion are framed. */
export type GdsDisclosureFrame = 'rule' | 'boxed' | 'separated' | 'pill';
/** How a primary action (`[data-gds-action-role='primary']`) is drawn. */
export type GdsPrimaryActionStyle = 'filled' | 'outline' | 'pill' | 'block';

/** A theme's surface treatment: stroke, card accents and disclosure framing. */
export interface GdsSurfaceAxis {
  /** Border width of bordered cards, papers and default-variant inputs and disclosure items. 0px to 4px. */
  strokeWidth?: string;
  /** Border width of buttons. 0px to 4px. */
  controlStrokeWidth?: string;
  strokeStyle?: GdsStrokeStyle;
  accentStripe?: GdsAccentStripe;
  /** Stripe thickness. 2px to 12px. */
  accentStripeWidth?: string;
  cardHeader?: GdsCardHeaderTreatment;
  disclosure?: GdsDisclosureFrame;
  /** Line style of buttons. */
  controlStrokeStyle?: GdsStrokeStyle;
  /** Thickness of solid-variant dividers. 0px to 4px. */
  dividerStrokeWidth?: string;
  /** Line style of solid-variant dividers. */
  dividerStrokeStyle?: GdsStrokeStyle;
  /**
   * Hand-drawn strokes: bordered cards and papers, inputs, buttons and framed disclosure items
   * get unequal corners. The top-left corner keeps the declared radius. Requires a stroke width
   * of at least 2px.
   */
  sketch?: boolean;
  primaryAction?: GdsPrimaryActionStyle;
}

/** Every stroke style. */
export const GDS_STROKE_STYLES: GdsStrokeStyle[] = ['solid', 'dashed', 'dotted'];
/** Every accent stripe placement. */
export const GDS_ACCENT_STRIPES: GdsAccentStripe[] = ['none', 'block-start', 'inline-start'];
/** Every card header treatment. */
export const GDS_CARD_HEADER_TREATMENTS: GdsCardHeaderTreatment[] = ['plain', 'rule', 'band'];
/** Every disclosure frame. */
export const GDS_DISCLOSURE_FRAMES: GdsDisclosureFrame[] = ['rule', 'boxed', 'separated', 'pill'];
/** Every primary action style. */
export const GDS_PRIMARY_ACTION_STYLES: GdsPrimaryActionStyle[] = ['filled', 'outline', 'pill', 'block'];

/** The surface treatment every theme starts from; it reproduces Mantine's own borders. */
export const GDS_DEFAULT_SURFACE_AXIS: Required<GdsSurfaceAxis> = {
  strokeWidth: '1px',
  controlStrokeWidth: '1px',
  strokeStyle: 'solid',
  accentStripe: 'none',
  accentStripeWidth: '4px',
  cardHeader: 'plain',
  disclosure: 'rule',
  controlStrokeStyle: 'solid',
  dividerStrokeWidth: '1px',
  dividerStrokeStyle: 'solid',
  sketch: false,
  primaryAction: 'filled',
};

/**
 * The generic axis container on a theme.
 *
 * Each axis adds one optional key here and one branch in `resolveAxisTokens`; nothing else
 * in the theme pipeline changes.
 */
export interface GdsThemeAxes {
  shape?: GdsShapeAxis;
  density?: GdsDensityAxis;
  layout?: GdsLayoutAxis;
  type?: GdsTypographyAxis;
  elevation?: GdsElevationAxis;
  motion?: GdsMotionAxis;
  reaction?: GdsReactionAxis;
  accent?: GdsAccentAxis;
  surface?: GdsSurfaceAxis;
  designRuleProfile?: GdsDesignRuleProfile;
}

/** Emitted shape tokens: one per step, one per role. */
export type GdsResolvedShapeTokens = Record<string, string>;

/** Every radius step, in scale order. The key set is fixed; a theme sets values, not keys. */
export const GDS_RADIUS_STEPS: GdsRadiusStep[] = ['none', 'xs', 'sm', 'md', 'lg', 'xl', 'pill'];
/** Every semantic radius role. Closed by design, so a typo cannot become an unstyled surface. */
export const GDS_RADIUS_ROLES: GdsRadiusRole[] = [
  'card', 'panel', 'surface',
  'button', 'input', 'chip',
  'badge', 'pin',
  'modal', 'drawer', 'sheet',
  'image', 'avatar', 'thumbnail',
];

/**
 * Role maps per {@link GdsShapeProfile}, as steps of the theme's own scale. `operations` and
 * `workspace` are layered over `default`; roles none of them list resolve to the axis
 * `defaultStep`.
 *
 * `default` matches what the GDS components render: Card and Paper on `lg`, Badge on `xl`,
 * Chip on `pill` and Drawer on `none` (Mantine's own fallbacks for those two), everything
 * else on `md`. `operations` puts cards, panels, surfaces, controls, chips and media on `sm`
 * for dense tables and lists. `workspace` puts surfaces, overlays, drawers, sheets and media
 * on `lg` for consumer workspaces.
 */
export const GDS_SHAPE_PROFILES: Record<GdsShapeProfile, Partial<Record<GdsRadiusRole, GdsRadiusStep>>> = {
  default: { card: 'lg', panel: 'lg', badge: 'xl', chip: 'pill', drawer: 'none' },
  operations: {
    card: 'sm', panel: 'sm', surface: 'sm',
    button: 'sm', input: 'sm', chip: 'sm',
    image: 'sm', thumbnail: 'sm',
  },
  workspace: {
    surface: 'lg', modal: 'lg', drawer: 'lg', sheet: 'lg',
    image: 'lg', thumbnail: 'lg',
  },
};

/** The role map a profile resolves to: `default`, then the profile's own entries. */
export function resolveGdsShapeProfileRoles(profile: GdsShapeProfile = 'default'): Partial<Record<GdsRadiusRole, GdsRadiusStep>> {
  return { ...GDS_SHAPE_PROFILES.default, ...GDS_SHAPE_PROFILES[profile] };
}

/** Every shape profile name. */
export const GDS_SHAPE_PROFILE_NAMES = Object.keys(GDS_SHAPE_PROFILES) as GdsShapeProfile[];

/**
 * The default shape axis.
 *
 * `xs`-`xl` are Mantine's `DEFAULT_THEME.radius` values verbatim, including the
 * `calc(... * var(--mantine-scale))` wrapper — substituting a plain rem value would drop
 * Mantine's scale factor.
 *
 * `none` and `pill` have no Mantine equivalent: `none` is an explicit square corner, `pill`
 * the fully-rounded end used by chips and avatars.
 */
export const GDS_DEFAULT_SHAPE_AXIS: GdsShapeAxis = {
  scale: {
    none: '0',
    xs: 'calc(0.125rem * var(--mantine-scale))',
    sm: 'calc(0.25rem * var(--mantine-scale))',
    md: 'calc(0.5rem * var(--mantine-scale))',
    lg: 'calc(1rem * var(--mantine-scale))',
    xl: 'calc(2rem * var(--mantine-scale))',
    pill: '9999px',
  },
  defaultStep: 'md',
};

/** Every spacing step, tightest first. Fixed key set; a theme sets values, not keys. */
export const GDS_SPACE_STEPS: GdsSpaceStep[] = ['none', '3xs', '2xs', 'xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl'];
/** Every space role. Closed by design, so a typo cannot become an unspaced layout. */
export const GDS_SPACE_ROLES: GdsSpaceRole[] = [
  'card-padding', 'panel-padding', 'pill-padding',
  'section-gap', 'stack-gap', 'inline-gap', 'grid-gap', 'form-row-gap',
  'list-item-padding', 'page-gutter', 'text-gap',
];
/** Every space tier, tightest first. */
export const GDS_SPACE_TIERS: GdsSpaceTier[] = ['2xtight', 'xtight', 'tight', 'default', 'loose', 'xloose', '2xloose'];

/** The name a role and tier are addressed by: the role itself for `default`, else `<role>-<tier>`. */
export function gdsSpaceRoleKey(role: GdsSpaceRole, tier: GdsSpaceTier = 'default'): GdsSpaceRoleKey {
  return (tier === 'default' ? role : `${role}-${tier}`) as GdsSpaceRoleKey;
}

/** Every role and tier name, in role then tier order. */
export const GDS_SPACE_ROLE_KEYS: GdsSpaceRoleKey[] = GDS_SPACE_ROLES.flatMap((role) => GDS_SPACE_TIERS.map((tier) => gdsSpaceRoleKey(role, tier)));

const GDS_STEP_SPACE_LADDER: Record<GdsSpaceTier, GdsSpaceStep> = {
  '2xtight': '2xs', xtight: 'xs', tight: 'sm', default: 'md', loose: 'lg', xloose: 'xl', '2xloose': '2xl',
};
const GDS_FINE_SPACE_LADDER: Record<GdsSpaceTier, GdsSpaceStep | string> = {
  '2xtight': 'none',
  xtight: '3xs',
  tight: '2xs',
  default: 'calc(0.375rem * var(--mantine-scale))',
  loose: 'calc(0.5rem * var(--mantine-scale))',
  xloose: 'xs',
  '2xloose': 'sm',
};

const GDS_LIST_ITEM_SPACE_LADDER: Record<GdsSpaceTier, GdsSpaceStep | string> = {
  '2xtight': '2xs',
  xtight: 'calc(0.375rem * var(--mantine-scale))',
  tight: 'calc(0.5rem * var(--mantine-scale))',
  default: 'xs',
  loose: 'sm',
  xloose: 'md',
  '2xloose': 'lg',
};

/**
 * Each role's tiers at `comfortable`, in px at the default scale:
 *
 * - `text-gap` and `pill-padding`: 0, 2, 4, 6 (`default`), 8, 10, 12.
 * - `list-item-padding`: 4, 6, 8, 10 (`default`, Mantine's table cell padding), 12, 16, 20.
 * - `section-gap`: 4, 10, 12, 16 (`default`), 20, 32, 64.
 * - every other role: 4, 10, 12, 16 (`default`), 20, 32, 48.
 */
export const GDS_DEFAULT_SPACE_ROLES: Record<GdsSpaceRole, Record<GdsSpaceTier, GdsSpaceStep | string>> = Object.fromEntries(
  GDS_SPACE_ROLES.map((role) => [
    role,
    role === 'text-gap' || role === 'pill-padding' ? GDS_FINE_SPACE_LADDER
      : role === 'list-item-padding' ? GDS_LIST_ITEM_SPACE_LADDER
        : role === 'section-gap' ? { ...GDS_STEP_SPACE_LADDER, '2xloose': '3xl' }
          : GDS_STEP_SPACE_LADDER,
  ]),
) as Record<GdsSpaceRole, Record<GdsSpaceTier, GdsSpaceStep | string>>;

/** Every control size name, matching Mantine's size vocabulary so the two never disagree. */
export const GDS_CONTROL_SIZES: GdsControlSize[] = ['xs', 'sm', 'md', 'lg', 'xl'];

/**
 * WCAG 2.2 Target Size (Minimum), 2.5.8, level AA: 24x24 CSS px. GDS holds the
 * Target Size (Enhanced), 2.5.5, level AAA figure of 44px instead, which is also Apple's
 * minimum (Google's is 48dp).
 *
 * Sizes below this are permitted only with a recorded exception — see
 * {@link GDS_CONTROL_HEIGHT_EXCEPTIONS}.
 */
export const GDS_MIN_TARGET_PX = 44;

/**
 * Control sizes deliberately below the target floor.
 *
 * `xs` and `sm` exist for dense tabular and toolbar contexts where a 44px row would make a
 * data table unusable. WCAG 2.5.8 exempts inline targets; a dense grid is the practical
 * equivalent, recorded here rather than assumed.
 */
export const GDS_CONTROL_HEIGHT_EXCEPTIONS: Partial<Record<GdsControlSize, string>> = {
  xs: 'Dense tabular and toolbar controls; a 44px row makes a data grid unusable. Pair with a larger hit area via padding where the control stands alone.',
  sm: 'Compact forms and secondary toolbars. Same reasoning as xs, one step less dense.',
};

/**
 * The default density axis.
 *
 * `xs`-`xl` spacing is Mantine's `DEFAULT_THEME.spacing` verbatim, `var(--mantine-scale)`
 * included — flattening to plain rem would drop the scale factor.
 *
 * `none`, `3xs`, `2xs`, `2xl` and `3xl` are additions with no Mantine equivalent. Control
 * heights are also new: no prior GDS or Mantine theme field declared them.
 */
export const GDS_DEFAULT_DENSITY_AXIS: GdsDensityAxis = {
  scale: {
    none: '0',
    '3xs': 'calc(0.125rem * var(--mantine-scale))',
    '2xs': 'calc(0.25rem * var(--mantine-scale))',
    xs: 'calc(0.625rem * var(--mantine-scale))',
    sm: 'calc(0.75rem * var(--mantine-scale))',
    md: 'calc(1rem * var(--mantine-scale))',
    lg: 'calc(1.25rem * var(--mantine-scale))',
    xl: 'calc(2rem * var(--mantine-scale))',
    '2xl': 'calc(3rem * var(--mantine-scale))',
    '3xl': 'calc(4rem * var(--mantine-scale))',
  },
  controlHeights: { xs: '32px', sm: '36px', md: '44px', lg: '52px', xl: '60px' },
  // Mantine's Button `--button-padding-x-*` steps.
  controlPaddingX: {
    xs: 'calc(0.875rem * var(--mantine-scale))',
    sm: 'calc(1.125rem * var(--mantine-scale))',
    md: 'calc(1.375rem * var(--mantine-scale))',
    lg: 'calc(1.625rem * var(--mantine-scale))',
    xl: 'calc(2rem * var(--mantine-scale))',
  },
  controlFontSizes: {
    xs: 'var(--gds-font-size-xs)',
    sm: 'var(--gds-font-size-sm)',
    md: 'var(--gds-font-size-md)',
    lg: 'var(--gds-font-size-lg)',
    xl: 'var(--gds-font-size-xl)',
  },
  controlIconSizes: { xs: '1rem', sm: '1rem', md: '1rem', lg: '1rem', xl: '1rem' },
  controlGaps: {
    xs: 'var(--gds-space-xs)',
    sm: 'var(--gds-space-xs)',
    md: 'var(--gds-space-xs)',
    lg: 'var(--gds-space-xs)',
    xl: 'var(--gds-space-xs)',
  },
  controlScale: { xs: 1, sm: 1, md: 1, lg: 1, xl: 1 },
  mode: 'comfortable',
  factors: { compact: 0.75, spacious: 1.25 },
};

/**
 * Density axis of the harbor, ochre, partner-discovery and linen lanes: `xs` and `sm` buttons and
 * fields render at 38px, everything else at the defaults.
 */
export const GDS_BRAND_LANE_DENSITY_AXIS: GdsDensityAxis = {
  ...GDS_DEFAULT_DENSITY_AXIS,
  controlHeights: { ...GDS_DEFAULT_DENSITY_AXIS.controlHeights, xs: '38px', sm: '38px' },
};

/**
 * Layout dimensions deliberately below {@link GDS_MIN_TARGET_PX}.
 *
 * `navItemHeight` is the one recorded case: a dense sidebar nav row may render below 44px
 * visual height only where the interactive row still preserves a >= 44px effective hit target
 * — the full row width plus its vertical padding, not the visual text line. A consumer
 * adopting a sub-44px `navItemHeight` owns that obligation, the same way this exception says
 * the token itself may.
 */
export const GDS_LAYOUT_DIMENSION_EXCEPTIONS: Partial<Record<keyof GdsLayoutAxis, string>> = {
  navItemHeight: 'Dense sidebar nav rows may render below 44px visual height only where the interactive row (full row width plus vertical padding) preserves a 44px effective hit target. A consumer adopting a sub-44px navItemHeight owns that obligation.',
};

/**
 * The default layout axis: today's `DiscoveryShell`/`BottomTabBar` literals, captured as
 * tokens rather than component defaults, so a lane overriding one field keeps the others
 * unchanged.
 *
 * `contentBottomPadding` is derived rather than a literal — `bottomBarHeight + space-xl`,
 * resolving to 96px at defaults — so a lane that raises its bar height gets correct padding
 * without a second declaration. `sheetTopRadius` defaults to the shape axis's `sheet` ROLE
 * token, not a step, for the same reason: declared once, never twice.
 */
export const GDS_DEFAULT_LAYOUT_AXIS: Required<GdsLayoutAxis> = {
  sidebarWidth: '280px',
  headerHeight: '60px',
  headerHeightTall: '72px',
  footerHeight: '68px',
  navItemHeight: '44px',
  contentMaxWidth: '1400px',
  listRailWidth: '480px',
  browseCanvasMinHeight: '360px',
  bottomBarHeight: '64px',
  contentBottomPadding: 'calc(var(--gds-layout-bottom-bar-height) + var(--gds-space-xl))',
  sheetTopRadius: 'var(--gds-radius-sheet)',
  sideRailWidth: '240px',
  readingMaxWidth: '760px',
  railWidth: '72px',
  ledeMaxWidth: '640px',
  formMaxWidth: '540px',
  sheetHeight: 'min(calc(var(--gds-viewport-height, 100vh) * 0.8), 37.5rem)',
  noticeMaxHeight: 'calc(var(--gds-viewport-height, 100vh) * 0.4)',
  menuMaxHeight: 'min(15rem, calc(var(--gds-viewport-height, 100vh) * 0.4))',
  headerMinHeight: '3.25rem',
  paneMinHeight: 'min(15rem, var(--gds-viewport-height, 100vh))',
  logoWidth: 'min(10rem, 100%)',
  containerWidths: { xs: '540px', sm: '720px', md: '960px', lg: '1140px', xl: '1320px' },
  sideRailWidthCompact: 'min(12.5rem, 30vw)',
  paneWidth: 'clamp(min(16rem, 40%), 26%, 30rem)',
  sectionListWidth: 'clamp(min(12rem, 40%), 20%, 18rem)',
  cardMinWidth: '13.5rem',
  wrapBasis: 'min(12rem, 100%)',
  fieldMinWidth: 'min(9rem, 100%)',
  boardColumnWidthCompact: '14rem',
  boardColumnWidthMin: '10rem',
  structure: {
    navigation: 'sidebar',
    sidebarStyle: 'full',
    headerAlign: 'start',
    headerStyle: 'auto',
    phoneNavigation: 'auto',
    contentWidth: 'auto',
    gridColumns: 12,
  },
};

/** Every navigation placement. */
export const GDS_NAVIGATION_PLACEMENTS: readonly GdsNavigationPlacement[] = ['sidebar', 'sidebar-end', 'top', 'drawer'];
/** Every sidebar style. */
export const GDS_SIDEBAR_STYLES: readonly GdsSidebarStyle[] = ['full', 'rail', 'hidden'];
/** Every header alignment. */
export const GDS_HEADER_ALIGNS: readonly GdsHeaderAlign[] = ['start', 'center'];
/** Every header style. */
export const GDS_HEADER_STYLES: readonly GdsHeaderStyle[] = ['auto', 'compact', 'tall'];
/** Every phone navigation mode. */
export const GDS_PHONE_NAVIGATIONS: readonly GdsPhoneNavigation[] = ['auto', 'drawer', 'bottom-bar'];
/** The `--gds-layout-content-width` value of each content width mode. */
const GDS_CONTENT_WIDTH_VALUES: Record<GdsContentWidthMode, string> = {
  auto: 'initial',
  narrow: 'var(--container-size-sm)',
  standard: 'var(--container-size-md)',
  wide: 'var(--container-size-xl)',
  full: '100%',
};
/** The custom properties a replaced page structure needs: the ones of the fields in `replaced` that CSS reads. */
export function gdsStructureVariables(replaced: Partial<GdsLayoutStructure>): Record<string, string> {
  return {
    ...(replaced.gridColumns === undefined ? {} : { '--gds-layout-grid-columns': String(replaced.gridColumns) }),
    ...(replaced.contentWidth === undefined ? {} : { '--gds-layout-content-width': GDS_CONTENT_WIDTH_VALUES[replaced.contentWidth] }),
  };
}
/** Every content width mode. */
export const GDS_CONTENT_WIDTH_MODES: readonly GdsContentWidthMode[] = ['auto', 'narrow', 'standard', 'wide', 'full'];

/**
 * The structure a layout axis declares, merged over {@link GDS_DEFAULT_LAYOUT_AXIS}'s structure.
 * Throws on a value outside the closed sets, or a grid column count that is not an integer from 1 to 24.
 */
export function resolveGdsLayoutStructure(axis: GdsLayoutAxis = {}, themeId = 'theme'): GdsLayoutStructure {
  const structure = { ...GDS_DEFAULT_LAYOUT_AXIS.structure, ...axis.structure } as GdsLayoutStructure;
  const check = <T extends string>(field: keyof GdsLayoutStructure, allowed: readonly T[]) => {
    if (!allowed.includes(structure[field] as T)) {
      throw new GdsAxisError(`${themeId}: layout structure "${field}" is "${String(structure[field])}"; it must be one of ${allowed.join(', ')}.`);
    }
  };
  check('navigation', GDS_NAVIGATION_PLACEMENTS);
  check('sidebarStyle', GDS_SIDEBAR_STYLES);
  check('headerAlign', GDS_HEADER_ALIGNS);
  check('headerStyle', GDS_HEADER_STYLES);
  check('phoneNavigation', GDS_PHONE_NAVIGATIONS);
  check('contentWidth', GDS_CONTENT_WIDTH_MODES);
  if (!Number.isInteger(structure.gridColumns) || structure.gridColumns < 1 || structure.gridColumns > 24) {
    throw new GdsAxisError(`${themeId}: layout structure "gridColumns" is ${String(structure.gridColumns)}; it must be an integer from 1 to 24.`);
  }
  return structure;
}

/** Every text size step, smallest first. */
export const GDS_TEXT_STEPS: GdsTextSizeStep[] = ['2xs', 'xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl'];
/** Every named weight, lightest first. */
export const GDS_WEIGHT_NAMES: GdsWeightName[] = ['regular', 'medium', 'semibold', 'bold'];
/** Every elevation step, flattest first. */
export const GDS_ELEVATION_STEPS: GdsElevationStep[] = [0, 1, 2, 3, 4];
/** Every elevation role. `sidebar`/`pin` are appended after `tooltip` so existing enumeration order is preserved. */
export const GDS_ELEVATION_ROLES: GdsElevationRole[] = ['card', 'panel', 'modal', 'drawer', 'sheet', 'menu', 'tooltip', 'sidebar', 'pin'];

/** The headline of a poster hero in a theme that declares none. */
export const GDS_DEFAULT_POSTER_TITLE: GdsPosterTitleSpec = { size: '6.5rem', lineHeight: 0.92, tracking: '-0.045em', weight: 800 };

/**
 * The default typography axis.
 *
 * `xs`-`xl` are Mantine's `DEFAULT_THEME.fontSizes` verbatim, carried as overrides rather
 * than derived: Mantine's ramp is not a uniform ratio (0.875->1 is x1.1429, 1->1.125 is
 * x1.1250), so a single ratio would round to different numbers. The ratio governs only the
 * steps Mantine has no equivalent for (`2xs`, `2xl`, `3xl`, `4xl`).
 */
export const GDS_DEFAULT_TYPOGRAPHY_AXIS: GdsTypographyAxis = {
  lanes: { display: 'inter', body: 'inter', mono: 'inter' },
  scale: {
    base: '1rem',
    ratio: 1.125,
    overrides: {
      xs: 'calc(0.75rem * var(--mantine-scale))',
      sm: 'calc(0.875rem * var(--mantine-scale))',
      md: 'calc(1rem * var(--mantine-scale))',
      lg: 'calc(1.125rem * var(--mantine-scale))',
      xl: 'calc(1.25rem * var(--mantine-scale))',
    },
  },
  weights: { regular: 400, medium: 500, semibold: 600, bold: 700 },
  lineHeights: { xs: 1.4, sm: 1.45, md: 1.55, lg: 1.6, xl: 1.65, '2xl': 1.25, '3xl': 1.2, '4xl': 1.15 },
  headingMaxSize: '10vw',
  codeTracking: '0.3em',
};

/** Every heading level. */
export const GDS_HEADING_LEVELS: readonly GdsHeadingLevel[] = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

/** Heading sizes, line heights and weights the default theme renders. */
export const GDS_DEFAULT_HEADING_SCALE: Record<GdsHeadingLevel, GdsHeadingSpec> = {
  h1: { size: '2.5rem', lineHeight: 1.3, weight: 800 },
  h2: { size: '1.75rem', lineHeight: 1.35, weight: 700 },
  h3: { size: '1.25rem', lineHeight: 1.4, weight: 600 },
  h4: { size: '1.125rem', lineHeight: 1.45, weight: 700 },
  h5: { size: '1rem', lineHeight: 1.5, weight: 700 },
  h6: { size: '0.875rem', lineHeight: 1.5, weight: 700 },
};

/** Every text role. */
export const GDS_TEXT_ROLES: readonly GdsTextRole[] = ['heading', 'label', 'button', 'overline'];

/** Text treatments the default theme renders: as typed, normal tracking, an uppercase overline. */
export const GDS_DEFAULT_TEXT_TREATMENTS: Record<GdsTextRole, GdsTextTreatment> = {
  heading: { transform: 'none', tracking: 'normal', weight: 'bold', style: 'normal' },
  label: { transform: 'none', tracking: 'normal', weight: 'medium', style: 'normal' },
  button: { transform: 'none', tracking: 'normal', weight: 'semibold', style: 'normal' },
  overline: { transform: 'uppercase', tracking: 'normal', weight: 'bold', style: 'normal' },
};

const HEADING_LENGTH = /^\d*\.?\d+(rem|px)$/;
const HEADING_MAX_LENGTH = /^\d*\.?\d+(px|rem|vw|vi|cqi)$/;

/** Viewport widths, in px, between which a heading with a `minSize` grows. */
const FLUID_HEADING_FROM = 360;
const FLUID_HEADING_TO = 1200;

/** A length that grows with the viewport. The rem part keeps the browser's text size in effect. */
function fluidHeadingSize(minPx: number, maxPx: number): string {
  const slope = (maxPx - minPx) / (FLUID_HEADING_TO - FLUID_HEADING_FROM);
  const number = (value: number) => String(Number(value.toFixed(4)));
  const rem = (px: number) => `calc(${number(px / 16)}rem * var(--mantine-scale))`;
  return `clamp(${rem(minPx)}, calc((${number((minPx - slope * FLUID_HEADING_FROM) / 16)}rem + ${number(slope * 100)}vw) * var(--mantine-scale)), ${rem(maxPx)})`;
}

const TEXT_TRANSFORMS: readonly GdsTextTransform[] = ['none', 'uppercase', 'lowercase', 'capitalize'];

/**
 * The default elevation axis, captured from what the theme already ships.
 *
 * Step 2 and 3 are GDS's own `shadows.md`/`shadows.lg` from theme.ts; 1 and 4 are Mantine's
 * `xs`/`xl`. Step 0 is `none`, which is what `flatSurfaces` presets render today.
 */
export const GDS_DEFAULT_ELEVATION_AXIS: GdsElevationAxis = {
  steps: {
    0: { kind: 'none' },
    1: { kind: 'shadow', value: '0 1px 3px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.1)' },
    2: { kind: 'shadow', value: '0 8px 24px rgba(15, 23, 42, 0.08)' },
    3: { kind: 'shadow', value: '0 16px 40px rgba(15, 23, 42, 0.12)' },
    4: { kind: 'shadow', value: '0 24px 56px rgba(15, 23, 42, 0.16)' },
  },
  defaultStep: 1,
  // sidebar/pin default to step 1, the resting-surface step card/panel already use: GdsMap
  // shadows pins with --gds-elevation-1 today, so a preset declaring nothing renders exactly
  // what it renders now once a consumer adopts the role token.
  roles: { card: 1, panel: 1, modal: 3, drawer: 3, sheet: 3, menu: 2, tooltip: 2, sidebar: 1, pin: 1 },
};

/** Thrown when a theme declares an axis value the contract cannot accept. */
export class GdsAxisError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GdsAxisError';
  }
}

// A CSS length, a percentage, a `calc()`, or `0`. Not permissive: a loose pattern would let
// a bad value surface as a silently wrong corner instead of a build error.
const LENGTH = /^(0|(-?\d*\.?\d+)(px|rem|em|%|vh|vw|ch|ex)|calc\(.+\)|var\(--[a-zA-Z0-9-]+(,.*)?\))$/;

// `normal`, a signed px/rem/em/ch length (including `0px` etc — but not bare `0`, which has
// no unit and is not `normal`), or a `var()` reference. No percentage form: `letter-spacing`
// does not accept one, unlike LENGTH above.
const TRACKING = /^(normal|-?\d*\.?\d+(px|rem|em|ch)|var\(--[a-zA-Z0-9-]+(,.*)?\))$/;

/**
 * Validates a shape axis at theme-construction time, not render time: a bad radius fails
 * the build with the offending key, instead of shipping as a silent visual defect.
 */
export function validateGdsShapeAxis(axis: GdsShapeAxis, themeId = 'theme'): void {
  for (const step of GDS_RADIUS_STEPS) {
    const value = axis.scale?.[step];
    if (value === undefined) {
      throw new GdsAxisError(`${themeId}: shape axis is missing the "${step}" step. The step set is fixed; a theme sets values, never keys.`);
    }
    if (!LENGTH.test(String(value).trim())) {
      throw new GdsAxisError(`${themeId}: shape step "${step}" is "${value}", which is not a CSS length, percentage, calc() or var().`);
    }
  }

  if (axis.profile !== undefined && !GDS_SHAPE_PROFILE_NAMES.includes(axis.profile)) {
    throw new GdsAxisError(`${themeId}: shape profile "${axis.profile}" is not one of ${GDS_SHAPE_PROFILE_NAMES.join(', ')}.`);
  }

  if (axis.defaultStep && !GDS_RADIUS_STEPS.includes(axis.defaultStep)) {
    throw new GdsAxisError(`${themeId}: defaultStep "${axis.defaultStep}" is not a declared step.`);
  }

  for (const [role, value] of Object.entries(axis.roles ?? {})) {
    if (!GDS_RADIUS_ROLES.includes(role as GdsRadiusRole)) {
      throw new GdsAxisError(`${themeId}: "${role}" is not a known radius role. Roles are a closed set so a typo cannot become a silently unstyled surface.`);
    }
    const isStep = GDS_RADIUS_STEPS.includes(value as GdsRadiusStep);
    if (!isStep && !LENGTH.test(String(value).trim())) {
      throw new GdsAxisError(`${themeId}: role "${role}" resolves to "${value}", which is neither a declared step nor a CSS length.`);
    }
  }
}

/**
 * Resolves a shape axis into `--gds-radius-*` custom properties.
 *
 * Emits every step and every role, always. A role a theme did not override still gets a
 * token, resolved from `defaultStep`, so a consumer of `--gds-radius-pin` never lands on an
 * undefined variable.
 */
export function resolveGdsShapeTokens(axis: GdsShapeAxis = GDS_DEFAULT_SHAPE_AXIS, themeId = 'theme'): GdsResolvedShapeTokens {
  const merged: GdsShapeAxis = {
    ...GDS_DEFAULT_SHAPE_AXIS,
    ...axis,
    scale: { ...GDS_DEFAULT_SHAPE_AXIS.scale, ...(axis.scale ?? {}) },
    roles: { ...(axis.roles ?? {}) },
  };
  validateGdsShapeAxis(merged, themeId);
  merged.roles = { ...resolveGdsShapeProfileRoles(merged.profile), ...merged.roles };

  const tokens: GdsResolvedShapeTokens = {};
  for (const step of GDS_RADIUS_STEPS) {
    tokens[`--gds-radius-${step}`] = merged.scale[step];
  }

  const fallback = merged.scale[merged.defaultStep ?? 'md'];
  for (const role of GDS_RADIUS_ROLES) {
    const declared = merged.roles?.[role];
    tokens[`--gds-radius-${role}`] = declared === undefined
      ? fallback
      : GDS_RADIUS_STEPS.includes(declared as GdsRadiusStep)
        ? merged.scale[declared as GdsRadiusStep]
        : String(declared);
  }
  return tokens;
}

/**
 * Validates a density axis at theme-construction time.
 *
 * The control-height floor is checked on the resolved value, after the density factor is
 * applied — a 44px control under `compact` x0.75 is 33px, so checking the declared value
 * would let the floor pass while the button shrank.
 */
export function validateGdsDensityAxis(axis: GdsDensityAxis, themeId = 'theme'): void {
  for (const step of GDS_SPACE_STEPS) {
    const value = axis.scale?.[step];
    if (value === undefined) throw new GdsAxisError(`${themeId}: density axis is missing the "${step}" step.`);
    if (!LENGTH.test(String(value).trim())) {
      throw new GdsAxisError(`${themeId}: space step "${step}" is "${value}", which is not a CSS length, calc() or var().`);
    }
  }
  for (const size of GDS_CONTROL_SIZES) {
    const value = axis.controlHeights?.[size];
    if (value === undefined) throw new GdsAxisError(`${themeId}: density axis is missing the "${size}" control height.`);
    if (!LENGTH.test(String(value).trim())) {
      throw new GdsAxisError(`${themeId}: control height "${size}" is "${value}", which is not a CSS length.`);
    }
    for (const field of ['controlPaddingX', 'controlFontSizes', 'controlIconSizes', 'controlGaps'] as const) {
      const length = axis[field]?.[size];
      if (length !== undefined && !LENGTH.test(String(length).trim())) {
        throw new GdsAxisError(`${themeId}: ${field}.${size} is "${length}", which is not a CSS length, calc() or var().`);
      }
    }
    const scale = axis.controlScale?.[size];
    if (scale !== undefined && (!Number.isFinite(scale) || scale < 0.5 || scale > 2)) {
      throw new GdsAxisError(`${themeId}: controlScale.${size} is ${scale}; it must be between 0.5 and 2.`);
    }
  }
  const factors = axis.factors ?? GDS_DEFAULT_DENSITY_AXIS.factors!;
  for (const [name, f] of Object.entries(factors)) {
    if (!Number.isFinite(f) || f < 0.5 || f > 2) {
      throw new GdsAxisError(`${themeId}: density factor "${name}" is ${f}; it must be between 0.5 and 2. Outside that range a theme is not adjusting density, it is redesigning the layout.`);
    }
  }
  if (axis.mode && !['compact', 'comfortable', 'spacious'].includes(axis.mode)) {
    throw new GdsAxisError(`${themeId}: density mode "${axis.mode}" is not one of compact/comfortable/spacious.`);
  }  for (const [role, tiers] of Object.entries(axis.spaceRoles ?? {})) {
    if (!GDS_SPACE_ROLES.includes(role as GdsSpaceRole)) {
      throw new GdsAxisError(`${themeId}: "${role}" is not a known space role. Roles are a closed set so a typo cannot become a silently unspaced layout.`);
    }
    for (const [tier, value] of Object.entries(tiers ?? {})) {
      if (!GDS_SPACE_TIERS.includes(tier as GdsSpaceTier)) {
        throw new GdsAxisError(`${themeId}: space role "${role}" has no "${tier}" tier; tiers are ${GDS_SPACE_TIERS.join(', ')}.`);
      }
      if (!GDS_SPACE_STEPS.includes(value as GdsSpaceStep) && !LENGTH.test(String(value).trim())) {
        throw new GdsAxisError(`${themeId}: space role "${role}.${tier}" is "${value}", which is neither a spacing step nor a CSS length.`);
      }
    }
  }
}

/** Scales a CSS length by a factor, preserving `calc()` and unit forms. */
function scaleLength(value: string, factor: number): string {
  const v = String(value).trim();
  if (factor === 1 || v === '0') return v;
  const plain = /^(-?\d*\.?\d+)(px|rem|em)$/.exec(v);
  if (plain) return `${Number((parseFloat(plain[1]) * factor).toFixed(4))}${plain[2]}`;
  // A calc() or var() cannot be multiplied numerically without losing its reference, so it
  // is wrapped rather than flattened; the browser resolves it.
  return `calc(${v} * ${factor})`;
}

/**
 * Resolves a density axis into `--gds-space-*`, `--gds-density` and the per-size control tokens
 * `--gds-control-{height,padding-x,font-size,icon-size,gap,scale}-*`.
 *
 * The a11y floor is enforced on the resolved height; a control below it must be listed in
 * {@link GDS_CONTROL_HEIGHT_EXCEPTIONS} or it is a build error.
 *
 * `--gds-control-height-{md,lg}-scaled` are those heights times `--gds-text-scale`, never below
 * the floor. They are declared beside the heights so both resolve on the same element.
 */
export function resolveGdsDensityTokens(axis: GdsDensityAxis = GDS_DEFAULT_DENSITY_AXIS, themeId = 'theme'): Record<string, string> {
  const merged: GdsDensityAxis = {
    ...GDS_DEFAULT_DENSITY_AXIS,
    ...axis,
    scale: { ...GDS_DEFAULT_DENSITY_AXIS.scale, ...(axis.scale ?? {}) },
    controlHeights: { ...GDS_DEFAULT_DENSITY_AXIS.controlHeights, ...(axis.controlHeights ?? {}) },
    controlPaddingX: { ...GDS_DEFAULT_DENSITY_AXIS.controlPaddingX, ...(axis.controlPaddingX ?? {}) },
    controlFontSizes: { ...GDS_DEFAULT_DENSITY_AXIS.controlFontSizes, ...(axis.controlFontSizes ?? {}) },
    controlIconSizes: { ...GDS_DEFAULT_DENSITY_AXIS.controlIconSizes, ...(axis.controlIconSizes ?? {}) },
    controlGaps: { ...GDS_DEFAULT_DENSITY_AXIS.controlGaps, ...(axis.controlGaps ?? {}) },
    controlScale: { ...GDS_DEFAULT_DENSITY_AXIS.controlScale, ...(axis.controlScale ?? {}) },
    factors: { ...GDS_DEFAULT_DENSITY_AXIS.factors!, ...(axis.factors ?? {}) },
  };
  validateGdsDensityAxis(merged, themeId);
  const spaceRoles = Object.fromEntries(
    GDS_SPACE_ROLES.map((role) => [role, { ...GDS_DEFAULT_SPACE_ROLES[role], ...(merged.spaceRoles?.[role] ?? {}) }]),
  ) as Record<GdsSpaceRole, Record<GdsSpaceTier, GdsSpaceStep | string>>;

  const mode = merged.mode ?? 'comfortable';
  const factor = mode === 'comfortable' ? 1 : merged.factors![mode];

  const tokens: Record<string, string> = { '--gds-density': mode };
  for (const step of GDS_SPACE_STEPS) {
    tokens[`--gds-space-${step}`] = scaleLength(merged.scale[step], factor);
  }
  for (const role of GDS_SPACE_ROLES) {
    for (const tier of GDS_SPACE_TIERS) {
      const value = spaceRoles[role][tier];
      tokens[`--gds-space-${gdsSpaceRoleKey(role, tier)}`] = GDS_SPACE_STEPS.includes(value as GdsSpaceStep)
        ? `var(--gds-space-${value})`
        : scaleLength(String(value), factor);
    }
  }
  for (const size of GDS_CONTROL_SIZES) {
    const declared = merged.controlHeights[size];
    const declaredPx = /^(-?\d*\.?\d+)px$/.exec(String(declared).trim());
    const exempt = Boolean(GDS_CONTROL_HEIGHT_EXCEPTIONS[size]);

    // A theme DECLARING an inaccessible control is an error: it is stating an intent the
    // floor forbids.
    if (declaredPx && parseFloat(declaredPx[1]) < GDS_MIN_TARGET_PX && !exempt) {
      throw new GdsAxisError(
        `${themeId}: control height "${size}" is declared as ${declared}, below the ${GDS_MIN_TARGET_PX}px target floor, `
        + 'and has no recorded exception. Raise it, or record why this control may be smaller.',
      );
    }

    // Density scaling is clamped rather than rejected: throwing here would make `compact`
    // unusable with any accessible control set (44px x 0.75 is 33px). Spacing tightens; hit
    // targets hold their line. Sizes with a recorded exception scale freely.
    const scaled = scaleLength(declared, factor);
    const scaledPx = /^(-?\d*\.?\d+)px$/.exec(scaled.trim());
    tokens[`--gds-control-height-${size}`] = (!exempt && scaledPx && parseFloat(scaledPx[1]) < GDS_MIN_TARGET_PX)
      ? `${GDS_MIN_TARGET_PX}px`
      : scaled;
    tokens[`--gds-control-padding-x-${size}`] = scaleLength(merged.controlPaddingX![size]!, factor);
    tokens[`--gds-control-font-size-${size}`] = String(merged.controlFontSizes![size]);
    tokens[`--gds-control-icon-size-${size}`] = String(merged.controlIconSizes![size]);
    tokens[`--gds-control-gap-${size}`] = scaleLength(merged.controlGaps![size]!, factor);
    tokens[`--gds-control-scale-${size}`] = String(merged.controlScale![size]);
  }
  for (const size of ['md', 'lg'] as const) {
    tokens[`--gds-control-height-${size}-scaled`] = `max(${GDS_MIN_TARGET_PX}px, calc(var(--gds-control-height-${size}) * var(--gds-text-scale, 1)))`;
  }
  return tokens;
}

/** The `var()` reference for a spacing step or space role — never a resolved literal. */
export function gdsSpace(step: GdsSpaceStep | GdsSpaceRoleKey): string {
  return `var(--gds-space-${step})`;
}

/**
 * Shell/region heights (public-shell header variants) — fixed, not themed: nothing currently
 * varies these per brand, so this is a plain constant set rather than a full axis.
 *
 * Named and emitted as CSS custom properties rather than left as bare numbers inside
 * `PublicShell`'s ternary. These are the shipped values as-is, not rounded onto an existing
 * spacing step (`compact` coincidentally matches `--gds-space-3xl`; the others do not).
 *
 * Not to be confused with the `layout` axis's `--gds-layout-*` namespace below: that one is a
 * themeable axis covering `DiscoveryShell`/`BottomTabBar` shell geometry, this one is a fixed,
 * per-variant constant set for `PublicShell`'s header.
 */
export const GDS_SHELL_HEIGHTS: Record<string, number> = {
  'header-compact': 64,
  'header-branded-quiet': 88,
};

/** Resolves {@link GDS_SHELL_HEIGHTS} into `--gds-shell-height-*` custom properties. */
export function resolveGdsShellHeightTokens(): Record<string, string> {
  const tokens: Record<string, string> = {};
  for (const [key, px] of Object.entries(GDS_SHELL_HEIGHTS)) {
    tokens[`--gds-shell-height-${key}`] = `${px}px`;
  }
  return tokens;
}

/** Whether a string names one of the fixed {@link GDS_RADIUS_STEPS}, as opposed to a literal CSS value. */
function isGdsRadiusStep(value: string): value is GdsRadiusStep {
  return (GDS_RADIUS_STEPS as readonly string[]).includes(value);
}

/**
 * Validates a layout axis at theme-construction time, matching every sibling `validateGds*Axis`.
 *
 * `headerHeight`/`footerHeight`/`bottomBarHeight` enforce the {@link GDS_MIN_TARGET_PX} floor
 * with no exception path: these regions host interactive 44px targets (the burger toggle,
 * footer actions, tab items with a 44px min hit target) and cannot be shorter than the targets
 * they contain. `navItemHeight` enforces the same floor, exception-gated through
 * {@link GDS_LAYOUT_DIMENSION_EXCEPTIONS}. `calc()`/`var()` values pass through unchecked, as
 * in {@link validateGdsDensityAxis}.
 */
export function validateGdsLayoutAxis(axis: GdsLayoutAxis, themeId = 'theme'): void {
  for (const key of Object.keys(axis) as Array<keyof GdsLayoutAxis>) {
    const value = axis[key];
    if (value === undefined) continue;

    if (key === 'containerWidths') {
      for (const [size, width] of Object.entries(axis.containerWidths ?? {})) {
        if (!String(width).trim()) throw new GdsAxisError(`${themeId}: container width "${size}" is empty.`);
      }
      continue;
    }

    const trimmed = String(value).trim();
    if (!trimmed) {
      throw new GdsAxisError(`${themeId}: layout field "${key}" is empty. Every declared layout value must be a non-empty CSS value or radius step name.`);
    }
    if (key === 'sheetTopRadius') continue; // A step name or a literal CSS value; non-empty is the only rule.
    if (key === 'structure') continue; // Keywords, checked by resolveGdsLayoutStructure.

    const pxMatch = /^(-?\d*\.?\d+)px$/.exec(trimmed);
    if (!pxMatch) continue; // calc()/var() pass through unchecked, as in the density resolver.

    const px = parseFloat(pxMatch[1]);
    if (px <= 0) {
      throw new GdsAxisError(`${themeId}: layout field "${key}" is "${value}", which is not a positive dimension.`);
    }
    if ((key === 'headerHeight' || key === 'headerHeightTall' || key === 'footerHeight' || key === 'bottomBarHeight' || key === 'railWidth') && px < GDS_MIN_TARGET_PX) {
      throw new GdsAxisError(
        `${themeId}: layout field "${key}" is ${value}, below the ${GDS_MIN_TARGET_PX}px target floor. This region hosts an `
        + 'interactive target that cannot be shorter than the target it contains.',
      );
    }
    if (key === 'navItemHeight' && px < GDS_MIN_TARGET_PX && !GDS_LAYOUT_DIMENSION_EXCEPTIONS.navItemHeight) {
      throw new GdsAxisError(
        `${themeId}: layout field "navItemHeight" is declared as ${value}, below the ${GDS_MIN_TARGET_PX}px target floor, `
        + 'and has no recorded exception. Raise it, or record why this control may be smaller.',
      );
    }
  }
}

/**
 * Resolves the named avatar and icon sizes into `--gds-avatar-size-*` and `--gds-icon-size-*`, and the
 * width of a drawn product pack into `--gds-product-pack-size`.
 * `xs` to `xl` avatars reference the control height of the same step, so they follow density.
 * A theme replaces a value through its CSS variables.
 */
export function resolveGdsSizeTokens(): Record<string, string> {
  return {
    '--gds-avatar-size-2xs': '24px',
    '--gds-avatar-size-xs': 'var(--gds-control-height-xs)',
    '--gds-avatar-size-sm': 'var(--gds-control-height-sm)',
    '--gds-avatar-size-md': 'var(--gds-control-height-md)',
    '--gds-avatar-size-lg': 'var(--gds-control-height-lg)',
    '--gds-avatar-size-xl': 'var(--gds-control-height-xl)',
    '--gds-avatar-size-2xl': '96px',
    '--gds-icon-size-xs': '0.875rem',
    '--gds-icon-size-sm': '1rem',
    '--gds-icon-size-md': '1.125rem',
    '--gds-icon-size-lg': '1.35rem',
    '--gds-icon-size-action': '1.25rem',
    '--gds-icon-size-xl': '1.5rem',
    '--gds-icon-size-2xl': '1.75rem',
    '--gds-icon-size-3xl': '3.5rem',
    '--gds-product-pack-size': 'calc(13rem * var(--mantine-scale))',
  };
}

/**
 * Resolves a layout axis into `--gds-layout-*` custom properties.
 *
 * Emitted unconditionally, like shape and density: every preset gets the full `--gds-layout-*`
 * namespace whether or not it declares `layout`, so a component's
 * `var(--gds-layout-*, <literal>)` fallback is a safety net for token-less renders (no GDS
 * theme runtime present), not the normal path. Density mode does not scale these values —
 * shell geometry does not compress at `compact`, unlike spacing.
 */
export function resolveGdsLayoutTokens(axis: GdsLayoutAxis = {}, themeId = 'theme'): Record<string, string> {
  const merged: Required<GdsLayoutAxis> = { ...GDS_DEFAULT_LAYOUT_AXIS, ...axis };
  validateGdsLayoutAxis(merged, themeId);
  const structure = resolveGdsLayoutStructure(merged, themeId);
  const containerWidths = { ...GDS_DEFAULT_LAYOUT_AXIS.containerWidths, ...axis.containerWidths };

  const sheetTopRadius = isGdsRadiusStep(merged.sheetTopRadius)
    ? `var(--gds-radius-${merged.sheetTopRadius})`
    : merged.sheetTopRadius;

  return {
    '--gds-layout-sidebar-width': merged.sidebarWidth,
    '--gds-layout-header-height': merged.headerHeight,
    '--gds-layout-footer-height': merged.footerHeight,
    '--gds-layout-nav-item-height': merged.navItemHeight,
    '--gds-layout-content-max-width': merged.contentMaxWidth,
    '--gds-layout-list-rail-width': merged.listRailWidth,
    '--gds-layout-browse-canvas-min-height': merged.browseCanvasMinHeight,
    '--gds-layout-bottom-bar-height': merged.bottomBarHeight,
    '--gds-layout-content-bottom-padding': merged.contentBottomPadding,
    '--gds-layout-sheet-top-radius': sheetTopRadius,
    '--gds-layout-side-rail-width': merged.sideRailWidth,
    '--gds-layout-reading-max-width': merged.readingMaxWidth,
    '--gds-layout-header-height-tall': merged.headerHeightTall,
    '--gds-layout-rail-width': merged.railWidth,
    '--gds-layout-lede-max-width': merged.ledeMaxWidth,
    '--gds-layout-form-max-width': merged.formMaxWidth,
    '--gds-layout-sheet-height': merged.sheetHeight,
    '--gds-layout-notice-max-height': merged.noticeMaxHeight,
    '--gds-layout-menu-max-height': merged.menuMaxHeight,
    '--gds-layout-header-min-height': merged.headerMinHeight,
    '--gds-layout-pane-min-height': merged.paneMinHeight,
    '--gds-layout-logo-width': merged.logoWidth,
    ...Object.fromEntries(GDS_CONTAINER_SIZES.map((size) => [`--gds-layout-container-width-${size}`, containerWidths[size]!])),
    '--gds-layout-side-rail-width-compact': merged.sideRailWidthCompact,
    '--gds-layout-pane-width': merged.paneWidth,
    '--gds-layout-section-list-width': merged.sectionListWidth,
    '--gds-layout-card-min-width': merged.cardMinWidth,
    '--gds-layout-wrap-basis': merged.wrapBasis,
    '--gds-layout-field-min-width': merged.fieldMinWidth,
    '--gds-layout-board-column-width-compact': merged.boardColumnWidthCompact,
    '--gds-layout-board-column-width-min': merged.boardColumnWidthMin,
    '--gds-layout-grid-columns': String(structure.gridColumns),
    // `initial` leaves the property guaranteed-invalid, so each shell's own fallback width applies.
    '--gds-layout-content-width': GDS_CONTENT_WIDTH_VALUES[structure.contentWidth],
  };
}

/**
 * Validates and resolves the typography axis.
 *
 * Weights must ascend (a lighter `semibold` than `medium` looks broken, not styled), the
 * ratio must be a real ratio, and every lane must name a registered font lane — an
 * unregistered lane silently falls back to the browser default. `tracking` is validated as
 * `normal`, a signed px/rem/em/ch length, or a `var()` reference (a malformed value used to
 * pass straight through to CSS unchecked); `fontStyles` is validated to `'normal' | 'italic'`
 * and emitted only for the steps a theme declares.
 */
// Size steps are `--gds-font-size-*`, not `--gds-text-*` — the latter is already the
// semantic colour namespace (`--gds-text-body`, `--gds-text-primary`), and the token graph's
// category inference keys off this prefix.
export function resolveGdsTypographyTokens(
  axis: GdsTypographyAxis = GDS_DEFAULT_TYPOGRAPHY_AXIS,
  themeId = 'theme',
  knownLaneIds?: readonly string[],
): Record<string, string> {
  const merged: GdsTypographyAxis = {
    ...GDS_DEFAULT_TYPOGRAPHY_AXIS,
    ...axis,
    lanes: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.lanes, ...(axis.lanes ?? {}) },
    scale: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.scale, ...(axis.scale ?? {}) },
    weights: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.weights, ...(axis.weights ?? {}) },
    lineHeights: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.lineHeights, ...(axis.lineHeights ?? {}) },
    tracking: { ...(GDS_DEFAULT_TYPOGRAPHY_AXIS.tracking ?? {}), ...(axis.tracking ?? {}) },
    fontStyles: { ...(GDS_DEFAULT_TYPOGRAPHY_AXIS.fontStyles ?? {}), ...(axis.fontStyles ?? {}) },
  };

  const { ratio } = merged.scale;
  if (!Number.isFinite(ratio) || ratio < 1 || ratio > 2) {
    throw new GdsAxisError(`${themeId}: type ratio is ${ratio}; it must be between 1.0 and 2.0. Outside that a "scale" is not a scale.`);
  }
  let previous = -Infinity;
  for (const name of GDS_WEIGHT_NAMES) {
    const w = merged.weights[name];
    if (!Number.isFinite(w) || w < 100 || w > 900) throw new GdsAxisError(`${themeId}: weight "${name}" is ${w}; CSS weights run 100-900.`);
    if (w <= previous) {
      throw new GdsAxisError(`${themeId}: weight "${name}" (${w}) is not heavier than the previous step. A scale that does not ascend renders as broken text rather than as a style.`);
    }
    previous = w;
  }
  for (const [step, lh] of Object.entries(merged.lineHeights ?? {})) {
    if (!Number.isFinite(lh) || lh < 1 || lh > 2.5) throw new GdsAxisError(`${themeId}: line height for "${step}" is ${lh}; it must be between 1.0 and 2.5.`);
  }
  // Percentages are deliberately excluded, unlike the shared LENGTH pattern: letter-spacing
  // does not accept percentage values, and this validator exists to fail the build rather
  // than ship invalid CSS.
  for (const [step, tr] of Object.entries(merged.tracking ?? {})) {
    if (!TRACKING.test(String(tr).trim())) {
      throw new GdsAxisError(`${themeId}: tracking for "${step}" is "${tr}", which is not "normal", a signed px/rem/em/ch length, or a var() reference.`);
    }
  }
  if (!TRACKING.test(String(merged.codeTracking).trim())) {
    throw new GdsAxisError(`${themeId}: code tracking is "${merged.codeTracking}", which is not "normal", a signed px/rem/em/ch length, or a var() reference.`);
  }
  for (const [step, fs] of Object.entries(merged.fontStyles ?? {})) {
    if (fs !== 'normal' && fs !== 'italic') {
      throw new GdsAxisError(`${themeId}: font style for "${step}" is "${fs}"; it must be "normal" or "italic".`);
    }
  }
  const laneIds = knownLaneIds ?? getGdsFontLanes().map((lane) => lane.id);
  {
    for (const [role, laneId] of Object.entries(merged.lanes)) {
      if (!laneIds.includes(laneId)) {
        throw new GdsAxisError(`${themeId}: font lane "${laneId}" for role "${role}" is not registered. An unregistered lane falls back to the browser default, which reads as the theme failing to load.`);
      }
    }
  }

  const tokens: Record<string, string> = {};
  const mdIndex = GDS_TEXT_STEPS.indexOf('md');
  GDS_TEXT_STEPS.forEach((step, i) => {
    const override = merged.scale.overrides?.[step];
    // Derived steps are computed from the base by the ratio; overridden steps are taken
    // verbatim, which is how Mantine's non-uniform ramp survives intact.
    tokens[`--gds-font-size-${step}`] = override
      ?? `calc(${merged.scale.base} * ${Number(Math.pow(ratio, i - mdIndex).toFixed(4))})`;
    const lh = merged.lineHeights?.[step];
    if (lh !== undefined) tokens[`--gds-line-height-${step}`] = String(lh);
    const tr = merged.tracking?.[step];
    if (tr !== undefined) tokens[`--gds-tracking-${step}`] = tr;
    const fs = merged.fontStyles?.[step];
    if (fs !== undefined) tokens[`--gds-font-style-${step}`] = fs;
  });
  tokens['--gds-tracking-code'] = String(merged.codeTracking).trim();
  for (const name of GDS_WEIGHT_NAMES) tokens[`--gds-weight-${name}`] = String(merged.weights[name]);
  for (const role of ['display', 'body', 'mono'] as GdsFontLaneRole[]) tokens[`--gds-font-lane-${role}`] = merged.lanes[role];
  tokens['--gds-font-family-body'] = toGdsCssFontStack(resolveGdsFontLane(merged.lanes.body).body);
  tokens['--gds-font-family-display'] = toGdsCssFontStack(resolveGdsFontLane(merged.lanes.display).heading);
  tokens['--gds-font-family-mono'] = toGdsCssFontStack(resolveGdsFontLane(merged.lanes.mono).mono);
  let largestHeadingPx = 0;
  const unresolvedHeadings: string[] = [];
  for (const level of GDS_HEADING_LEVELS) {
    const spec: GdsHeadingSpec = { ...GDS_DEFAULT_HEADING_SCALE[level], ...(axis.headings?.[level] ?? {}) };
    const resolveSize = (value: string, field: string) => {
      const step = GDS_TEXT_STEPS.includes(value as GdsTextSizeStep);
      if (!step && !HEADING_LENGTH.test(String(value).trim())) {
        throw new GdsAxisError(`${themeId}: ${level} ${field} is "${value}"; use a text step (${GDS_TEXT_STEPS.join(', ')}) or a rem/px length.`);
      }
      const css = step ? `var(--gds-font-size-${value})` : `calc(${String(value).trim()} * var(--mantine-scale))`;
      return { css, px: resolveGdsLengthPx(step ? tokens[`--gds-font-size-${value}`] : css) };
    };
    const size = resolveSize(spec.size, 'size');
    if (!Number.isFinite(spec.lineHeight) || spec.lineHeight < 1 || spec.lineHeight > 2.5) {
      throw new GdsAxisError(`${themeId}: ${level} line height is ${spec.lineHeight}; it must be between 1.0 and 2.5.`);
    }
    tokens[`--gds-heading-${level}-size`] = size.css;
    if (spec.minSize !== undefined) {
      const min = resolveSize(spec.minSize, 'minSize');
      if (min.px === null || size.px === null || min.px > size.px) {
        throw new GdsAxisError(`${themeId}: ${level} grows from "${spec.minSize}" to "${spec.size}"; both must resolve to a fixed length, the smallest first.`);
      }
      tokens[`--gds-heading-${level}-size`] = fluidHeadingSize(min.px, size.px);
    }
    if (size.px === null) unresolvedHeadings.push(`var(--gds-heading-${level}-size)`);
    else largestHeadingPx = Math.max(largestHeadingPx, size.px);
    if (!Number.isInteger(spec.weight) || spec.weight < 100 || spec.weight > 900 || spec.weight % 100 !== 0) {
      throw new GdsAxisError(`${themeId}: ${level} weight is ${spec.weight}; it must be 100 to 900 in steps of 100.`);
    }
    tokens[`--gds-heading-${level}-line-height`] = String(spec.lineHeight);
    // Emitted only for a level that grows; the title role of this size keeps its own line height otherwise.
    if (spec.minSize !== undefined) tokens[`--gds-heading-${level}-title-line-height`] = String(spec.lineHeight);
    tokens[`--gds-heading-${level}-weight`] = String(spec.weight);
  }
  const headingMaxSize = String(merged.headingMaxSize).trim();
  if (!HEADING_MAX_LENGTH.test(headingMaxSize)) {
    throw new GdsAxisError(`${themeId}: heading maximum size is "${merged.headingMaxSize}"; use a px, rem, vw, vi or cqi length.`);
  }
  // The floor is in px, so it does not grow with the root font size: at 100% text no heading is limited.
  tokens['--gds-heading-max-size'] = `max(${[`calc(${largestHeadingPx}px * var(--mantine-scale))`, ...unresolvedHeadings, headingMaxSize].join(', ')})`;
  const poster = { ...GDS_DEFAULT_POSTER_TITLE, ...(axis.posterTitle ?? {}) };
  if (!HEADING_LENGTH.test(poster.size.trim())) {
    throw new GdsAxisError(`${themeId}: poster title size is "${poster.size}"; use a rem or px length.`);
  }
  if (!Number.isFinite(poster.lineHeight) || poster.lineHeight < 0.8 || poster.lineHeight > 2) {
    throw new GdsAxisError(`${themeId}: poster title line height is ${poster.lineHeight}; it must be between 0.8 and 2.`);
  }
  if (!TRACKING.test(poster.tracking.trim())) {
    throw new GdsAxisError(`${themeId}: poster title tracking is "${poster.tracking}", which is not "normal", a signed px/rem/em/ch length, or a var() reference.`);
  }
  if (!Number.isFinite(poster.weight) || poster.weight < 100 || poster.weight > 900) {
    throw new GdsAxisError(`${themeId}: poster title weight is ${poster.weight}; it must be 100 to 900.`);
  }
  tokens['--gds-poster-title-size'] = `calc(${poster.size.trim()} * var(--mantine-scale))`;
  tokens['--gds-poster-title-line-height'] = String(poster.lineHeight);
  tokens['--gds-poster-title-tracking'] = poster.tracking.trim();
  tokens['--gds-poster-title-weight'] = String(poster.weight);
  for (const role of GDS_TEXT_ROLES) {
    const treatment = { ...GDS_DEFAULT_TEXT_TREATMENTS[role], ...(axis.treatments?.[role] ?? {}) };
    if (!TEXT_TRANSFORMS.includes(treatment.transform)) {
      throw new GdsAxisError(`${themeId}: "${role}" text transform is "${treatment.transform}"; it must be one of ${TEXT_TRANSFORMS.join(', ')}.`);
    }
    if (!TRACKING.test(String(treatment.tracking).trim())) {
      throw new GdsAxisError(`${themeId}: "${role}" tracking is "${treatment.tracking}", which is not "normal", a signed px/rem/em/ch length, or a var() reference.`);
    }
    const weight = typeof treatment.weight === 'number' ? treatment.weight : merged.weights[treatment.weight];
    if (!Number.isFinite(weight) || weight < 100 || weight > 900) {
      throw new GdsAxisError(`${themeId}: "${role}" weight is "${treatment.weight}"; use a weight name or a CSS weight from 100 to 900.`);
    }
    if (treatment.style !== 'normal' && treatment.style !== 'italic') {
      throw new GdsAxisError(`${themeId}: "${role}" font style is "${treatment.style}"; it must be "normal" or "italic".`);
    }
    tokens[`--gds-type-${role}-transform`] = treatment.transform;
    tokens[`--gds-type-${role}-tracking`] = treatment.tracking;
    // An undeclared heading weight leaves each heading level its own weight.
    tokens[`--gds-type-${role}-weight`] = role === 'heading' && axis.treatments?.heading?.weight === undefined ? 'initial' : String(weight);
    tokens[`--gds-type-${role}-style`] = treatment.style;
    // The overline's letter spacing as a length, for sizes calculated from it.
    if (role === 'overline') tokens['--gds-type-overline-tracking-width'] = treatment.tracking.trim() === 'normal' ? '0em' : treatment.tracking.trim();
  }
  return tokens;
}

/**
 * Validates and resolves the elevation axis.
 *
 * Steps must not decrease in visual weight: a modal flatter than the card behind it reads
 * as a rendering bug, not a design choice. That monotonicity rule governs the shared step
 * ramp only — a role may instead pin one of the declared steps, or carry its own
 * {@link GdsElevationValue} (a directional shadow, or `{ kind: 'none' }`), which is exempt
 * from it by design because it expresses a kind, not a rank. Every role in
 * {@link GDS_ELEVATION_ROLES} always emits a token, falling back to `defaultStep` when
 * undeclared, so no consumer of `--gds-elevation-<role>` ever lands on an undefined variable.
 */
export function resolveGdsElevationTokens(axis: GdsElevationAxis = GDS_DEFAULT_ELEVATION_AXIS, themeId = 'theme'): Record<string, string> {
  const merged: GdsElevationAxis = {
    ...GDS_DEFAULT_ELEVATION_AXIS,
    ...axis,
    steps: { ...GDS_DEFAULT_ELEVATION_AXIS.steps, ...(axis.steps ?? {}) },
    roles: { ...GDS_DEFAULT_ELEVATION_AXIS.roles, ...(axis.roles ?? {}) },
  };

  const render = (v: GdsElevationValue): string => {
    if (v.kind === 'none') return 'none';
    if (!v.value?.trim()) throw new GdsAxisError(`${themeId}: elevation value of kind "${v.kind}" has no value.`);
    return v.value;
  };

  let seenNonNone = false;
  for (const step of GDS_ELEVATION_STEPS) {
    const value = merged.steps[step];
    if (!value) throw new GdsAxisError(`${themeId}: elevation axis is missing step ${step}.`);
    if (value.kind === 'none' && seenNonNone) {
      throw new GdsAxisError(
        `${themeId}: elevation step ${step} is "none" after a raised step. Elevation must not decrease — a modal flatter than the card behind it reads as a rendering bug.`,
      );
    }
    if (value.kind !== 'none') seenNonNone = true;
  }

  // Role keys are a closed set at runtime too (JSON-derived themes bypass TS), matching
  // validateGdsShapeAxis's typo guard.
  for (const role of Object.keys(merged.roles ?? {})) {
    if (!GDS_ELEVATION_ROLES.includes(role as GdsElevationRole)) {
      throw new GdsAxisError(`${themeId}: "${role}" is not a known elevation role. Roles are a closed set so a typo cannot become a silently unstyled surface.`);
    }
  }

  const tokens: Record<string, string> = {};
  for (const step of GDS_ELEVATION_STEPS) tokens[`--gds-elevation-${step}`] = render(merged.steps[step]);

  const fallback = merged.defaultStep ?? 1;
  for (const role of GDS_ELEVATION_ROLES) {
    const declared = merged.roles?.[role];
    if (declared === undefined) {
      tokens[`--gds-elevation-${role}`] = render(merged.steps[fallback]);
    } else if (typeof declared === 'number') {
      if (!GDS_ELEVATION_STEPS.includes(declared)) {
        throw new GdsAxisError(`${themeId}: elevation role "${role}" pins step ${declared}, which is not a declared step.`);
      }
      tokens[`--gds-elevation-${role}`] = render(merged.steps[declared]);
    } else {
      // Role-level value: validated by render(); exempt from the step monotonicity rule,
      // which orders the shared ramp, not per-role kinds.
      tokens[`--gds-elevation-${role}`] = render(declared);
    }
  }
  return tokens;
}

/** The `var()` reference for an elevation role — never a resolved shadow. */
export function gdsElevation(role: GdsElevationRole | GdsElevationStep): string {
  return `var(--gds-elevation-${role})`;
}

/**
 * Reaction intensity expressed as concrete, governed values.
 *
 * Components read the resolved tokens rather than branching on the keyword. `none` is
 * genuinely none, not a small value — a theme asking for no reaction gets none.
 */
const REACTION_VALUES: Record<GdsReactionIntensity, { lift: string; scale: string }> = {
  none: { lift: '0', scale: '1' },
  subtle: { lift: '-1px', scale: '1.01' },
  standard: { lift: '-2px', scale: '1.02' },
  pronounced: { lift: '-4px', scale: '1.04' },
};

/**
 * Pressed-state reaction: the control sinks rather than rises, so it has no lift and a scale
 * below 1. Hover and active keep {@link REACTION_VALUES}.
 */
const PRESSED_REACTION_VALUES: Record<GdsReactionIntensity, { lift: string; scale: string }> = {
  none: { lift: '0', scale: '1' },
  subtle: { lift: '0', scale: '0.98' },
  standard: { lift: '0', scale: '0.97' },
  pronounced: { lift: '0', scale: '0.95' },
};

/**
 * The default focus ring: 2px is the floor, not a preference. `--gds-focus-ring-color` is the
 * canonical focus role; by default it resolves to `--gds-vibe-focus`. A theme may point
 * `colorRole` at another role, such as `focus-ring` (the accent action colour).
 */
export const GDS_DEFAULT_FOCUS_RING: GdsFocusRingSpec = {
  width: '2px',
  offset: '2px',
  style: 'solid',
  colorRole: 'vibe-focus',
};

/** The default reaction axis, matching what components render today. */
export const GDS_DEFAULT_REACTION_AXIS: GdsReactionAxis = {
  hover: 'standard',
  active: 'subtle',
  pressed: 'standard',
  focusRing: GDS_DEFAULT_FOCUS_RING,
  inactiveOpacity: 0.4,
  transitionScope: ['color', 'background', 'border', 'shadow', 'transform'],
};

/**
 * Resolves the motion axis into `--gds-motion-*` overrides for this preset.
 *
 * Only declared overrides are emitted. The global scale in `styles.css`, generated from
 * `motion.ts`, remains the default; a preset that declares nothing inherits it rather than
 * duplicating the global block 25 times.
 */
export function resolveGdsMotionTokens(axis: GdsMotionAxis | undefined, themeId = 'theme'): Record<string, string> {
  if (!axis) return {};
  const tokens: Record<string, string> = {};

  for (const [name, ms] of Object.entries(axis.durations ?? {})) {
    if (!Number.isFinite(ms) || ms < 0 || ms > 2000) {
      throw new GdsAxisError(`${themeId}: motion duration "${name}" is ${ms}ms; it must be between 0 and 2000. Beyond that a transition is an animation the user cannot skip.`);
    }
    tokens[`--gds-motion-duration-${name}`] = `${ms}ms`;
  }
  for (const [name, easing] of Object.entries(axis.easings ?? {})) {
    if (!/^(cubic-bezier\([^)]*\)|linear|ease|ease-in|ease-out|ease-in-out|steps\([^)]*\))$/.test(String(easing).trim())) {
      throw new GdsAxisError(`${themeId}: motion easing "${name}" is "${easing}", which is not a CSS timing function.`);
    }
    tokens[`--gds-motion-ease-${name}`] = String(easing);
  }
  if (axis.reducedMotionPolicy) tokens['--gds-motion-policy'] = axis.reducedMotionPolicy;
  return tokens;
}

/**
 * Resolves the reaction axis into interaction-feedback tokens.
 *
 * The focus ring is validated hard, because it is the one piece of interaction feedback a
 * keyboard user cannot do without: below 2px it is not reliably visible, and a colour given
 * as a literal cannot be checked for contrast against the surface it lands on.
 */
export function resolveGdsReactionTokens(axis: GdsReactionAxis = GDS_DEFAULT_REACTION_AXIS, themeId = 'theme'): Record<string, string> {
  const merged: GdsReactionAxis = {
    ...GDS_DEFAULT_REACTION_AXIS,
    ...axis,
    focusRing: { ...GDS_DEFAULT_FOCUS_RING, ...(axis.focusRing ?? {}) },
    transitionScope: axis.transitionScope ?? GDS_DEFAULT_REACTION_AXIS.transitionScope,
  };

  const ring = merged.focusRing as GdsFocusRingSpec;
  const widthPx = /^(\d*\.?\d+)px$/.exec(String(ring.width).trim());
  if (!widthPx || parseFloat(widthPx[1]) < 2) {
    throw new GdsAxisError(
      `${themeId}: focus-ring width is "${ring.width}". It must be at least 2px — below that the ring is not reliably visible, `
      + 'and a keyboard user has no other indication of where they are.',
    );
  }
  if (!['solid', 'dashed', 'double'].includes(ring.style)) {
    throw new GdsAxisError(`${themeId}: focus-ring style "${ring.style}" is not solid, dashed or double.`);
  }
  if (/^#|^rgb|^hsl/.test(String(ring.colorRole).trim())) {
    throw new GdsAxisError(
      `${themeId}: focus-ring colorRole is "${ring.colorRole}", a literal colour. It must be a ROLE name so the ring follows the theme `
      + 'and its contrast can be checked against the surface it lands on.',
    );
  }

  const inactiveOpacity = Number(merged.inactiveOpacity);
  if (!(inactiveOpacity > 0 && inactiveOpacity <= 1)) {
    throw new GdsAxisError(`${themeId}: inactive opacity is "${merged.inactiveOpacity}"; use a number above 0 and at most 1.`);
  }

  const tokens: Record<string, string> = {
    '--gds-opacity-inactive': String(inactiveOpacity),
    '--gds-focus-ring-width': ring.width,
    '--gds-focus-ring-offset': ring.offset,
    '--gds-focus-ring-style': ring.style,
    '--gds-focus-ring-color': `var(--gds-${ring.colorRole})`,
    '--gds-transition-scope': (merged.transitionScope ?? []).join(', ') || 'none',
  };
  for (const state of ['hover', 'active', 'pressed'] as const) {
    const intensity = merged[state] ?? 'standard';
    if (!REACTION_VALUES[intensity]) throw new GdsAxisError(`${themeId}: reaction intensity "${intensity}" for "${state}" is not none/subtle/standard/pronounced.`);
    tokens[`--gds-reaction-${state}`] = intensity;
    const values = state === 'pressed' ? PRESSED_REACTION_VALUES[intensity] : REACTION_VALUES[intensity];
    tokens[`--gds-reaction-${state}-lift`] = values.lift;
    tokens[`--gds-reaction-${state}-scale`] = values.scale;
  }
  return tokens;
}

function surfacePx(value: string, min: number, max: number, field: string, themeId: string): number {
  const m = /^(\d*\.?\d+)px$/.exec(String(value).trim());
  if (!m || parseFloat(m[1]) < min || parseFloat(m[1]) > max) {
    throw new GdsAxisError(`${themeId}: surface ${field} is "${value}"; it must be a px length from ${min}px to ${max}px.`);
  }
  return parseFloat(m[1]);
}

function surfaceKeyword<T extends string>(value: T, allowed: readonly T[], field: string, themeId: string): T {
  if (!allowed.includes(value)) {
    throw new GdsAxisError(`${themeId}: surface ${field} "${value}" is not one of ${allowed.join(', ')}.`);
  }
  return value;
}

/**
 * Resolves the surface axis into `--gds-stroke-*`, `--gds-surface-*` and `--gds-disclosure-*` tokens.
 *
 * The defaults render Mantine's own 1px solid borders, no stripe, a plain card header and
 * bottom-ruled disclosure items.
 */
export function resolveGdsSurfaceTokens(axis: GdsSurfaceAxis = GDS_DEFAULT_SURFACE_AXIS, themeId = 'theme'): Record<string, string> {
  const merged: Required<GdsSurfaceAxis> = { ...GDS_DEFAULT_SURFACE_AXIS, ...axis };
  surfacePx(merged.strokeWidth, 0, 4, 'strokeWidth', themeId);
  surfacePx(merged.controlStrokeWidth, 0, 4, 'controlStrokeWidth', themeId);
  surfacePx(merged.accentStripeWidth, 2, 12, 'accentStripeWidth', themeId);
  const style = surfaceKeyword(merged.strokeStyle, GDS_STROKE_STYLES, 'strokeStyle', themeId);
  const stripe = surfaceKeyword(merged.accentStripe, GDS_ACCENT_STRIPES, 'accentStripe', themeId);
  const header = surfaceKeyword(merged.cardHeader, GDS_CARD_HEADER_TREATMENTS, 'cardHeader', themeId);
  const disclosure = surfaceKeyword(merged.disclosure, GDS_DISCLOSURE_FRAMES, 'disclosure', themeId);
  const controlStyle = surfaceKeyword(merged.controlStrokeStyle, GDS_STROKE_STYLES, 'controlStrokeStyle', themeId);
  surfacePx(merged.dividerStrokeWidth, 0, 4, 'dividerStrokeWidth', themeId);
  const dividerStyle = surfaceKeyword(merged.dividerStrokeStyle, GDS_STROKE_STYLES, 'dividerStrokeStyle', themeId);
  const action = surfaceKeyword(merged.primaryAction, GDS_PRIMARY_ACTION_STYLES, 'primaryAction', themeId);
  if (typeof merged.sketch !== 'boolean') {
    throw new GdsAxisError(`${themeId}: surface sketch is "${String(merged.sketch)}"; it must be true or false.`);
  }
  if (merged.sketch && surfacePx(merged.strokeWidth, 0, 4, 'strokeWidth', themeId) < 2) {
    throw new GdsAxisError(`${themeId}: a sketch surface needs a strokeWidth of at least 2px; a hairline does not read as drawn.`);
  }
  const framed = disclosure === 'separated' || disclosure === 'pill';
  // `initial` leaves the property guaranteed-invalid, so the rule falls back to the button's own value.
  const unset = { bg: 'initial', hover: 'initial', fg: 'initial', borderColor: 'initial', borderWidth: 'initial', radius: 'initial', width: 'initial' };
  const actionTokens: Record<GdsPrimaryActionStyle, typeof unset> = {
    filled: unset,
    outline: {
      ...unset,
      bg: 'transparent',
      hover: 'color-mix(in srgb, var(--gds-vibe-primary, var(--mantine-primary-color-filled)) 10%, transparent)',
      fg: 'var(--gds-text-body)',
      borderColor: 'var(--gds-vibe-primary, var(--mantine-primary-color-filled))',
      borderWidth: merged.controlStrokeWidth === '0px' ? '2px' : merged.controlStrokeWidth,
    },
    pill: { ...unset, radius: '999px' },
    block: { ...unset, radius: '0px', width: '100%' },
  };

  return {
    '--gds-stroke-width': merged.strokeWidth,
    '--gds-stroke-width-control': merged.controlStrokeWidth,
    '--gds-stroke-style': style,
    '--gds-stroke-style-control': controlStyle,
    '--gds-stroke-width-divider': merged.dividerStrokeWidth,
    '--gds-stroke-style-divider': dividerStyle,
    '--gds-surface-stripe-block-start': stripe === 'block-start' ? merged.accentStripeWidth : '0px',
    '--gds-surface-stripe-inline-start': stripe === 'inline-start' ? merged.accentStripeWidth : '0px',
    '--gds-surface-header-fill': header === 'band' ? 'color-mix(in srgb, var(--gds-vibe-primary) 12%, transparent)' : 'transparent',
    '--gds-surface-header-rule-width': header === 'plain' ? '0px' : merged.strokeWidth,
    // A header that is not a Card.Section takes the card's inline padding and this block inset,
    // so a band or rule spans the card edge to edge.
    '--gds-surface-header-inset': header === 'plain' ? '0px' : 'var(--gds-space-stack-gap-tight)',
    '--gds-surface-header-bleed': header === 'plain' ? '0' : '1',
    '--gds-disclosure-edge-width': disclosure === 'rule' ? '0px' : merged.strokeWidth,
    '--gds-disclosure-rule-width': merged.strokeWidth,
    '--gds-disclosure-joined-edge-width': framed ? merged.strokeWidth : '0px',
    '--gds-disclosure-gap': framed ? 'var(--gds-space-stack-gap-tight)' : '0px',
    '--gds-disclosure-radius': disclosure === 'separated'
      ? 'var(--gds-radius-card)'
      : disclosure === 'pill' ? 'calc(var(--gds-control-height-md) / 2)' : '0px',
    '--gds-primary-action-bg': actionTokens[action].bg,
    '--gds-primary-action-hover': actionTokens[action].hover,
    '--gds-primary-action-fg': actionTokens[action].fg,
    '--gds-primary-action-border-color': actionTokens[action].borderColor,
    '--gds-primary-action-border-width': actionTokens[action].borderWidth,
    '--gds-primary-action-radius': actionTokens[action].radius,
    '--gds-primary-action-width': actionTokens[action].width,
  };
}

/**
 * All axis tokens for a theme's axis declarations.
 *
 * The single place a new axis is wired in. Kept separate from the shape resolver so the next
 * axis does not have to touch shape code to exist.
 */
export function resolveGdsAxisTokens(
  axes: GdsThemeAxes | undefined,
  themeId: GdsThemePresetId | string = 'theme',
  scheme: 'light' | 'dark' = 'light',
): Record<string, string> {
  return {
    ...resolveGdsShapeTokens(axes?.shape ?? GDS_DEFAULT_SHAPE_AXIS, String(themeId)),
    ...resolveGdsDensityTokens(axes?.density ?? GDS_DEFAULT_DENSITY_AXIS, String(themeId)),
    // Fixed, not per-theme — see resolveGdsShellHeightTokens.
    ...resolveGdsShellHeightTokens(),
    ...resolveGdsSizeTokens(),
    // Shell geometry (issue 698): unconditional, like shape/density above — every preset gets
    // the full `--gds-layout-*` namespace even with no layout axis declared.
    ...resolveGdsLayoutTokens(axes?.layout ?? GDS_DEFAULT_LAYOUT_AXIS, String(themeId)),
    ...resolveGdsTypographyTokens(axes?.type ?? GDS_DEFAULT_TYPOGRAPHY_AXIS, String(themeId)),
    ...resolveGdsElevationTokens(axes?.elevation ?? GDS_DEFAULT_ELEVATION_AXIS, String(themeId)),
    ...resolveGdsReactionTokens(axes?.reaction ?? GDS_DEFAULT_REACTION_AXIS, String(themeId)),
    ...resolveGdsSurfaceTokens(axes?.surface ?? GDS_DEFAULT_SURFACE_AXIS, String(themeId)),
    // Motion last and conditional: it overrides the generated global scale, so a preset that
    // declares nothing must emit nothing rather than restating the default 25 times.
    ...resolveGdsMotionTokens(axes?.motion, String(themeId)),
    // Accents are the one axis that resolves per scheme: a theme may declare a distinct
    // dark base.
    ...resolveGdsAccentTokens(axes?.accent, scheme, themeId),
  };
}

/**
 * The `var()` reference for a radius role — never a resolved literal.
 *
 * Returning the reference keeps a component theme-reactive: a literal captured at render
 * time freezes the geometry of whichever theme was active, so a later switch looks
 * half-applied.
 */
export function gdsRadius(role: GdsRadiusRole | GdsRadiusStep): string {
  return `var(--gds-radius-${role})`;
}

// ── Design rule profile (issue 643) ──────────────────────────────────────

/** A theme's color-proportion rule. `'none'` is a truthful default: no proportion claim made. */
export type GdsColorProportionRule = '60-30-10' | 'none';

/** Named hue-relationship classification a theme's brand/accent ramps are built on. */
export type GdsColorHarmony = 'complementary' | 'analogous' | 'triadic' | 'split-complementary' | 'monochromatic' | 'custom';

/** Named modular type-scale ratios (musical-interval-derived): Minor Second through the Golden Ratio. */
export type GdsTypeScaleRatio = 1.125 | 1.2 | 1.25 | 1.333 | 1.5 | 1.618;

/** Which WCAG conformance level a theme's contrast pairs are declared to target. */
export type GdsContrastTarget = 'AA' | 'AAA';

/**
 * Which semantic token roles (the role-name strings `emitCssVariables`/`resolveGdsAccentTokens`
 * emit, e.g. `'bg.page'`, `'brand.accent'`) a theme classifies into each proportion class. A
 * role belongs to exactly one class — the three arrays are a partition, not overlapping tags.
 */
export interface GdsColorProportionClassification {
  dominant: string[];
  secondary: string[];
  accent: string[];
}

/** A theme's declared design-quality claims: color proportion, color harmony, type scale, contrast target. */
export interface GdsDesignRuleProfile {
  colorProportion: {
    rule: GdsColorProportionRule;
    classification: GdsColorProportionClassification;
  };
  colorHarmony: GdsColorHarmony;
  typeScale: {
    ratio: GdsTypeScaleRatio;
  };
  contrastTarget: GdsContrastTarget;
  /**
   * Roles a theme reserves for a named, closed set of consuming surfaces — e.g.
   * the Scout AI sub-brand lane's `ai.gradient`/`ai.panel`/`ai.accent`. Validated non-empty:
   * a reservation nothing may consume is a contradiction. Enforced mechanically by a
   * repository gate, not just declared here as a claim.
   */
  reservedAccents?: Array<{
    /** The emitted role name the reservation covers, e.g. `'ai.gradient'`. */
    role: string;
    /** Sanctioned consumer identifiers, e.g. `'AISearchCard'`. */
    surfaces: string[];
  }>;
}

/** The default design rule profile: no proportion claim, no harmony claim, Major Second type scale, WCAG AA. */
export const GDS_DEFAULT_DESIGN_RULE_PROFILE: GdsDesignRuleProfile = {
  colorProportion: { rule: 'none', classification: { dominant: [], secondary: [], accent: [] } },
  colorHarmony: 'custom',
  typeScale: { ratio: 1.25 },
  contrastTarget: 'AA',
};

const GDS_COLOR_PROPORTION_RULES: GdsColorProportionRule[] = ['60-30-10', 'none'];
const GDS_COLOR_HARMONIES: GdsColorHarmony[] = ['complementary', 'analogous', 'triadic', 'split-complementary', 'monochromatic', 'custom'];
const GDS_TYPE_SCALE_RATIOS: GdsTypeScaleRatio[] = [1.125, 1.2, 1.25, 1.333, 1.5, 1.618];
const GDS_CONTRAST_TARGETS: GdsContrastTarget[] = ['AA', 'AAA'];

/**
 * Validates a design rule profile at theme-construction time, not render time: an invalid
 * value fails the build with the offending field, instead of shipping as a silently wrong
 * claim. Throws on the first violation found, matching every sibling `validateGds*Axis`.
 */
export function validateGdsDesignRuleProfile(profile: GdsDesignRuleProfile, themeId = 'theme'): void {
  if (!GDS_COLOR_PROPORTION_RULES.includes(profile.colorProportion.rule)) {
    throw new GdsAxisError(`${themeId}: colorProportion.rule "${profile.colorProportion.rule}" is not one of ${GDS_COLOR_PROPORTION_RULES.join(', ')}.`);
  }
  if (!GDS_COLOR_HARMONIES.includes(profile.colorHarmony)) {
    throw new GdsAxisError(`${themeId}: colorHarmony "${profile.colorHarmony}" is not one of ${GDS_COLOR_HARMONIES.join(', ')}.`);
  }
  if (!GDS_TYPE_SCALE_RATIOS.includes(profile.typeScale.ratio)) {
    throw new GdsAxisError(`${themeId}: typeScale.ratio ${profile.typeScale.ratio} is not one of ${GDS_TYPE_SCALE_RATIOS.join(', ')}.`);
  }
  if (!GDS_CONTRAST_TARGETS.includes(profile.contrastTarget)) {
    throw new GdsAxisError(`${themeId}: contrastTarget "${profile.contrastTarget}" is not one of ${GDS_CONTRAST_TARGETS.join(', ')}.`);
  }

  // A rule of 'none' asserting a non-empty classification is a contradiction: it claims no
  // proportion rule while still stating role assignments. Either state the rule or leave the
  // classification empty — not both.
  const { rule, classification } = profile.colorProportion;
  const classifiedCount = classification.dominant.length + classification.secondary.length + classification.accent.length;
  if (rule === 'none' && classifiedCount > 0) {
    throw new GdsAxisError(`${themeId}: colorProportion.rule is "none" but classification lists ${classifiedCount} role(s) — either declare a rule or clear the classification.`);
  }

  // A role reserved twice, or reserved for no surface at all, is a contradiction (issue 697):
  // the whole point of a reservation is a singular, enforceable claim.
  if (profile.reservedAccents) {
    const seenRoles = new Set<string>();
    for (const reservation of profile.reservedAccents) {
      if (seenRoles.has(reservation.role)) {
        throw new GdsAxisError(`${themeId}: reservedAccents declares role "${reservation.role}" more than once.`);
      }
      seenRoles.add(reservation.role);
      if (reservation.surfaces.length === 0) {
        throw new GdsAxisError(`${themeId}: reservedAccents role "${reservation.role}" has no surfaces — a reservation nothing may consume is a contradiction.`);
      }
    }
  }

  // A role must not appear in more than one class — 60/30/10 is a partition, not an
  // overlapping tag set. Downstream percentage math assumes this invariant.
  const seen = new Map<string, keyof GdsColorProportionClassification>();
  for (const cls of ['dominant', 'secondary', 'accent'] as const) {
    for (const role of classification[cls]) {
      const existing = seen.get(role);
      if (existing && existing !== cls) {
        throw new GdsAxisError(`${themeId}: role "${role}" is classified as both "${existing}" and "${cls}" — a role may belong to exactly one proportion class.`);
      }
      seen.set(role, cls);
    }
  }
}
