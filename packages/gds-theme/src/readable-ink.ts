import { defaultCssVariablesResolver, type MantineTheme } from '@mantine/core';
import { contrastRatio, ensureContrast, luminance, mixCssColors, parseCssColor } from './color-math';

const TEXT_RATIO = 4.5;
const ICON_RATIO = 3;
/** Weight of the tint that Mantine puts under the pointer on an outline or subtle control. */
const HOVER_WEIGHT = { light: 0.12, dark: 0.2 } as const;

/**
 * The darkest light surface and the lightest dark one of any preset. A theme that names no page of
 * its own is measured on these, so its controls are readable on every preset.
 */
export const GDS_REFERENCE_SURFACES = { light: '#eef2ff', dark: '#0f4340' } as const;

type Scheme = 'light' | 'dark';
type InkVariant = 'outline' | 'subtle';

const mantineVariables = new WeakMap<MantineTheme, ReturnType<typeof defaultCssVariablesResolver>>();

/** The colour Mantine paints for a variable of `theme` in a scheme. */
function mantineColor(theme: MantineTheme, scheme: Scheme, name: string): string | null {
  const resolved: { variables: Record<string, string>; light: Record<string, string>; dark: Record<string, string> } = mantineVariables.get(theme) ?? defaultCssVariablesResolver(theme);
  mantineVariables.set(theme, resolved);
  const read = (variable: string): string | undefined => resolved[scheme][variable] ?? resolved.variables[variable];
  let value = read(name);
  for (let depth = 0; depth < 4 && value?.startsWith('var('); depth += 1) value = read(value.slice(4, -1));
  return value ?? null;
}

function surfacesOf(theme: MantineTheme, scheme: Scheme): string[] {
  const variables = (theme.other as { gdsCssVariables?: Record<string, string> } | undefined)?.gdsCssVariables ?? {};
  const own = ['--gds-bg-page', '--gds-bg-card']
    .map((name) => (scheme === 'dark' ? variables[`${name}-dark`] : undefined) ?? variables[name])
    .filter((value): value is string => value !== undefined && parseCssColor(value) !== null);
  return own.length > 0 ? own : [GDS_REFERENCE_SURFACES[scheme]];
}

const holds = (ink: string, surfaces: readonly string[], ratio: number) => surfaces.every((surface) => (contrastRatio(ink, surface, surface) ?? 0) >= ratio);

/**
 * `current` while it holds `ratio` on every surface, else the nearest step of `ramp` that also
 * holds it on the hover tint, else the last step moved on toward black or white.
 */
function readableInk(ramp: readonly string[], current: string, surfaces: readonly string[], ratio: number, scheme: Scheme): string {
  if (holds(current, surfaces, ratio)) return current;
  const ground = parseCssColor(surfaces[0]);
  const towardWhite = ground !== null && luminance(ground) < 0.18;
  const all = [...surfaces, ...surfaces.map((surface) => mixCssColors(current, surface, HOVER_WEIGHT[scheme], surface))];
  const ink = parseCssColor(current);
  const steps = (towardWhite ? [...ramp].reverse() : [...ramp]).filter((step) => {
    const color = parseCssColor(step);
    return color && ink && (towardWhite ? luminance(color) > luminance(ink) : luminance(color) < luminance(ink));
  });
  const step = steps.find((candidate) => holds(candidate, all, ratio));
  if (step) return step;
  return all.reduce((color, surface) => ensureContrast(color, surface, ratio, towardWhite, surface), steps.at(-1) ?? current);
}

/** Label of an outline or subtle control in the ramp `color`, or `null` where Mantine's own is readable. */
function readableLabel(theme: MantineTheme, color: string, variant: InkVariant, ratio: number): string | null {
  const ramp = theme.colors[color];
  if (!ramp) return null;
  const name = `--mantine-color-${color}-${variant === 'outline' ? 'outline' : 'light-color'}`;
  const pick = (scheme: Scheme) => {
    const current = mantineColor(theme, scheme, name);
    if (!current) return `var(${name})`;
    const chosen = readableInk(ramp, current, surfacesOf(theme, scheme), ratio, scheme);
    return chosen === current ? `var(${name})` : chosen;
  };
  const [light, dark] = [pick('light'), pick('dark')];
  return light === dark && light === `var(${name})` ? null : `light-dark(${light}, ${dark})`;
}

type InkProps = { variant?: unknown; color?: unknown; autoContrast?: boolean };

const inkVariables = (prefix: 'button' | 'ai', variant: InkVariant, label: string | null): Record<string, string> => (label
  ? { [`--${prefix}-color`]: label, ...(variant === 'outline' ? { [`--${prefix}-bd`]: `calc(0.0625rem * var(--mantine-scale)) solid ${label}` } : {}) }
  : {});

const isInkVariant = (variant: unknown): variant is InkVariant => variant === 'outline' || variant === 'subtle';

/** Readable label and border of an outline or subtle icon button in the primary. Any other `color` is kept. */
export function readableIconVars(theme: MantineTheme, { variant, color = theme.primaryColor }: InkProps): Record<string, string> {
  if (!isInkVariant(variant) || color !== theme.primaryColor) return {};
  return inkVariables('ai', variant, readableLabel(theme, theme.primaryColor, variant, ICON_RATIO));
}

/**
 * Readable red of a destructive button: the label of an outline or subtle one, the fill of a filled
 * one whose label is white. The fill keeps the `--mantine-color-red` prefix that marks a
 * destructive button for the preset rules.
 */
export function readableRedButtonVars(theme: MantineTheme, { variant, color, autoContrast }: InkProps): Record<string, string> {
  if (color !== 'red') return {};
  if (isInkVariant(variant)) return inkVariables('button', variant, readableLabel(theme, color, variant, TEXT_RATIO));
  if (variant !== undefined && variant !== 'filled') return {};
  if (theme.variantColorResolver({ color, theme, variant: 'filled', autoContrast }).color !== 'var(--mantine-color-white)') return {};

  const ramp = theme.colors.red;
  const readable = (scheme: Scheme, name: string) => {
    const current = mantineColor(theme, scheme, name) ?? ramp[8];
    if (holds(theme.white, [current], TEXT_RATIO)) return current;
    return ramp.find((step) => holds(theme.white, [step], TEXT_RATIO)) ?? ensureContrast(ramp[9], theme.white, TEXT_RATIO, false, theme.white);
  };
  const rest = { light: readable('light', '--mantine-color-red-filled'), dark: readable('dark', '--mantine-color-red-filled') };
  if ((['light', 'dark'] as const).every((scheme) => rest[scheme] === mantineColor(theme, scheme, '--mantine-color-red-filled'))) return {};
  const hover = (scheme: Scheme) => {
    const next = readable(scheme, '--mantine-color-red-filled-hover');
    return next === rest[scheme] ? ramp[Math.min(ramp.indexOf(next) + 1, 9)] : next;
  };
  return {
    '--button-bg': `var(--mantine-color-red-readable, light-dark(${rest.light}, ${rest.dark}))`,
    '--button-hover': `light-dark(${hover('light')}, ${hover('dark')})`,
  };
}
