import {
  DEFAULT_THEME, createTheme, defaultVariantColorsResolver, mergeMantineTheme,
  type MantineTheme, type MantineThemeOverride, type VariantColorsResolver,
} from '@mantine/core';
import { readableFilledLabel, withReadableFilledHover } from './filled-hover';
import { readableIconVars, readableRedButtonVars } from './readable-ink';
import { createGdsFontStack, getThemeFontCssVariables } from './font-lanes';
import { mergeGdsThemeOverrides } from './merge-theme-overrides';
import { getGdsMotionPreset } from './motion';
import { contrastRatio, ensureContrast, parseCssColor } from './color-math';
import { getGdsVibeThemeCssVariables } from './vibe-themes';

const GDS_MANTINE_SCALE_STEPS = ['xs', 'sm', 'md', 'lg', 'xl'] as const;

/** Mantine scale steps that read `--gds-<family>-<step>`. */
function gdsAxisScale(family: 'radius' | 'font-size' | 'line-height'): Record<(typeof GDS_MANTINE_SCALE_STEPS)[number], string> {
  return Object.fromEntries(GDS_MANTINE_SCALE_STEPS.map((step) => [step, `var(--gds-${family}-${step})`])) as Record<(typeof GDS_MANTINE_SCALE_STEPS)[number], string>;
}

type GdsControlStep = (typeof GDS_MANTINE_SCALE_STEPS)[number];

/**
 * Mantine `spacing` keys: every density step and every space role, so `gap="stack-gap-tight"` or
 * `p="2xs"` resolves to the theme's own token. Keep in step with `GDS_SPACE_STEPS` and
 * `GDS_SPACE_ROLE_KEYS`; theme.test.ts checks both.
 */
