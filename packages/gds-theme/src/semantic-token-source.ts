// The single authoritative source for semantic-role token values.
//
// Both `brand-tokens.ts` and `vibe-themes.ts` consume these values from here, so there is
// no second table to drift from; `verify:token-single-source` fails if one reappears.
//
// Depends on nothing but `color-math`. `vibe-themes.ts` cannot import `brand-tokens.ts`
// directly — that path runs brand-tokens -> token-operations -> vibe-themes and closes a
// cycle. The dependency-free extraction is what makes single-sourcing possible.

import { resolveGdsAccentDarkVariables } from './accent-axis';
import { wcagLuminance } from './wcag';
import { blend, ensureContrast, mixCssColors, parseCssColor, readableForeground, toRgbString } from './color-math';
import { GDS_BRAND_LANE_DENSITY_AXIS, GDS_DEFAULT_SHAPE_AXIS, GDS_DEFAULT_TYPOGRAPHY_AXIS, resolveGdsAxisTokens, type GdsShapeAxis, type GdsThemeAxes } from './axes';
import { HARBOR_IDENTITY } from './presets/identities';
import { emitChartCssVariables } from './chart-tokens';
// Type-only, so this is erased at compile time and creates no runtime cycle. The generic
// lanes derive their roles FROM the atmosphere palette, so the shape has to be visible
// here; the values still live in vibe-themes.ts.
import type { GdsVibeTheme } from './vibe-themes';

/** A 10-step Mantine-style color ramp (index 0 lightest to 9 darkest). */
export type BrandColorRamp = readonly [
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
];

/** Ramp key of the built-in Harbor brand palette (v2 re-base). */
export type ClassUsaColorRampName = 'navy' | 'brand' | 'action' | 'trust' | 'cream' | 'slate';

/** The six Harbor brand ramps keyed by name. */
export type ClassUsaColorRamps = Record<ClassUsaColorRampName, BrandColorRamp>;

/** Ramp key of the built-in Ochre brand palette. */
export type GoldAthleteColorRampName = 'gold' | 'charcoal' | 'crimson' | 'ivory' | 'slate';

/** The five Ochre brand ramps keyed by name. */
export type GoldAthleteColorRamps = Record<GoldAthleteColorRampName, BrandColorRamp>;

/** A governed brand semantic role name; each resolves to a light + dark color pair. */
export type BrandSemanticRole =
  | 'brand.primary'
  | 'brand.primaryPressed'
  | 'brand.accent'
  | 'accent'
  | 'support'
  | 'bg.canvas'
  | 'bg.card'
  | 'bg.page'
  | 'bg.surface'
  | 'bg.inverse'
  | 'border.card'
  | 'text.body'
  | 'text.meta'
  | 'text.primary'
  | 'text.secondary'
  | 'text.onInverse'
  | 'nav.inactiveOnInverse'
  | 'price'
  | 'star'
  | 'state.success'
  | 'state.warning'
  | 'state.danger'
  | 'state.info'
  | 'badge.attention'
  | 'badge.validation'
  | 'badge.info'
  | 'badge.urgencyBg'
  | 'focus.ring'
  | 'control.disabledBg'
  | 'control.disabledText';

// v2 re-base: six role-named ramps replace the retired five (navy/terracotta/sage/cream/
// slate), against `brand-requests/class-usa/class-usa-v2-token-spec.md`. `action[2]` was a
// placeholder in the handoff spec; the spec's own suggested value (`#e8a87c`) is used here.
// Every anchor step matches the spec's "Anchors" table exactly.
export const classUsaDefaultColorRamps: ClassUsaColorRamps = {
  navy: ['#e9eef6', '#cdd8e6', '#a3b6cc', '#7691b0', '#4e6d92', '#2a4a70', '#0f2c4a', '#0c243d', '#0a1d31', '#071626'],
  brand: ['#fdeee6', '#fbd8c6', '#f9bb9c', '#f79c70', '#f68a55', '#f5793b', '#e0641f', '#c25317', '#9e4312', '#7a330d'],
  action: ['#fbe9df', '#f6cdb8', '#e8a87c', '#e08a52', '#d4691f', '#c85307', '#c24a0a', '#a33e07', '#843205', '#652604'],
  trust: ['#eef5f0', '#d8e7dd', '#b6d2c0', '#92bca2', '#71a586', '#5a9370', '#4f8a5b', '#3f6f4a', '#31573a', '#24402b'],
  cream: ['#faf7f1', '#f4eee2', '#ece3d1', '#e3d6bd', '#d9c9a8', '#cdba92', '#bfad80', '#a8946a', '#8a7a57', '#6b5e44'],
  slate: ['#f7f8fa', '#eceef2', '#d9dde4', '#c0c6d0', '#a2aab7', '#848d9c', '#5b6573', '#48505c', '#373d47', '#262b33'],
};

export const goldAthleteDefaultColorRamps: GoldAthleteColorRamps = {
  gold: ['#fbf3df', '#f6e4b8', '#efd189', '#e7bd5c', '#dca733', '#c08a12', '#8a5a00', '#6f4700', '#573700', '#3f2800'],
  charcoal: ['#eef0f2', '#d4d8dd', '#aab1ba', '#7e8894', '#586472', '#39424e', '#232a33', '#1a1f27', '#12161c', '#0a0d12'],
  crimson: ['#fdeceb', '#f9cfcc', '#f0a49e', '#e5776e', '#d64f44', '#b3261e', '#8f1c16', '#711511', '#54100c', '#3a0b08'],
  ivory: ['#fdfbf5', '#fbf7ee', '#f5eeda', '#ede1c2', '#e2d0a4', '#cdb47c', '#a98f57', '#856f42', '#5f4f2f', '#3c311d'],
  slate: ['#f5f6f8', '#e6e9ee', '#ccd2da', '#a9b3bf', '#7f8b9a', '#5a6675', '#414b57', '#323a44', '#232830', '#15181d'],
};

export interface SemanticPair {
  light: string;
  dark: string;
}

// v2 re-base, values from `class-usa-v2-token-spec.md`'s "Semantic tokens" table. The
// light/dark split on `brand.accent`/`accent`: `action[6]` (#c24a0a) carries text on warm
// white/cream, `brand[5]` (#f5793b) carries it on the dark-mode charcoal canvas — neither
// clears WCAG AA in the other scheme, so every value below is independently authored per
// scheme, not a light value reused in dark.
export function deriveClassUsaSemanticTokens(ramps: ClassUsaColorRamps): Record<BrandSemanticRole, SemanticPair> {
  const navy = ramps.navy[6];
  const navyPressed = ramps.navy[9];
  const actionLight = ramps.action[6];
  const brandDark = ramps.brand[5];
  const trustLight = ramps.trust[6];
  const cream = ramps.cream[0];
  const slate = ramps.slate[6];
  const white = '#ffffff';
  const textBody = '#1f3a5c';
  const darkCanvas = '#14171c';
  const darkSurface = '#24282e';

  return {
    'brand.primary': { light: navy, dark: '#f2ede4' },
    'brand.primaryPressed': { light: navyPressed, dark: navyPressed },
    'brand.accent': { light: actionLight, dark: brandDark },
    accent: { light: actionLight, dark: brandDark },
    support: { light: trustLight, dark: '#8fc2a0' },
    'bg.canvas': { light: cream, dark: darkCanvas },
    'bg.card': { light: white, dark: darkSurface },
    'bg.page': { light: cream, dark: darkCanvas },
    'bg.surface': { light: white, dark: darkSurface },
    'bg.inverse': { light: navy, dark: navy },
    'border.card': { light: '#e6e1d8', dark: '#2c323b' },
    'text.body': { light: textBody, dark: '#f2ede4' },
    'text.meta': { light: slate, dark: '#b8bfc9' },
    'text.primary': { light: textBody, dark: '#f2ede4' },
    'text.secondary': { light: slate, dark: '#b8bfc9' },
    'text.onInverse': { light: cream, dark: cream },
    'nav.inactiveOnInverse': { light: 'rgba(250,247,241,0.72)', dark: 'rgba(250,247,241,0.72)' },
    price: { light: '#c78a2c', dark: '#e0a23c' },
    star: { light: actionLight, dark: brandDark },
    'state.success': { light: trustLight, dark: '#8fc2a0' },
    'state.warning': { light: '#a66f1b', dark: '#e0a23c' },
    'state.danger': { light: '#b3261e', dark: '#f2786f' },
    'state.info': { light: '#1d6fa5', dark: '#6fb6e8' },
    'badge.attention': { light: actionLight, dark: brandDark },
    'badge.validation': { light: trustLight, dark: '#8fc2a0' },
    'badge.info': { light: '#f6f1ea', dark: '#232830' },
    'badge.urgencyBg': { light: '#fdede3', dark: '#4a2410' },
    'focus.ring': { light: actionLight, dark: brandDark },
    'control.disabledBg': { light: '#f1efea', dark: '#2c323b' },
    'control.disabledText': { light: '#7a7f88', dark: '#8a919c' },
  };
}

