import { forwardRef, type AriaRole, type CSSProperties, type ElementType, type ReactNode } from 'react';
import { Box } from '@mantine/core';
import type { BoxProps } from '@mantine/core';
import type { GdsSpaceRoleKey } from '@sovereignsquad/gds-theme';

/** Breakpoint keys used across the layout primitives, from `base` (no min-width) up through `xl`. */
export type GdsLayoutBreakpoint = 'base' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
/**
 * Spacing token for gap/padding/margin: a space role such as `stack-gap` or `card-padding-loose`,
 * which the theme resolves, or a step. `0`/`none` is zero; `3xs` and `2xs` are the density axis's
 * small steps; `xs`–`xl` map to Mantine spacing vars; `2xl` is 1.5× `xl`.
 */
export type GdsLayoutToken = 0 | 'none' | '3xs' | '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | GdsSpaceRoleKey;
/** Width/size token: the spacing tokens plus named content widths (`tile`, `aside`, `content`, `narrow`, `page`, `wide`) and `full` (100%). */
export type GdsLayoutSize = Exclude<GdsLayoutToken, 0 | GdsSpaceRoleKey> | 'tile' | 'card' | 'aside' | 'content' | 'narrow' | 'page' | 'wide' | 'full';
/**
 * Width from which an item of a wrapping row grows: `wrap` is the theme's `--gds-layout-wrap-basis`,
 * the width below which text beside other content takes its own row; or a size token.
 */
export type GdsLayoutBasis = 'wrap' | GdsLayoutSize;
/** Either a single value applied at all breakpoints, or a partial per-breakpoint map. */
export type GdsResponsiveValue<T> = T | Partial<Record<GdsLayoutBreakpoint, T>>;
/** Cross-axis (`align-items`) alignment keyword. */
export type GdsLayoutAlign = 'start' | 'center' | 'end' | 'stretch' | 'baseline';
/** Main-axis (`justify-content`) distribution keyword. */
export type GdsLayoutJustify = 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly';
/** CSS `overflow` keyword accepted by the layout primitives. */
export type GdsLayoutOverflow = 'visible' | 'hidden' | 'auto' | 'clip';
/** Flex-wrap keyword (`reverse` maps to `wrap-reverse`). */
export type GdsLayoutWrap = 'wrap' | 'nowrap' | 'reverse';

/** Normalized form of a `GdsResponsiveValue`: a base value plus a map of breakpoint-specific overrides. */
export interface GdsResponsiveResolution<T> {
  base?: T;
  breakpoints: Partial<Record<Exclude<GdsLayoutBreakpoint, 'base'>, T>>;
}

/** Shared props for every layout primitive: token-based, responsive spacing/alignment on a governed `Box`. */
export interface GdsLayoutPrimitiveBaseProps extends Omit<BoxProps, 'align' | 'children' | 'component' | 'display' | 'gap' | 'justify' | 'm' | 'maw' | 'miw' | 'p' | 'style'> {
  children?: ReactNode;
  /** Element id, e.g. an in-page anchor or a scroll-restoration target. */
  id?: string;
  /** ARIA role, e.g. `log`, `region` or `list`, when the element carries one. */
  role?: AriaRole;
  /** Element or component to render as, via Mantine's polymorphic `component`. Defaults to `div`. */
  component?: ElementType;
  style?: CSSProperties;
  /** Space between children, as a spacing token; may vary per breakpoint. */
  gap?: GdsResponsiveValue<GdsLayoutToken>;
  /** Inner padding, as a spacing token; may vary per breakpoint. */
  padding?: GdsResponsiveValue<GdsLayoutToken>;
  /** Outer margin, as a spacing token; may vary per breakpoint. */
  margin?: GdsResponsiveValue<GdsLayoutToken>;
  /** Cross-axis alignment; may vary per breakpoint. */
  align?: GdsResponsiveValue<GdsLayoutAlign>;
  /** Main-axis distribution; may vary per breakpoint. */
  justify?: GdsResponsiveValue<GdsLayoutJustify>;
  overflow?: GdsLayoutOverflow;
  /** Minimum-width behavior: `zero` (min-width:0, the flex/grid overflow fix), `content` (max-content), or `auto`. */
  minWidth?: 'auto' | 'zero' | 'content';
  /** Maximum width, as a size token; may vary per breakpoint. */
  maxWidth?: GdsResponsiveValue<GdsLayoutSize>;
  /** As an item of a flex row, takes the free space of its line. Set `basis` to say when it moves to its own line. */
  grow?: boolean;
  /** As an item of a wrapping flex row, the width that must be free for it to stay beside the others. */
  basis?: GdsLayoutBasis;
}