const GDS_MANTINE_SPACING = {
  none: 'var(--gds-space-none)', '3xs': 'var(--gds-space-3xs)', '2xs': 'var(--gds-space-2xs)', xs: 'var(--gds-space-xs)', sm: 'var(--gds-space-sm)', md: 'var(--gds-space-md)', lg: 'var(--gds-space-lg)', xl: 'var(--gds-space-xl)', '2xl': 'var(--gds-space-2xl)', '3xl': 'var(--gds-space-3xl)',
  'card-padding-2xtight': 'var(--gds-space-card-padding-2xtight)', 'card-padding-xtight': 'var(--gds-space-card-padding-xtight)', 'card-padding-tight': 'var(--gds-space-card-padding-tight)', 'card-padding': 'var(--gds-space-card-padding)', 'card-padding-loose': 'var(--gds-space-card-padding-loose)', 'card-padding-xloose': 'var(--gds-space-card-padding-xloose)', 'card-padding-2xloose': 'var(--gds-space-card-padding-2xloose)',
  'panel-padding-2xtight': 'var(--gds-space-panel-padding-2xtight)', 'panel-padding-xtight': 'var(--gds-space-panel-padding-xtight)', 'panel-padding-tight': 'var(--gds-space-panel-padding-tight)', 'panel-padding': 'var(--gds-space-panel-padding)', 'panel-padding-loose': 'var(--gds-space-panel-padding-loose)', 'panel-padding-xloose': 'var(--gds-space-panel-padding-xloose)', 'panel-padding-2xloose': 'var(--gds-space-panel-padding-2xloose)',
  'pill-padding-2xtight': 'var(--gds-space-pill-padding-2xtight)', 'pill-padding-xtight': 'var(--gds-space-pill-padding-xtight)', 'pill-padding-tight': 'var(--gds-space-pill-padding-tight)', 'pill-padding': 'var(--gds-space-pill-padding)', 'pill-padding-loose': 'var(--gds-space-pill-padding-loose)', 'pill-padding-xloose': 'var(--gds-space-pill-padding-xloose)', 'pill-padding-2xloose': 'var(--gds-space-pill-padding-2xloose)',
  'section-gap-2xtight': 'var(--gds-space-section-gap-2xtight)', 'section-gap-xtight': 'var(--gds-space-section-gap-xtight)', 'section-gap-tight': 'var(--gds-space-section-gap-tight)', 'section-gap': 'var(--gds-space-section-gap)', 'section-gap-loose': 'var(--gds-space-section-gap-loose)', 'section-gap-xloose': 'var(--gds-space-section-gap-xloose)', 'section-gap-2xloose': 'var(--gds-space-section-gap-2xloose)',
  'stack-gap-2xtight': 'var(--gds-space-stack-gap-2xtight)', 'stack-gap-xtight': 'var(--gds-space-stack-gap-xtight)', 'stack-gap-tight': 'var(--gds-space-stack-gap-tight)', 'stack-gap': 'var(--gds-space-stack-gap)', 'stack-gap-loose': 'var(--gds-space-stack-gap-loose)', 'stack-gap-xloose': 'var(--gds-space-stack-gap-xloose)', 'stack-gap-2xloose': 'var(--gds-space-stack-gap-2xloose)',
  'inline-gap-2xtight': 'var(--gds-space-inline-gap-2xtight)', 'inline-gap-xtight': 'var(--gds-space-inline-gap-xtight)', 'inline-gap-tight': 'var(--gds-space-inline-gap-tight)', 'inline-gap': 'var(--gds-space-inline-gap)', 'inline-gap-loose': 'var(--gds-space-inline-gap-loose)', 'inline-gap-xloose': 'var(--gds-space-inline-gap-xloose)', 'inline-gap-2xloose': 'var(--gds-space-inline-gap-2xloose)',
  'grid-gap-2xtight': 'var(--gds-space-grid-gap-2xtight)', 'grid-gap-xtight': 'var(--gds-space-grid-gap-xtight)', 'grid-gap-tight': 'var(--gds-space-grid-gap-tight)', 'grid-gap': 'var(--gds-space-grid-gap)', 'grid-gap-loose': 'var(--gds-space-grid-gap-loose)', 'grid-gap-xloose': 'var(--gds-space-grid-gap-xloose)', 'grid-gap-2xloose': 'var(--gds-space-grid-gap-2xloose)',
  'form-row-gap-2xtight': 'var(--gds-space-form-row-gap-2xtight)', 'form-row-gap-xtight': 'var(--gds-space-form-row-gap-xtight)', 'form-row-gap-tight': 'var(--gds-space-form-row-gap-tight)', 'form-row-gap': 'var(--gds-space-form-row-gap)', 'form-row-gap-loose': 'var(--gds-space-form-row-gap-loose)', 'form-row-gap-xloose': 'var(--gds-space-form-row-gap-xloose)', 'form-row-gap-2xloose': 'var(--gds-space-form-row-gap-2xloose)',
  'list-item-padding-2xtight': 'var(--gds-space-list-item-padding-2xtight)', 'list-item-padding-xtight': 'var(--gds-space-list-item-padding-xtight)', 'list-item-padding-tight': 'var(--gds-space-list-item-padding-tight)', 'list-item-padding': 'var(--gds-space-list-item-padding)', 'list-item-padding-loose': 'var(--gds-space-list-item-padding-loose)', 'list-item-padding-xloose': 'var(--gds-space-list-item-padding-xloose)', 'list-item-padding-2xloose': 'var(--gds-space-list-item-padding-2xloose)',
  'page-gutter-2xtight': 'var(--gds-space-page-gutter-2xtight)', 'page-gutter-xtight': 'var(--gds-space-page-gutter-xtight)', 'page-gutter-tight': 'var(--gds-space-page-gutter-tight)', 'page-gutter': 'var(--gds-space-page-gutter)', 'page-gutter-loose': 'var(--gds-space-page-gutter-loose)', 'page-gutter-xloose': 'var(--gds-space-page-gutter-xloose)', 'page-gutter-2xloose': 'var(--gds-space-page-gutter-2xloose)',
  'text-gap-2xtight': 'var(--gds-space-text-gap-2xtight)', 'text-gap-xtight': 'var(--gds-space-text-gap-xtight)', 'text-gap-tight': 'var(--gds-space-text-gap-tight)', 'text-gap': 'var(--gds-space-text-gap)', 'text-gap-loose': 'var(--gds-space-text-gap-loose)', 'text-gap-xloose': 'var(--gds-space-text-gap-xloose)', 'text-gap-2xloose': 'var(--gds-space-text-gap-2xloose)',
  // Mantine style props (p, px, m*) look keys up with their first hyphen removed.
  'cardpadding-2xtight': 'var(--gds-space-card-padding-2xtight)', 'cardpadding-xtight': 'var(--gds-space-card-padding-xtight)', 'cardpadding-tight': 'var(--gds-space-card-padding-tight)', 'cardpadding': 'var(--gds-space-card-padding)', 'cardpadding-loose': 'var(--gds-space-card-padding-loose)', 'cardpadding-xloose': 'var(--gds-space-card-padding-xloose)', 'cardpadding-2xloose': 'var(--gds-space-card-padding-2xloose)',
  'panelpadding-2xtight': 'var(--gds-space-panel-padding-2xtight)', 'panelpadding-xtight': 'var(--gds-space-panel-padding-xtight)', 'panelpadding-tight': 'var(--gds-space-panel-padding-tight)', 'panelpadding': 'var(--gds-space-panel-padding)', 'panelpadding-loose': 'var(--gds-space-panel-padding-loose)', 'panelpadding-xloose': 'var(--gds-space-panel-padding-xloose)', 'panelpadding-2xloose': 'var(--gds-space-panel-padding-2xloose)',
  'pillpadding-2xtight': 'var(--gds-space-pill-padding-2xtight)', 'pillpadding-xtight': 'var(--gds-space-pill-padding-xtight)', 'pillpadding-tight': 'var(--gds-space-pill-padding-tight)', 'pillpadding': 'var(--gds-space-pill-padding)', 'pillpadding-loose': 'var(--gds-space-pill-padding-loose)', 'pillpadding-xloose': 'var(--gds-space-pill-padding-xloose)', 'pillpadding-2xloose': 'var(--gds-space-pill-padding-2xloose)',
  'sectiongap-2xtight': 'var(--gds-space-section-gap-2xtight)', 'sectiongap-xtight': 'var(--gds-space-section-gap-xtight)', 'sectiongap-tight': 'var(--gds-space-section-gap-tight)', 'sectiongap': 'var(--gds-space-section-gap)', 'sectiongap-loose': 'var(--gds-space-section-gap-loose)', 'sectiongap-xloose': 'var(--gds-space-section-gap-xloose)', 'sectiongap-2xloose': 'var(--gds-space-section-gap-2xloose)',
  'stackgap-2xtight': 'var(--gds-space-stack-gap-2xtight)', 'stackgap-xtight': 'var(--gds-space-stack-gap-xtight)', 'stackgap-tight': 'var(--gds-space-stack-gap-tight)', 'stackgap': 'var(--gds-space-stack-gap)', 'stackgap-loose': 'var(--gds-space-stack-gap-loose)', 'stackgap-xloose': 'var(--gds-space-stack-gap-xloose)', 'stackgap-2xloose': 'var(--gds-space-stack-gap-2xloose)',
  'inlinegap-2xtight': 'var(--gds-space-inline-gap-2xtight)', 'inlinegap-xtight': 'var(--gds-space-inline-gap-xtight)', 'inlinegap-tight': 'var(--gds-space-inline-gap-tight)', 'inlinegap': 'var(--gds-space-inline-gap)', 'inlinegap-loose': 'var(--gds-space-inline-gap-loose)', 'inlinegap-xloose': 'var(--gds-space-inline-gap-xloose)', 'inlinegap-2xloose': 'var(--gds-space-inline-gap-2xloose)',
  'gridgap-2xtight': 'var(--gds-space-grid-gap-2xtight)', 'gridgap-xtight': 'var(--gds-space-grid-gap-xtight)', 'gridgap-tight': 'var(--gds-space-grid-gap-tight)', 'gridgap': 'var(--gds-space-grid-gap)', 'gridgap-loose': 'var(--gds-space-grid-gap-loose)', 'gridgap-xloose': 'var(--gds-space-grid-gap-xloose)', 'gridgap-2xloose': 'var(--gds-space-grid-gap-2xloose)',
  'formrow-gap-2xtight': 'var(--gds-space-form-row-gap-2xtight)', 'formrow-gap-xtight': 'var(--gds-space-form-row-gap-xtight)', 'formrow-gap-tight': 'var(--gds-space-form-row-gap-tight)', 'formrow-gap': 'var(--gds-space-form-row-gap)', 'formrow-gap-loose': 'var(--gds-space-form-row-gap-loose)', 'formrow-gap-xloose': 'var(--gds-space-form-row-gap-xloose)', 'formrow-gap-2xloose': 'var(--gds-space-form-row-gap-2xloose)',
  'listitem-padding-2xtight': 'var(--gds-space-list-item-padding-2xtight)', 'listitem-padding-xtight': 'var(--gds-space-list-item-padding-xtight)', 'listitem-padding-tight': 'var(--gds-space-list-item-padding-tight)', 'listitem-padding': 'var(--gds-space-list-item-padding)', 'listitem-padding-loose': 'var(--gds-space-list-item-padding-loose)', 'listitem-padding-xloose': 'var(--gds-space-list-item-padding-xloose)', 'listitem-padding-2xloose': 'var(--gds-space-list-item-padding-2xloose)',
  'pagegutter-2xtight': 'var(--gds-space-page-gutter-2xtight)', 'pagegutter-xtight': 'var(--gds-space-page-gutter-xtight)', 'pagegutter-tight': 'var(--gds-space-page-gutter-tight)', 'pagegutter': 'var(--gds-space-page-gutter)', 'pagegutter-loose': 'var(--gds-space-page-gutter-loose)', 'pagegutter-xloose': 'var(--gds-space-page-gutter-xloose)', 'pagegutter-2xloose': 'var(--gds-space-page-gutter-2xloose)',
  'textgap-2xtight': 'var(--gds-space-text-gap-2xtight)', 'textgap-xtight': 'var(--gds-space-text-gap-xtight)', 'textgap-tight': 'var(--gds-space-text-gap-tight)', 'textgap': 'var(--gds-space-text-gap)', 'textgap-loose': 'var(--gds-space-text-gap-loose)', 'textgap-xloose': 'var(--gds-space-text-gap-xloose)', 'textgap-2xloose': 'var(--gds-space-text-gap-2xloose)',
} as const;