export function deriveGoldAthleteSemanticTokens(ramps: GoldAthleteColorRamps): Record<BrandSemanticRole, SemanticPair> {
  const charcoal = ramps.charcoal[8];
  const charcoalPressed = ramps.charcoal[9];
  const gold = ramps.gold[5];
  const goldSoft = ramps.gold[3];
  const crimson = ramps.crimson[5];
  const crimsonSoft = ramps.crimson[3];
  const ivory = ramps.ivory[1];
  const slate = ramps.slate[6];
  const white = '#ffffff';
  const darkPage = ramps.charcoal[9];
  const darkSurface = '#1f2228';

  return {
    'brand.primary': { light: charcoal, dark: ivory },
    'brand.primaryPressed': { light: charcoalPressed, dark: charcoalPressed },
    'brand.accent': { light: gold, dark: goldSoft },
    accent: { light: gold, dark: goldSoft },
    support: { light: crimson, dark: crimsonSoft },
    'bg.canvas': { light: ivory, dark: darkPage },
    'bg.card': { light: white, dark: darkSurface },
    'bg.page': { light: ivory, dark: darkPage },
    'bg.surface': { light: white, dark: darkSurface },
    'bg.inverse': { light: charcoal, dark: charcoal },
    'border.card': { light: '#ede2c6', dark: '#2b303a' },
    'text.body': { light: charcoal, dark: ivory },
    'text.meta': { light: slate, dark: '#d6c8a6' },
    'text.primary': { light: charcoal, dark: ivory },
    'text.secondary': { light: slate, dark: '#d6c8a6' },
    'text.onInverse': { light: ivory, dark: ivory },
    'nav.inactiveOnInverse': { light: 'rgba(251,247,238,0.72)', dark: 'rgba(251,247,238,0.72)' },
    price: { light: ramps.gold[6], dark: goldSoft },
    star: { light: ramps.gold[6], dark: goldSoft },
    'state.success': { light: '#3f6f2a', dark: '#8fc271' },
    'state.warning': { light: '#8a5a00', dark: '#e0a23c' },
    'state.danger': { light: '#b3261e', dark: '#f2786f' },
    'state.info': { light: charcoal, dark: '#aab1ba' },
    'badge.attention': { light: gold, dark: goldSoft },
    'badge.validation': { light: '#3f6f2a', dark: '#8fc271' },
    'badge.info': { light: '#f5eeda', dark: '#232830' },
    'badge.urgencyBg': { light: '#f9cfcc', dark: '#54100c' },
    'focus.ring': { light: ramps.gold[6], dark: '#efd189' },
    'control.disabledBg': { light: '#e7e2d5', dark: '#2b303a' },
    'control.disabledText': { light: '#77746c', dark: '#8a8f99' },
  };
}

export function cssVarName(role: BrandSemanticRole, mode: 'light' | 'dark'): string {
  const base = `--gds-${role.replace('.', '-')}`;
  return mode === 'light' ? base : `${base}-dark`;
}

export function emitCssVariables(tokens: Record<BrandSemanticRole, SemanticPair>): Record<string, string> {
  const vars: Record<string, string> = {};
  (Object.keys(tokens) as BrandSemanticRole[]).forEach((role) => {
    vars[cssVarName(role, 'light')] = tokens[role].light;
    vars[cssVarName(role, 'dark')] = tokens[role].dark;
  });
  vars['--gds-brand-primary-pressed'] = tokens['brand.primaryPressed'].light;
  vars['--gds-brand-primary-pressed-dark'] = tokens['brand.primaryPressed'].dark;
  vars['--gds-text-on-inverse'] = tokens['text.onInverse'].light;
  vars['--gds-text-on-inverse-dark'] = tokens['text.onInverse'].dark;
  // Derived, never hand-authored: these two lanes bypassed the vibe lanes' ensureContrast
  // derivation, so `support` had no foreground role designed to sit on it. Deriving here
  // means a new brand lane cannot reintroduce the defect by forgetting to pick a value.
  vars['--gds-text-on-support'] = readableForeground(tokens['support'].light, 4.5, tokens['bg.page'].light);
  vars['--gds-text-on-support-dark'] = readableForeground(tokens['support'].dark, 4.5, tokens['bg.page'].dark);
  vars['--gds-brand-accent-action'] = tokens['brand.accent'].light;
  vars['--gds-brand-accent-action-dark'] = tokens['brand.accent'].dark;
  vars['--gds-brand-accent-tint'] = tokens['badge.urgencyBg'].light;
  vars['--gds-brand-accent-tint-dark'] = tokens['badge.urgencyBg'].dark;
  vars['--gds-bg-info-tag'] = tokens['badge.info'].light;
  vars['--gds-bg-info-tag-dark'] = tokens['badge.info'].dark;
  vars['--gds-bg-surface'] = tokens['bg.surface'].light;
  vars['--gds-bg-surface-dark'] = tokens['bg.surface'].dark;
  vars['--gds-text-primary'] = tokens['text.primary'].light;
  vars['--gds-text-primary-dark'] = tokens['text.primary'].dark;
  vars['--gds-text-secondary'] = tokens['text.secondary'].light;
  vars['--gds-text-secondary-dark'] = tokens['text.secondary'].dark;
  // `cssVarName` derives a name by replacing the dot in a role id, leaving the camelCase
  // segment intact — so `brand.primaryPressed` and `text.onInverse` were emitted both as
  // `--gds-brand-primaryPressed` and as the kebab aliases below. The kebab spellings are
  // what consumers read; the camelCase twins were referenced by nothing.
  //
  // Deleted rather than left in place, since an unreferenced token still shows up in the
  // docs and published graph as if it were available. `--gds-control-disabledBg`/
  // `-disabledText` stay camelCase because they are consumed (SemanticButton.tsx).
  delete vars['--gds-brand-primaryPressed'];
  delete vars['--gds-brand-primaryPressed-dark'];
  delete vars['--gds-text-onInverse'];
  delete vars['--gds-text-onInverse-dark'];
  vars['--gds-state-success'] = tokens['state.success'].light;
  vars['--gds-state-success-dark'] = tokens['state.success'].dark;
  // Badge tone pairs are derived from the state colours above, so they cannot disagree
  // with them and no lane can forget to emit them.
  // Consumer brand colours are kept as given; the grey rule applies to GDS presets only.
  Object.assign(vars, emitBadgeToneCssVariables(vars), emitChartCssVariables(vars), emitSurfaceHierarchyCssVariables(vars), emitBrandFillCssVariables(vars));
  return vars;
}

