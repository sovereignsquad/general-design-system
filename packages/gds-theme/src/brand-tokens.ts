import { resolveGdsAccentDarkVariables } from './accent-axis';
import { displayContrastRatio, roundContrastRatio, wcagLuminance, wcagRatio } from './wcag';
import type { MantineColorsTuple, MantineTheme, MantineThemeOverride } from '@mantine/core';
import { mergeGdsThemeOverrides } from './merge-theme-overrides';
import { createPublicBrandTheme } from './theme';
import { parseCssColor, readableForeground, toRgbString } from './color-math';
import { resolveGdsAxisTokens, resolveGdsLayoutStructure, validateGdsDesignRuleProfile, GDS_DEFAULT_DESIGN_RULE_PROFILE, type GdsDesignRuleProfile, type GdsThemeAxes } from './axes';
import { GDS_GEOMETRY_ARCHETYPES, mergeGdsThemeAxes, type GdsGeometryArchetypeId, type GdsGeometryDeviations } from './presets/archetypes';
import { ACCENT_ROLES, resolveGdsColorProportionProfile } from './color-proportion-classification';
import { resolveGdsColorHarmonyProfile } from './color-harmony-classification';
import { resolveGdsTypeScaleProfile } from './type-scale-profile';
import { gdsDevWarnOnce } from './dev-warnings';
import type { GdsThemePresetId } from './theme-presets';
// Defined in semantic-token-source.ts, the only place semantic-role values exist.
// Re-exported below so the public API is unchanged.
import {
  deriveClassUsaSemanticTokens,
  deriveGoldAthleteSemanticTokens,
  emitClassUsaCssVariables,
  emitCssVariables,
  emitGoldAthleteCssVariables,
  GDS_HARBOR_AXES,
  GDS_OCHRE_AXES,
  classUsaDefaultColorRamps,
  goldAthleteDefaultColorRamps,
  type BrandColorRamp,
  type BrandSemanticRole,
  type ClassUsaColorRampName,
  type ClassUsaColorRamps,
  type GoldAthleteColorRampName,
  type GoldAthleteColorRamps,
  type SemanticPair,
} from './semantic-token-source';

export type {
  BrandColorRamp,
  BrandSemanticRole,
  ClassUsaColorRampName,
  ClassUsaColorRamps,
  GoldAthleteColorRampName,
  GoldAthleteColorRamps,
};
import {
  validateGdsTokenGraph,
  type GdsTokenGraph,
  type GdsTokenNode,
  type GdsTokenValidationFinding,
} from './token-operations';

/**
 * Governed brand-theme entry point.
 *
 * The generic form takes five brand colours and two font families; the named forms
 * (`'harbor'`, `'ochre'`) take optional ramp and font overrides. Each returns a Mantine
 * theme, a brand-named semantic CSS-variable map, and a validated token graph. Components read
 * the emitted `--gds-*` variables instead of hardcoding hex, keeping brand application inside GDS
 * token governance.
 *
 * Contrast validation is partial. It covers the pairs in `assertContrast`, most of them in the
 * light scheme only, plus one filled-button label check in each named form. It does not check
 * the accent roles used as text or the focus ring against the page, and the generic form does not
 * check its filled primary against the button label. Scope per form: THEME_GOVERNANCE.md,
 * "`createBrandTheme` contrast scope"; measuring the unchecked pairs: docs/CONTRAST_CHECKER.md,
 * "Checking a brand theme".
 */

/**
 * The five role colours of the generic `createBrandTheme(options)` form, each a 3- or 6-digit hex.
 * Field names are one brand's palette names; read each field by its role. Exact role mapping:
 * `deriveBrandSemanticTokens`.
 */
export interface BrandColorRamps {
  /**
   * Primary brand colour and inverse surface (for example navy). Sets `bg.inverse`, and in the
   * light scheme `brand.primary`, `text.body`, `text.primary` and `state.info`.
   */
  navy: string;
  /**
   * Scarce accent, also used for price and star (for example terracotta). Not a CTA fill. Sets
   * `brand.accent` in both schemes, and in the light scheme `accent`, `price`, `star`,
   * `badge.attention` and `focus.ring`. None of these is contrast-checked against the page.
   */
  terracotta: string;
  /** Success and support colour (for example sage). Sets `state.success`, and in the light scheme `support` and `badge.validation`. */
  sage: string;
  /**
   * Page background (for example cream). Sets `text.onInverse`, in the light scheme `bg.page`
   * and `bg.canvas`, and in the dark scheme `brand.primary`, `text.body` and `text.primary`.
   */
  cream: string;
  /** Secondary text (for example slate). Sets `text.secondary` and `text.meta` in the light scheme. */
  slate: string;
}

/** Display and body font families for a brand theme. */
export interface BrandFonts {
  /** Display font applied to headings (e.g. 'Bogart'). */
  display: string;
  /** Body font applied to body copy (e.g. 'Garet'). */
  body: string;
}

/**
 * Geometry a brand declares: an archetype to start from and deviations over it. Without an
 * archetype the deviations apply over the brand's own axes (Harbor and Ochre lanes) or the
 * defaults (a custom brand). The axes become the theme's `--gds-*` axis tokens. When either
 * field is set, the layout structure is carried as `mantineTheme.other.gdsLayoutStructure`, which
 * `useGdsLayoutStructure` reads in preference to the ambient preset's.
 */