/**
 * The size step a control renders at: its `size` prop when that is a named step, the step
 * Mantine's stylesheet falls back to when `size` is unset, and `null` for `compact-*`, `input-*`
 * or a literal size, which keep Mantine's own values.
 */
function controlStep(size: unknown, fallback: GdsControlStep): GdsControlStep | null {
  if (size === undefined) return fallback;
  return (GDS_MANTINE_SCALE_STEPS as readonly unknown[]).includes(size) ? size as GdsControlStep : null;
}

/**
 * `value`, or the touch-target floor where that is larger. styles.css sets `--gds-touch-target-min`
 * on a touch screen only, so with a mouse the value stands.
 */
function touchTarget(value: string): string {
  return `max(${value}, var(--gds-touch-target-min, 0px))`;
}

/** The density axis's per-size control tokens, as `var()` references. */
const GDS_CONTROL_TOKENS = {
  xs: {
    height: touchTarget('var(--gds-control-height-xs)'), paddingX: 'var(--gds-control-padding-x-xs)', fontSize: 'var(--gds-control-font-size-xs)',
    iconSize: 'var(--gds-control-icon-size-xs)', gap: 'var(--gds-control-gap-xs)', scale: 'var(--gds-control-scale-xs)',
  },
  sm: {
    height: touchTarget('var(--gds-control-height-sm)'), paddingX: 'var(--gds-control-padding-x-sm)', fontSize: 'var(--gds-control-font-size-sm)',
    iconSize: 'var(--gds-control-icon-size-sm)', gap: 'var(--gds-control-gap-sm)', scale: 'var(--gds-control-scale-sm)',
  },
  md: {
    height: 'var(--gds-control-height-md)', paddingX: 'var(--gds-control-padding-x-md)', fontSize: 'var(--gds-control-font-size-md)',
    iconSize: 'var(--gds-control-icon-size-md)', gap: 'var(--gds-control-gap-md)', scale: 'var(--gds-control-scale-md)',
  },
  lg: {
    height: 'var(--gds-control-height-lg)', paddingX: 'var(--gds-control-padding-x-lg)', fontSize: 'var(--gds-control-font-size-lg)',
    iconSize: 'var(--gds-control-icon-size-lg)', gap: 'var(--gds-control-gap-lg)', scale: 'var(--gds-control-scale-lg)',
  },
  xl: {
    height: 'var(--gds-control-height-xl)', paddingX: 'var(--gds-control-padding-x-xl)', fontSize: 'var(--gds-control-font-size-xl)',
    iconSize: 'var(--gds-control-icon-size-xl)', gap: 'var(--gds-control-gap-xl)', scale: 'var(--gds-control-scale-xl)',
  },
} as const satisfies Record<GdsControlStep, Record<string, string>>;

/** `--<prefix>-<key>` scaled from Mantine's own per-size value by the step's control scale. */
function scaledControlVars(prefix: string, keys: string[], step: GdsControlStep | null): Record<string, string> | undefined {
  if (!step) return undefined;
  return Object.fromEntries(keys.map((key) => [
    `--${prefix}-${key}`,
    `calc(var(--${prefix}-${key}-${step}) * ${GDS_CONTROL_TOKENS[step].scale})`,
  ]));
}

type SizeProps = { size?: unknown };
type TargetExceptionProps = { 'data-gds-target-exception'?: string };

/**
 * The size of an icon button, at least the touch-target floor. The dense steps `xs` and `sm`
 * (GDS_CONTROL_HEIGHT_EXCEPTIONS) and a control marked `data-gds-target-exception` keep theirs.
 */