// `createBrandTheme` previously applied these two overrides after calling the emitter, in
// its own function body — a third copy of semantic-role data, so `--gds-brand-accent-action`
// could resolve differently depending on which path painted it.
//
// The lane emitters below are the whole definition of a lane's CSS variables, so a caller
// cannot forget the overrides.

/**
 * The Harbor handoff's radius scale (8 / 12 / 16 / 24 / pill): xs tight chrome, sm controls,
 * md cards, lg large panels, xl pill. Its Mantine radius scale and its `--gds-radius-*` tokens
 * both come from here. Roles match the lane's components: cards and panels on md, buttons on sm.
 */
export const GDS_CLASS_USA_SHAPE_AXIS: GdsShapeAxis = {
  scale: { none: '0', xs: '0.5rem', sm: '0.75rem', md: '1rem', lg: '1.5rem', xl: '624.9375rem', pill: '9999px' },
  roles: { card: 'md', panel: 'md', button: 'sm', badge: 'xl' },
  defaultStep: 'md',
};

/**
 * Ochre's shape: the default scale, with buttons on `xl` and modals on `lg` (the lane's
 * Mantine `defaultRadius: 'lg'`).
 */
export const GDS_GOLD_ATHLETE_SHAPE_AXIS: GdsShapeAxis = {
  scale: GDS_DEFAULT_SHAPE_AXIS.scale,
  roles: { button: 'xl', modal: 'lg' },
  defaultStep: 'md',
};

/** Harbor's translucent app-shell colours; the preset and the brand lane both read them. */
export const GDS_CLASS_USA_SHELL = { light: 'rgba(255, 255, 255, 0.9)', dark: 'rgba(15, 44, 74, 0.9)' } as const;
/** Ochre's translucent app-shell colours; the preset and the brand lane both read them. */
export const GDS_GOLD_ATHLETE_SHELL = { light: 'rgba(255, 255, 255, 0.92)', dark: 'rgba(18, 21, 27, 0.92)' } as const;

/** Cobalt's action blue: the governed Button fill and the light-scheme brand primary role. */
export const GDS_COBALT_PRIMARY = '#2563eb';
/**
 * Cobalt's dark-scheme brand primary: step 4 of the same ramp. Components also set the brand
 * primary as text on the card and canvas, where the action blue measures 2.94:1 in dark.
 */
export const GDS_COBALT_PRIMARY_DARK = '#60a5fa';

/**
 * Cobalt's hand-authored roles: the brand primary is blue in both schemes, not the readable grey
 * the derivation gives every other preset. Its label colour is derived against each value.
 */
export function emitCobaltCssVariables(): Record<string, string> {
  return { '--gds-brand-primary': GDS_COBALT_PRIMARY, '--gds-brand-primary-dark': GDS_COBALT_PRIMARY_DARK };
}

/** Minimum luminance contrast between the card and a raised surface above it (dark scheme). */
export const GDS_SURFACE_STEP_MIN = 1.05;

/**
 * Dark-scheme card separation from the page: the card fill is at least `fill` apart from the
 * canvas, or the card border is at least `border` apart from it (WCAG 1.4.11 non-text
 * contrast). Below both, cards and page read as one flat surface.
 */
export const GDS_DARK_CARD_SEPARATION_MIN = { fill: 1.2, border: 3 } as const;

function opaqueOver(color: string | undefined, backdrop: string): string {
  const top = color ? parseCssColor(color) : null;
  const under = parseCssColor(backdrop);
  if (!top || !under) return backdrop;
  return top.a === 1 ? color! : toRgbString(blend(top, under));
}

/**
 * Surface hierarchy roles, per scheme (`-dark` suffix for dark):
 * - `--gds-bg-sidebar`: the app shell composited opaque over the page, the colour the navbar
 *   paints there; the page itself when the lane has no shell colour.
 * - `--gds-bg-raised`: the card in light; in dark, the card lifted until it is
 *   {@link GDS_SURFACE_STEP_MIN} apart from it.
 * - `--gds-border-subtle`: the card border composited opaque over the card.
 * - `--gds-border-strong`: the subtle border pushed to 3:1 on the card (WCAG 1.4.11).
 *
 * Navigation states on the sidebar:
 * - `--gds-nav-active-bg`: the brand accent at 14% over the sidebar.
 * - `--gds-nav-active-fg`: body text pushed to 4.5:1 on the active background.
 * - `--gds-nav-active-indicator`: the brand accent pushed to 3:1 on both the sidebar and the
 *   active background.
 * - `--gds-nav-hover-bg`: body text at 6% over the sidebar.
 *
 * Cards:
 * - `--gds-listing-highlight`: the brand accent as emphasised text, pushed to 4.5:1 on the card.
 *
 * Message bubbles between people:
 * - `--gds-message-self-bg` / `-fg`: the brand accent at 16% over the card, with body text
 *   pushed to 4.5:1 on it.
 * - `--gds-message-other-bg` / `-fg`: the raised surface, with body text pushed to 4.5:1.
 */
export function emitSurfaceHierarchyCssVariables(base: Record<string, string>, shell?: { light: string; dark: string }): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [suffix, dark] of [['', false], ['-dark', true]] as const) {
    const page = base[`--gds-bg-page${suffix}`] ?? base['--gds-bg-page'] ?? (dark ? '#000000' : '#ffffff');
    const card = base[`--gds-bg-card${suffix}`] ?? base['--gds-bg-card'] ?? page;
    const border = base[`--gds-border-card${suffix}`] ?? base['--gds-border-card'];
    vars[`--gds-bg-sidebar${suffix}`] = opaqueOver(shell ? (dark ? shell.dark : shell.light) : undefined, page);
    vars[`--gds-bg-raised${suffix}`] = dark ? ensureContrast(card, card, GDS_SURFACE_STEP_MIN, true, card) : card;
    const subtle = opaqueOver(border, card);
    vars[`--gds-border-subtle${suffix}`] = subtle;
    vars[`--gds-border-strong${suffix}`] = ensureContrast(subtle, card, 3, dark, card);

    const sidebar = vars[`--gds-bg-sidebar${suffix}`];
    const text = base[`--gds-text-body${suffix}`] ?? base['--gds-text-body'] ?? (dark ? '#ffffff' : '#000000');
    const accent = base[`--gds-brand-accent${suffix}`] ?? base['--gds-brand-accent'] ?? text;
    const activeBg = mixCssColors(accent, sidebar, 0.14, sidebar);
    vars[`--gds-nav-active-bg${suffix}`] = activeBg;
    vars[`--gds-nav-active-fg${suffix}`] = ensureContrast(text, activeBg, 4.5, dark, activeBg);
    vars[`--gds-nav-active-indicator${suffix}`] = ensureContrast(ensureContrast(accent, sidebar, 3, dark, sidebar), activeBg, 3, dark, activeBg);
    vars[`--gds-nav-hover-bg${suffix}`] = mixCssColors(text, sidebar, 0.06, sidebar);

    vars[`--gds-listing-highlight${suffix}`] = ensureContrast(accent, card, 4.5, dark, card);

    const selfBg = mixCssColors(accent, card, 0.16, card);
    const otherBg = vars[`--gds-bg-raised${suffix}`];
    vars[`--gds-message-self-bg${suffix}`] = selfBg;
    vars[`--gds-message-self-fg${suffix}`] = ensureContrast(text, selfBg, 4.5, dark, selfBg);
    vars[`--gds-message-other-bg${suffix}`] = otherBg;
    vars[`--gds-message-other-fg${suffix}`] = ensureContrast(text, otherBg, 4.5, dark, otherBg);
  }
  return vars;
}