export interface GdsBrandGeometryOptions {
  /** Starting geometry from `GDS_GEOMETRY_ARCHETYPES`. */
  archetype?: GdsGeometryArchetypeId;
  /** Per-axis deviations, merged one level deep as `mergeGdsThemeAxes` does. */
  axes?: GdsGeometryDeviations;
}

/** `other.gdsLayoutStructure` when the brand declares geometry; a preset built on a lane declares none and keeps the preset's structure. */
function brandLayoutStructure(axes: GdsThemeAxes, options: GdsBrandGeometryOptions, id: string) {
  return options.archetype || options.axes ? { gdsLayoutStructure: resolveGdsLayoutStructure(axes.layout, id) } : {};
}

/** The brand's axes: the archetype or the lane's own axes, with the declared deviations. */
function resolveBrandAxes(laneAxes: GdsThemeAxes, options: GdsBrandGeometryOptions): GdsThemeAxes {
  const base = options.archetype ? GDS_GEOMETRY_ARCHETYPES[options.archetype] : laneAxes;
  return options.axes ? mergeGdsThemeAxes(base, options.axes) : base;
}

/** Options for `createBrandTheme('harbor', ...)`; every field is optional and falls back to the built-in Harbor defaults. */
export interface CreateClassUsaBrandThemeOptions extends GdsBrandGeometryOptions {
  /** Override any subset of the Harbor color ramps. */
  colorRamps?: Partial<ClassUsaColorRamps>;
  /** Override the display and/or body font. */
  fonts?: Partial<BrandFonts>;
  /** Flatten surfaces (no shadows); defaults to `true` for this brand. */
  flatSurfaces?: boolean;
  /** Discouraged escape hatch merged last; governed roles still win over collisions. */
  overrides?: MantineThemeOverride;
  /**
   * Design-rule profile. Defaults to the computed profile for
   * `'harbor'` (color-proportion classification, color harmony, and type-scale ratio
   * all resolved from the theme's actual, ramp-resolved colors) when omitted.
   */
  designRuleProfile?: GdsDesignRuleProfile;
}

/** Options for `createBrandTheme('ochre', ...)`; every field is optional and falls back to the built-in Ochre defaults. */
export interface CreateGoldAthleteBrandThemeOptions extends GdsBrandGeometryOptions {
  /** Override any subset of the Ochre color ramps. */
  colorRamps?: Partial<GoldAthleteColorRamps>;
  /** Override the display and/or body font. */
  fonts?: Partial<BrandFonts>;
  /** Flatten surfaces (no shadows); defaults to `true` for this brand. */
  flatSurfaces?: boolean;
  /** Discouraged escape hatch merged last; governed roles still win over collisions. */
  overrides?: MantineThemeOverride;
  /**
   * Design-rule profile. Defaults to the computed profile for
   * `'ochre'` (color-proportion classification, color harmony, and type-scale ratio
   * all resolved from the theme's actual, ramp-resolved colors) when omitted.
   */
  designRuleProfile?: GdsDesignRuleProfile;
}

/** Options for the legacy `createBrandTheme(options)` entry point (five role colours plus two fonts). */
export interface CreateBrandThemeOptions extends GdsBrandGeometryOptions {
  /** Five brand role colours (required); see `BrandColorRamps` for the role of each field. */
  brandColors: BrandColorRamps;
  /** Display and body fonts (required). */
  fonts: BrandFonts;
  /** Flatten surfaces (no shadows). Preserved from `createPublicBrandTheme`. */
  flatSurfaces?: boolean;
  /** Discouraged escape hatch; governed roles always win over collisions. */
  overrides?: MantineThemeOverride;
  /**
   * Design-rule profile. A custom brand has no preset identity to
   * resolve a computed profile from, so this defaults to `GDS_DEFAULT_DESIGN_RULE_PROFILE`
   * (no proportion rule declared) rather than fabricating one.
   */
  designRuleProfile?: GdsDesignRuleProfile;
}

/** Result of `createBrandTheme(...)`: the Mantine theme plus its governed token outputs. */
export interface BrandThemeResult {
  /**
   * Mantine theme built with `createPublicBrandTheme`, for `GdsProvider` `theme`. It descends from
   * `gdsTheme`, so it keeps the component class hooks and every default the brand does not
   * override, and it carries `cssVariables` as `other.gdsCssVariables`.
   *
   * In the generic form some values do not follow the inputs. Steps 1-3, 6 and 9 of the `brand`
   * ramp are literals, and with Mantine's default `primaryShade` the light-scheme filled primary is
   * literal step 6, so the filled CTA colour is the same for every input set and its label is not
   * contrast-checked. The heading stack is `fonts.display` followed by a Georgia serif fallback.
   * The fixed role values are described on `deriveBrandSemanticTokens`. Source of the values:
   * `createLegacyBrandTheme` in this file.
   */
  mantineTheme: MantineTheme;
  /**
   * Brand semantic `--gds-*` variables (the named forms also include axis tokens). A dark-scheme
   * value uses the base name with a `-dark` suffix. The record is also carried as
   * `mantineTheme.other.gdsCssVariables`, which `GdsProvider` applies when `mantineTheme` is its
   * `theme`.
   */
  cssVariables: Record<string, string>;
  /** Validated token graph (themeId `brand`) for snapshotting and diffing. */
  tokenGraph: GdsTokenGraph;
  /** The design-rule profile actually applied (explicit `designRuleProfile`, or the computed default). */
  designRuleProfile: GdsDesignRuleProfile;
}