function iconTargetVars(prefix: string, step: GdsControlStep | null, props: TargetExceptionProps): Record<string, string> | undefined {
  const size = scaledControlVars(prefix, ['size'], step);
  if (!size || step === 'xs' || step === 'sm' || props['data-gds-target-exception']) return size;
  return { [`--${prefix}-size`]: touchTarget(size[`--${prefix}-size`]) };
}
type FilledProps = { variant?: unknown; color?: unknown; autoContrast?: boolean };

/**
 * Fill and label of a filled icon button. The primary goes by its own variable name, which tells
 * it from a `color` set on the control. White gives way to black where it cannot be read.
 */
function filledIconVars(theme: MantineTheme, props: FilledProps): Record<string, string> {
  if (props.variant !== undefined && props.variant !== 'filled') return {};
  const color = typeof props.color === 'string' ? props.color : theme.primaryColor;
  const fill: Record<string, string> = props.color ? {} : { '--ai-bg': 'var(--mantine-primary-color-filled)' };
  if (props.autoContrast !== undefined || theme.autoContrast) return fill;
  if (theme.variantColorResolver({ color, theme, variant: 'filled' }).color !== 'var(--mantine-color-white)') return fill;
  const label = readableFilledLabel(theme, color);
  return label ? { ...fill, '--ai-color': label } : fill;
}