/**
 * Brand fill roles, per scheme (`-dark` suffix for dark):
 * - `--gds-bg-brand` / `--gds-text-on-brand`: a brand-coloured area and the text on it at 4.5:1. The
 *   fill stands 3:1 off the page and the card.
 * - `--gds-inverse-action` / `--gds-inverse-action-fg`: a brand-coloured control on the dark
 *   `--gds-bg-inverse`, lightened until it stands 3:1 off it, and its label at 4.5:1.
 *
 * `fill` is the lane's action colour; without it the brand primary role is used.
 */
export function emitBrandFillCssVariables(base: Record<string, string>, fill?: { light: string; dark: string }): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [suffix, dark] of [['', false], ['-dark', true]] as const) {
    const role = (name: string, fallback: string) => base[`${name}${suffix}`] ?? base[name] ?? fallback;
    const page = role('--gds-bg-page', dark ? '#000000' : '#ffffff');
    const card = opaqueOver(role('--gds-bg-card', page), page);
    const inverse = role('--gds-bg-inverse', '#000000');
    let brand = opaqueOver(fill ? (dark ? fill.dark : fill.light) : role('--gds-brand-primary', card), page);
    for (const surface of [page, card, page]) brand = ensureContrast(brand, surface, 3, dark, surface);
    const action = ensureContrast(brand, inverse, 3, true, inverse);
    vars[`--gds-bg-brand${suffix}`] = brand;
    vars[`--gds-text-on-brand${suffix}`] = readableForeground(brand, 4.5, page);
    vars[`--gds-inverse-action${suffix}`] = action;
    vars[`--gds-inverse-action-fg${suffix}`] = readableForeground(action, 4.5, inverse);
  }
  return vars;
}

/**
 * The colours that go with a theme's own poster badge, product art ground or page band and that `vars`
 * lacks, per scheme. A theme without these settings gets none, and the style sheet derives them.
 *
 * - `--gds-poster-badge-fg`: text on the badge, 4.5:1. Set alone, its fill is the accent.
 * - `--gds-product-art-line`: the outline of a pack, moved until it stands 3:1 off the ground.
 * - `--gds-page-band-muted`: secondary text on the band, 4.5:1. A band colour set for the light scheme only
 *   gets the brand tint of the style sheet in the dark one.
 */
export function completeStorefrontCssVariables(vars: Record<string, string>): Record<string, string> {
  const added: Record<string, string> = {};
  for (const suffix of ['', '-dark']) {
    const role = (name: string, fallback: string) => vars[`${name}${suffix}`] ?? vars[name] ?? fallback;
    const set = (name: string, value: string) => { if (vars[`${name}${suffix}`] === undefined) added[`${name}${suffix}`] = value; };
    const page = role('--gds-bg-page', suffix ? '#000000' : '#ffffff');
    const badge = vars[`--gds-poster-badge-bg${suffix}`];
    if (badge) set('--gds-poster-badge-fg', readableForeground(badge, 4.5, page));
    else if (!vars['--gds-poster-badge-bg'] && role('--gds-poster-badge-fg', '')) set('--gds-poster-badge-bg', role('--gds-brand-accent', page));
    const ground = vars[`--gds-product-art-bg${suffix}`];
    if (ground) set('--gds-product-art-line', ensureContrast(role('--gds-bg-inverse', '#000000'), ground, 3, luminanceOf(ground) < 0.18, ground));
    if (suffix && vars['--gds-page-band-bg']) set('--gds-page-band-bg', mixCssColors(role('--gds-bg-brand', page), page, 0.1, page));
    const band = vars[`--gds-page-band-bg${suffix}`] ?? added[`--gds-page-band-bg${suffix}`];
    if (band) {
      const text = role('--gds-text-primary', suffix ? '#ffffff' : '#000000');
      set('--gds-page-band-muted', ensureContrast(mixCssColors(text, band, 0.8, band), band, 4.5, luminanceOf(text) > luminanceOf(band), band));
    }
  }
  return added;
}

/** Every axis the Harbor preset declares; the preset and its emitted variable set read this one value. */
export const GDS_HARBOR_AXES: GdsThemeAxes = { shape: GDS_CLASS_USA_SHAPE_AXIS, density: GDS_BRAND_LANE_DENSITY_AXIS, ...HARBOR_IDENTITY };

/** Every axis the Ochre preset declares; the preset and its emitted variable set read this one value. */
export const GDS_OCHRE_AXES: GdsThemeAxes = {
  shape: GDS_GOLD_ATHLETE_SHAPE_AXIS,
  density: GDS_BRAND_LANE_DENSITY_AXIS,
  // Bogart and Garet are licensed faces a consumer installs; the preset renders their open fallbacks.
  type: {
    ...GDS_DEFAULT_TYPOGRAPHY_AXIS,
    lanes: { display: 'archivo', body: 'inter', mono: 'inter' },
    headings: {
      h1: { size: '2.375rem', lineHeight: 1.12, weight: 800 },
      h2: { size: '1.75rem', lineHeight: 1.2, weight: 700 },
      h3: { size: '1.25rem', lineHeight: 1.25, weight: 700 },
    },
    treatments: { button: { weight: 'bold' } },
  },
  surface: { controlStrokeWidth: '2px' },
};

/** The named lanes paint their buttons with the accent action colour, so it is their brand fill. */
const accentActionFill = (vars: Record<string, string>) => ({ light: vars['--gds-brand-accent-action'], dark: vars['--gds-brand-accent-action-dark'] });

/** Complete `--gds-*` variable set for the Harbor lane. */
export function emitClassUsaCssVariables(ramps: ClassUsaColorRamps, axes: GdsThemeAxes = GDS_HARBOR_AXES): Record<string, string> {
  // Axis tokens are part of a lane's complete variable set. Emitting them only on the
  // document path would leave the two consumption paths with different key sets.
  const vars = { ...resolveGdsAxisTokens(axes, 'harbor'), ...resolveGdsAccentDarkVariables(axes?.accent, 'harbor'), ...emitCssVariables(deriveClassUsaSemanticTokens(ramps)) };
  vars['--gds-brand-accent-action'] = ramps.action[6];
  vars['--gds-brand-accent-action-dark'] = ramps.brand[5];
  // These overrides land after `emitCssVariables` already derived the badge foregrounds, so
  // a foreground computed against the pre-override fill is stale. Re-deriving is idempotent
  // and cannot fall out of step with an override again.
  // A brand primary or state info equal to the body text colour takes the readable grey (#970).
  const greyed = applyGdsGreyWhenText(vars);
  return { ...greyed, ...emitChartCssVariables(greyed), ...emitSurfaceHierarchyCssVariables(greyed, GDS_CLASS_USA_SHELL), ...emitBrandFillCssVariables(greyed, accentActionFill(greyed)) };
}

/** Complete `--gds-*` variable set for the Ochre lane. */
export function emitGoldAthleteCssVariables(ramps: GoldAthleteColorRamps, axes: GdsThemeAxes = GDS_OCHRE_AXES): Record<string, string> {
  const vars = { ...resolveGdsAxisTokens(axes, 'ochre'), ...resolveGdsAccentDarkVariables(axes?.accent, 'ochre'), ...emitCssVariables(deriveGoldAthleteSemanticTokens(ramps)) };
  vars['--gds-brand-accent-action'] = ramps.gold[6];
  vars['--gds-brand-accent-action-dark'] = ramps.gold[3];
  // These overrides land after `emitCssVariables` already derived the badge foregrounds, so
  // a foreground computed against the pre-override fill is stale. Re-deriving is idempotent
  // and cannot fall out of step with an override again.
  // A brand primary or state info equal to the body text colour takes the readable grey (#970).
  const greyed = applyGdsGreyWhenText(vars);
  return { ...greyed, ...emitChartCssVariables(greyed), ...emitSurfaceHierarchyCssVariables(greyed, GDS_GOLD_ATHLETE_SHELL), ...emitBrandFillCssVariables(greyed, accentActionFill(greyed)) };
}