/** General-purpose layout box with a configurable `display` mode. */
export interface GdsBoxProps extends GdsLayoutPrimitiveBaseProps {
  display?: GdsResponsiveValue<'block' | 'flex' | 'grid' | 'inline-flex' | 'inline-grid' | 'contents'>;
}

/** Vertical flex stack. */
export interface GdsStackProps extends GdsLayoutPrimitiveBaseProps {
  /** Reverse the visual order of children (`column-reverse`). Defaults to `false`. */
  reverse?: boolean;
}

/** Horizontal flex row with configurable wrapping. */
export interface GdsInlineProps extends GdsLayoutPrimitiveBaseProps {
  /** Wrapping behavior; may vary per breakpoint. Defaults to `wrap`. */
  wrap?: GdsResponsiveValue<GdsLayoutWrap>;
}

/** Inline row preset that spreads its children apart (`justify` defaults to `between`). */
export interface GdsClusterProps extends GdsInlineProps {}

/** Equal-width auto-column CSS grid. */
export interface GdsGridProps extends GdsLayoutPrimitiveBaseProps {
  /** Fixed column count, or `auto-fit`/`auto-fill` for responsive track packing; may vary per breakpoint. */
  columns?: GdsResponsiveValue<number | 'auto-fit' | 'auto-fill'>;
  /** Minimum track width used with `auto-fit`/`auto-fill`. */
  minColumnWidth?: GdsLayoutSize;
}

/** Named column-grid track container that `GdsColumnGridItem` spans against. */
export interface GdsColumnGridProps extends GdsLayoutPrimitiveBaseProps {
  /**
   * Total number of tracks in the grid — the same number `GdsColumnGridItem`'s `span` counts
   * against. Defaults to the active theme's grid column count (`--gds-layout-grid-columns`, 12
   * unless the layout axis declares `structure.gridColumns`).
   */
  columns?: GdsResponsiveValue<number>;
}

/** A single item within a `GdsColumnGrid`. */
export interface GdsColumnGridItemProps extends GdsLayoutPrimitiveBaseProps {
  /** How many of the parent's tracks this item spans. Omit to let the browser's native CSS grid auto-placement apply (one track). */
  span?: GdsResponsiveValue<number>;
  /** Which track this item starts at (1-indexed), for explicit placement instead of auto-flow. */
  start?: GdsResponsiveValue<number>;
}

/** Two-column split that collapses to a single stacked column below a breakpoint. */
export interface GdsSplitProps extends GdsLayoutPrimitiveBaseProps {
  /** Relative width of the two columns. Defaults to `1:1`. */
  ratio?: '1:1' | '2:1' | '1:2' | '3:2' | '2:3';
  /** Breakpoint below which the split stacks vertically. Defaults to `md`. */
  collapseBelow?: Exclude<GdsLayoutBreakpoint, 'base'>;
}

/** Sidebar-plus-content layout that collapses to a single column below a breakpoint. */
export interface GdsSidebarProps extends GdsLayoutPrimitiveBaseProps {
  /** Which side the fixed-width sidebar sits on. Defaults to `start`. */
  side?: 'start' | 'end';
  /** Width of the sidebar track. Defaults to `content`. */
  sidebarWidth?: GdsLayoutSize;
  /** Breakpoint below which the layout stacks vertically. Defaults to `md`. */
  collapseBelow?: Exclude<GdsLayoutBreakpoint, 'base'>;
}

/** Full-bleed wrapper that pulls its content outward with negative inline margins. */
export interface GdsBleedProps extends GdsLayoutPrimitiveBaseProps {
  /** Amount to bleed outward, as a spacing token; may vary per breakpoint. Defaults to `page-gutter`. */
  bleed?: GdsResponsiveValue<GdsLayoutToken>;
}

/** Centered, max-width content container. */
export interface GdsContainerProps extends GdsLayoutPrimitiveBaseProps {
  /** Maximum content width, as a size token; may vary per breakpoint. Defaults to `page`. */
  size?: GdsResponsiveValue<GdsLayoutSize>;
  /** Horizontally center the container with `auto` inline margins. Defaults to `true`. */
  center?: boolean;
}

