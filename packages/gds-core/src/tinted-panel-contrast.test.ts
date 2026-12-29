import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME } from '@mantine/core';
import { getGdsExactContrastRatio, getGdsThemePresetDocument, getGdsVibeThemes } from '@sovereignsquad/gds-theme';
import { resolveAccentPanelStyles, type AccentTone } from './AccentPanel';
import { gdsStyle } from './SafeStyles';

type Palette = Record<string, readonly string[]>;
const channels = (hex: string) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
const toHex = (rgb: number[]) => `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;

/** Resolves the `light-dark(...)`, `color-mix(in srgb, <palette> N%, black)` and palette forms these maps use. */
function resolveColour(value: string, scheme: 'light' | 'dark', palette: Palette): string {
  let expression = value;
  if (expression.startsWith('light-dark(')) {
    const body = expression.slice('light-dark('.length, -1);
    let depth = 0;
    const comma = Array.from(body).findIndex((character) => {
      if (character === '(') depth += 1;
      if (character === ')') depth -= 1;
      return character === ',' && depth === 0;
    });
    expression = (scheme === 'light' ? body.slice(0, comma) : body.slice(comma + 1)).trim();
  }
  const [, name, step] = /--mantine-color-([a-z]+)-(\d)/.exec(expression) ?? [];
  if (!name) throw new Error(`Unresolved colour: ${expression}`);
  const colour = palette[name][Number(step)];
  const share = /(\d+)%, black\)/.exec(expression)?.[1];
  if (expression.startsWith('color-mix') && !share) throw new Error(`Unresolved mix: ${expression}`);
  return share ? toHex(channels(colour).map((value) => (value * Number(share)) / 100)) : colour;
}

const accentTones: AccentTone[] = ['gray', 'violet', 'green', 'red', 'amber', 'blue'];
const pairs = [
  ...accentTones.map((tone) => {
    const { backgroundColor, color } = resolveAccentPanelStyles(tone);
    return [`AccentPanel ${tone}`, backgroundColor, color] as const;
  }),
  ...(['danger', 'success', 'warning', 'info'] as const).map((background) => {
    const { backgroundColor, color } = gdsStyle({ background }).style;
    return [`background ${background}`, String(backgroundColor), String(color)] as const;
  }),
];

describe('tinted panel text', () => {
  it.each(pairs)('%s clears 4.5:1 in every preset and scheme', (_name, background, text) => {
    const presets = getGdsVibeThemes().map((theme) => theme.id);
    expect(presets.length).toBeGreaterThan(20);
    for (const preset of presets) {
      for (const scheme of ['light', 'dark'] as const) {
        const { theme } = getGdsThemePresetDocument(preset, { colorScheme: scheme });
        const palette = { ...DEFAULT_THEME.colors, ...(theme.colors ?? {}) } as Palette;
        const ratio = getGdsExactContrastRatio(resolveColour(text, scheme, palette), resolveColour(background, scheme, palette));
        expect(ratio, `${preset}/${scheme}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