/** Error thrown when brand theme input, WCAG contrast, or token-graph validation fails; carries the collected findings. */
export class GdsBrandThemeError extends Error {
  readonly findings: GdsTokenValidationFinding[];
  constructor(message: string, findings: GdsTokenValidationFinding[] = []) {
    super(message);
    this.name = 'GdsBrandThemeError';
    this.findings = findings;
  }
}

const HEX_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const REQUIRED_RAMPS: (keyof BrandColorRamps)[] = ['navy', 'terracotta', 'sage', 'cream', 'slate'];

const classUsaDefaultFonts: BrandFonts = {
  display: '"Playfair Display",Georgia,serif',
  body: 'Inter,system-ui,ui-sans-serif',
};

const goldAthleteDefaultFonts: BrandFonts = {
  display: '"Bogart","Archivo","Anton"',
  body: '"Garet","Inter",ui-sans-serif',
};

function assertColorRamp(name: string, ramp: readonly string[] | undefined): GdsTokenValidationFinding[] {
  if (!ramp) {
    return [{ severity: 'error', rule: 'token.invalid-color', tokenId: `colorRamps.${name}`, message: `Missing color ramp "${name}".` }];
  }
  if (ramp.length !== 10) {
    return [{ severity: 'error', rule: 'token.invalid-color', tokenId: `colorRamps.${name}`, message: `Color ramp "${name}" must contain exactly 10 color steps.` }];
  }
  return ramp.flatMap((value, index) => HEX_PATTERN.test(value)
    ? []
    : [{ severity: 'error' as const, rule: 'token.invalid-color' as const, tokenId: `colorRamps.${name}.${index}`, message: `Color ramp "${name}" step ${index} must be a 3- or 6-digit hex color, received "${value}".` }]);
}

function mergeClassUsaColorRamps(overrides: Partial<ClassUsaColorRamps> = {}): ClassUsaColorRamps {
  return {
    navy: overrides.navy ?? classUsaDefaultColorRamps.navy,
    brand: overrides.brand ?? classUsaDefaultColorRamps.brand,
    action: overrides.action ?? classUsaDefaultColorRamps.action,
    trust: overrides.trust ?? classUsaDefaultColorRamps.trust,
    cream: overrides.cream ?? classUsaDefaultColorRamps.cream,
    slate: overrides.slate ?? classUsaDefaultColorRamps.slate,
  };
}

function mergeGoldAthleteColorRamps(overrides: Partial<GoldAthleteColorRamps> = {}): GoldAthleteColorRamps {
  return {
    gold: overrides.gold ?? goldAthleteDefaultColorRamps.gold,
    charcoal: overrides.charcoal ?? goldAthleteDefaultColorRamps.charcoal,
    crimson: overrides.crimson ?? goldAthleteDefaultColorRamps.crimson,
    ivory: overrides.ivory ?? goldAthleteDefaultColorRamps.ivory,
    slate: overrides.slate ?? goldAthleteDefaultColorRamps.slate,
  };
}

function expandHex(hex: string): [number, number, number] {
  const trimmed = hex.trim();
  if (!HEX_PATTERN.test(trimmed)) {
    throw new Error(`brandContrastRatio expects a "#"-prefixed 3- or 6-digit hex color, received "${hex}".`);
  }
  let value = trimmed.slice(1);
  if (value.length === 3) {
    value = value
      .split('')
      .map((char) => char + char)
      .join('');
  }
  const int = parseInt(value, 16);
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}

function exactBrandContrastRatio(foreground: string, background: string): number {
  const [r, g, b] = expandHex(foreground);
  const [bgR, bgG, bgB] = expandHex(background);
  return wcagRatio(wcagLuminance({ r, g, b }), wcagLuminance({ r: bgR, g: bgG, b: bgB }));
}

/**
 * WCAG contrast ratio between two opaque `#`-prefixed 3- or 6-digit hex colors, rounded to 2
 * decimals for display; throws on any other input (e.g. a CSS variable reference) instead of
 * silently scoring against black. Do not gate on this value: `getGdsExactContrastRatio` returns
 * the unrounded ratio that `createBrandTheme` itself compares.
 */
export function brandContrastRatio(foreground: string, background: string): number {
  return roundContrastRatio(exactBrandContrastRatio(foreground, background));
}

/**
 * Deterministically derive the full brand semantic role set (light + dark) from
 * the five generic-form role colours. Many values are literals that do not follow the
 * inputs, including the light card and surface backgrounds, the card border, the pressed primary,
 * the warning and danger states, the info and urgency badge backgrounds, the disabled-control
 * pair, and most dark-scheme values, among them the dark page, canvas, card and surface.
 */