// Fixed, non-preset-tinted anchors for the three "alarm" state colors. Verified
// against the two hand-authored presets: `state-danger`/`state-danger-dark` and
// `state-warning-dark` are byte-identical between `class-usa` and `gold-athlete`
// (`#b3261e`/`#f2786f` and `#e0a23c` respectively) — i.e. those roles were never
// preset-tinted to begin with, so the derivation below doesn't tint them either.
const UNIVERSAL_SUCCESS = '#1f8a4c';
const UNIVERSAL_WARNING = '#b45309';
const UNIVERSAL_WARNING_DARK = '#e0a23c';
const UNIVERSAL_DANGER = '#b3261e';
const UNIVERSAL_DANGER_DARK = '#f2786f';

/** Nudges `candidate` toward black/white (in sRGB, matching the runtime `color-mix(in srgb, ...)`) until it clears `minRatio` against `background`, or gives up after 16 steps. */
function toRgba(hexOrRgb: string, alpha: number): string {
  const parsed = parseCssColor(hexOrRgb);
  if (!parsed) {
    return hexOrRgb;
  }
  return `rgba(${Math.round(parsed.r)}, ${Math.round(parsed.g)}, ${Math.round(parsed.b)}, ${alpha})`;
}

/**
 * Derives the full `--gds-*` semantic role variable set (the same 33-role schema
 * hand-authored for `class-usa`/`gold-athlete`) for any vibe theme that doesn't define one
 * of its own, so badges and other semantic-role consumers get a real per-preset color
 * everywhere instead of falling through to the 12 generic `--gds-vibe-*` variables. Several
 * roles reuse an already-WCAG-safe vibe field directly (e.g. `text-body` = `textLight`);
 * the rest are mixed from the preset's own hue and pushed toward black/white with
 * {@link ensureContrast} until they clear WCAG AA/non-text-AA against their background.
 */
/**
 * The readable grey brand primary and state info use instead of the body text colour, which
 * reads as text rather than as a control: the preset's muted text colour at 4.5:1 on the light
 * card, and the same grey lifted only until it clears 4.5:1 on the dark card.
 */
export function deriveGdsReadableGrey(muted: string, card: string, cardDark: string): { light: string; dark: string } {
  const light = ensureContrast(muted, card, 4.5, false, card);
  return { light, dark: ensureContrast(light, cardDark, 4.5, true, cardDark) };
}

/** Roles painted with the readable grey whenever they would otherwise be the body text colour. */
export const GDS_GREY_WHEN_TEXT_ROLES = ['--gds-brand-primary', '--gds-state-info'] as const;

/**
 * Replaces any {@link GDS_GREY_WHEN_TEXT_ROLES} value equal to that scheme's body text colour
 * with the readable grey, then re-derives the badge pairs that depend on it.
 */
export function applyGdsGreyWhenText(vars: Record<string, string>): Record<string, string> {
  const card = vars['--gds-bg-card'] ?? '#ffffff';
  const cardDark = vars['--gds-bg-card-dark'] ?? card;
  const grey = deriveGdsReadableGrey(vars['--gds-text-meta'] ?? vars['--gds-text-body'] ?? '#64748b', card, cardDark);
  const out = { ...vars };
  for (const role of GDS_GREY_WHEN_TEXT_ROLES) {
    if (out[role] !== undefined && out[role] === out['--gds-text-body']) out[role] = grey.light;
    if (out[`${role}-dark`] !== undefined && out[`${role}-dark`] === out['--gds-text-body-dark']) out[`${role}-dark`] = grey.dark;
  }
  return { ...out, ...emitBadgeToneCssVariables(out) };
}

/**
 * The card surface a preset declares for a scheme, when it is opaque: `surfaceLight` or
 * `surfaceDark` if it parses with alpha 1, otherwise `undefined`. A translucent colour has no
 * contrast ratio of its own, so only an opaque one can become the card role.
 */
export function getGdsVibeCardSurface(vibe: Pick<GdsVibeTheme, 'surfaceLight' | 'surfaceDark'>, scheme: 'light' | 'dark'): string | undefined {
  const value = scheme === 'dark' ? vibe.surfaceDark : vibe.surfaceLight;
  const parsed = typeof value === 'string' ? parseCssColor(value) : null;
  return parsed && parsed.a === 1 ? value : undefined;
}

