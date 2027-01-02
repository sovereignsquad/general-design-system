import { resolveGdsAccentDarkVariables } from './accent-axis';
import { displayContrastRatio, roundContrastRatio, wcagLuminance, wcagRatio } from './wcag';
import type { MantineColorsTuple, MantineTheme, MantineThemeOverride } from '@mantine/core';
import { mergeGdsThemeOverrides } from './merge-theme-overrides';
import { createPublicBrandTheme, gdsTheme } from './theme';
import { withReadableFilledHover } from './filled-hover';
import { blend, ensureContrast, mixCssColors, parseCssColor, readableForeground, toRgbString } from './color-math';
import { createGdsFontStack, getThemeFontCssVariables } from './font-lanes';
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
  completeStorefrontCssVariables,
  deriveClassUsaSemanticTokens,
  deriveGdsColorRamp,
  deriveGoldAthleteSemanticTokens,
  deriveRoleSemanticCssVariables,
  resolveGdsBrandSchemeColors,
  type GdsBrandRoles,
  type GdsBrandRoleValue,
  type GdsBrandSchemeColors,
  emitClassUsaCssVariables,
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
  GdsBrandRoles,
  GdsBrandRoleValue,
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
 * The role form takes a brand's colours by role; the named forms
 * (`'harbor'`, `'ochre'`) take optional ramp and font overrides. Each returns a Mantine
 * theme, a brand-named semantic CSS-variable map, and a validated token graph. Components read
 * the emitted `--gds-*` variables instead of hardcoding hex, keeping brand application inside GDS
 * token governance.
 *
 * Contrast validation is partial: THEME_GOVERNANCE.md, "`createBrandTheme` contrast scope".
 */

/**
 * @deprecated Use `createBrandTheme({ roles })`. These five map to `primary` and `text` (navy),
 * `accent` (terracotta), `success` (sage), `page` and the dark-scheme `primary` (cream) and
 * `textSecondary` (slate). Deprecated in 7.5.0. Removed in 9.0.0.
 *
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

/**
 * Display and body font families for a brand theme: a Google font by name. The family leads the
 * stack and the GDS fallback follows. `createGdsFontStack` says how to add the files of a font GDS
 * does not bundle.
 */