export function deriveBrandSemanticTokens(colors: BrandColorRamps): Record<BrandSemanticRole, SemanticPair> {
  const { navy, terracotta, sage, cream, slate } = colors;
  const white = '#ffffff';
  const darkSurface = '#13243d';
  const darkPage = '#0b1a30';

  return {
    'brand.primary': { light: navy, dark: cream },
    'brand.primaryPressed': { light: '#07182c', dark: '#07182c' },
    'brand.accent': { light: terracotta, dark: terracotta },
    accent: { light: terracotta, dark: '#e1a892' },
    support: { light: sage, dark: '#a9b89c' },
    'bg.canvas': { light: cream, dark: darkPage },
    'bg.card': { light: white, dark: darkSurface },
    'bg.page': { light: cream, dark: darkPage },
    'bg.surface': { light: white, dark: darkSurface },
    'bg.inverse': { light: navy, dark: navy },
    'border.card': { light: '#eee7dd', dark: '#2d3b50' },
    'text.body': { light: navy, dark: cream },
    'text.meta': { light: slate, dark: '#aeb6c2' },
    'text.primary': { light: navy, dark: cream },
    'text.secondary': { light: slate, dark: '#aeb6c2' },
    'text.onInverse': { light: cream, dark: cream },
    'nav.inactiveOnInverse': { light: 'rgba(250,247,241,0.72)', dark: 'rgba(250,247,241,0.72)' },
    price: { light: terracotta, dark: '#e0a892' },
    star: { light: terracotta, dark: '#e0a892' },
    'state.success': { light: sage, dark: sage },
    'state.warning': { light: '#b9770f', dark: '#e0a23c' },
    'state.danger': { light: '#b3261e', dark: '#f2786f' },
    'state.info': { light: navy, dark: '#9db4d6' },
    'badge.attention': { light: terracotta, dark: '#e1a892' },
    'badge.validation': { light: sage, dark: '#a9b89c' },
    'badge.info': { light: '#f1ece4', dark: '#2b3427' },
    'badge.urgencyBg': { light: '#f5ddd5', dark: '#5d2f22' },
    'focus.ring': { light: terracotta, dark: '#ffd7c8' },
    'control.disabledBg': { light: '#e6e2da', dark: '#2d3440' },
    'control.disabledText': { light: '#7a7280', dark: '#8d97a6' },
  };
}

function buildTokenGraph(colors: BrandColorRamps, tokens: Record<BrandSemanticRole, SemanticPair>, themeId: 'brand' | 'harbor' | 'ochre' = 'brand'): GdsTokenGraph {
  const node = (
    id: string,
    role: GdsTokenNode['role'],
    value: string,
    mode: GdsTokenNode['mode'],
  ): GdsTokenNode => ({ id: `${themeId}.${id}`, themeId, role, value, category: 'color', mode });

  const nodes: GdsTokenNode[] = [
    node('primary', 'primary', colors.navy, 'shared'),
    node('accent', 'accent', colors.terracotta, 'shared'),
    node('canvas-light', 'canvas-light', tokens['bg.canvas'].light, 'light'),
    node('canvas-dark', 'canvas-dark', tokens['bg.canvas'].dark, 'dark'),
    node('shell-light', 'shell-light', tokens['bg.inverse'].light, 'light'),
    node('shell-dark', 'shell-dark', tokens['bg.inverse'].dark, 'dark'),
    node('surface-light', 'surface-light', tokens['bg.card'].light, 'light'),
    node('surface-dark', 'surface-dark', tokens['bg.card'].dark, 'dark'),
    node('border-light', 'border-light', tokens['border.card'].light, 'light'),
    node('border-dark', 'border-dark', tokens['border.card'].dark, 'dark'),
    node('text-light', 'text-light', tokens['text.body'].light, 'light'),
    node('text-dark', 'text-dark', tokens['text.body'].dark, 'dark'),
    node('muted-light', 'muted-light', tokens['text.meta'].light, 'light'),
    node('muted-dark', 'muted-dark', tokens['text.meta'].dark, 'dark'),
  ];

  return {
    generatedAt: new Date(0).toISOString(),
    themeCount: 1,
    tokenCount: nodes.length,
    themes: [themeId],
    nodes,
  };
}

function validateBrandInput(opts: CreateBrandThemeOptions): GdsTokenValidationFinding[] {
  const findings: GdsTokenValidationFinding[] = [];
  const colors = opts.brandColors;
  if (!colors) {
    findings.push({ severity: 'error', rule: 'token.invalid-color', tokenId: 'brandColors', message: 'brandColors is required.' });
    return findings;
  }
  for (const key of REQUIRED_RAMPS) {
    const value = colors[key];
    if (!value) {
      findings.push({ severity: 'error', rule: 'token.invalid-color', tokenId: `brandColors.${key}`, message: `Missing brand ramp "${key}".` });
    } else if (!HEX_PATTERN.test(value.trim())) {
      findings.push({ severity: 'error', rule: 'token.invalid-color', tokenId: `brandColors.${key}`, message: `Brand ramp "${key}" must be a 3- or 6-digit hex color, received "${value}".` });
    }
  }
  if (!opts.fonts?.display) {
    findings.push({ severity: 'error', rule: 'token.unknown-role', tokenId: 'fonts.display', message: 'fonts.display is required.' });
  }
  if (!opts.fonts?.body) {
    findings.push({ severity: 'error', rule: 'token.unknown-role', tokenId: 'fonts.body', message: 'fonts.body is required.' });
  }
  return findings;
}

function validateClassUsaInput(opts: CreateClassUsaBrandThemeOptions): GdsTokenValidationFinding[] {
  const ramps = mergeClassUsaColorRamps(opts.colorRamps);
  const findings = (Object.keys(ramps) as ClassUsaColorRampName[]).flatMap((name) => assertColorRamp(name, ramps[name]));

  if (opts.fonts?.display === '') {
    findings.push({ severity: 'error', rule: 'token.unknown-role', tokenId: 'fonts.display', message: 'fonts.display cannot be empty.' });
  }
  if (opts.fonts?.body === '') {
    findings.push({ severity: 'error', rule: 'token.unknown-role', tokenId: 'fonts.body', message: 'fonts.body cannot be empty.' });
  }

  return findings;
}