const breakpointPixels: Record<Exclude<GdsLayoutBreakpoint, 'base'>, number> = {
  xs: 480,
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
};

const GdsMantineBox = Box as unknown as ElementType;

const spacingTokenMap: Record<Exclude<GdsLayoutToken, 0 | GdsSpaceRoleKey>, string> = {
  none: '0',
  '3xs': 'var(--gds-space-3xs)',
  '2xs': 'var(--gds-space-2xs)',
  xs: 'var(--mantine-spacing-xs)',
  sm: 'var(--mantine-spacing-sm)',
  md: 'var(--mantine-spacing-md)',
  lg: 'var(--mantine-spacing-lg)',
  xl: 'var(--mantine-spacing-xl)',
  '2xl': 'calc(var(--mantine-spacing-xl) * 1.5)',
};

const sizeTokenMap: Record<GdsLayoutSize, string> = {
  none: '0',
  '3xs': 'var(--gds-space-3xs)',
  '2xs': 'var(--gds-space-2xs)',
  xs: 'var(--mantine-spacing-xs)',
  sm: 'var(--mantine-spacing-sm)',
  md: 'var(--mantine-spacing-md)',
  lg: 'var(--mantine-spacing-lg)',
  xl: 'var(--mantine-spacing-xl)',
  '2xl': 'calc(var(--mantine-spacing-xl) * 1.5)',
  tile: '9rem',
  card: 'var(--gds-layout-card-min-width)',
  aside: '18rem',
  content: '42rem',
  narrow: '56rem',
  page: '72rem',
  wide: '88rem',
  full: '100%',
};

const alignMap: Record<GdsLayoutAlign, CSSProperties['alignItems']> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  stretch: 'stretch',
  baseline: 'baseline',
};

const justifyMap: Record<GdsLayoutJustify, CSSProperties['justifyContent']> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  between: 'space-between',
  around: 'space-around',
  evenly: 'space-evenly',
};

const wrapMap: Record<GdsLayoutWrap, CSSProperties['flexWrap']> = {
  wrap: 'wrap',
  nowrap: 'nowrap',
  reverse: 'wrap-reverse',
};

function isResponsiveRecord<T>(value: GdsResponsiveValue<T> | undefined): value is Partial<Record<GdsLayoutBreakpoint, T>> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

/** Splits a `GdsResponsiveValue` into its base value and per-breakpoint overrides; a bare value becomes the base with no overrides. */
export function normalizeGdsResponsiveValue<T>(value: GdsResponsiveValue<T> | undefined): GdsResponsiveResolution<T> {
  if (value === undefined) {
    return { breakpoints: {} };
  }
  if (!isResponsiveRecord(value)) {
    return { base: value, breakpoints: {} };
  }
  const { base, xs, sm, md, lg, xl } = value;
  return { base, breakpoints: { xs, sm, md, lg, xl } };
}

function resolveSpacing(value: GdsLayoutToken | undefined) {
  if (value === undefined) return undefined;
  if (value === 0) return '0';
  return value in spacingTokenMap ? spacingTokenMap[value as keyof typeof spacingTokenMap] : `var(--gds-space-${value})`;
}

function resolveSize(value: GdsLayoutSize | undefined) {
  if (value === undefined) return undefined;
  return sizeTokenMap[value];
}

/** `flex` of a row item. */
function resolveFlexItem(grow: boolean | undefined, basis: GdsLayoutBasis | undefined) {
  const width = basis === undefined ? '0%' : basis === 'wrap' ? 'var(--gds-layout-wrap-basis)' : `min(${resolveSize(basis)}, 100%)`;
  return `${grow ? 1 : 0} 1 ${width}`;
}

function hashLayoutSignature(input: string) {
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = ((hash << 5) - hash + input.charCodeAt(index)) | 0;
  }
  return `gds-layout-${Math.abs(hash).toString(36)}`;
}

/** True when the value sets at least one breakpoint beyond `base`. */
function hasBreakpoints<T>(value: GdsResponsiveValue<T> | undefined) {
  return Object.values(normalizeGdsResponsiveValue(value).breakpoints).some((entry) => entry !== undefined);
}

