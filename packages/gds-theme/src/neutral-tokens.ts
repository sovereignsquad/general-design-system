import type { CSSVariablesResolver } from '@mantine/core';

/**
 * Neutral paint tokens a theme may set in `theme.other.gdsCssVariables`, each with an optional
 * `-dark` twin, and the Mantine variables each one replaces in that scheme. An unset token leaves
 * its Mantine variables at their defaults.
 */
export const GDS_NEUTRAL_TOKENS = {
  '--gds-neutral-page': ['--mantine-color-body'],
  '--gds-neutral-panel': ['--gds-panel-paint'],
  '--gds-neutral-white': ['--mantine-color-white'],
  '--gds-neutral-control': ['--mantine-color-default'],
  '--gds-neutral-control-hover': ['--mantine-color-default-hover'],
  '--gds-neutral-field': ['--gds-field-paint'],
  '--gds-neutral-ink': ['--mantine-color-text', '--mantine-color-bright', '--mantine-color-default-color'],
  '--gds-neutral-muted': ['--mantine-color-dimmed', '--mantine-color-gray-light-color'],
  '--gds-neutral-placeholder': ['--mantine-color-placeholder'],
  '--gds-neutral-border': ['--mantine-color-default-border', '--mantine-color-gray-4'],
  '--gds-neutral-divider': ['--mantine-color-gray-3'],
  '--gds-neutral-soft': ['--mantine-color-gray-light'],
  '--gds-neutral-soft-hover': ['--mantine-color-gray-light-hover'],
  '--gds-neutral-disabled': ['--mantine-color-disabled'],
  '--gds-neutral-disabled-text': ['--mantine-color-disabled-color'],
  '--gds-neutral-disabled-border': ['--mantine-color-disabled-border'],
} as const satisfies Record<`--gds-neutral-${string}`, readonly string[]>;

/** A neutral paint token name. */
export type GdsNeutralToken = keyof typeof GDS_NEUTRAL_TOKENS;

/** The Mantine variable resolver for a theme's neutral tokens, or `undefined` when it sets none. */
export function resolveGdsNeutralVariables(variables: Record<string, string>): CSSVariablesResolver | undefined {
  const scheme = (suffix: '' | '-dark') => {
    const resolved: Record<string, string> = {};
    for (const [token, targets] of Object.entries(GDS_NEUTRAL_TOKENS)) {
      const value = variables[`${token}${suffix}`];
      if (value === undefined) continue;
      for (const target of targets) resolved[target] = value;
    }
    return resolved;
  };
  const light = scheme('');
  const dark = scheme('-dark');
  if (Object.keys(light).length + Object.keys(dark).length === 0) return undefined;
  return () => ({ variables: {}, light, dark });
}