function validateGoldAthleteInput(opts: CreateGoldAthleteBrandThemeOptions): GdsTokenValidationFinding[] {
  const ramps = mergeGoldAthleteColorRamps(opts.colorRamps);
  const findings = (Object.keys(ramps) as GoldAthleteColorRampName[]).flatMap((name) => assertColorRamp(name, ramps[name]));

  if (opts.fonts?.display === '') {
    findings.push({ severity: 'error', rule: 'token.unknown-role', tokenId: 'fonts.display', message: 'fonts.display cannot be empty.' });
  }
  if (opts.fonts?.body === '') {
    findings.push({ severity: 'error', rule: 'token.unknown-role', tokenId: 'fonts.body', message: 'fonts.body cannot be empty.' });
  }

  return findings;
}

interface ContrastRequirement {
  foreground: string;
  background: string;
  min: number;
  label: string;
}

function assertContrast(tokens: Record<BrandSemanticRole, SemanticPair>): GdsTokenValidationFinding[] {
  const requirements: ContrastRequirement[] = [
    { foreground: tokens['text.primary'].light, background: tokens['bg.page'].light, min: 4.5, label: 'text.primary on bg.page' },
    { foreground: tokens['text.primary'].light, background: tokens['bg.surface'].light, min: 4.5, label: 'text.primary on bg.surface' },
    { foreground: tokens['text.onInverse'].light, background: tokens['bg.inverse'].light, min: 4.5, label: 'text.onInverse on bg.inverse' },
    { foreground: tokens['text.secondary'].light, background: tokens['bg.page'].light, min: 4.5, label: 'text.secondary on bg.page' },
    // Gates the pairing that actually renders, in both schemes — not just designed pairings.
    { foreground: readableForeground(tokens['support'].light, 4.5, tokens['bg.page'].light), background: tokens['support'].light, min: 4.5, label: 'text.onSupport on support (light)' },
    { foreground: readableForeground(tokens['support'].dark, 4.5, tokens['bg.page'].dark), background: tokens['support'].dark, min: 4.5, label: 'text.onSupport on support (dark)' },
  ];
  const findings: GdsTokenValidationFinding[] = [];
  for (const req of requirements) {
    const ratio = exactBrandContrastRatio(req.foreground, req.background);
    if (ratio < req.min) {
      findings.push({
        severity: 'error',
        rule: 'token.invalid-color',
        tokenId: req.label,
        message: `${req.label} contrast is ${displayContrastRatio(ratio, req.min)}:1; expected at least ${req.min}:1.`,
      });
    }
  }
  return findings;
}

/**
 * Resolves the design-rule profile a `createBrandTheme` call actually applies (issue
 * #648): an explicit `designRuleProfile` (validated via {@link validateGdsDesignRuleProfile},
 * throwing on the first violation found); otherwise the computed profile for a named
 * preset (`'harbor'`/`'ochre'`); otherwise
 * `GDS_DEFAULT_DESIGN_RULE_PROFILE` for a custom brand, which has no preset identity to
 * compute a profile from.
 */
function resolveEffectiveDesignRuleProfile(
  presetId: Extract<GdsThemePresetId, 'harbor' | 'ochre'> | null,
  explicit: GdsDesignRuleProfile | undefined,
): GdsDesignRuleProfile {
  if (explicit) {
    validateGdsDesignRuleProfile(explicit, presetId ?? 'custom-brand');
    return explicit;
  }
  if (presetId) {
    return {
      colorProportion: resolveGdsColorProportionProfile(presetId),
      colorHarmony: resolveGdsColorHarmonyProfile(presetId),
      typeScale: resolveGdsTypeScaleProfile(presetId),
      contrastTarget: 'AA',
    };
  }
  return GDS_DEFAULT_DESIGN_RULE_PROFILE;
}

const BACKGROUND_KEY_PATTERN = /^(?:background|backgroundColor|bg)$/;

/** Normalizes a `#hex`/`rgb()`/`rgba()` literal to a canonical `rgb()`/`rgba()` string, for comparison across mixed hex/rgb sources. */
function normalizeColorLiteral(value: string): string {
  const parsed = parseCssColor(value);
  return parsed ? toRgbString(parsed) : value;
}

/** Recursively collects every string value keyed `background`/`backgroundColor`/`bg` anywhere in `node`. */
function collectBackgroundValues(node: unknown, out: string[]): void {
  if (!node || typeof node !== 'object') return;
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (typeof value === 'string' && BACKGROUND_KEY_PATTERN.test(key)) {
      out.push(value);
    } else if (value && typeof value === 'object') {
      collectBackgroundValues(value, out);
    }
  }
}

/**
 * Warns (never throws — a caller mistake worth surfacing, not a hard
 * failure) when `overrides` sets a `background`/`backgroundColor`/`bg` key anywhere to a
 * value matching one of this theme's accent-classed colors (`ACCENT_ROLES`,
 * resolved from THIS theme's actual, ramp-resolved tokens — never the preset's stale
 * defaults). Skipped entirely when the effective profile declares no proportion rule
 * (`colorProportion.rule !== '60-30-10'`) — an explicit opt-out is respected, not overridden.
 */
function checkOverridesAgainstDesignRuleProfile(
  overrides: MantineThemeOverride | undefined,
  profile: GdsDesignRuleProfile,
  accentColorValues: Set<string>,
): void {
  if (!overrides || profile.colorProportion.rule !== '60-30-10') return;
  const values: string[] = [];
  collectBackgroundValues(overrides, values);
  for (const value of values) {
    if (accentColorValues.has(normalizeColorLiteral(value))) {
      gdsDevWarnOnce(
        'createBrandTheme:accent-as-background',
        `createBrandTheme's "overrides" sets a background-relevant value to an accent-classed color (${value}). `
        + 'Accent tokens are classified scarce under the 60-30-10 design rule profile and should not '
        + 'be used as a background fill. This override will still be shown as a warning here even though governed '
        + "roles win over the collision at render time -- the caller's intent was still a design-rule violation.",
      );
      return;
    }
  }
}