/**
 * Class rules for a responsive value: the base value, then one media rule per breakpoint.
 * The base goes in the same rule set rather than the inline style, because an inline
 * declaration would outrank every media rule. A plain value renders no rules; callers keep it
 * inline. `fallback` is the base when the value sets breakpoints but no `base`.
 */
function responsiveCss<T>(
  className: string,
  property: string,
  value: GdsResponsiveValue<T> | undefined,
  resolver: (value: T) => string | number | undefined,
  fallback?: T,
) {
  if (!hasBreakpoints(value)) return '';
  const normalized = normalizeGdsResponsiveValue(value);
  const base = normalized.base ?? fallback;
  const resolvedBase = base === undefined ? undefined : resolver(base);
  const baseRule = resolvedBase === undefined ? '' : `.${className}{${property}:${resolvedBase};}`;
  const rules = Object.entries(normalized.breakpoints)
    .filter((entry): entry is [Exclude<GdsLayoutBreakpoint, 'base'>, T] => entry[1] !== undefined)
    .map(([breakpoint, nextValue]) => {
      const resolved = resolver(nextValue);
      return resolved === undefined ? '' : `@media (min-width: ${breakpointPixels[breakpoint]}px){.${className}{${property}:${resolved};}}`;
    })
    .filter(Boolean);
  return baseRule + rules.join('');
}

function baseValue<T>(value: GdsResponsiveValue<T> | undefined, fallback: T): T {
  const normalized = normalizeGdsResponsiveValue(value);
  return normalized.base ?? fallback;
}

function composeResponsiveClass(signature: unknown) {
  return hashLayoutSignature(JSON.stringify(signature));
}

function renderResponsiveStyle(css: string) {
  return css ? <style data-gds-layout>{css}</style> : null;
}

/** Resolves the base (non-responsive) inline style object for a layout primitive from its token props, merging any explicit `style` last. */
export function resolveGdsLayoutStyle({
  display = 'block',
  gap,
  padding,
  margin,
  align,
  justify,
  overflow,
  minWidth,
  maxWidth,
  grow,
  basis,
  style,
}: Pick<GdsBoxProps, 'display' | 'gap' | 'padding' | 'margin' | 'align' | 'justify' | 'overflow' | 'minWidth' | 'maxWidth' | 'grow' | 'basis' | 'style'>): CSSProperties {
  return {
    boxSizing: 'border-box',
    display: baseValue(display, 'block'),
    gap: resolveSpacing(baseValue(gap, 'none')),
    padding: resolveSpacing(baseValue(padding, 'none')),
    margin: resolveSpacing(baseValue(margin, 'none')),
    alignItems: alignMap[baseValue(align, 'stretch')],
    justifyContent: justifyMap[baseValue(justify, 'start')],
    overflow,
    minWidth: minWidth === 'zero' ? 0 : minWidth === 'content' ? 'max-content' : undefined,
    maxWidth: resolveSize(baseValue(maxWidth, 'full')),
    ...(grow || basis !== undefined ? { flex: resolveFlexItem(grow, basis) } : undefined),
    ...style,
  };
}

function sharedResponsiveCss(className: string, props: Pick<GdsBoxProps, 'display' | 'gap' | 'padding' | 'margin' | 'align' | 'justify' | 'maxWidth'>) {
  return [
    responsiveCss(className, 'display', props.display, (value) => String(value), 'block'),
    responsiveCss(className, 'gap', props.gap, resolveSpacing, 'none'),
    responsiveCss(className, 'padding', props.padding, resolveSpacing, 'none'),
    responsiveCss(className, 'margin', props.margin, resolveSpacing, 'none'),
    responsiveCss(className, 'align-items', props.align, (value) => alignMap[value], 'stretch' as GdsLayoutAlign),
    responsiveCss(className, 'justify-content', props.justify, (value) => justifyMap[value], 'start' as GdsLayoutJustify),
    responsiveCss(className, 'max-width', props.maxWidth, resolveSize, 'full'),
  ].join('');
}

/** Removes inline declarations whose value is responsive, so the class rules can apply; an explicit `style` entry stays. */
function withoutResponsiveInline(
  computed: CSSProperties,
  explicit: CSSProperties | undefined,
  entries: Array<[unknown, keyof CSSProperties]>,
): CSSProperties {
  const next = { ...computed };
  for (const [value, key] of entries) {
    if (hasBreakpoints(value as GdsResponsiveValue<unknown>) && !(explicit && key in explicit)) delete next[key];
  }
  return next;
}

