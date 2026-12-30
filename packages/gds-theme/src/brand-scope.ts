/** One brand colour made usable on a theme's light and dark surfaces. Server-safe. */
import { parseCssColor, readableForeground, resolveOpaque, toRgbString } from './color-math';
import { getGdsThemeColors, type GdsThemeColorSource } from './theme-colors';
import { separated } from './vibe-themes';

/** Track of a Mantine progress bar, which the fill lies on: `gray-2` and `dark-4`. */
const TRACK = { light: '#e9ecef', dark: '#424242' };

/** A brand colour in one colour scheme. */
export interface GdsBrandScopeSchemeColors {
  /** The colour as a fill: at least 3:1 on the page, a card and a progress track. */
  fill: string;
  /** Text and icons on `fill`, at 4.5:1. */
  onFill: string;
  /** The colour as text or a thin line: at least 4.5:1 on the page and a card. */
  text: string;
  /** The colour as a control on the theme's dark inverse band: at least 3:1 on it. */
  inverseFill: string;
  /** Text and icons on `inverseFill`, at 4.5:1. */
  onInverseFill: string;
  /** Whether `fill` differs from the given colour. */
  adjusted: boolean;
}

/**
 * Fits one brand colour to a theme's light and dark surfaces. A colour that already has enough
 * contrast stays as it is; otherwise it becomes darker in light mode or lighter in dark mode, only
 * as far as needed. Returns `null` for a value that is not a hex or `rgb()` colour.
 *
 * @example
 * ```ts
 * getGdsBrandScopeColors('#ffffff')?.light.fill; // a grey that shows on a light page
 * ```
 */
export function getGdsBrandScopeColors(color: string, theme: GdsThemeColorSource = 'default'): Record<'light' | 'dark', GdsBrandScopeSchemeColors> | null {
  if (!parseCssColor(color)) return null;
  const surfaces = getGdsThemeColors(theme);
  const fit = (scheme: 'light' | 'dark'): GdsBrandScopeSchemeColors => {
    const { page, surface, inverse } = surfaces[scheme];
    const dark = scheme === 'dark';
    const given = toRgbString(resolveOpaque(color, page)!);
    const fill = separated(given, [page, surface, TRACK[scheme]], dark, 3);
    const inverseFill = separated(fill, [inverse], true, 3);
    return {
      fill,
      onFill: readableForeground(fill, 4.5, page),
      text: separated(fill, [page, surface], dark, 4.5),
      inverseFill,
      onInverseFill: readableForeground(inverseFill, 4.5, inverse),
      adjusted: fill !== given,
    };
  };
  return { light: fit('light'), dark: fit('dark') };
}