/** Builds the set of this theme's actual, ramp-resolved accent-classed color values (both schemes, normalized), for {@link checkOverridesAgainstDesignRuleProfile}. */
function collectAccentColorValues(tokens: Record<BrandSemanticRole, SemanticPair>): Set<string> {
  const values = new Set<string>();
  for (const role of ACCENT_ROLES) {
    const pair = tokens[role];
    if (!pair) continue;
    values.add(normalizeColorLiteral(pair.light));
    values.add(normalizeColorLiteral(pair.dark));
  }
  return values;
}

/**
 * Builds a governed brand theme and returns its Mantine theme, semantic
 * CSS-variable map, and validated token graph. Throws `GdsBrandThemeError` when
 * input, WCAG contrast, or token-graph validation fails.
 *
 * The contrast check is not a full WCAG AA guarantee. It covers the pairs in `assertContrast`,
 * most of them in the light scheme only, plus one filled-button label check in each named
 * overload. It does not check the accent roles used as text (accent, price, star) or the focus ring
 * against the page, and the generic overload does not check its `mantineTheme` filled primary
 * against the button label. Measure those pairs with `checkGdsContrast` (docs/CONTRAST_CHECKER.md,
 * "Checking a brand theme"). Scope per overload: THEME_GOVERNANCE.md, "`createBrandTheme` contrast
 * scope".
 *
 * Overload: the built-in `'harbor'` brand (deprecated id `'class-usa'`), optionally customized.
 */
export function createBrandTheme(id: 'harbor' | 'class-usa', options?: CreateClassUsaBrandThemeOptions): BrandThemeResult;
/** Overload: the built-in `'ochre'` brand (deprecated id `'gold-athlete'`), optionally customized. */
export function createBrandTheme(id: 'ochre' | 'gold-athlete', options?: CreateGoldAthleteBrandThemeOptions): BrandThemeResult;
/**
 * Overload: a custom brand derived from five role colours and two fonts. Its filled primary,
 * heading fallback and several role values are fixed literals; see `BrandThemeResult.mantineTheme`.
 */
export function createBrandTheme(options: CreateBrandThemeOptions): BrandThemeResult;
/** Implementation dispatching to the `createBrandTheme` overloads above. */
export function createBrandTheme(
  idOrOptions: 'harbor' | 'class-usa' | 'ochre' | 'gold-athlete' | CreateBrandThemeOptions,
  maybeOptions: CreateClassUsaBrandThemeOptions | CreateGoldAthleteBrandThemeOptions = {},
): BrandThemeResult {
  if (idOrOptions === 'harbor' || idOrOptions === 'class-usa') {
    return createClassUsaBrandTheme(maybeOptions);
  }
  if (idOrOptions === 'ochre' || idOrOptions === 'gold-athlete') {
    return createGoldAthleteBrandTheme(maybeOptions);
  }
  return createLegacyBrandTheme(idOrOptions);
}

function createLegacyBrandTheme(opts: CreateBrandThemeOptions): BrandThemeResult {
  const inputFindings = validateBrandInput(opts);
  if (inputFindings.length > 0) {
    throw new GdsBrandThemeError('Invalid brand theme input.', inputFindings);
  }

  const tokens = deriveBrandSemanticTokens(opts.brandColors);

  const contrastFindings = assertContrast(tokens);
  if (contrastFindings.length > 0) {
    throw new GdsBrandThemeError('Brand theme failed WCAG AA contrast requirements.', contrastFindings);
  }

  const tokenGraph = buildTokenGraph(opts.brandColors, tokens);
  const graphReport = validateGdsTokenGraph(tokenGraph);
  if (!graphReport.ok) {
    throw new GdsBrandThemeError('Brand token graph failed validation.', graphReport.findings);
  }

  // Same key set as the class-usa and gold-athlete lane emitters: the default axis tokens, then
  // the semantic roles.
  const axes = resolveBrandAxes({}, opts);
  const cssVariables = { ...resolveGdsAxisTokens(axes, 'brand'), ...resolveGdsAccentDarkVariables(axes?.accent, 'brand'), ...emitCssVariables(tokens) };

  const brandOverrides: MantineThemeOverride = {
    fontFamily: `${opts.fonts.body}, system-ui, sans-serif`,
    headings: { fontFamily: `${opts.fonts.display}, Georgia, serif` },
    primaryColor: 'brand',
    colors: {
      brand: [
        tokens['bg.page'].light,
        '#e9d9cd',
        '#dcc0ac',
        '#cfa68b',
        opts.brandColors.terracotta,
        opts.brandColors.terracotta,
        '#b56e57',
        opts.brandColors.navy,
        opts.brandColors.navy,
        '#06182f',
      ] as unknown as MantineColorsTuple,
    },
    other: {
      gdsBrandThemeId: 'brand',
      gdsCssVariables: cssVariables,
      ...brandLayoutStructure(axes, opts, 'brand'),
    },
  };

  const mantineTheme = createPublicBrandTheme({
    flatSurfaces: opts.flatSurfaces,
    overrides: mergeGdsThemeOverrides(brandOverrides, opts.overrides ?? {}),
  });

  const designRuleProfile = resolveEffectiveDesignRuleProfile(null, opts.designRuleProfile);
  checkOverridesAgainstDesignRuleProfile(opts.overrides, designRuleProfile, collectAccentColorValues(tokens));

  return { mantineTheme, cssVariables, tokenGraph, designRuleProfile };
}

