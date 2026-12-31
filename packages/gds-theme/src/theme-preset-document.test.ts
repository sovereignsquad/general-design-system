import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { getGdsThemePresetDocument } from './theme-preset-document';
import { getGdsThemePresets, resolveGdsThemePreset } from './theme-presets';
import { getGdsThemeFontLanes, getGdsVibeThemeCssVariables, isGdsThemeSketch } from './vibe-themes';
import { getGdsFontLanes } from './font-lanes';

const read = (name: string) => readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '..', name), 'utf8');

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
    expect(block(document.css, `${scope}[data-mantine-color-scheme='dark']`)).toMatchObject(getGdsVibeThemeCssVariables(id, 'dark'));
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

  it('serves the leading family of every font lane from fonts.css, with no link and no request to Google', () => {
    const fontsCss = read('fonts.css');
    expect(fontsCss).not.toMatch(/https?:/);
    for (const { body, heading, mono, id } of getGdsFontLanes()) {
      for (const stack of [body, heading, mono]) {
        expect(fontsCss, id).toContain(`@font-face{font-family:"${stack.split(',')[0].replace(/"/g, '')}";`);
      }
    }
    expect(getGdsThemePresetDocument('cosmic').fontStylesheetUrls).toEqual([]);
  });

  it('imports fonts.css before the Mantine sheets', () => {
    const styles = read('styles.css').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(styles.match(/@import[^;]*;/g)).toEqual(["@import './fonts.css';", "@import '@mantine/core/styles.css';", "@import '@mantine/notifications/styles.css';"]);
    expect(styles.trimStart().startsWith("@import './fonts.css';")).toBe(true);
  });

  it('clears a light card surface that the dark scheme does not set', () => {
    const { css } = getGdsThemePresetDocument('wireframe');
    const dark = css.slice(css.indexOf("[data-mantine-color-scheme='dark']"));
    expect(css).toContain('--gds-vibe-card: #ffffff');
    expect(dark).toContain('--gds-vibe-card: initial');
  });
});
