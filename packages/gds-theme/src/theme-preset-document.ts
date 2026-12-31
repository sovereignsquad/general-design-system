import type { MantineThemeOverride } from '@mantine/core';
import type { GdsLayoutStructure } from './axes';
import { resolveGdsFontLane } from './font-lanes';
import { normalizeGdsThemePresetId } from './presets/aliases';
import { resolveGdsThemePreset, type GdsThemePresetId } from './theme-presets';
import { getGdsThemeFontLanes, getGdsVibeThemeCssVariables, isGdsThemeSketch } from './vibe-themes';

/** What a document needs to render one theme preset as its fixed theme on the first paint. */
export interface GdsThemePresetDocument {
  /** The registered preset id, after deprecated ids resolve to their replacement. */
  preset: string;
  /** Pass as `GdsProvider`'s `theme`. */
  theme: MantineThemeOverride;
  /** Attributes for the `<html>` element. The preset rules in `styles.css` are keyed on them. */
  htmlAttributes: Record<string, string>;
  /**
   * Stylesheet text carrying the preset's `--gds-*` variables for both colour schemes, scoped to
   * `htmlAttributes`. Render it in a `<style>` element in `<head>`.
   */
  css: string;
  /** One font stylesheet per lane the preset uses, the static lane included: a build can drop the `@import` in `styles.css`. */
  fontStylesheetUrls: string[];
}

function declarations(variables: Record<string, string>): string {
  return Object.entries(variables)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([property, value]) => `  ${property}: ${value};`)
    .join('\n');
}

/**
 * Resolves a theme preset for a product that uses it as its fixed theme, rendered on the server.
 *
 * Every value is computed without a DOM, so a Server Component, a `_document` or any HTML template
 * can render the result: the attributes on `<html>`, `css` in a `<style>` element, a
 * `<link rel="stylesheet">` per font URL, and `theme` on `GdsProvider`. The first paint then
 * carries the preset's roles, axis tokens and preset rules with no client effect.
 * `useGdsThemePresetState` is not needed and must not also be mounted: it writes the stored
 * selection over these values.
 *
 * `structure` replaces parts of the preset's page structure, as in `resolveGdsThemePreset`.
 *
 * `colorScheme` is the scheme the server renders. Both schemes' variables are in `css`, so a
 * client that changes `data-mantine-color-scheme` gets the other scheme's values.
 */
export function getGdsThemePresetDocument(
  presetId: GdsThemePresetId,
  options: { colorScheme?: 'light' | 'dark'; structure?: Partial<GdsLayoutStructure> } = {},
): GdsThemePresetDocument {
  const preset = normalizeGdsThemePresetId(presetId);
  const colorScheme = options.colorScheme ?? 'light';
  const lanes = getGdsThemeFontLanes(preset);

  const htmlAttributes: Record<string, string> = {
    'data-gds-theme-preset': preset,
    'data-mantine-color-scheme': colorScheme,
    'data-gds-font-lane': lanes.body,
    'data-gds-style-profile': 'default',
  };
  if (isGdsThemeSketch(preset)) htmlAttributes['data-gds-sketch'] = '';

  const scope = `:root[data-gds-theme-preset='${preset}']`;
  // The dark block follows the light one, so it clears a light variable that dark does not set.
  const dark = Object.fromEntries([
    ...Object.keys(getGdsVibeThemeCssVariables(preset, 'light')).map((name) => [name, 'initial']),
    ...Object.entries(getGdsVibeThemeCssVariables(preset, 'dark')),
  ]) as Record<string, string>;
  const css = [
    `${scope} {\n${declarations(getGdsVibeThemeCssVariables(preset, 'light'))}\n}`,
    `${scope}[data-mantine-color-scheme='dark'] {\n${declarations(dark)}\n}`,
  ].join('\n');

  const fontStylesheetUrls = [...new Set([lanes.display, lanes.body, lanes.mono])]
    .flatMap((id) => {
      const url = resolveGdsFontLane(id).cssImportUrl;
      return url ? [url] : [];
    });

  const base = resolveGdsThemePreset(preset, { structure: options.structure });
  const theme: MantineThemeOverride = { ...base, other: { ...base.other, gdsPresetId: preset } };

  return { preset, theme, htmlAttributes, css, fontStylesheetUrls: [...new Set(fontStylesheetUrls)] };
}