function createClassUsaBrandTheme(options: CreateClassUsaBrandThemeOptions = {}): BrandThemeResult {
  const inputFindings = validateClassUsaInput(options);
  if (inputFindings.length > 0) {
    throw new GdsBrandThemeError('Invalid Harbor brand theme input.', inputFindings);
  }

  const ramps = mergeClassUsaColorRamps(options.colorRamps);
  const fonts: BrandFonts = {
    display: options.fonts?.display ?? classUsaDefaultFonts.display,
    body: options.fonts?.body ?? classUsaDefaultFonts.body,
  };
  const tokens = deriveClassUsaSemanticTokens(ramps);
  const contrastFindings = assertContrast(tokens);
  // `Button.defaultProps.color` is `classUsaAction`, so the primary-button contrast gate
  // must check white against the accent (action) color the button actually renders, not
  // `brand.primary` (navy, used for chrome only). White on `action[6]` (#c24a0a) = 4.9:1.
  if (exactBrandContrastRatio('#ffffff', tokens['brand.accent'].light) < 4.5) {
    contrastFindings.push({
      severity: 'error',
      rule: 'token.invalid-color',
      tokenId: 'class-usa.primary-button',
      message: 'Harbor primary button text contrast must stay at least 4.5:1.',
    });
  }
  if (contrastFindings.length > 0) {
    throw new GdsBrandThemeError('Harbor brand theme failed WCAG contrast requirements.', contrastFindings);
  }

  const colors: BrandColorRamps = {
    navy: tokens['brand.primary'].light,
    terracotta: tokens.accent.light,
    sage: tokens.support.light,
    cream: tokens['bg.canvas'].light,
    slate: tokens['text.meta'].light,
  };
  const tokenGraph = buildTokenGraph(colors, tokens, 'harbor');
  const graphReport = validateGdsTokenGraph(tokenGraph);
  if (!graphReport.ok) {
    throw new GdsBrandThemeError('Harbor token graph failed validation.', graphReport.findings);
  }

  const axes = resolveBrandAxes(GDS_HARBOR_AXES, options);
  const cssVariables = emitClassUsaCssVariables(ramps, axes);
  const brandOverrides: MantineThemeOverride = {
    fontFamily: `${fonts.body}, system-ui, sans-serif`,
    headings: {
      fontFamily: `${fonts.display}, Georgia, serif`,
    },
    // `primaryColor` stays navy for chrome (nav, headings, inverse surfaces);
    // `Button.defaultProps.color` below points at the action ramp instead, so CTAs read
    // orange without changing what "primary" means for the rest of the theme.
    primaryColor: 'classUsaNavy',
    colors: {
      classUsaNavy: ramps.navy as unknown as MantineColorsTuple,
      classUsaBrand: ramps.brand as unknown as MantineColorsTuple,
      classUsaAction: ramps.action as unknown as MantineColorsTuple,
      classUsaTrust: ramps.trust as unknown as MantineColorsTuple,
      classUsaCream: ramps.cream as unknown as MantineColorsTuple,
      classUsaSlate: ramps.slate as unknown as MantineColorsTuple,
    },
    defaultRadius: 'md',
    black: tokens['brand.primaryPressed'].light,
    white: tokens['bg.card'].light,
    components: {
      Button: {
        defaultProps: {
          color: 'classUsaAction',
          // The button role of the lane's shape axis (the `sm` controls tier).
          radius: 'var(--gds-radius-button)',
        },
      },
      Card: {
        defaultProps: {
          radius: 'var(--gds-radius-card)',
          withBorder: true,
          shadow: 'sm',
        },
        styles: {
          root: {
            color: 'var(--gds-text-body)',
            background: 'var(--gds-bg-card)',
            borderColor: 'var(--gds-border-card)',
          },
        },
      },
      Paper: {
        defaultProps: {
          radius: 'var(--gds-radius-panel)',
          withBorder: true,
        },
        styles: {
          root: {
            color: 'var(--gds-text-body)',
            background: 'var(--gds-bg-card)',
            borderColor: 'var(--gds-border-card)',
          },
        },
      },
      Badge: {
        defaultProps: {
          radius: 'var(--gds-radius-badge)',
        },
        styles: {
          root: {
            fontWeight: 700,
            letterSpacing: '0.04em',
          },
        },
      },
      Modal: {
        styles: {
          content: {
            color: 'var(--gds-text-body)',
            background: 'var(--gds-bg-card)',
          },
          header: {
            color: 'var(--gds-text-body)',
            background: 'var(--gds-bg-card)',
          },
        },
      },
      Drawer: {
        styles: {
          content: {
            color: 'var(--gds-text-body)',
            background: 'var(--gds-bg-card)',
          },
          header: {
            color: 'var(--gds-text-body)',
            background: 'var(--gds-bg-card)',
          },
        },
      },
    },
    other: {
      gdsBrandThemeId: 'harbor',
      gdsCssVariables: cssVariables,
      ...brandLayoutStructure(axes, options, 'harbor'),
      gdsBrandRamps: ramps,
      gdsBrandSemanticTokens: tokens,
    },
  };

  const mantineTheme = createPublicBrandTheme({
    flatSurfaces: options.flatSurfaces ?? true,
    overrides: mergeGdsThemeOverrides(brandOverrides, options.overrides ?? {}),
  });

  const designRuleProfile = resolveEffectiveDesignRuleProfile('harbor', options.designRuleProfile);
  checkOverridesAgainstDesignRuleProfile(options.overrides, designRuleProfile, collectAccentColorValues(tokens));

  return { mantineTheme, cssVariables, tokenGraph, designRuleProfile };
}

