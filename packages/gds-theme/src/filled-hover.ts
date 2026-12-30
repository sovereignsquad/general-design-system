import type { MantineTheme } from '@mantine/core';
import { contrastRatio, ensureContrast, luminance, mixCssColors, parseCssColor } from './color-math';

const MIN_LABEL_RATIO = 4.5;
/** Weight of the resting fill when the hover moves away from the label. */
const REST_WEIGHT = 0.88;

/** `next`, or a step from `rest` away from the label when the label is unreadable on `next`. */
function readableHover(rest: string, next: string, label: string): string {
  const ink = parseCssColor(label);
  const ratio = contrastRatio(label, next, '#ffffff');
  if (!ink || ratio === null || ratio >= MIN_LABEL_RATIO) return next;
  const towardWhite = luminance(ink) < 0.18;
  return ensureContrast(mixCssColors(rest, towardWhite ? '#ffffff' : '#000000', REST_WEIGHT, '#ffffff'), label, MIN_LABEL_RATIO, towardWhite, '#ffffff');
}

type SchemePair = { light: string; dark: string };

/** The hover fill per scheme, or `null` when Mantine's next shade already carries the label. */
function readableHoverPair(theme: MantineTheme, color: string, label: SchemePair): SchemePair | null {
  const [name, step] = color.split('.');
  const ramp = theme.colors[name];
  const hover = (scheme: 'light' | 'dark') => {
    if (!ramp) {
      const next = mixCssColors(color, '#000000', 0.9, '#ffffff');
      return { next, chosen: readableHover(color, next, label[scheme]) };
    }
    const shade = step !== undefined ? Number(step) : typeof theme.primaryShade === 'object' ? theme.primaryShade[scheme] : theme.primaryShade;
    const next = String(ramp[shade === 9 ? 8 : shade + 1]);
    return { next, chosen: readableHover(String(ramp[shade]), next, label[scheme]) };
  };
  const light = hover('light');
  const dark = hover('dark');
  return light.chosen === light.next && dark.chosen === dark.next ? null : { light: light.chosen, dark: dark.chosen };
}

const BRAND_LABEL = 'var(--gds-action-fill-fg)';

/** The literal label of a filled control whose resolver measured it, or `null` for a label set by hand. */
function measuredLabel(theme: MantineTheme, label: string, autoContrast: boolean | undefined, variables: Record<string, string>): SchemePair | null {
  if (label === BRAND_LABEL) {
    const light = variables['--gds-action-fill-fg'];
    return light ? { light, dark: variables['--gds-action-fill-fg-dark'] ?? light } : null;
  }
  if (!(autoContrast ?? theme.autoContrast)) return null;
  const ink = label === 'var(--mantine-color-black)' ? theme.black : theme.white;
  return { light: ink, dark: ink };
}

/** `colors` with a hover fill that keeps a measured label at 4.5:1. */
export function withReadableFilledHover<T extends { hover: string; color: string }>(colors: T, theme: MantineTheme, color: string, autoContrast?: boolean): T {
  const variables = (theme.other as { gdsCssVariables?: Record<string, string> } | undefined)?.gdsCssVariables ?? {};
  const label = measuredLabel(theme, colors.color, autoContrast, variables);
  const hover = label && readableHoverPair(theme, color, label);
  if (!hover) return colors;
  return { ...colors, hover: hover.light === hover.dark ? hover.light : `light-dark(${hover.light}, ${hover.dark})` };
}

/**
 * The primary's `-filled-hover` variable per scheme. Mantine reads it for a filled Button with
 * neither `color` nor `variant`, which gets no hover from the variant resolver.
 */
export function resolvePrimaryHoverVariables(theme: MantineTheme): { light: Record<string, string>; dark: Record<string, string> } {
  const color = theme.primaryColor;
  const variables = (theme.other as { gdsCssVariables?: Record<string, string> } | undefined)?.gdsCssVariables ?? {};
  const label = measuredLabel(theme, theme.variantColorResolver({ color, theme, variant: 'filled' }).color, undefined, variables);
  const hover = label && readableHoverPair(theme, color, label);
  if (!hover) return { light: {}, dark: {} };
  const name = `--mantine-color-${color}-filled-hover`;
  return { light: { [name]: hover.light }, dark: { [name]: hover.dark } };
}
