import { gdsStructureVariables, type GdsLayoutStructure } from './axes';
import type { CSSProperties, ReactNode } from 'react';
import { getGdsVibeThemeCssVariables, isGdsThemeSketch } from './vibe-themes';
import type { GdsThemePresetId } from './theme-presets';
import { normalizeGdsThemePresetId } from './presets/aliases';
import type { GdsStyleProfile } from './style-profiles';
import { GdsThemeScopeProvider } from './theme-scope.client';

/** Props for `GdsVibeThemeScope`. */
export interface GdsVibeThemeScopeProps {
  /** Preset whose CSS variables scope this subtree. */
  presetId: GdsThemePresetId;
  /** Light/dark scheme to resolve. Defaults to `light`. */
  scheme?: 'light' | 'dark';
  /** Style profile applied to the preset's shape, density and elevation axes. Defaults to `default`. */
  styleProfile?: GdsStyleProfile;
  /** Replaces parts of the preset's page structure for the shells inside, as in `resolveGdsThemePreset`. */
  structure?: Partial<GdsLayoutStructure>;
  children: ReactNode;
  className?: string;
}

/**
 * Scopes its children to one vibe-theme preset/scheme by overriding the
 * `--gds-vibe-*` and `--gds-*` semantic CSS custom properties on a wrapping
 * `span`, using the same {@link getGdsVibeThemeCssVariables} values the app-wide
 * theme provider applies at the document root, and points Mantine's font-family variables at
 * the scope's own font lanes. Every governed component
 * rendered inside (`GdsBadge`, `GdsCountBadge`, `StatusBadge`, …) re-resolves
 * its color from the override through the normal CSS cascade, so a page can
 * preview several presets side by side without switching the whole app's
 * active theme. Shells inside the scope take the preset's page structure from
 * `useGdsLayoutStructure`. Product surfaces should read the app-wide theme instead of
 * scoping locally — this is for side-by-side preset comparison only.
 *
 * @example
 * ```tsx
 * <GdsVibeThemeScope presetId="high-contrast" scheme="light">
 *   <GdsBadge tone="success" icon="Success" label="Published" />
 * </GdsVibeThemeScope>
 * ```
 */
export function GdsVibeThemeScope({ presetId, scheme = 'light', styleProfile = 'default', structure, children, className }: GdsVibeThemeScopeProps) {
  const id = normalizeGdsThemePresetId(presetId);
  const variables = {
    ...getGdsVibeThemeCssVariables(id, scheme, { styleProfile }),
    ...gdsStructureVariables(structure ?? {}),
    // Mantine emits its font families once, at the root; point them at this scope's lanes.
    '--mantine-font-family': 'var(--gds-font-family-body)',
    '--mantine-font-family-headings': 'var(--gds-font-family-display)',
    '--mantine-font-family-monospace': 'var(--gds-font-family-mono)',
  };
  return (
    <span
      data-gds-vibe-theme-scope={id}
      data-gds-style-profile={styleProfile}
      data-gds-sketch={isGdsThemeSketch(id) ? '' : undefined}
      className={className}
      style={variables as CSSProperties}
    >
      <GdsThemeScopeProvider preset={id} colorScheme={scheme} structure={structure}>{children}</GdsThemeScopeProvider>
    </span>
  );
}