export function deriveVibeSemanticCssVariables(vibe: GdsVibeTheme): Record<string, string> {
  const accentLight = ensureContrast(vibe.accent, vibe.canvasLight, 3, false, vibe.canvasLight);
  const accentDark = ensureContrast(mixCssColors(vibe.accent, '#ffffff', 0.75, vibe.canvasDark), vibe.canvasDark, 3, true, vibe.canvasDark);
  const accentAction = ensureContrast(mixCssColors(vibe.accent, '#000000', 0.75, vibe.canvasLight), vibe.canvasLight, 4.5, false, vibe.canvasLight);
  const accentActionDark = ensureContrast(
    ensureContrast(mixCssColors(vibe.accent, '#ffffff', 0.75, vibe.canvasDark), vibe.canvasDark, 4.5, true, vibe.canvasDark),
    getGdsVibeCardSurface(vibe, 'dark') ?? mixCssColors(vibe.canvasDark, '#ffffff', 0.88, vibe.canvasDark), 4.5, true, vibe.canvasDark,
  );

  const successLight = ensureContrast(mixCssColors(UNIVERSAL_SUCCESS, vibe.primary, 0.75, vibe.canvasLight), vibe.canvasLight, 3, false, vibe.canvasLight);
  const successDark = ensureContrast(mixCssColors(UNIVERSAL_SUCCESS, '#ffffff', 0.55, vibe.canvasDark), vibe.canvasDark, 3, true, vibe.canvasDark);
  const warningLight = ensureContrast(mixCssColors(UNIVERSAL_WARNING, vibe.primary, 0.75, vibe.canvasLight), vibe.canvasLight, 3, false, vibe.canvasLight);

  // An opaque declared surface is the card; otherwise white in light and the canvas mixed 12%
  // toward white in dark.
  const bgCardLight = getGdsVibeCardSurface(vibe, 'light') ?? '#ffffff';
  const bgCardDark = getGdsVibeCardSurface(vibe, 'dark') ?? mixCssColors(vibe.canvasDark, '#ffffff', 0.88, vibe.canvasDark);
  // Brand primary and state info are controls and status fills, not text: the body text
  // colour would read as text, so both take the preset's readable grey.
  const grey = deriveGdsReadableGrey(vibe.mutedLight, bgCardLight, bgCardDark);
  // The accent focus role clears the 3:1 non-text minimum on the card as well as the page.
  const focusRingLight = ensureContrast(accentAction, bgCardLight, 3, false, vibe.canvasLight);
  const focusRingDark = ensureContrast(accentDark, bgCardDark, 3, true, vibe.canvasDark);
  const navInactiveOnInverse = toRgba(vibe.textDark, 0.72);

  const badgeInfoLight = mixCssColors(vibe.canvasLight, vibe.textLight, 0.92, vibe.canvasLight);
  const badgeInfoDark = mixCssColors(vibe.canvasDark, vibe.textDark, 0.85, vibe.canvasDark);
  const badgeUrgencyBgLight = mixCssColors('#ffffff', UNIVERSAL_DANGER, 0.85, vibe.canvasLight);
  const badgeUrgencyBgDark = mixCssColors(vibe.canvasDark, UNIVERSAL_DANGER, 0.75, vibe.canvasDark);

  const controlDisabledBgLight = mixCssColors(vibe.canvasLight, vibe.mutedLight, 0.85, vibe.canvasLight);
  const controlDisabledBgDark = mixCssColors(vibe.canvasDark, vibe.mutedDark, 0.75, vibe.canvasDark);

  const supportLight = mixCssColors(vibe.mutedLight, accentLight, 0.6, vibe.canvasLight);
  const supportDark = mixCssColors(vibe.mutedDark, accentDark, 0.6, vibe.canvasDark);
  // `support` is a background the theme picks freely, so neither a light nor a dark
  // foreground can be assumed across every preset and both schemes; derive it.
  const textOnSupportLight = readableForeground(supportLight, 4.5, vibe.canvasLight);
  const textOnSupportDark = readableForeground(supportDark, 4.5, vibe.canvasDark);

  const derived: Record<string, string> = {
    '--gds-brand-primary': grey.light,
    '--gds-brand-primary-dark': grey.dark,
    '--gds-brand-primary-pressed': vibe.canvasDark,
    '--gds-brand-primary-pressed-dark': vibe.canvasDark,
    '--gds-brand-accent': accentLight,
    '--gds-brand-accent-dark': accentDark,
    '--gds-brand-accent-action': accentAction,
    '--gds-brand-accent-action-dark': accentActionDark,
    '--gds-accent': accentLight,
    '--gds-accent-dark': accentDark,
    '--gds-support': supportLight,
    '--gds-support-dark': supportDark,
    '--gds-text-on-support': textOnSupportLight,
    '--gds-text-on-support-dark': textOnSupportDark,
    '--gds-bg-canvas': vibe.canvasLight,
    '--gds-bg-canvas-dark': vibe.canvasDark,
    '--gds-bg-card': bgCardLight,
    '--gds-bg-card-dark': bgCardDark,
    '--gds-bg-page': vibe.canvasLight,
    '--gds-bg-page-dark': vibe.canvasDark,
    '--gds-bg-surface': bgCardLight,
    '--gds-bg-surface-dark': bgCardDark,
    '--gds-bg-inverse': vibe.textLight,
    '--gds-bg-inverse-dark': vibe.textLight,
    '--gds-border-card': vibe.borderLight,
    '--gds-border-card-dark': vibe.borderDark,
    '--gds-text-body': vibe.textLight,
    '--gds-text-body-dark': vibe.textDark,
    '--gds-text-meta': vibe.mutedLight,
    '--gds-text-meta-dark': vibe.mutedDark,
    '--gds-text-primary': vibe.textLight,
    '--gds-text-primary-dark': vibe.textDark,
    '--gds-text-secondary': vibe.mutedLight,
    '--gds-text-secondary-dark': vibe.mutedDark,
    '--gds-text-on-inverse': vibe.textDark,
    '--gds-text-on-inverse-dark': vibe.textDark,
    '--gds-nav-inactiveOnInverse': navInactiveOnInverse,
    '--gds-nav-inactiveOnInverse-dark': navInactiveOnInverse,
    '--gds-price': accentLight,
    '--gds-price-dark': accentDark,
    '--gds-star': accentLight,
    '--gds-star-dark': accentDark,
    '--gds-state-success': successLight,
    '--gds-state-success-dark': successDark,
    '--gds-state-warning': warningLight,
    '--gds-state-warning-dark': UNIVERSAL_WARNING_DARK,
    '--gds-state-danger': UNIVERSAL_DANGER,
    '--gds-state-danger-dark': UNIVERSAL_DANGER_DARK,
    '--gds-state-info': grey.light,
    '--gds-state-info-dark': grey.dark,
    '--gds-badge-attention': accentLight,
    '--gds-badge-attention-dark': accentDark,
    '--gds-badge-validation': successLight,
    '--gds-badge-validation-dark': successDark,
    '--gds-badge-info': badgeInfoLight,
    '--gds-badge-info-dark': badgeInfoDark,
    '--gds-badge-urgencyBg': badgeUrgencyBgLight,
    '--gds-badge-urgencyBg-dark': badgeUrgencyBgDark,
    '--gds-bg-info-tag': badgeInfoLight,
    '--gds-bg-info-tag-dark': badgeInfoDark,
    '--gds-brand-accent-tint': badgeUrgencyBgLight,
    '--gds-brand-accent-tint-dark': badgeUrgencyBgDark,
    '--gds-focus-ring': focusRingLight,
    '--gds-focus-ring-dark': focusRingDark,
    '--gds-control-disabledBg': controlDisabledBgLight,
    '--gds-control-disabledBg-dark': controlDisabledBgDark,
    '--gds-control-disabledText': vibe.mutedLight,
    '--gds-control-disabledText-dark': vibe.mutedDark,
  };
  // Badge tone pairs are derived from the state colours above, so they cannot disagree
  // with them and no lane can forget to emit them.
  Object.assign(derived, emitBadgeToneCssVariables(derived), emitChartCssVariables(derived), emitSurfaceHierarchyCssVariables(derived, { light: vibe.shellLight, dark: vibe.shellDark }), emitBrandFillCssVariables(derived, { light: vibe.primary, dark: vibe.primary }));
  return resolveGdsStateRoles(derived, vibe.states, (vibe as { id?: string }).id ?? vibe.label);
}


/**
 * Badge tone pairs with computed foregrounds.
 *
 * A fixed foreground must never pair with a variable background. The foreground is derived
 * against the background it actually lands on, per preset, per scheme.
 */
const BADGE_TONES = ['success', 'warning', 'danger', 'info'] as const;

/** A state role a preset can colour. */
export type GdsStateRole = (typeof BADGE_TONES)[number];

/** A supplied state colour per scheme: the fill colour and, optionally, the colour of text in that state. */
export type GdsStateHue = Partial<Record<'light' | 'dark', { base: string; text?: string }>>;

/** The state colours a preset supplies; an omitted role or scheme keeps the derived value. */
export type GdsStateHues = Partial<Record<GdsStateRole, GdsStateHue>>;

/** A supplied state colour that is not a measurable literal, or names an unknown role or scheme. */
export class GdsStateHueError extends Error {
  readonly presetId: string;
  readonly role: string;
  readonly scheme: string;
  readonly value: unknown;

  constructor(presetId: string, role: string, scheme: string, value: unknown) {
    super(`Preset "${presetId}" supplies an invalid ${scheme} ${role} state colour: "${String(value)}". Use a literal colour for success, warning, danger or info, in light or dark.`);
    this.name = 'GdsStateHueError';
    this.presetId = presetId;
    this.role = role;
    this.scheme = scheme;
    this.value = value;
  }
}

/**
 * Applies supplied state colours to a lane's roles: each supplied value is used verbatim, and the
 * badge, chart and state-text roles are derived from the result.
 */
export function resolveGdsStateRoles(vars: Record<string, string>, states: GdsStateHues | undefined, presetId: string): Record<string, string> {
  if (!states) return vars;
  const supplied: Record<string, string> = {};
  const text: Record<string, string> = {};
  for (const [role, hue] of Object.entries(states)) {
    for (const [scheme, value] of Object.entries(hue ?? {})) {
      const known = (BADGE_TONES as readonly string[]).includes(role) && (scheme === 'light' || scheme === 'dark');
      for (const colour of [value?.base, ...(value?.text === undefined ? [] : [value.text])]) {
        if (!known || typeof colour !== 'string' || !parseCssColor(colour)) throw new GdsStateHueError(presetId, role, scheme, colour);
      }
      const suffix = scheme === 'dark' ? '-dark' : '';
      supplied[`--gds-state-${role}${suffix}`] = value!.base;
      if (role === 'success') supplied[`--gds-badge-validation${suffix}`] = value!.base;
      if (value!.text !== undefined) text[`--gds-state-${role}-text${suffix}`] = value!.text;
    }
  }
  const merged = { ...vars, ...supplied };
  return { ...merged, ...emitBadgeToneCssVariables(merged), ...emitChartCssVariables(merged), ...text };
}