function joinClassNames(...classNames: Array<string | undefined>) {
  return classNames.filter(Boolean).join(' ') || undefined;
}

/** Foundational governed layout box: token-based responsive spacing, alignment, and sizing over Mantine's `Box`. All other layout primitives compose it. */
export const GdsBox = forwardRef<HTMLElement, GdsBoxProps>(function GdsBox({
  children,
  className,
  component = 'div',
  display = 'block',
  gap,
  padding,
  margin,
  align,
  justify,
  overflow,
  minWidth = 'zero',
  maxWidth,
  grow,
  basis,
  style,
  ...props
}, ref) {
  const generatedClassName = composeResponsiveClass({ display, gap, padding, margin, align, justify, maxWidth });
  const css = sharedResponsiveCss(generatedClassName, { display, gap, padding, margin, align, justify, maxWidth });
  return (
    <>
      {renderResponsiveStyle(css)}
      <GdsMantineBox
        ref={ref}
        component={component}
        className={joinClassNames(generatedClassName, className)}
        style={withoutResponsiveInline(
          resolveGdsLayoutStyle({ display, gap, padding, margin, align, justify, overflow, minWidth, maxWidth, grow, basis, style }),
          style as CSSProperties | undefined,
          [[display, 'display'], [gap, 'gap'], [padding, 'padding'], [margin, 'margin'], [align, 'alignItems'], [justify, 'justifyContent'], [maxWidth, 'maxWidth']],
        )}
        {...props}
      >
        {children}
      </GdsMantineBox>
    </>
  );
});

/** Vertical flex stack (`gap` defaults to `stack-gap`, `align` to `stretch`); `reverse` flips to `column-reverse`. */
export const GdsStack = forwardRef<HTMLElement, GdsStackProps>(function GdsStack({
  reverse = false,
  gap = 'stack-gap',
  align = 'stretch',
  component = 'div',
  style,
  ...props
}, ref) {
  return (
    <GdsBox
      ref={ref}
      component={component}
      display="flex"
      gap={gap}
      align={align}
      style={{ flexDirection: reverse ? 'column-reverse' : 'column', ...style }}
      {...props}
    />
  );
});

/** Horizontal flex row (`gap` defaults to `inline-gap-tight`, `align` to `center`, `wrap` to `wrap`). */
export const GdsInline = forwardRef<HTMLElement, GdsInlineProps>(function GdsInline({
  gap = 'inline-gap-tight',
  align = 'center',
  justify = 'start',
  wrap = 'wrap',
  component = 'div',
  className,
  style,
  ...props
}, ref) {
  const generatedClassName = composeResponsiveClass({ wrap });
  const css = responsiveCss(generatedClassName, 'flex-wrap', wrap, (value) => wrapMap[value], 'wrap' as GdsLayoutWrap);
  return (
    <>
      {renderResponsiveStyle(css)}
      <GdsBox
        ref={ref}
        component={component}
        display="flex"
        gap={gap}
        align={align}
        justify={justify}
        className={joinClassNames(generatedClassName, className)}
        style={{ flexWrap: hasBreakpoints(wrap) ? undefined : wrapMap[baseValue(wrap, 'wrap')], minWidth: 0, ...style }}
        {...props}
      />
    </>
  );
});

/** `GdsInline` preset that pushes children to opposite ends (`justify` defaults to `between`), for toolbar/header rows. */
export const GdsCluster = forwardRef<HTMLElement, GdsClusterProps>(function GdsCluster({
  align = 'center',
  justify = 'between',
  gap = 'inline-gap-tight',
  ...props
}, ref) {
  return <GdsInline ref={ref} align={align} justify={justify} gap={gap} {...props} />;
});

function resolveGridColumns(columns: number | 'auto-fit' | 'auto-fill' | undefined, minColumnWidth: GdsLayoutSize) {
  if (typeof columns === 'number') {
    return `repeat(${columns}, minmax(0, 1fr))`;
  }
  if (columns === 'auto-fill' || columns === 'auto-fit') {
    return `repeat(${columns}, minmax(min(100%, ${resolveSize(minColumnWidth)}), 1fr))`;
  }
  return 'repeat(1, minmax(0, 1fr))';
}

