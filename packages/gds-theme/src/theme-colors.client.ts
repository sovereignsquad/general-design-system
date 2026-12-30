'use client';

import { useMantineTheme } from '@mantine/core';
import { normalizeGdsThemePresetId } from './presets/aliases';
import { getGdsThemeColors, type GdsThemeSchemeColors } from './theme-colors';
import type { GdsThemePresetId } from './theme-presets';
import { useGdsAmbientTheme } from './theme-runtime';
import { useGdsThemeScope } from './theme-scope.client';

/**
 * The active theme's page, surface, brand, accent and dark colour as `#rrggbb`, in the active
 * scheme: for a control that needs a colour value, such as a colour field. Paint with the
 * `--gds-*` variables instead. Inside a `GdsVibeThemeScope` it follows the scope.
 */
export function useGdsThemeColors(): GdsThemeSchemeColors {
  const ambient = useGdsAmbientTheme();
  const scope = useGdsThemeScope();
  const brandVariables = useMantineTheme().other?.gdsCssVariables as Record<string, string> | undefined;
  // Only `createBrandTheme` carries every colour read here; other themes may carry a few variables.
  if (!scope && brandVariables?.['--gds-brand-primary']) return getGdsThemeColors({ cssVariables: brandVariables })[ambient.colorScheme];
  const { preset, colorScheme } = scope ?? ambient;
  return getGdsThemeColors(normalizeGdsThemePresetId(preset as GdsThemePresetId))[colorScheme];
}