export function emitBadgeToneCssVariables(base: Record<string, string>): Record<string, string> {
  const vars: Record<string, string> = {};
  const page = base['--gds-bg-page'] ?? '#ffffff';
  const card = base['--gds-bg-card'] ?? page;
  const pageDark = base['--gds-bg-page-dark'] ?? '#000000';
  const cardDark = base['--gds-bg-card-dark'] ?? pageDark;

  for (const tone of BADGE_TONES) {
    for (const [suffix, surface] of [['', card], ['-dark', cardDark]] as const) {
      const solid = base[`--gds-state-${tone}${suffix}`];
      if (!solid) continue;

      // SOLID lane: the badge is filled with the state colour.
      // STATE TEXT: the state colour moved only as far as text on the card needs.
      vars[`--gds-state-${tone}-text${suffix}`] = ensureContrast(solid, surface, 4.5, suffix === '-dark', surface);

      vars[`--gds-badge-solid-${tone}${suffix}`] = solid;
      vars[`--gds-badge-solid-${tone}-fg${suffix}`] = readableForeground(solid, 4.5, surface);

      // SOFT lane: a tint of the state colour over the card surface. Mixing against a real
      // surface rather than using alpha produces an opaque colour whose contrast can
      // actually be computed — an rgba tint cannot be.
      const tint = mixCssColors(solid, surface, 0.16, surface);
      vars[`--gds-badge-soft-${tone}${suffix}`] = tint;
      vars[`--gds-badge-soft-${tone}-fg${suffix}`] = readableForeground(tint, 4.5, surface);
    }
  }

  // Brand fills used as badge backgrounds get a derived foreground too — a fixed foreground
  // on a themeable fill is the same defect wherever it appears.
  for (const fill of ['--gds-brand-primary', '--gds-brand-accent', '--gds-brand-accent-action', '--gds-bg-info-tag', '--gds-brand-accent-tint', '--gds-badge-validation']) {
    for (const [suffix, surface] of [['', card], ['-dark', cardDark]]) {
      const value = base[`${fill}${suffix}`] ?? base[fill];
      if (!value) continue;
      vars[`${fill}-fg${suffix}`] = readableForeground(value, 4.5, surface);
    }
  }

  // PRIMARY is not a state colour either; only its tint is derived here, from the brand fill.
  for (const [suffix, surface] of [['', card], ['-dark', cardDark]] as const) {
    const primary = base[`--gds-brand-primary${suffix}`] ?? base['--gds-brand-primary'];
    if (!primary) continue;
    const tint = mixCssColors(primary, surface, 0.16, surface);
    vars[`--gds-badge-soft-primary${suffix}`] = tint;
    vars[`--gds-badge-soft-primary-fg${suffix}`] = readableForeground(tint, 4.5, surface);
  }

  // NEUTRAL is not a state colour; it is the card surface itself with a governed border.
  for (const [suffix, surface] of [['', card], ['-dark', cardDark]] as const) {
    vars[`--gds-badge-soft-neutral${suffix}`] = surface;
    vars[`--gds-badge-soft-neutral-fg${suffix}`] = readableForeground(surface, 4.5, surface);
    // SOLID neutral is a real neutral fill, not the card surface — its consumer is the count
    // badge, which must read as an object sitting on the card. Its foreground is derived
    // like every other tone.
    const neutralFill = base[`--gds-text-meta${suffix}`] ?? base['--gds-text-meta'] ?? surface;
    vars[`--gds-badge-solid-neutral${suffix}`] = neutralFill;
    vars[`--gds-badge-solid-neutral-fg${suffix}`] = readableForeground(neutralFill, 4.5, surface);
  }
  return vars;
}

/**
 * One brand role: a colour, a 10-step ramp whose step at `primaryShade` is painted, or a
 * separate value per scheme.
 */
export type GdsBrandRoleValue = string | readonly string[] | { light: string | readonly string[]; dark: string | readonly string[] };

/** The colours of a custom brand by role. Only `primary`, `page` and `text` are required. */
export interface GdsBrandRoles {
  primary: GdsBrandRoleValue;
  page: GdsBrandRoleValue;
  text: GdsBrandRoleValue;
  accent?: GdsBrandRoleValue;
  success?: GdsBrandRoleValue;
  warning?: GdsBrandRoleValue;
  danger?: GdsBrandRoleValue;
  info?: GdsBrandRoleValue;
  neutral?: GdsBrandRoleValue;
  surface?: GdsBrandRoleValue;
  textSecondary?: GdsBrandRoleValue;
  /** Fill of the round badge on `EditorialHero layout="poster"`; its text is white or black at 4.5:1. Defaults to `accent`. */
  posterBadge?: GdsBrandRoleValue;
  /** Ground behind a framed `GdsProductArt`. Defaults to a light tint of `accent` on the page. */
  productArtGround?: GdsBrandRoleValue;
  /**
   * Ground of a `PageBand`, under the theme's `text`, which must be readable on it at 4.5:1. Defaults to a light
   * tint of `primary` on the page. One colour of a light brand is for the light scheme; the dark scheme keeps the tint.
   */
  pageBand?: GdsBrandRoleValue;
}

/** Every role resolved to one colour for one scheme. `success`, `warning` and `info` stay unset when omitted. */
export interface GdsBrandSchemeColors {
  primary: string;
  accent: string;
  page: string;
  surface: string;
  text: string;
  textSecondary: string;
  neutral: string;
  danger: string;
  success?: string;
  warning?: string;
  info?: string;
  posterBadge?: string;
  productArtGround?: string;
  pageBand?: string;
}

function luminanceOf(color: string): number {
  const parsed = parseCssColor(color);
  return parsed ? wcagLuminance(parsed) : 0;
}

function roleColor(value: GdsBrandRoleValue | undefined, scheme: 'light' | 'dark', step: number): string | undefined {
  if (value === undefined) return undefined;
  const scoped = typeof value === 'string' || Array.isArray(value) ? value : (value as { light: string | readonly string[]; dark: string | readonly string[] })[scheme];
  return typeof scoped === 'string' ? scoped : (scoped as readonly string[])[step];
}

const isSchemePair = (value: GdsBrandRoleValue | undefined) => typeof value === 'object' && !Array.isArray(value);

/**
 * Resolves the roles to one colour each per scheme. A single value serves both schemes for the
 * brand and state colours. For `page`, `surface`, `text` and `textSecondary` of a light brand, the
 * dark scheme is derived from `text` and `page`; a brand whose page is darker than its text keeps
 * its values in both.
 */
