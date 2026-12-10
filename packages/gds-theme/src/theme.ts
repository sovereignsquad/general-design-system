import {
  DEFAULT_THEME, createTheme, defaultVariantColorsResolver, mergeMantineTheme,
  type MantineTheme, type MantineThemeOverride, type VariantColorsResolver,
} from '@mantine/core';
import { mergeGdsThemeOverrides } from './merge-theme-overrides';
import { getGdsMotionPreset } from './motion';

const GDS_MANTINE_SCALE_STEPS = ['xs', 'sm', 'md', 'lg', 'xl'] as const;

/** Mantine scale steps that read `--gds-<family>-<step>`. */
function gdsAxisScale(family: 'space' | 'radius' | 'font-size'): Record<(typeof GDS_MANTINE_SCALE_STEPS)[number], string> {
  return Object.fromEntries(GDS_MANTINE_SCALE_STEPS.map((step) => [step, `var(--gds-${family}-${step})`])) as Record<(typeof GDS_MANTINE_SCALE_STEPS)[number], string>;
}

type GdsControlStep = (typeof GDS_MANTINE_SCALE_STEPS)[number];

/**
 * The size step a control renders at: its `size` prop when that is a named step, the step
 * Mantine's stylesheet falls back to when `size` is unset, and `null` for `compact-*`, `input-*`
 * or a literal size, which keep Mantine's own values.
 */
function controlStep(size: unknown, fallback: GdsControlStep): GdsControlStep | null {
  if (size === undefined) return fallback;
  return (GDS_MANTINE_SCALE_STEPS as readonly unknown[]).includes(size) ? size as GdsControlStep : null;
}

