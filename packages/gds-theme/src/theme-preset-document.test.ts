import { describe, expect, it } from 'vitest';
import { getGdsThemePresetDocument } from './theme-preset-document';
import { getGdsThemePresets, resolveGdsThemePreset } from './theme-presets';
import { getGdsThemeFontLanes, getGdsVibeThemeCssVariables, isGdsThemeSketch } from './vibe-themes';
import { resolveGdsFontLane } from './font-lanes';

function block(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start).toBeGreaterThanOrEqual(0);
  const body = css.slice(start + selector.length + 2, css.indexOf('\n}', start));
  return Object.fromEntries(body.split('\n').filter(Boolean).map((line) => {
    const [property, ...rest] = line.trim().replace(/;$/, '').split(': ');
    return [property, rest.join(': ')];
  }));
}

describe('getGdsThemePresetDocument (#1093)', () => {
  it.each(getGdsThemePresets().map(({ id }) => id))('carries every %s variable for both schemes', (id) => {
    const document = getGdsThemePresetDocument(id);
    const scope = `:root[data-gds-theme-preset='${id}']`;
    expect(block(document.css, scope)).toEqual(getGdsVibeThemeCssVariables(id, 'light'));
    expect(block(document.css, `${scope}[data-mantine-color-scheme='dark']`)).toEqual(getGdsVibeThemeCssVariables(id, 'dark'));
  });

  it.each(getGdsThemePresets().map(({ id }) => id))('sets the %s attributes the preset rules key on', (id) => {
    const { htmlAttributes } = getGdsThemePresetDocument(id, { colorScheme: 'dark' });
    expect(htmlAttributes['data-gds-theme-preset']).toBe(id);
    expect(htmlAttributes['data-mantine-color-scheme']).toBe('dark');
    expect(htmlAttributes['data-gds-font-lane']).toBe(getGdsThemeFontLanes(id).body);
    expect('data-gds-sketch' in htmlAttributes).toBe(isGdsThemeSketch(id));
  });

  it('defaults to the light scheme', () => {
    expect(getGdsThemePresetDocument('cobalt').htmlAttributes['data-mantine-color-scheme']).toBe('light');
  });

  it('resolves a deprecated id to its replacement', () => {
    expect(getGdsThemePresetDocument('class-usa').preset).toBe('harbor');
  });

  it.each(['cobalt', 'meadow', 'linen'] as const)('passes the %s Mantine theme through with its preset id', (id) => {
    const { theme } = getGdsThemePresetDocument(id);
    const resolved = resolveGdsThemePreset(id);
    expect(theme.primaryColor).toBe(resolved.primaryColor);
    expect(theme.colors).toBe(resolved.colors);
    expect(theme.other?.gdsPresetId).toBe(id);
  });

  it('links the font lanes styles.css does not load', () => {
    const lanes = getGdsThemeFontLanes('cobalt');
    const expected = [...new Set([lanes.display, lanes.body, lanes.mono])]
      .filter((lane) => lane !== 'inter')
      .map((lane) => resolveGdsFontLane(lane).cssImportUrl)
      .filter(Boolean);
    expect(getGdsThemePresetDocument('cobalt').fontStylesheetUrls).toEqual(expected);
    expect(getGdsThemePresetDocument('cobalt').fontStylesheetUrls.some((url) => url.includes('family=Inter'))).toBe(false);
  });
});