const baseTheme: MantineTheme = mergeMantineTheme(DEFAULT_THEME, createTheme({
  primaryColor: 'violet',
  // The active theme's font lanes, through the typography axis (#1073).
  fontFamily: 'var(--gds-font-family-body, Inter, system-ui, sans-serif)',
  fontFamilyMonospace: 'var(--gds-font-family-mono, "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace)',
  fontSmoothing: true,
  defaultRadius: 'md',
  /**
   * Mantine's `light` variant pairs pastel text with a low-alpha tint of the same hue. A
   * translucent background makes contrast uncomputable, so this governs the pair at the
   * theme level rather than per call site.
   *
   * The tint is composed with `color-mix` against a real surface, producing an opaque colour
   * whose contrast can be measured. The foreground is the governed body text rather than a
   * shade of the hue, since a fixed shade fails on some hues (below 4.5:1 on orange/green).
   * variant-colors.test.ts requires the neutral pairing to clear 4.5:1 for every preset, both
   * schemes and all 14 Mantine colours.
   *
   * Visible change: light-variant badge text is neutral instead of hue-tinted. The tint
   * itself still carries the colour.
   */
  variantColorResolver: ((input) => {
    const base = defaultVariantColorsResolver(input);
    if (input.variant === 'filled') return withReadableFilledHover(base, input.theme, input.color ?? input.theme.primaryColor, input.autoContrast);
    if (input.variant !== 'light' || !input.color) return base;
    const tint = (shade: number, weight: string) =>
      `color-mix(in srgb, var(--mantine-color-${input.color}-${shade}) ${weight}, var(--gds-bg-card))`;
    return {
      ...base,
      background: `light-dark(${tint(6, '10%')}, ${tint(8, '15%')})`,
      hover: `light-dark(${tint(6, '16%')}, ${tint(8, '22%')})`,
      color: 'var(--gds-text-body)',
      border: base.border,
    };
  }) satisfies VariantColorsResolver,
  // Mantine's radius, spacing and font-size steps resolve through the axis variables, so
  // `radius="md"`, `p="md"`, `fz="md"` and every `var(--mantine-*-md)` follow the active
  // theme's shape, density and typography axes. The values are bare `var()` references:
  // Mantine's rem() splits strings on commas, so a fallback inside var() would be mangled.
  // The defaults are declared in styles.css and re-declared by every preset's resolver.
  //
  // Spacing also carries `none`, `3xs`, `2xs`, `2xl`, `3xl` and every space role; radius and
  // font-size keep Mantine's five steps.
  spacing: GDS_MANTINE_SPACING,
  radius: gdsAxisScale('radius'),
  fontSizes: gdsAxisScale('font-size'),
  lineHeights: {
    xs: 'var(--gds-line-height-xs)',
    sm: 'var(--gds-line-height-sm)',
    md: 'var(--gds-line-height-md)',
    lg: 'var(--gds-line-height-lg)',
    xl: 'var(--gds-line-height-xl)',
  },
  black: '#111827',
  white: '#ffffff',
  headings: {
    fontFamily: 'var(--gds-font-family-display, Inter, system-ui, sans-serif)',
    fontWeight: 'var(--gds-type-heading-weight, 700)',
    // A theme's heading treatment weight replaces the per-level weights; `initial` keeps them.
    // Size, line height and weight come from the typography axis's heading scale; enlarged text
    // stops growing at `--gds-heading-max-size`, where a long word would no longer fit the line.
    sizes: {
      h1: { fontSize: 'min(var(--gds-heading-h1-size), var(--gds-heading-max-size))', lineHeight: 'var(--gds-heading-h1-line-height)', fontWeight: 'var(--gds-type-heading-weight, var(--gds-heading-h1-weight))' },
      h2: { fontSize: 'min(var(--gds-heading-h2-size), var(--gds-heading-max-size))', lineHeight: 'var(--gds-heading-h2-line-height)', fontWeight: 'var(--gds-type-heading-weight, var(--gds-heading-h2-weight))' },
      h3: { fontSize: 'min(var(--gds-heading-h3-size), var(--gds-heading-max-size))', lineHeight: 'var(--gds-heading-h3-line-height)', fontWeight: 'var(--gds-type-heading-weight, var(--gds-heading-h3-weight))' },
      h4: { fontSize: 'min(var(--gds-heading-h4-size), var(--gds-heading-max-size))', lineHeight: 'var(--gds-heading-h4-line-height)', fontWeight: 'var(--gds-type-heading-weight, var(--gds-heading-h4-weight))' },
      h5: { fontSize: 'min(var(--gds-heading-h5-size), var(--gds-heading-max-size))', lineHeight: 'var(--gds-heading-h5-line-height)', fontWeight: 'var(--gds-type-heading-weight, var(--gds-heading-h5-weight))' },
      h6: { fontSize: 'min(var(--gds-heading-h6-size), var(--gds-heading-max-size))', lineHeight: 'var(--gds-heading-h6-line-height)', fontWeight: 'var(--gds-type-heading-weight, var(--gds-heading-h6-weight))' },
    },
  },
  // Overlay elevation scale. GDS's "no decorative shadow layering" policy applies to
  // cards/surfaces, not overlays — FOUNDATION.md: "Overlays may use elevation."
  // `xs`/`sm` stay unset (falling through to Mantine's defaults; `sm` is left alone since
  // Card's own `shadow: 'sm'` default depends on it). `md`/`lg` give overlay-tier
  // components (Popover, Menu, HoverCard, Select/Combobox/MultiSelect/Autocomplete
  // dropdowns) an explicit, documented elevation.
  shadows: {
    md: '0 8px 24px rgba(15, 23, 42, 0.08)',
    lg: '0 16px 40px rgba(15, 23, 42, 0.12)',
  },
  components: {
    Popover: {
      defaultProps: {
        shadow: 'md',
      },
    },
    // Per-size control geometry is read from the density axis (`--gds-control-*-<step>`), set
    // through `vars`, the same channel Mantine's own resolvers use, so it reaches every size of
    // every control without a specificity contest. Mantine 7 and 9 share these variable names.
    Button: {
      classNames: { section: 'gds-button-section' },
      defaultProps: {
        radius: 'var(--gds-radius-button)',
        size: 'sm',
        // The theme's button text treatment sets the weight.
        fw: 'var(--gds-type-button-weight, 600)',
      },
      vars: (theme: MantineTheme, props: SizeProps & FilledProps) => {
        const step = controlStep(props.size, 'sm');
        // `compact-<step>` keeps Mantine's compact height and padding; its icons and gap follow <step>.
        const sectionStep = step ?? controlStep(typeof props.size === 'string' ? props.size.replace(/^compact-/, '') : props.size, 'sm');
        return {
          root: {
            // A red fill is the mark of a destructive button, so a red primary goes by its own name.
            ...(props.variant === 'filled' && !props.color && theme.primaryColor === 'red' ? { '--button-bg': 'var(--mantine-primary-color-filled)' } : {}),
            ...readableRedButtonVars(theme, props),
            ...(step ? {
              '--button-height': GDS_CONTROL_TOKENS[step].height,
              '--button-padding-x': GDS_CONTROL_TOKENS[step].paddingX,
              '--button-fz': GDS_CONTROL_TOKENS[step].fontSize,
            } : sectionStep ? { '--button-height': touchTarget(`var(--button-height-compact-${sectionStep})`) } : {}),
            ...(sectionStep ? {
              '--gds-control-icon-size': GDS_CONTROL_TOKENS[sectionStep].iconSize,
              '--gds-control-gap': GDS_CONTROL_TOKENS[sectionStep].gap,
            } : {}),
          },
        };
      },
    },
    ActionIcon: {
      defaultProps: {
        radius: 'var(--gds-radius-button)',
      },
      vars: (theme: MantineTheme, props: SizeProps & FilledProps & TargetExceptionProps) => {
        const inputStep = typeof props.size === 'string' && props.size.startsWith('input-') ? controlStep(props.size.slice(6), 'md') : null;
        const size = inputStep ? { '--ai-size': GDS_CONTROL_TOKENS[inputStep].height } : iconTargetVars('ai', controlStep(props.size, 'md'), props);
        return { root: { ...size, ...filledIconVars(theme, props), ...readableIconVars(theme, props) } };
      },
    },
    // The close control is a tap target: the md control height (44px).
    Notification: {
      classNames: { closeButton: 'gds-notification-close' },
      styles: {
        root: { backgroundColor: 'var(--gds-bg-surface)' },
        title: { color: 'var(--gds-text-body)' },
        description: { color: 'var(--gds-text-secondary)' },
        closeButton: {
          color: 'var(--gds-text-secondary)',
          width: 'var(--gds-control-height-md)',
          height: 'var(--gds-control-height-md)',
          flexShrink: 0,
        },
      },
    },
    CloseButton: {
      defaultProps: {
        radius: 'var(--gds-radius-button)',
      },
      vars: (_theme: unknown, props: SizeProps & TargetExceptionProps) => ({
        root: iconTargetVars('cb', controlStep(props.size, 'md'), props) ?? {},
      }),
    },
    Checkbox: {
      classNames: { inner: 'gds-choice-box', labelWrapper: 'gds-choice-label' },
      vars: (_theme: unknown, props: SizeProps) => ({
        root: scaledControlVars('checkbox', ['size'], controlStep(props.size, 'sm')) ?? {},
      }),
    },
    Radio: {
      classNames: { inner: 'gds-choice-box', labelWrapper: 'gds-choice-label' },
      vars: (_theme: unknown, props: SizeProps) => ({
        root: scaledControlVars('radio', ['size', 'icon-size'], controlStep(props.size, 'sm')) ?? {},
      }),
    },
    Switch: {
      classNames: { labelWrapper: 'gds-choice-label', track: 'gds-switch-track gds-choice-box' },
      vars: (_theme: unknown, props: SizeProps) => ({
        root: scaledControlVars('switch', ['height', 'width', 'thumb-size', 'track-label-padding', 'label-font-size'], controlStep(props.size, 'sm')) ?? {},
      }),
    },
    Avatar: {
      defaultProps: {
        radius: 'var(--gds-radius-avatar)',
      },
      // Mantine's grey initials are about 3:1 on their own tint.
      vars: (_theme: unknown, props: { color?: unknown; variant?: unknown }) => ({
        root: props.color || (props.variant && props.variant !== 'light') ? {} : { '--avatar-color': 'var(--gds-text-primary)' },
      }),
    },
    Pill: {
      vars: (_theme: unknown, props: SizeProps) => ({
        root: scaledControlVars('pill', ['height', 'fz'], controlStep(props.size, 'sm')) ?? {},
      }),
    },
    SegmentedControl: {
      vars: (_theme: unknown, props: SizeProps) => {
        const step = controlStep(props.size, 'sm');
        return { root: step ? { '--sc-font-size': GDS_CONTROL_TOKENS[step].fontSize } : {} };
      },
    },
    // GDS-owned styling hooks for the card section and the button group, read by styles.css.
    CardSection: {
      classNames: { root: 'gds-card-section' },
    },
    ButtonGroup: {
      classNames: { group: 'gds-button-group' },
    },
    Card: {
      // GDS-owned styling hook: theme classNames land `gds-card` on every Card root, so
      // the theme CSS keys on a GDS class instead of the vendor-internal
      // `.mantine-Card-root`. Survives preset theme merging.
      classNames: { root: 'gds-card' },
      defaultProps: {
        radius: 'var(--gds-radius-card)',
        // The density axis's card padding role; Mantine's default is the `md` step.
        padding: 'card-padding',
        shadow: 'sm',
        withBorder: true,
      },
      styles: {
        root: {
          // A preset's opaque declared surface (#865); otherwise the body colour.
          background: 'var(--gds-vibe-card, var(--gds-panel-paint, var(--mantine-color-body)))',
        }
      }
    },
    Paper: {
      classNames: { root: 'gds-paper' },
      defaultProps: {
        radius: 'var(--gds-radius-panel)',
        withBorder: true,
      },
    },
    Fieldset: {
      defaultProps: {
        radius: 'var(--gds-radius-panel)',
      },
    },
    Alert: {
      classNames: { root: 'gds-alert' },
    },
    Accordion: {
      classNames: { control: 'gds-accordion-control', content: 'gds-accordion-content' },
    },
    Code: {
      classNames: { root: 'gds-code' },
    },
    // Field height and label size follow the density axis. The label never renders below
    // 16px: iOS Safari/Chrome force-zoom the page when a focused input's font is smaller, and a
    // theme may declare smaller control font sizes. A bare `input { font-size: 16px }` rule
    // would lose to Mantine's generated class selector; `vars` does not. Applies to every
    // Input-based control, since they all resolve `--input-height` and `--input-fz` here.
    Input: {
      vars: (_theme: unknown, props: SizeProps & { radius?: unknown }) => {
        const step = controlStep(props.size, 'sm');
        return {
          wrapper: {
            // A `radius` in `defaultProps` of `Input` does not reach the fields built on `InputBase`.
            ...(props.radius === undefined ? { '--input-radius': 'var(--gds-radius-input)' } : {}),
            ...(step ? {
              '--input-height': GDS_CONTROL_TOKENS[step].height,
              '--input-fz': `max(1rem, ${GDS_CONTROL_TOKENS[step].fontSize})`,
            } : {}),
          },
        };
      },
    },
    // The button that shows the password.
    PasswordInput: {
      vars: (_theme: unknown, props: SizeProps) => {
        const step = controlStep(props.size, 'sm');
        return { root: step ? { '--psi-button-size': touchTarget(`var(--psi-button-size-${step})`) } : {} };
      },
    },
    // Divider stroke width and style follow the surface axis unless the call sets size or variant.
    Divider: {
      vars: (_theme: unknown, props: { size?: unknown; variant?: string }) => ({
        root: {
          ...(props.size === undefined ? { '--divider-size': 'var(--gds-stroke-width-divider, 1px)' } : {}),
          ...(props.variant === undefined || props.variant === 'solid' ? { '--divider-border-style': 'var(--gds-stroke-style-divider, solid)' } : {}),
        },
      }),
    },
    Chip: {
      defaultProps: {
        radius: 'var(--gds-radius-chip)',
      },
      vars: (_theme: unknown, props: SizeProps) => {
        const step = controlStep(props.size, 'sm');
        if (!step) return { root: {} };
        return {
          root: {
            ...scaledControlVars('chip', ['size', 'icon-size', 'padding', 'checked-padding', 'spacing'], step),
            '--chip-fz': GDS_CONTROL_TOKENS[step].fontSize,
          },
        };
      },
    },
    // Dialog titles are headings: they render as <h2>, so they carry heading weight rather than
    // the body weight Mantine gives them.
    Modal: {
      // GDS-owned hooks for the opaque overlay surface and close-button rules in styles.css.
      classNames: { content: 'gds-overlay-content', header: 'gds-overlay-header', close: 'gds-overlay-close' },
      defaultProps: {
        radius: 'var(--gds-radius-modal)',
      },
      styles: {
        title: { fontWeight: 'var(--gds-weight-semibold)' },
      },
    },
    Drawer: {
      // GDS-owned hooks for the opaque overlay surface and close-button rules in styles.css.
      classNames: { content: 'gds-overlay-content', header: 'gds-overlay-header', close: 'gds-overlay-close' },
      defaultProps: {
        radius: 'var(--gds-radius-drawer)',
      },
      styles: {
        title: { fontWeight: 'var(--gds-weight-semibold)' },
      },
    },
    // The title row is a `<header>` in Mantine, which counts as a second page banner because the
    // dialog role takes its section out of the sectioning elements.
    ModalHeader: { defaultProps: { component: 'div' } },
    DrawerHeader: { defaultProps: { component: 'div' } },
    // A scroll area whose content overflows must be reachable from the keyboard (WCAG 2.1.1):
    // the viewport is focusable, so arrow keys scroll it even when it holds nothing focusable.
    ScrollArea: {
      defaultProps: {
        viewportProps: { tabIndex: 0 },
      },
    },
    Breadcrumbs: {
      classNames: { breadcrumb: 'gds-breadcrumb' },
    },
    Table: {
      defaultProps: {
        highlightOnHover: true,
        verticalSpacing: 'md',
      },
    },
    Badge: {
      defaultProps: {
        radius: 'var(--gds-radius-badge)',
      },
      vars: (_theme: unknown, props: SizeProps) => ({
        root: scaledControlVars('badge', ['height', 'padding-x', 'fz'], controlStep(props.size, 'md')) ?? {},
      }),
      // Opt-in type tokens; the fallbacks equal Mantine's own Badge values (700, uppercase), so nothing changes
      // until a theme sets them.
      styles: {
        root: {
          fontWeight: 'var(--gds-badge-font-weight, var(--gds-weight-bold))',
          textTransform: 'var(--gds-badge-text-transform, uppercase)',
        },
      },
    },
    // NavLink exposes no size step that reaches the 44px touch-target floor; its default row
    // resolves to 41px. `--gds-control-height-md` is the governed control height, and
    // `resolveGdsDensityTokens` already clamps it to GDS_MIN_TARGET_PX under every density
    // mode, so consuming it here keeps the floor true rather than restating the number.
    // The menu toggle is a tap target: at least the md control height (44px), lines centred.
    Burger: {
      styles: {
        root: {
          minWidth: 'var(--gds-control-height-md)',
          minHeight: 'var(--gds-control-height-md)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        },
      },
    },
    NavLink: {
      classNames: { root: 'gds-navlink', section: 'gds-navlink-section', body: 'gds-navlink-body', label: 'gds-navlink-label', description: 'gds-navlink-description' },
      styles: {
        root: {
          minHeight: 'var(--gds-control-height-md)',
        },
      },
    },
  },
}));

/** The baseline GDS Mantine theme: neutral defaults, governed shadows, and GDS component styling. */
export const gdsTheme = baseTheme;

/** Dark-public lane: `gdsTheme` with explicit light/dark surfaces for shell, cards, paper, and tables. */
export const gdsDarkPublicTheme = extendGdsTheme({
  primaryColor: 'violet',
  components: {
    AppShell: {
      styles: {
        main: {
          background: 'light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-8))',
        },
      },
    },
    Card: {
      styles: {
        root: {
          background: 'light-dark(var(--mantine-color-white), var(--mantine-color-dark-7))',
          borderColor: 'light-dark(var(--mantine-color-gray-3), var(--mantine-color-dark-4))',
        },
      },
    },
    Paper: {
      styles: {
        root: {
          background: 'light-dark(var(--mantine-color-white), var(--mantine-color-dark-7))',
          borderColor: 'light-dark(var(--mantine-color-gray-3), var(--mantine-color-dark-4))',
        },
      },
    },
    Table: {
      styles: {
        table: {
          color: 'light-dark(var(--mantine-color-dark-7), var(--mantine-color-gray-0))',
        },
      },
    },
  },
});

/** Flat-surface lane: `gdsTheme` with all shadows removed and bordered Card/Paper. */
export const gdsFlatSurfaceTheme = extendGdsTheme({
  shadows: {
    xs: 'none',
    sm: 'none',
    md: 'none',
    lg: 'none',
    xl: 'none',
  },
  components: {
    Card: {
      defaultProps: {
        shadow: undefined,
        withBorder: true,
      },
    },
    Paper: {
      defaultProps: {
        withBorder: true,
      },
    },
  },
});

/** Editorial lane: `gdsTheme` with a serif heading family and flat surfaces. Heading sizes come from the editorial preset's typography axis. */
export const gdsEditorialPublicTheme = extendGdsTheme({
  headings: {
    fontFamily: createGdsFontStack('Instrument Serif', 'serif'),
  },
  shadows: {
    xs: 'none',
    sm: 'none',
    md: 'none',
    lg: 'none',
    xl: 'none',
  },
  components: {
    Card: {
      defaultProps: {
        shadow: undefined,
        withBorder: true,
      },
    },
    Paper: {
      defaultProps: {
        withBorder: true,
      },
    },
  },
});

/** Options for `createPublicBrandTheme`: which lanes to layer over the base theme, plus extra overrides. */
export interface PublicBrandThemeOptions {
  /** Layer the editorial serif lane. */
  editorialSerif?: boolean;
  /** Layer the flat-surface (no-shadow) lane. */
  flatSurfaces?: boolean;
  /**
   * Additional Mantine overrides, deep-merged last so they win over the layered lanes. Keys they
   * do not set keep the `gdsTheme` values, including component defaults.
   */
  overrides?: MantineThemeOverride;
  /**
   * The page colour the product paints, when it is not a GDS role value. The text roles are
   * derived to reach 4.5:1 on it, so dimmed and body text stay readable there, and it becomes
   * `--gds-bg-page` and `--gds-bg-canvas`. A string is the light scheme's page colour. The light
   * value must be a light colour and the dark value a dark one, as `#hex` or `rgb()`.
   */
  canvas?: string | { light?: string; dark?: string };
}

const TEXT_ROLES = ['--gds-text-body', '--gds-text-primary', '--gds-text-meta', '--gds-text-secondary'] as const;

function deriveCanvasCssVariables(canvas: NonNullable<PublicBrandThemeOptions['canvas']>): Record<string, string> {
  const input = typeof canvas === 'string' ? { light: canvas } : canvas;
  const variables: Record<string, string> = {};

  for (const scheme of ['light', 'dark'] as const) {
    const defaults = getGdsVibeThemeCssVariables('default', scheme);
    const supplied = input[scheme];
    const page = supplied ?? defaults['--gds-bg-page'];
    const suffix = scheme === 'dark' ? '-dark' : '';
    const towardWhite = scheme === 'dark';

    if (supplied !== undefined) {
      const onBlack = contrastRatio('#000000', supplied, '#ffffff');
      const onWhite = contrastRatio('#ffffff', supplied, '#ffffff');
      if (onBlack === null || onWhite === null || parseCssColor(supplied)!.a < 1 || (onWhite > onBlack) !== towardWhite) {
        throw new Error(`createPublicBrandTheme: canvas.${scheme} must be an opaque ${scheme} #hex or rgb() colour, received "${supplied}".`);
      }
    }

    variables[`--gds-bg-page${suffix}`] = page;
    variables[`--gds-bg-canvas${suffix}`] = page;
    for (const role of TEXT_ROLES) {
      const value = ensureContrast(defaults[role], page, 4.5, towardWhite, page);
      if ((contrastRatio(value, page, page) ?? 0) < 4.5) {
        throw new Error(`createPublicBrandTheme: no text colour reaches 4.5:1 on canvas.${scheme} "${page}".`);
      }
      variables[`${role}${suffix}`] = value;
    }
  }

  return variables;
}

function composeGdsTheme(overrides: MantineThemeOverride = {}) {
  return mergeMantineTheme(baseTheme, overrides);
}

/** Font families given by name lead a stack that ends in the GDS fallback. */
function withGdsFontFallback(overrides: MantineThemeOverride): MantineThemeOverride {
  const { fontFamily, fontFamilyMonospace, headings } = overrides;
  const headingKind = headings?.fontFamily && /(?<!sans-)\bserif\b/.test(headings.fontFamily) ? 'serif' : 'sans';
  return {
    ...overrides,
    ...(fontFamily ? { fontFamily: createGdsFontStack(fontFamily, /(?<!sans-)\bserif\b/.test(fontFamily) ? 'serif' : 'sans') } : {}),
    ...(fontFamilyMonospace ? { fontFamilyMonospace: createGdsFontStack(fontFamilyMonospace, 'mono') } : {}),
    ...(headings?.fontFamily ? { headings: { ...headings, fontFamily: createGdsFontStack(headings.fontFamily, headingKind) } } : {}),
  };
}

/**
 * Composes a public brand theme by layering the flat-surface and/or editorial lanes and the given
 * overrides over the base GDS theme. The result descends from `gdsTheme` and can be passed to
 * `GdsProvider` `theme`. Without `canvas` it sets no `--gds-*` role values; it checks no other contrast.
 * A `fontFamily` in `overrides` is a Google font by name (`'Lora'`): it leads the stack and the GDS
 * fallback follows (`createGdsFontStack`, which also says how to add the files). Use
 * `createBrandTheme` for a brand role map (THEME_GOVERNANCE.md, "Choosing a brand factory").
 */
export function createPublicBrandTheme({
  editorialSerif = false,
  flatSurfaces = false,
  overrides = {},
  canvas,
}: PublicBrandThemeOptions = {}) {
  const layeredOverrides: MantineThemeOverride[] = [];

  if (flatSurfaces) {
    layeredOverrides.push(gdsFlatSurfaceTheme);
  }

  if (editorialSerif) {
    layeredOverrides.push(gdsEditorialPublicTheme);
  }

  const brandOverrides = withGdsFontFallback(overrides);
  layeredOverrides.push(brandOverrides);

  const mergedOverrides = layeredOverrides.reduce<MantineThemeOverride>(
    (theme, layer) => mergeGdsThemeOverrides(theme, layer),
    {},
  );

  const variables = {
    ...getThemeFontCssVariables(brandOverrides),
    ...(canvas === undefined ? {} : deriveCanvasCssVariables(canvas)),
  };
  if (Object.keys(variables).length > 0) {
    const other = (mergedOverrides.other ?? {}) as { gdsCssVariables?: Record<string, string> };
    mergedOverrides.other = { ...other, gdsCssVariables: { ...other.gdsCssVariables, ...variables } };
  }

  return composeGdsTheme(mergedOverrides);
}

/**
 * Merges `overrides` onto `gdsTheme` with Mantine's `mergeMantineTheme`.
 *
 * @deprecated Consumer use is deprecated (THEME_GOVERNANCE.md, "Approved preset modes"). Use an
 * approved lane instead: `gdsTheme`, `gdsDarkPublicTheme`, `gdsFlatSurfaceTheme`,
 * `gdsEditorialPublicTheme` or `createPublicBrandTheme({ overrides })`, or
 * `createBrandTheme(...).mantineTheme` when the brand also needs a `--gds-*` role map
 * (THEME_GOVERNANCE.md, "Choosing a brand factory"). It stays exported for composition inside
 * the GDS packages only. Deprecated in 2.6.4. Not scheduled for removal.
 */
export function extendGdsTheme(overrides: MantineThemeOverride = {}) {
  return composeGdsTheme(overrides);
}

/** Extends the GDS theme with governed hover/press Button and Card motion (feedback and list presets), then merges `overrides` on top. */
export function withGdsMotion(overrides: MantineThemeOverride = {}) {
  const feedbackMotion = getGdsMotionPreset('feedback');
  const listMotion = getGdsMotionPreset('list');
  return extendGdsTheme(
    mergeGdsThemeOverrides(
      {
        components: {
          Button: {
            styles: {
              root: {
                transition: `transform ${feedbackMotion.durationMs}ms ${feedbackMotion.easingValue}, filter var(--gds-motion-duration-fast) var(--gds-motion-ease-standard)`,
                '&:hover': {
                  transform: 'translateY(-1px)',
                  filter: 'brightness(1.05)',
                },
                '&:active': {
                  transform: 'translateY(0)',
                  filter: 'brightness(0.95)',
                },
              },
            },
          },
          Card: {
            styles: {
              root: {
                transition: `transform ${listMotion.durationMs}ms ${listMotion.easingValue}, box-shadow ${listMotion.durationMs}ms ${listMotion.easingValue}`,
              },
            },
          },
        },
      },
      overrides,
    ),
  );
}

/**
 * Wraps a theme so its `light` variant is governed, whatever the theme is.
 *
 * Putting the resolver on `gdsTheme` alone is not enough: `GdsProvider` uses its `theme` prop in
 * place of `gdsTheme` rather than merging it, and some presets returned by `resolveGdsThemePreset`
 * do not descend from `gdsTheme`, so the governed lane would be dropped on any route using one.
 * Applied inside the provider so no theme can opt out of it by accident.
 *
 * A consumer's own resolver is still honoured for every other variant; only `light` is
 * forced, since that is the lane with no measurable contrast.
 */
export function withGdsGovernedVariants(theme: MantineThemeOverride): MantineThemeOverride {
  const inherited = theme.variantColorResolver;
  return {
    ...theme,
    variantColorResolver: (input) => (
      input.variant === 'light'
        ? gdsTheme.variantColorResolver(input)
        : (inherited ?? defaultVariantColorsResolver)(input)
    ),
  };
}