export interface BrandFonts {
  /** Display font applied to headings (e.g. 'Playfair Display'). */
  display: string;
  /** Body font applied to body copy (e.g. 'Lora'). */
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

/** Variables of the app's own, accepted by every `createBrandTheme` form. */
export interface GdsBrandCssVariableOptions {
  /**
   * `--gds-*` variables added to the brand's, or replacing them: applied last, over derived values
   * and `overrides`. A dark-scheme value uses the name with a `-dark` suffix; replacing only the base
   * name leaves a derived dark value in place. A replaced colour in a contrast-checked pair is
   * measured again, and must then be a literal colour.
   */
  cssVariables?: Record<`--gds-${string}`, string>;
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
export interface CreateClassUsaBrandThemeOptions extends GdsBrandGeometryOptions, GdsBrandCssVariableOptions {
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
export interface CreateGoldAthleteBrandThemeOptions extends GdsBrandGeometryOptions, GdsBrandCssVariableOptions {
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
export interface CreateBrandThemeOptions extends GdsBrandGeometryOptions, GdsBrandCssVariableOptions {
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

/** Options for the role-keyed `createBrandTheme({ roles })` form. */
export interface CreateRoleBrandThemeOptions extends GdsBrandGeometryOptions, GdsBrandCssVariableOptions {
  /** The brand's colours by role. Each must be a literal colour; `var()` cannot be measured. */
  roles: GdsBrandRoles;
  /** Ramp step that is painted. Defaults to 6, and `{ light: 6, dark: 8 }` when `primary` differs per scheme. */
  primaryShade?: number | { light: number; dark: number };
  /** Display and body families. `var()` is allowed. */
  fonts?: Partial<BrandFonts>;
  flatSurfaces?: boolean;
  /** Discouraged escape hatch; governed roles win over collisions. */
  overrides?: MantineThemeOverride;
  designRuleProfile?: GdsDesignRuleProfile;
  /** Throw `GdsBrandThemeError` on any contrast finding, not only on unreadable text. */
  strict?: boolean;
}

/** A colour pair that misses its contrast minimum. */
export interface GdsBrandContrastFinding {
  pair: string;
  scheme: 'light' | 'dark';
  foreground: string;
  background: string;
  ratio: number;
  min: number;
}

/** Result of the role-keyed form. */
export interface RoleBrandThemeResult extends BrandThemeResult {
  contrast: { ok: boolean; findings: GdsBrandContrastFinding[] };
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
  display: 'Playfair Display',
  body: 'Inter',
};

const goldAthleteDefaultFonts: BrandFonts = {
  display: 'Archivo',
  body: 'Inter',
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
 * @deprecated The fixed role set the five-colour form emitted up to 7.4.1. `createBrandTheme` no
 * longer uses it. Deprecated in 7.5.0. Removed in 9.0.0.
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

function buildRoleTokenGraph(schemes: { light: GdsBrandSchemeColors; dark: GdsBrandSchemeColors }, vars: Record<string, string>): GdsTokenGraph {
  const roles = [
    ['canvas', '--gds-bg-canvas'], ['shell', '--gds-bg-sidebar'], ['surface', '--gds-bg-card'],
    ['border', '--gds-border-card'], ['text', '--gds-text-body'], ['muted', '--gds-text-meta'],
  ] as const;
  const node = (id: string, role: GdsTokenNode['role'], value: string, mode: GdsTokenNode['mode']): GdsTokenNode =>
    ({ id: `brand.${id}`, themeId: 'brand', role, value, category: 'color', mode });
  const nodes: GdsTokenNode[] = [
    node('primary', 'primary', schemes.light.primary, 'shared'),
    node('accent', 'accent', schemes.light.accent, 'shared'),
    ...roles.flatMap(([name, variable]) => [
      node(`${name}-light`, `${name}-light`, vars[variable], 'light'),
      node(`${name}-dark`, `${name}-dark`, vars[`${variable}-dark`], 'dark'),
    ]),
  ];
  return { generatedAt: new Date(0).toISOString(), themeCount: 1, tokenCount: nodes.length, themes: ['brand'], nodes };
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
 * The contrast check is not a full WCAG AA guarantee; its scope per form is in
 * THEME_GOVERNANCE.md, "`createBrandTheme` contrast scope".
 *
 * Overload: the built-in `'harbor'` brand (deprecated id `'class-usa'`), optionally customized.
 */
export function createBrandTheme(id: 'harbor' | 'class-usa', options?: CreateClassUsaBrandThemeOptions): BrandThemeResult;
/** Overload: the built-in `'ochre'` brand (deprecated id `'gold-athlete'`), optionally customized. */
export function createBrandTheme(id: 'ochre' | 'gold-athlete', options?: CreateGoldAthleteBrandThemeOptions): BrandThemeResult;
/** @deprecated Overload: five role colours and two fonts. Use `createBrandTheme({ roles })`. Deprecated in 7.5.0. Removed in 9.0.0. */
export function createBrandTheme(options: CreateBrandThemeOptions): BrandThemeResult;
/**
 * Overload: a custom brand stated by role. Every colour is an input or derived from one. Unreadable
 * text roles throw; other contrast misses are reported on `contrast`, and throw under `strict`.
 */
export function createBrandTheme(options: CreateRoleBrandThemeOptions): RoleBrandThemeResult;
/** Implementation dispatching to the `createBrandTheme` overloads above. */
export function createBrandTheme(
  idOrOptions: 'harbor' | 'class-usa' | 'ochre' | 'gold-athlete' | CreateBrandThemeOptions | CreateRoleBrandThemeOptions,
  maybeOptions: CreateClassUsaBrandThemeOptions | CreateGoldAthleteBrandThemeOptions = {},
): BrandThemeResult {
  if (idOrOptions === 'harbor' || idOrOptions === 'class-usa') {
    return createClassUsaBrandTheme(maybeOptions);
  }
  if (idOrOptions === 'ochre' || idOrOptions === 'gold-athlete') {
    return createGoldAthleteBrandTheme(maybeOptions);
  }
  return 'roles' in idOrOptions ? createRoleBrandTheme(idOrOptions) : createLegacyBrandTheme(idOrOptions);
}

function createLegacyBrandTheme(opts: CreateBrandThemeOptions): BrandThemeResult {
  const inputFindings = validateBrandInput(opts);
  if (inputFindings.length > 0) {
    throw new GdsBrandThemeError('Invalid brand theme input.', inputFindings);
  }
  const { navy, terracotta, sage, cream, slate } = opts.brandColors;
  const { brandColors: _brandColors, ...shared } = opts;
  return createRoleBrandTheme({
    ...shared,
    primaryShade: 6,
    // A navy primary would not show on the derived dark page, so the dark scheme paints cream.
    roles: { primary: { light: navy, dark: cream }, text: navy, accent: terracotta, success: sage, page: cream, textSecondary: slate },
  });
}

const ROLE_NAMES = ['primary', 'page', 'text', 'accent', 'success', 'warning', 'danger', 'info', 'neutral', 'surface', 'textSecondary', 'posterBadge', 'productArtGround', 'pageBand'] as const;
const REQUIRED_ROLES = ['primary', 'page', 'text'] as const;

function validateRoles(roles: GdsBrandRoles): GdsTokenValidationFinding[] {
  const findings: GdsTokenValidationFinding[] = [];
  const fail = (tokenId: string, message: string) => findings.push({ severity: 'error', rule: 'token.invalid-color', tokenId, message });
  const check = (tokenId: string, value: unknown) => {
    if (Array.isArray(value)) {
      if (value.length !== 10) fail(tokenId, `${tokenId} ramp must contain exactly 10 colours.`);
      value.forEach((step, index) => check(`${tokenId}.${index}`, step));
    } else if (typeof value !== 'string' || !parseCssColor(value)) {
      fail(tokenId, `${tokenId} must be a literal colour, received "${String(value)}".`);
    }
  };
  for (const name of ROLE_NAMES) {
    const value = roles[name];
    if (value === undefined) {
      if ((REQUIRED_ROLES as readonly string[]).includes(name)) fail(`roles.${name}`, `roles.${name} is required.`);
    } else if (typeof value === 'object' && !Array.isArray(value)) {
      const pair = value as { light?: unknown; dark?: unknown };
      check(`roles.${name}.light`, pair.light);
      check(`roles.${name}.dark`, pair.dark);
    } else {
      check(`roles.${name}`, value);
    }
  }
  return findings;
}

function measureRoleContrast(schemes: { light: GdsBrandSchemeColors; dark: GdsBrandSchemeColors }, vars: Record<string, string>) {
  const text: GdsBrandContrastFinding[] = [];
  const other: GdsBrandContrastFinding[] = [];
  for (const [suffix, scheme] of [['', 'light'], ['-dark', 'dark']] as const) {
    const s = schemes[scheme];
    const measure = (into: GdsBrandContrastFinding[], pair: string, foreground: string, background: string, min: number) => {
      const exact = contrastOver(foreground, background, s.page);
      if (exact < min) into.push({ pair, scheme, foreground, background, ratio: displayContrastRatio(exact, min), min });
    };
    for (const [role, colour] of [['text.primary', s.text], ['text.secondary', s.textSecondary]] as const) {
      measure(text, `${role} on bg.page`, colour, s.page, 4.5);
      measure(text, `${role} on bg.surface`, colour, s.surface, 4.5);
    }
    if (s.pageBand) measure(text, 'text.primary on pageBand', s.text, s.pageBand, 4.5);
    measure(other, 'button label on brand.primary', vars[`--gds-action-fill-fg${suffix}`], s.primary, 4.5);
    measure(other, 'brand.accent on bg.page', s.accent, s.page, 3);
  }
  return { text, other };
}

function contrastOver(foreground: string, background: string, page: string): number {
  const under = parseCssColor(page)!;
  const flatten = (colour: string, backdrop: typeof under) => {
    const top = parseCssColor(colour)!;
    return top.a === 1 ? top : blend(top, backdrop);
  };
  const bg = flatten(background, under);
  return wcagRatio(wcagLuminance(flatten(foreground, bg)), wcagLuminance(bg));
}

function readCssVariableOptions(variables: Record<string, string> | undefined): Record<string, string> {
  const findings: GdsTokenValidationFinding[] = [];
  for (const [name, value] of Object.entries(variables ?? {})) {
    if (!name.startsWith('--gds-') || typeof value !== 'string' || !value.trim()) {
      findings.push({ severity: 'error', rule: 'token.unknown-role', tokenId: `cssVariables.${name}`, message: `cssVariables.${name} must be a --gds-* name with a non-empty string value.` });
    }
  }
  if (findings.length > 0) {
    throw new GdsBrandThemeError('Invalid brand theme input.', findings);
  }
  return { ...variables };
}

/** The result fields carrying `extra`, both in `cssVariables` and on the theme. */
function withCssVariables(mantineTheme: MantineTheme, derived: Record<string, string>, extra: Record<string, string>) {
  const cssVariables = { ...derived, ...getThemeFontCssVariables(mantineTheme) };
  if (Object.keys(extra).length === 0) return { mantineTheme, cssVariables };
  const other = mantineTheme.other as { gdsCssVariables?: Record<string, string> };
  return {
    mantineTheme: { ...mantineTheme, other: { ...mantineTheme.other, gdsCssVariables: { ...other.gdsCssVariables, ...extra } } },
    cssVariables: { ...cssVariables, ...extra },
  };
}

/**
 * The filled primary button's fill: the primary ramp at the scheme's shade, which no `--gds-*`
 * variable sets. A theme preset paints `--gds-vibe-primary` instead.
 */
const ROLE_FILL = 'fill:primary';

/** A checked colour pair by the variables that paint it, one name per painter. */
interface GdsBrandVariablePair {
  pair: string;
  foreground: string[];
  background: string[];
  min: number;
  /** Text that cannot be read at all when it fails; other misses are reported. */
  text: boolean;
}

const textPair = (pair: string, foreground: string[], background: string[]): GdsBrandVariablePair => ({ pair, foreground, background, min: 4.5, text: true });
const PRIMARY_TEXT = ['--gds-text-primary', '--gds-text-body'];
const SECONDARY_TEXT = ['--gds-text-secondary', '--gds-text-meta'];
const PAGE = ['--gds-bg-page'];
const SURFACE = ['--gds-bg-surface', '--gds-bg-card'];

const ROLE_PAIRS: GdsBrandVariablePair[] = [
  textPair('text.primary on bg.page', PRIMARY_TEXT, PAGE),
  textPair('text.primary on bg.surface', PRIMARY_TEXT, SURFACE),
  textPair('text.secondary on bg.page', SECONDARY_TEXT, PAGE),
  textPair('text.secondary on bg.surface', SECONDARY_TEXT, SURFACE),
  { pair: 'button label on brand.primary', foreground: ['--gds-action-fill-fg'], background: [ROLE_FILL, '--gds-vibe-primary'], min: 4.5, text: false },
  { pair: 'brand.accent on bg.page', foreground: ['--gds-brand-accent'], background: PAGE, min: 3, text: false },
  textPair('text.onInverse on bg.inverse', ['--gds-text-on-inverse'], ['--gds-bg-inverse']),
  textPair('text.onBrand on bg.brand', ['--gds-text-on-brand'], ['--gds-bg-brand']),
  textPair('inverse.actionLabel on inverse.action', ['--gds-inverse-action-fg'], ['--gds-inverse-action']),
  { pair: 'inverse.action on bg.inverse', foreground: ['--gds-inverse-action'], background: ['--gds-bg-inverse'], min: 3, text: false },
  textPair('posterBadge.text on posterBadge', ['--gds-poster-badge-fg'], ['--gds-poster-badge-bg']),
  { pair: 'productArt.outline on productArtGround', foreground: ['--gds-product-art-line'], background: ['--gds-product-art-bg'], min: 3, text: false },
  textPair('text.primary on pageBand', PRIMARY_TEXT, ['--gds-page-band-bg']),
  textPair('text.secondary on pageBand', ['--gds-page-band-muted'], ['--gds-page-band-bg']),
];

const NAMED_LANE_PAIRS: GdsBrandVariablePair[] = [
  textPair('text.primary on bg.page', PRIMARY_TEXT, PAGE),
  textPair('text.primary on bg.surface', PRIMARY_TEXT, SURFACE),
  textPair('text.onInverse on bg.inverse', ['--gds-text-on-inverse'], ['--gds-bg-inverse']),
  textPair('text.secondary on bg.page', SECONDARY_TEXT, PAGE),
  textPair('text.onSupport on support', ['--gds-text-on-support'], ['--gds-support']),
  textPair('text.onBrand on bg.brand', ['--gds-text-on-brand'], ['--gds-bg-brand']),
  textPair('inverse.actionLabel on inverse.action', ['--gds-inverse-action-fg'], ['--gds-inverse-action']),
  { pair: 'inverse.action on bg.inverse', foreground: ['--gds-inverse-action'], background: ['--gds-bg-inverse'], min: 3, text: false },
  textPair('posterBadge.text on posterBadge', ['--gds-poster-badge-fg'], ['--gds-poster-badge-bg']),
  { pair: 'productArt.outline on productArtGround', foreground: ['--gds-product-art-line'], background: ['--gds-product-art-bg'], min: 3, text: false },
  textPair('text.primary on pageBand', PRIMARY_TEXT, ['--gds-page-band-bg']),
  textPair('text.secondary on pageBand', ['--gds-page-band-muted'], ['--gds-page-band-bg']),
];

/**
 * Measures the pairs with a side in `extra`, per scheme. `covered` names the pairs with every
 * painter of one side replaced, so their derived measurement no longer applies.
 */
function measureReplacedPairs(pairs: GdsBrandVariablePair[], variables: Record<string, string>, extra: Record<string, string>) {
  const text: GdsBrandContrastFinding[] = [];
  const other: GdsBrandContrastFinding[] = [];
  const covered = new Set<string>();
  for (const scheme of ['light', 'dark'] as const) {
    const painted = (name: string) => (scheme === 'dark' && variables[`${name}-dark`] !== undefined ? `${name}-dark` : name);
    const isReplaced = (name: string) => extra[painted(name)] !== undefined;
    const colour = (name: string) => {
      const value = variables[painted(name)];
      if (value !== undefined && !parseCssColor(value)) {
        throw new GdsBrandThemeError('Invalid brand theme input.', [{ severity: 'error', rule: 'token.invalid-color', tokenId: `cssVariables.${painted(name)}`, message: `${painted(name)} takes part in a contrast check and must be a literal colour, received "${value}".` }]);
      }
      return value;
    };
    for (const { pair, foreground, background, min, text: isText } of pairs) {
      if (![...foreground, ...background].some(isReplaced)) continue;
      if (foreground.every(isReplaced) || background.every(isReplaced)) covered.add(`${pair} ${scheme}`);
      const measured = new Set<string>();
      for (const fgName of foreground) {
        for (const bgName of background) {
          if (!isReplaced(fgName) && !isReplaced(bgName)) continue;
          const fg = colour(fgName);
          const bg = colour(bgName);
          const page = colour('--gds-bg-page');
          if (fg === undefined || bg === undefined || page === undefined || measured.has(`${fg} ${bg}`)) continue;
          measured.add(`${fg} ${bg}`);
          const exact = contrastOver(fg, bg, page);
          if (exact < min) (isText ? text : other).push({ pair, scheme, foreground: fg, background: bg, ratio: displayContrastRatio(exact, min), min });
        }
      }
    }
  }
  return { text, other, covered };
}

/** The named brands throw on every pair they check, replaced ones included. */
function assertReplacedContrast(lane: string, variables: Record<string, string>, extra: Record<string, string>) {
  const { text } = measureReplacedPairs(NAMED_LANE_PAIRS, variables, extra);
  if (text.length > 0) {
    throw new GdsBrandThemeError(`${lane} brand theme failed WCAG contrast requirements.`, contrastErrors(text));
  }
}

function contrastErrors(findings: GdsBrandContrastFinding[]): GdsTokenValidationFinding[] {
  return findings.map((finding) => ({
    severity: 'error',
    rule: 'token.invalid-color',
    tokenId: `${finding.pair} (${finding.scheme})`,
    message: `${finding.pair} contrast is ${finding.ratio}:1${finding.scheme === 'dark' ? ' in the dark scheme' : ''}; expected at least ${finding.min}:1.`,
  }));
}

/** A primary per scheme needs a shade per scheme: one ramp step cannot hold both colours. */
function singlePrimaryShade(shade: number, perScheme: boolean): { light: number; dark: number } {
  return { light: shade, dark: perScheme ? (shade <= 7 ? shade + 2 : shade - 2) : shade };
}

/** Mantine's input fill in the dark scheme (`dark.6`), and the ratio its placeholder has to hold on it. */
const DARK_FIELD = '#2e2e2e';
const PLACEHOLDER_RATIO = 4.5;

/** The placeholder of a dark page in the dark scheme, whose Mantine default is unreadable on an input. */
function darkSchemePlaceholder(variables: Record<string, string>): Record<string, string> {
  const page = parseCssColor(variables['--gds-bg-page-dark']);
  const muted = variables['--gds-text-secondary-dark'];
  if (!page || !muted || wcagLuminance(page) > 0.18) return {};
  return { '--gds-neutral-placeholder-dark': ensureContrast(muted, DARK_FIELD, PLACEHOLDER_RATIO, true, DARK_FIELD) };
}

/** Control neutrals for a brand whose light scheme is dark, where Mantine's are white. */
function darkPageControls(variables: Record<string, string>): Record<string, string> {
  const placeholder = darkSchemePlaceholder(variables);
  const page = variables['--gds-bg-page'];
  const text = variables['--gds-text-body'];
  const panel = variables['--gds-bg-card'];
  const luminance = (value: string) => { const color = parseCssColor(value); return color ? wcagLuminance(color) : null; };
  const [pageLight, textLight] = [luminance(page), luminance(text)];
  if (pageLight === null || textLight === null || pageLight >= textLight) return placeholder;
  const step = (weight: number) => mixCssColors(text, panel, weight, panel);
  return {
    '--gds-neutral-field': step(0.06),
    '--gds-neutral-control': step(0.06),
    '--gds-neutral-control-hover': step(0.12),
    '--gds-neutral-ink': text,
    '--gds-neutral-placeholder': variables['--gds-text-secondary'],
    '--gds-neutral-border': step(0.4),
    // `AccentPanel` text on the page takes the light end of its tone, as in the dark scheme.
    '--gds-accent-ink-share': '0%',
    ...placeholder,
  };
}

function createRoleBrandTheme(opts: CreateRoleBrandThemeOptions, themeId = 'brand'): RoleBrandThemeResult {
  const inputFindings = validateRoles(opts.roles);
  if (inputFindings.length > 0) {
    throw new GdsBrandThemeError('Invalid brand theme input.', inputFindings);
  }
  const perScheme = typeof opts.roles.primary === 'object' && !Array.isArray(opts.roles.primary);
  const shade = typeof opts.primaryShade === 'object'
    ? opts.primaryShade
    : singlePrimaryShade(opts.primaryShade ?? 6, perScheme);
  const schemes = resolveGdsBrandSchemeColors(opts.roles, shade);

  const axes = resolveBrandAxes({}, opts);
  const cssVariables = {
    ...resolveGdsAxisTokens(axes, themeId),
    ...resolveGdsAccentDarkVariables(axes?.accent, themeId),
    ...deriveRoleSemanticCssVariables(schemes.light, schemes.dark),
  };

  const extra = readCssVariableOptions(opts.cssVariables);
  Object.assign(cssVariables, completeStorefrontCssVariables({ ...cssVariables, ...extra }));
  const variables = { ...cssVariables, ...extra };
  // The page and the panels on it take the brand's own colours, replaced ones included.
  const painted = {
    ...cssVariables,
    '--gds-neutral-page': variables['--gds-bg-page'],
    '--gds-neutral-page-dark': variables['--gds-bg-page-dark'],
    '--gds-neutral-panel': variables['--gds-bg-card'],
    '--gds-neutral-panel-dark': variables['--gds-bg-card-dark'],
    ...darkPageControls(variables),
  };
  const measured = measureRoleContrast(schemes, cssVariables);
  const fills = { [ROLE_FILL]: schemes.light.primary, [`${ROLE_FILL}-dark`]: schemes.dark.primary };
  const replaced = measureReplacedPairs(ROLE_PAIRS, { ...variables, ...fills }, extra);
  const stillDerived = (finding: GdsBrandContrastFinding) => !replaced.covered.has(`${finding.pair} ${finding.scheme}`);
  const text = [...measured.text.filter(stillDerived), ...replaced.text];
  const findings = [...text, ...measured.other.filter(stillDerived), ...replaced.other];
  const fatal = opts.strict ? findings : text;
  if (fatal.length > 0) {
    throw new GdsBrandThemeError('Brand theme failed WCAG contrast requirements.', contrastErrors(fatal));
  }

  const ramp = (role: GdsBrandRoleValue | undefined, light: string, dark: string): MantineColorsTuple => {
    const supplied = Array.isArray(role) ? (role as readonly string[]) : null;
    return (supplied ? [...supplied] : deriveGdsColorRamp(light === dark ? [[shade.light, light], [shade.dark, light]] : [[shade.light, light], [shade.dark, dark]])) as unknown as MantineColorsTuple;
  };
  const colors: Record<string, MantineColorsTuple> = {
    brand: ramp(opts.roles.primary, schemes.light.primary, schemes.dark.primary),
    accent: ramp(opts.roles.accent, schemes.light.accent, schemes.dark.accent),
  };

  const brandOverrides: MantineThemeOverride = {
    ...(opts.fonts?.body ? { fontFamily: createGdsFontStack(opts.fonts.body) } : {}),
    ...(opts.fonts?.display ? { headings: { fontFamily: createGdsFontStack(opts.fonts.display) } } : {}),
    primaryColor: 'brand',
    primaryShade: shade as MantineTheme['primaryShade'],
    colors,
    // A filled primary button labels itself with the measured foreground, at rest and on hover.
    variantColorResolver: (input) => {
      if (input.variant !== 'filled' || (input.color && input.color !== 'brand')) return gdsTheme.variantColorResolver!(input);
      const base = gdsTheme.variantColorResolver!({ ...input, autoContrast: false });
      return withReadableFilledHover({ ...base, color: 'var(--gds-action-fill-fg)' }, input.theme, 'brand');
    },
    other: {
      gdsBrandThemeId: themeId,
      gdsCssVariables: painted,
      ...brandLayoutStructure(axes, opts, themeId),
    },
  };

  const mantineTheme = createPublicBrandTheme({
    flatSurfaces: opts.flatSurfaces,
    overrides: mergeGdsThemeOverrides(opts.overrides ?? {}, brandOverrides),
  });

  const designRuleProfile = resolveEffectiveDesignRuleProfile(null, opts.designRuleProfile);
  checkOverridesAgainstDesignRuleProfile(opts.overrides, designRuleProfile,
    new Set([schemes.light.accent, schemes.dark.accent].map(normalizeColorLiteral)));

  const tokenGraph = buildRoleTokenGraph(schemes, cssVariables);
  return { ...withCssVariables(mantineTheme, painted, extra), tokenGraph, designRuleProfile, contrast: { ok: findings.length === 0, findings } };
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
    fontFamily: createGdsFontStack(fonts.body),
    headings: {
      fontFamily: createGdsFontStack(fonts.display, 'serif'),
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

  const given = readCssVariableOptions(options.cssVariables);
  const extra = { ...completeStorefrontCssVariables({ ...cssVariables, ...given }), ...given };
  assertReplacedContrast('Harbor', { ...cssVariables, ...extra }, extra);

  return { ...withCssVariables(mantineTheme, cssVariables, extra), tokenGraph, designRuleProfile };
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
    fontFamily: createGdsFontStack(fonts.body),
    headings: {
      fontFamily: createGdsFontStack(fonts.display),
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

  const given = readCssVariableOptions(options.cssVariables);
  const extra = { ...completeStorefrontCssVariables({ ...cssVariables, ...given }), ...given };
  assertReplacedContrast('Ochre', { ...cssVariables, ...extra }, extra);

  return { ...withCssVariables(mantineTheme, cssVariables, extra), tokenGraph, designRuleProfile };
}