/** Equal-width CSS grid (`columns` defaults to 1 at base, 2 from `md`); `auto-fit`/`auto-fill` pack tracks by `minColumnWidth`, and `minColumnWidth="card"` is the least card width of the theme (`--gds-layout-card-min-width`). */
export const GdsGrid = forwardRef<HTMLElement, GdsGridProps>(function GdsGrid({
  columns = { base: 1, md: 2 },
  minColumnWidth = 'content',
  gap = 'grid-gap',
  component = 'div',
  className,
  style,
  ...props
}, ref) {
  const generatedClassName = composeResponsiveClass({ columns, minColumnWidth });
  const css = responsiveCss(generatedClassName, 'grid-template-columns', columns, (value) => resolveGridColumns(value, minColumnWidth), 1);
  return (
    <>
      {renderResponsiveStyle(css)}
      <GdsBox
        ref={ref}
        component={component}
        data-gds-grid=""
        display="grid"
        gap={gap}
        className={joinClassNames(generatedClassName, className)}
        style={{ gridTemplateColumns: hasBreakpoints(columns) ? undefined : resolveGridColumns(baseValue(columns, 1), minColumnWidth), minWidth: 0, ...style }}
        {...props}
      />
    </>
  );
});

/**
 * Named column-grid primitive (12-column default, configurable), matching
 * the explicit column-grid systems most peer design systems ship (Carbon's
 * 2x Grid, Ant Design's 24-col `Grid`) — `GdsGrid` above covers equal-width
 * auto-column layouts, but has no concept of an item spanning a specific
 * number of shared tracks. See DESIGN_SYSTEM_COMPETITIVE_GAP_ANALYSIS.md P1
 * item 6.
 */
export const GdsColumnGrid = forwardRef<HTMLElement, GdsColumnGridProps>(function GdsColumnGrid({
  columns,
  gap = 'grid-gap',
  component = 'div',
  className,
  style,
  ...props
}, ref) {
  const generatedClassName = composeResponsiveClass({ columns: columns ?? 'theme', type: 'column-grid' });
  const css = columns === undefined
    ? ''
    : responsiveCss(generatedClassName, 'grid-template-columns', columns, (value) => `repeat(${value}, minmax(0, 1fr))`, 12);
  const baseTemplate = columns === undefined
    ? 'repeat(var(--gds-layout-grid-columns, 12), minmax(0, 1fr))'
    : `repeat(${baseValue(columns, 12)}, minmax(0, 1fr))`;
  return (
    <>
      {renderResponsiveStyle(css)}
      <GdsBox
        ref={ref}
        component={component}
        data-gds-grid=""
        display="grid"
        gap={gap}
        className={joinClassNames(generatedClassName, className)}
        style={{ gridTemplateColumns: columns !== undefined && hasBreakpoints(columns) ? undefined : baseTemplate, minWidth: 0, ...style }}
        {...props}
      />
    </>
  );
});

/** A child of `GdsColumnGrid` that spans `span` tracks and optionally starts at `start`; omitting both uses native grid auto-flow. */
export const GdsColumnGridItem = forwardRef<HTMLElement, GdsColumnGridItemProps>(function GdsColumnGridItem({
  span,
  start,
  component = 'div',
  className,
  style,
  ...props
}, ref) {
  const generatedClassName = composeResponsiveClass({ span, start, type: 'column-grid-item' });
  const css = [
    responsiveCss(generatedClassName, 'grid-column-start', start, (value) => value),
    responsiveCss(generatedClassName, 'grid-column-end', span, (value) => `span ${value}`),
  ].join('');
  const baseSpan = normalizeGdsResponsiveValue(span).base;
  const baseStart = normalizeGdsResponsiveValue(start).base;
  return (
    <>
      {renderResponsiveStyle(css)}
      <GdsBox
        ref={ref}
        component={component}
        className={joinClassNames(generatedClassName, className)}
        style={{
          gridColumnStart: hasBreakpoints(start) ? undefined : baseStart,
          gridColumnEnd: hasBreakpoints(span) || baseSpan === undefined ? undefined : `span ${baseSpan}`,
          minWidth: 0,
          ...style,
        }}
        {...props}
      />
    </>
  );
});

function splitTemplate(ratio: NonNullable<GdsSplitProps['ratio']>) {
  const [start, end] = ratio.split(':').map(Number);
  return `minmax(0, ${start}fr) minmax(0, ${end}fr)`;
}

