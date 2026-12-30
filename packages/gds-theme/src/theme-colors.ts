/**
 * Resolved theme colours for places that cannot read a CSS variable: a web app manifest, a
 * `theme-color` meta, an icon script. Server-safe (no React, no DOM).
 */
import { blend, parseCssColor, type RgbColor } from './color-math';
import type { GdsThemePresetId } from './theme-presets';
import { getGdsVibeThemeCssVariables } from './vibe-themes';

/** A theme preset id, or the result of `createBrandTheme`. */
export type GdsThemeColorSource = GdsThemePresetId | { cssVariables: Record<string, string> };

/** Resolved colours of one scheme, as `#rrggbb`. */
export interface GdsThemeSchemeColors {
  /** Page background (`--gds-bg-page`). */
  page: string;
  /** Card and panel background (`--gds-bg-card`), over the page colour. */
  surface: string;
  /** Brand colour: the fill of a preset's primary button, or a brand theme's `--gds-brand-primary`. */
  brand: string;
  /** Second brand colour (`--gds-brand-accent`). */
  accent: string;
  /** The dark band of the theme (`--gds-bg-inverse`), dark in both schemes. */
  inverse: string;
}

/** Resolved colours of a theme, per colour scheme. */
export type GdsThemeColors = Record<'light' | 'dark', GdsThemeSchemeColors>;

/** One `<meta name="theme-color">` tag. */
export interface GdsThemeColorMeta {
  name: 'theme-color';
  media: string;
  content: string;
}

const hex = ({ r, g, b }: RgbColor) => `#${[r, g, b].map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;

function resolveScheme(theme: GdsThemeColorSource, scheme: 'light' | 'dark'): GdsThemeSchemeColors {
  const variables = typeof theme === 'string' ? getGdsVibeThemeCssVariables(theme, scheme) : theme.cssVariables;
  const read = (...names: string[]): RgbColor => {
    const name = names.find((candidate) => variables[candidate] !== undefined) ?? names[0];
    const value = (scheme === 'dark' ? variables[`${name}-dark`] : undefined) ?? variables[name];
    const colour = value === undefined ? null : parseCssColor(value);
    if (!colour) throw new Error(`getGdsThemeColors: ${name} is "${value}" in the ${scheme} scheme, which is not a literal colour.`);
    return colour;
  };
  const page = read('--gds-bg-page');
  const over = (colour: RgbColor) => hex(colour.a === 1 ? colour : blend(colour, page));
  return { page: hex(page), surface: over(read('--gds-bg-card')), accent: over(read('--gds-brand-accent', '--gds-brand-primary')), brand: over(read('--gds-vibe-primary', '--gds-brand-primary')), inverse: over(read('--gds-bg-inverse', '--gds-bg-page')) };
}

/**
 * The page, surface and brand colours of a theme in light and dark, as `#rrggbb`.
 *
 * @example
 * ```ts
 * const { light } = getGdsThemeColors('cosmic');
 * getGdsWebAppManifest({ name: 'Cosmic App', themeColor: light.brand, backgroundColor: light.page });
 * ```
 *
 * @throws if a brand theme replaces one of the variables with a value that is not a literal colour.
 */
export function getGdsThemeColors(theme: GdsThemeColorSource): GdsThemeColors {
  return { light: resolveScheme(theme, 'light'), dark: resolveScheme(theme, 'dark') };
}

/**
 * The two `theme-color` tags of a theme, one per system colour scheme. The browser picks by the
 * system setting: an app with its own light and dark switch writes one tag without `media`, from
 * `getGdsThemeColors(theme)[scheme]`, and updates it on a switch.
 *
 * @param role Colour behind the browser and status bars. Default `page`.
 *
 * @example
 * ```tsx
 * {getGdsThemeColorMeta('cosmic').map((meta) => <meta key={meta.media} {...meta} />)}
 * ```
 */
export function getGdsThemeColorMeta(theme: GdsThemeColorSource, role: keyof GdsThemeSchemeColors = 'page'): GdsThemeColorMeta[] {
  const colors = getGdsThemeColors(theme);
  return (['light', 'dark'] as const).map((scheme) => ({
    name: 'theme-color', media: `(prefers-color-scheme: ${scheme})`, content: colors[scheme][role],
  }));
}