/** The density axis's per-size control tokens, as `var()` references. */
const GDS_CONTROL_TOKENS = {
  xs: {
    height: 'var(--gds-control-height-xs)', paddingX: 'var(--gds-control-padding-x-xs)', fontSize: 'var(--gds-control-font-size-xs)',
    iconSize: 'var(--gds-control-icon-size-xs)', gap: 'var(--gds-control-gap-xs)', scale: 'var(--gds-control-scale-xs)',
  },
  sm: {
    height: 'var(--gds-control-height-sm)', paddingX: 'var(--gds-control-padding-x-sm)', fontSize: 'var(--gds-control-font-size-sm)',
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

const baseTheme: MantineTheme = mergeMantineTheme(DEFAULT_THEME, createTheme({
  primaryColor: 'violet',
  fontFamily: 'Inter, system-ui, Avenir, Helvetica, Arial, sans-serif',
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
  // Mantine's scales have no `none`, `pill` or `2xs`-`4xl` keys; those stay GDS-only.
  spacing: gdsAxisScale('space'),
  radius: gdsAxisScale('radius'),
  fontSizes: gdsAxisScale('font-size'),
  black: '#111827',
  white: '#ffffff',
  headings: {
    fontFamily: 'Inter, system-ui, Avenir, Helvetica, Arial, sans-serif',
    sizes: {
      h1: { fontSize: '2.5rem', fontWeight: '800' },
      h2: { fontSize: '1.75rem', fontWeight: '700' },
      h3: { fontSize: '1.25rem', fontWeight: '600' },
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
        fw: 600,
      },
      vars: (_theme: unknown, props: SizeProps) => {
        const step = controlStep(props.size, 'sm');
        // `compact-<step>` keeps Mantine's compact height and padding; its icons and gap follow <step>.
        const sectionStep = step ?? controlStep(typeof props.size === 'string' ? props.size.replace(/^compact-/, '') : props.size, 'sm');
        return {
          root: {
            ...(step ? {
              '--button-height': GDS_CONTROL_TOKENS[step].height,
              '--button-padding-x': GDS_CONTROL_TOKENS[step].paddingX,
              '--button-fz': GDS_CONTROL_TOKENS[step].fontSize,
            } : {}),
            ...(sectionStep ? {
              '--gds-control-icon-size': GDS_CONTROL_TOKENS[sectionStep].iconSize,
              '--gds-control-gap': GDS_CONTROL_TOKENS[sectionStep].gap,
            } : {}),
          },
        };
      },
    },
    ActionIcon: {
      vars: (_theme: unknown, props: SizeProps) => {
        const inputStep = typeof props.size === 'string' && props.size.startsWith('input-') ? controlStep(props.size.slice(6), 'md') : null;
        if (inputStep) return { root: { '--ai-size': GDS_CONTROL_TOKENS[inputStep].height } };
        return { root: scaledControlVars('ai', ['size'], controlStep(props.size, 'md')) ?? {} };
      },
    },
    CloseButton: {
      vars: (_theme: unknown, props: SizeProps) => ({
        root: scaledControlVars('cb', ['size'], controlStep(props.size, 'md')) ?? {},
      }),
    },
    Checkbox: {
      vars: (_theme: unknown, props: SizeProps) => ({
        root: scaledControlVars('checkbox', ['size'], controlStep(props.size, 'sm')) ?? {},
      }),
    },
    Radio: {
      vars: (_theme: unknown, props: SizeProps) => ({
        root: scaledControlVars('radio', ['size', 'icon-size'], controlStep(props.size, 'sm')) ?? {},
      }),
    },
    Switch: {
      vars: (_theme: unknown, props: SizeProps) => ({
        root: scaledControlVars('switch', ['height', 'width', 'thumb-size', 'track-label-padding', 'label-font-size'], controlStep(props.size, 'sm')) ?? {},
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
    Card: {
      // GDS-owned styling hook: theme classNames land `gds-card` on every Card root, so
      // the theme CSS keys on a GDS class instead of the vendor-internal
      // `.mantine-Card-root`. Survives preset theme merging.
      classNames: { root: 'gds-card' },
      defaultProps: {
        radius: 'var(--gds-radius-card)',
        shadow: 'sm',
        withBorder: true,
      },
      styles: {
        root: {
          // A preset's opaque declared surface (#865); otherwise the body colour.
          background: 'var(--gds-vibe-card, var(--mantine-color-body))',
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
    Alert: {
      classNames: { root: 'gds-alert' },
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
      vars: (_theme: unknown, props: SizeProps) => {
        const step = controlStep(props.size, 'sm');
        return {
          wrapper: step ? {
            '--input-height': GDS_CONTROL_TOKENS[step].height,
            '--input-fz': `max(1rem, ${GDS_CONTROL_TOKENS[step].fontSize})`,
          } : {},
        };
      },
    },
    TextInput: {
      defaultProps: {
        radius: 'var(--gds-radius-input)',
      },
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
      classNames: { content: 'gds-overlay-content', close: 'gds-overlay-close' },
      defaultProps: {
        radius: 'var(--gds-radius-modal)',
      },
      styles: {
        title: { fontWeight: 'var(--gds-weight-semibold)' },
      },
    },
    Drawer: {
      // GDS-owned hooks for the opaque overlay surface and close-button rules in styles.css.
      classNames: { content: 'gds-overlay-content', close: 'gds-overlay-close' },
      defaultProps: {
        radius: 'var(--gds-radius-drawer)',
      },
      styles: {
        title: { fontWeight: 'var(--gds-weight-semibold)' },
      },
    },
    // A scroll area whose content overflows must be reachable from the keyboard (WCAG 2.1.1):
    // the viewport is focusable, so arrow keys scroll it even when it holds nothing focusable.
    ScrollArea: {
      defaultProps: {
        viewportProps: { tabIndex: 0 },
      },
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
      classNames: { root: 'gds-navlink', description: 'gds-navlink-description' },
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

/** Editorial lane: `gdsTheme` with a serif heading family, larger heading sizes, and flat surfaces. */
export const gdsEditorialPublicTheme = extendGdsTheme({
  headings: {
    fontFamily: '"Instrument Serif", Georgia, "Times New Roman", serif',
    sizes: {
      h1: { fontSize: '2.75rem', fontWeight: '700' },
      h2: { fontSize: '2rem', fontWeight: '700' },
      h3: { fontSize: '1.375rem', fontWeight: '600' },
    },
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
}

function composeGdsTheme(overrides: MantineThemeOverride = {}) {
  return mergeMantineTheme(baseTheme, overrides);
}

/**
 * Composes a public brand theme by layering the flat-surface and/or editorial lanes and the given
 * overrides over the base GDS theme. The result descends from `gdsTheme` and can be passed to
 * `GdsProvider` `theme`. It sets no `--gds-*` role values and runs no contrast check; use
 * `createBrandTheme` for a brand role map (THEME_GOVERNANCE.md, "Choosing a brand factory").
 */
export function createPublicBrandTheme({
  editorialSerif = false,
  flatSurfaces = false,
  overrides = {},
}: PublicBrandThemeOptions = {}) {
  const layeredOverrides: MantineThemeOverride[] = [];

  if (flatSurfaces) {
    layeredOverrides.push(gdsFlatSurfaceTheme);
  }

  if (editorialSerif) {
    layeredOverrides.push(gdsEditorialPublicTheme);
  }

  layeredOverrides.push(overrides);

  const mergedOverrides = layeredOverrides.reduce<MantineThemeOverride>(
    (theme, layer) => mergeGdsThemeOverrides(theme, layer),
    {},
  );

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