/** Two-column split at a fixed `ratio` (default `1:1`) that collapses to a single stacked column below `collapseBelow` (default `md`). */
export const GdsSplit = forwardRef<HTMLElement, GdsSplitProps>(function GdsSplit({
  ratio = '1:1',
  collapseBelow = 'md',
  gap = 'grid-gap-loose',
  className,
  style,
  ...props
}, ref) {
  const generatedClassName = composeResponsiveClass({ ratio, collapseBelow, type: 'split' });
  const css = `.${generatedClassName}{grid-template-columns:minmax(0, 1fr);}@media (min-width: ${breakpointPixels[collapseBelow]}px){.${generatedClassName}{grid-template-columns:${splitTemplate(ratio)};}}`;
  return (
    <>
      {renderResponsiveStyle(css)}
      <GdsBox
        ref={ref}
        display="grid"
        gap={gap}
        className={joinClassNames(generatedClassName, className)}
        style={{ alignItems: 'start', ...style }}
        {...props}
      />
    </>
  );
});

/** Fixed-width sidebar beside a fluid content column (`side` default `start`, `sidebarWidth` default `content`), collapsing to one column below `collapseBelow` (default `md`). */
export const GdsSidebar = forwardRef<HTMLElement, GdsSidebarProps>(function GdsSidebar({
  side = 'start',
  sidebarWidth = 'content',
  collapseBelow = 'md',
  gap = 'grid-gap-loose',
  className,
  style,
  ...props
}, ref) {
  const generatedClassName = composeResponsiveClass({ side, sidebarWidth, collapseBelow, type: 'sidebar' });
  const sidebarTrack = `minmax(min(100%, ${resolveSize(sidebarWidth)}), ${resolveSize(sidebarWidth)})`;
  const template = side === 'start' ? `${sidebarTrack} minmax(0, 1fr)` : `minmax(0, 1fr) ${sidebarTrack}`;
  const css = `.${generatedClassName}{grid-template-columns:minmax(0, 1fr);}@media (min-width: ${breakpointPixels[collapseBelow]}px){.${generatedClassName}{grid-template-columns:${template};}}`;
  return (
    <>
      {renderResponsiveStyle(css)}
      <GdsBox
        ref={ref}
        display="grid"
        gap={gap}
        className={joinClassNames(generatedClassName, className)}
        style={{ alignItems: 'start', ...style }}
        {...props}
      />
    </>
  );
});

/** Breaks its content out of the parent's inline padding via negative inline margins (`bleed` default `md`). */
export const GdsBleed = forwardRef<HTMLElement, GdsBleedProps>(function GdsBleed({
  bleed = 'page-gutter',
  className,
  style,
  ...props
}, ref) {
  const generatedClassName = composeResponsiveClass({ bleed, type: 'bleed' });
  const css = responsiveCss(generatedClassName, 'margin-inline', bleed, (value) => {
    const resolved = resolveSpacing(value);
    return resolved ? `calc(${resolved} * -1)` : undefined;
  }, 'md');
  const baseBleed = resolveSpacing(baseValue(bleed, 'md'));
  return (
    <>
      {renderResponsiveStyle(css)}
      <GdsBox
        ref={ref}
        className={joinClassNames(generatedClassName, className)}
        data-gds-bleed=""
        // The box is wider than its parent, so it may not be held at the width of the parent.
        style={{ ...(props.maxWidth === undefined ? { maxWidth: 'none' } : undefined), marginInline: !hasBreakpoints(bleed) && baseBleed ? `calc(${baseBleed} * -1)` : undefined, ...style }}
        {...props}
      />
    </>
  );
});

/** Centered max-width content wrapper (`size` default `page`), centered unless `center` is `false`. Without `padding` it keeps one page gutter, or none inside a shell or container that has one already. */
export const GdsContainer = forwardRef<HTMLElement, GdsContainerProps>(function GdsContainer({
  size = 'page',
  center = true,
  padding,
  className,
  style,
  ...props
}, ref) {
  return (
    <GdsBox
      ref={ref}
      maxWidth={size}
      padding={padding}
      {...(padding === undefined ? { 'data-gds-container': '', py: { base: 'page-gutter', md: 'page-gutter-loose' } } : undefined)}
      className={className}
      style={{ width: '100%', marginInline: center ? 'auto' : undefined, ...style }}
      {...props}
    />
  );
});
