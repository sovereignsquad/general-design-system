import { describe, expect, it } from 'vitest';
import { contrastRatio, mixCssColors } from './color-math';
import { getGdsThemePresets } from './theme-presets';
import { getGdsVibeThemeCssVariables } from './vibe-themes';

const WCAG_AA_TEXT = 4.5;

function schemeValue(vars: Record<string, string>, name: string, scheme: 'light' | 'dark'): string {
  const value = (scheme === 'dark' ? vars[`${name}-dark`] : undefined) ?? vars[name];
  const split = /^light-dark\((.+),\s*([^,()]+(?:\([^)]*\))?)\)$/.exec(value ?? '');
  return split ? (scheme === 'dark' ? split[2] : split[1]).trim() : value;
}

describe('band card header', () => {
  it('keeps body text at 4.5:1 on the primary tint in every preset and scheme that uses it', () => {
    const measured: string[] = [];
    for (const { id } of getGdsThemePresets()) {
      for (const scheme of ['light', 'dark'] as const) {
        const vars = getGdsVibeThemeCssVariables(id, scheme);
        if (!vars['--gds-surface-header-fill']?.startsWith('color-mix')) continue;
        const card = schemeValue(vars, '--gds-bg-card', scheme);
        const band = mixCssColors(schemeValue(vars, '--gds-vibe-primary', scheme), card, 0.12, card);
        const ratio = contrastRatio(schemeValue(vars, '--gds-text-body', scheme), band, card);
        expect(ratio, `${id} ${scheme}: body text on the header band`).not.toBeNull();
        expect(ratio!, `${id} ${scheme}: body text on the header band`).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
        measured.push(id);
      }
    }
    expect(measured.length).toBeGreaterThan(0);
  });
});