export function resolveGdsBrandSchemeColors(roles: GdsBrandRoles, shade: { light: number; dark: number }): { light: GdsBrandSchemeColors; dark: GdsBrandSchemeColors } {
  const lightPage = roleColor(roles.page, 'light', shade.light)!;
  const lightText = roleColor(roles.text, 'light', shade.light)!;
  const darkBrand = luminanceOf(lightPage) < luminanceOf(lightText);
  const derivedDarkPage = darkBrand ? lightPage : mixCssColors(lightText, '#000000', 0.4, lightPage);

  const scheme = (mode: 'light' | 'dark'): GdsBrandSchemeColors => {
    const dark = mode === 'dark';
    const step = shade[mode];
    const given = (value: GdsBrandRoleValue | undefined) => (!dark || darkBrand || isSchemePair(value) ? roleColor(value, mode, step) : undefined);
    const page = given(roles.page) ?? derivedDarkPage;
    const text = given(roles.text) ?? ensureContrast(lightPage, page, 7, true, page);
    const isDark = luminanceOf(page) < luminanceOf(text);
    const surface = given(roles.surface) ?? (isDark ? mixCssColors(text, page, 0.06, page) : mixCssColors('#ffffff', page, 0.6, page));
    const textSecondary = given(roles.textSecondary) ?? ensureContrast(mixCssColors(text, page, 0.72, page), surface, 4.5, isDark, surface);
    const primary = roleColor(roles.primary, mode, step)!;
    return {
      page,
      text,
      surface,
      textSecondary,
      primary,
      accent: roleColor(roles.accent, mode, step) ?? primary,
      neutral: roleColor(roles.neutral, mode, step) ?? textSecondary,
      danger: roleColor(roles.danger, mode, step) ?? (dark ? UNIVERSAL_DANGER_DARK : UNIVERSAL_DANGER),
      success: roleColor(roles.success, mode, step),
      warning: roleColor(roles.warning, mode, step),
      info: roleColor(roles.info, mode, step),
      posterBadge: roleColor(roles.posterBadge, mode, step),
      productArtGround: roleColor(roles.productArtGround, mode, step),
      pageBand: given(roles.pageBand),
    };
  };
  return { light: scheme('light'), dark: scheme('dark') };
}

/** A 10-step ramp holding each anchor verbatim at its index, mixed toward white below and black above. */
export function deriveGdsColorRamp(anchors: ReadonlyArray<readonly [index: number, color: string]>): string[] {
  const sorted = [...anchors].sort((a, b) => a[0] - b[0]).filter((anchor, i, all) => i === 0 || anchor[0] !== all[i - 1][0]);
  const [firstIndex, first] = sorted[0];
  const [lastIndex, last] = sorted[sorted.length - 1];
  return Array.from({ length: 10 }, (_, index) => {
    const exact = sorted.find(([at]) => at === index);
    if (exact) return exact[1];
    if (index < firstIndex) return mixCssColors(first, '#ffffff', (index + 1) / (firstIndex + 1), first);
    if (index > lastIndex) return mixCssColors(last, '#000000', 1 - ((index - lastIndex) / (10 - lastIndex)) * 0.6, last);
    const upper = sorted.findIndex(([at]) => at > index);
    const [fromIndex, from] = sorted[upper - 1];
    const [toIndex, to] = sorted[upper];
    return mixCssColors(to, from, (index - fromIndex) / (toIndex - fromIndex), from);
  });
}

/** The `--gds-*` colour set of a role-keyed brand, with the same names as the named brand lanes. */
export function deriveRoleSemanticCssVariables(light: GdsBrandSchemeColors, dark: GdsBrandSchemeColors): Record<string, string> {
  const hairline = (s: GdsBrandSchemeColors) => mixCssColors(s.neutral, s.surface, 0.2, s.surface);
  const vars = deriveVibeSemanticCssVariables({
    primary: light.primary,
    accent: light.accent,
    canvasLight: light.page,
    canvasDark: dark.page,
    surfaceLight: light.surface,
    surfaceDark: dark.surface,
    borderLight: hairline(light),
    borderDark: hairline(dark),
    textLight: light.text,
    textDark: dark.text,
    mutedLight: light.textSecondary,
    mutedDark: dark.textSecondary,
    shellLight: light.surface,
    shellDark: dark.surface,
  } as GdsVibeTheme);

  // The inverse surface is dark in both schemes. The text colour of a dark brand is not, so its
  // inverse surface is a step up from its panels.
  if (luminanceOf(light.page) < luminanceOf(light.text)) {
    vars['--gds-bg-inverse'] = vars['--gds-bg-inverse-dark'] = mixCssColors(light.text, light.surface, 0.12, light.surface);
  }
  for (const [suffix, s, isDark] of [['', light, false], ['-dark', dark, true]] as const) {
    const set = (name: string, value: string) => { vars[`${name}${suffix}`] = value; };
    const accentText = ensureContrast(ensureContrast(s.accent, s.page, 4.5, isDark, s.page), s.surface, 4.5, isDark, s.surface);
    set('--gds-brand-primary', s.primary);
    set('--gds-brand-primary-pressed', mixCssColors(s.primary, '#000000', 0.85, s.page));
    set('--gds-brand-accent', s.accent);
    set('--gds-accent', s.accent);
    set('--gds-price', accentText);
    set('--gds-star', s.accent);
    set('--gds-badge-attention', s.accent);
    set('--gds-brand-accent-action', accentText);
    set('--gds-action-fill-fg', readableForeground(s.primary, 4.5, '#ffffff'));
    set('--gds-state-danger', s.danger);
    const urgency = mixCssColors(s.danger, s.surface, 0.16, s.surface);
    set('--gds-badge-urgencyBg', urgency);
    set('--gds-brand-accent-tint', urgency);
    set('--gds-state-info', s.info ?? ensureContrast(s.primary, s.surface, 3, isDark, s.surface));
    if (s.success) { set('--gds-state-success', s.success); set('--gds-badge-validation', s.success); }
    if (s.warning) set('--gds-state-warning', s.warning);
    if (s.posterBadge) set('--gds-poster-badge-bg', opaqueOver(s.posterBadge, s.page));
    if (s.productArtGround) set('--gds-product-art-bg', opaqueOver(s.productArtGround, s.page));
    if (s.pageBand) set('--gds-page-band-bg', opaqueOver(s.pageBand, s.page));
  }
  return {
    ...vars,
    ...emitBadgeToneCssVariables(vars),
    ...emitChartCssVariables(vars),
    ...emitSurfaceHierarchyCssVariables(vars, { light: light.surface, dark: dark.surface }),
    ...emitBrandFillCssVariables(vars),
  };
}

/** The variables a `GdsBrandScope` sets, from the value of each part of its colour. */
export function emitBrandScopeCssVariables({ fill, onFill, text, inverseFill, onInverseFill }: Record<'fill' | 'onFill' | 'text' | 'inverseFill' | 'onInverseFill', string>): Record<string, string> {
  return {
    '--gds-brand-primary': fill,
    '--gds-brand-primary-fg': onFill,
    '--gds-brand-accent': fill,
    '--gds-brand-accent-fg': onFill,
    '--gds-brand-accent-action': text,
    '--gds-brand-accent-action-fg': 'var(--gds-bg-page)',
    '--gds-bg-brand': fill,
    '--gds-text-on-brand': onFill,
    '--gds-inverse-action': inverseFill,
    '--gds-inverse-action-fg': onInverseFill,
    '--gds-vibe-primary': fill,
    '--gds-vibe-accent': fill,
    '--gds-vibe-link': text,
    '--gds-action-fill-fg': onFill,
    '--gds-action-outline': text,
    '--gds-listing-highlight': text,
    // These resolve on the document root, so they would keep the theme's own colour.
    '--gds-primary-action-bg': 'initial',
    '--gds-primary-action-fg': 'initial',
    '--gds-primary-action-hover': 'initial',
    '--gds-primary-action-border-color': 'initial',
    '--mantine-primary-color-filled': fill,
    '--mantine-primary-color-filled-hover': fill,
    '--mantine-primary-color-contrast': onFill,
    '--mantine-primary-color-light': `color-mix(in srgb, ${fill} 12%, transparent)`,
    '--mantine-primary-color-light-hover': `color-mix(in srgb, ${fill} 18%, transparent)`,
    '--mantine-primary-color-light-color': text,
    '--mantine-color-anchor': text,
  };
}
