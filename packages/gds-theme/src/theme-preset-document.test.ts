import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { getGdsThemePresetDocument } from './theme-preset-document';
import { getGdsThemePresets, resolveGdsThemePreset } from './theme-presets';
import { getGdsThemeFontLanes, getGdsVibeThemeCssVariables, isGdsThemeSketch } from './vibe-themes';
import { GDS_STATIC_FONT_LANE, resolveGdsFontLane } from './font-lanes';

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

  it.each(getGdsThemePresets().map(({ id }) => id))('links every font lane %s uses, the static lane included', (id) => {
    const lanes = getGdsThemeFontLanes(id);
    const { fontStylesheetUrls } = getGdsThemePresetDocument(id);
    expect(fontStylesheetUrls).toEqual([...new Set([lanes.display, lanes.body, lanes.mono])].map((lane) => resolveGdsFontLane(lane).cssImportUrl));
    // The first family of each text stack comes from a linked stylesheet.
    for (const stack of [resolveGdsFontLane(lanes.body).body, resolveGdsFontLane(lanes.display).heading]) {
      const family = stack.split(',')[0].replace(/"/g, '').replace(/ /g, '+');
      expect(fontStylesheetUrls.some((url) => url.includes(`family=${family}:`) || url.includes(`family=${family}&`))).toBe(true);
    }
  });

  it('loads the static lane from fonts.css, imported before the Mantine sheets', () => {
    const read = (name: string) => readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '..', name), 'utf8');
    const family = resolveGdsFontLane(GDS_STATIC_FONT_LANE).body.split(',')[0];
    expect(read('fonts.css').startsWith(`@import url('https://fonts.googleapis.com/css2?family=${family}:`)).toBe(true);
    const styles = read('styles.css').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(styles.match(/@import[^;]*;/g)).toEqual(["@import './fonts.css';", "@import '@mantine/core/styles.css';", "@import '@mantine/notifications/styles.css';"]);
    expect(styles.trimStart().startsWith("@import './fonts.css';")).toBe(true);
  });

  it('offers the same rules without a web font as styles-no-fonts.css', async () => {
    const { withoutFontImport } = await import('../scripts/build-no-fonts-stylesheet.mjs');
    const source = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../styles.css'), 'utf8');
    const css: string = withoutFontImport(source);
    const rules = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').trim();
    expect(rules(css)).not.toMatch(/fonts\.css|https?:/);
    expect(`@import './fonts.css';\n${rules(css)}`).toBe(rules(source));
    expect(() => withoutFontImport(css)).toThrow();
    expect(() => withoutFontImport(`${source}@import url('https://fonts.example/x');`)).toThrow();
  });
});