function createGoldAthleteBrandTheme(options: CreateGoldAthleteBrandThemeOptions = {}): BrandThemeResult {
  const inputFindings = validateGoldAthleteInput(options);
  if (inputFindings.length > 0) {
    throw new GdsBrandThemeError('Invalid Ochre brand theme input.', inputFindings);
  }

  const ramps = mergeGoldAthleteColorRamps(options.colorRamps);
  const fonts: BrandFonts = {
    display: options.fonts?.display ?? goldAthleteDefaultFonts.display,
    body: options.fonts?.body ?? goldAthleteDefaultFonts.body,
  };
  const tokens = deriveGoldAthleteSemanticTokens(ramps);
  const contrastFindings = assertContrast(tokens);
  if (exactBrandContrastRatio('#ffffff', tokens['brand.primary'].light) < 4.5) {
    contrastFindings.push({
      severity: 'error',
      rule: 'token.invalid-color',
      tokenId: 'gold-athlete.primary-button',
      message: 'Ochre primary button text contrast must stay at least 4.5:1.',
    });
  }
  if (contrastFindings.length > 0) {
    throw new GdsBrandThemeError('Ochre brand theme failed WCAG contrast requirements.', contrastFindings);
  }

  const colors: BrandColorRamps = {
    navy: tokens['brand.primary'].light,
    terracotta: tokens.accent.light,
    sage: tokens.support.light,
    cream: tokens['bg.canvas'].light,
    slate: tokens['text.meta'].light,
  };
  const tokenGraph = buildTokenGraph(colors, tokens, 'ochre');
  const graphReport = validateGdsTokenGraph(tokenGraph);
  if (!graphReport.ok) {
    throw new GdsBrandThemeError('Ochre token graph failed validation.', graphReport.findings);
  }

  const axes = resolveBrandAxes(GDS_OCHRE_AXES, options);
  const cssVariables = emitGoldAthleteCssVariables(ramps, axes);
  const brandOverrides: MantineThemeOverride = {
    fontFamily: `${fonts.body}, system-ui, sans-serif`,
    headings: {
      fontFamily: `${fonts.display}, Georgia, serif`,
    },
    primaryColor: 'goldAthleteCharcoal',
    colors: {
      goldAthleteGold: ramps.gold as unknown as MantineColorsTuple,
      goldAthleteCharcoal: ramps.charcoal as unknown as MantineColorsTuple,
      goldAthleteCrimson: ramps.crimson as unknown as MantineColorsTuple,
      goldAthleteIvory: ramps.ivory as unknown as MantineColorsTuple,
      goldAthleteSlate: ramps.slate as unknown as MantineColorsTuple,
    },
    defaultRadius: 'lg',
    black: tokens['brand.primaryPressed'].light,
    white: tokens['bg.card'].light,
    components: {
      Button: {
        defaultProps: {
          radius: 'var(--gds-radius-button)',
        },
      },
      Card: {
        defaultProps: {
          radius: 'var(--gds-radius-card)',
          withBorder: true,
          shadow: 'sm',
        },
        styles: {
          root: {
            color: 'var(--gds-text-body)',
            background: 'var(--gds-bg-card)',
            borderColor: 'var(--gds-border-card)',
          },
        },
      },
      Paper: {
        defaultProps: {
          radius: 'var(--gds-radius-panel)',
          withBorder: true,
        },
        styles: {
          root: {
            color: 'var(--gds-text-body)',
            background: 'var(--gds-bg-card)',
            borderColor: 'var(--gds-border-card)',
          },
        },
      },
      Badge: {
        defaultProps: {
          radius: 'var(--gds-radius-badge)',
        },
        styles: {
          root: {
            fontWeight: 700,
            letterSpacing: '0.04em',
          },
        },
      },
      Modal: {
        styles: {
          content: {
            color: 'var(--gds-text-body)',
            background: 'var(--gds-bg-card)',
          },
          header: {
            color: 'var(--gds-text-body)',
            background: 'var(--gds-bg-card)',
          },
        },
      },
      Drawer: {
        styles: {
          content: {
            color: 'var(--gds-text-body)',
            background: 'var(--gds-bg-card)',
          },
          header: {
            color: 'var(--gds-text-body)',
            background: 'var(--gds-bg-card)',
          },
        },
      },
    },
    other: {
      gdsBrandThemeId: 'ochre',
      gdsCssVariables: cssVariables,
      ...brandLayoutStructure(axes, options, 'ochre'),
      gdsBrandRamps: ramps,
      gdsBrandSemanticTokens: tokens,
    },
  };

  const mantineTheme = createPublicBrandTheme({
    flatSurfaces: options.flatSurfaces ?? true,
    overrides: mergeGdsThemeOverrides(brandOverrides, options.overrides ?? {}),
  });

  const designRuleProfile = resolveEffectiveDesignRuleProfile('ochre', options.designRuleProfile);
  checkOverridesAgainstDesignRuleProfile(options.overrides, designRuleProfile, collectAccentColorValues(tokens));

  return { mantineTheme, cssVariables, tokenGraph, designRuleProfile };
}
