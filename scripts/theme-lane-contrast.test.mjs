import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getGdsExactContrastRatio } from '../packages/gds-theme/src/contrast';
import { createPublicBrandTheme, gdsDarkPublicTheme } from '../packages/gds-theme/src/theme';
import { rootRoleValues, scoreThemeLane } from './lib/theme-lane-contrast.mjs';

const rootValues = rootRoleValues(readFileSync('packages/gds-theme/styles.css', 'utf8'));
const failing = (theme) => scoreThemeLane({ id: 'fixture', theme }, rootValues, getGdsExactContrastRatio).filter((row) => row.ratio < 4.5);

describe('theme lane contrast scoring', () => {
  it('reads the text roles from the stylesheet and passes the dark public lane', () => {
    expect(rootValues['--gds-text-secondary']).toContain('light-dark(');
    expect(failing(gdsDarkPublicTheme)).toEqual([]);
  });

  it('fails a lane whose secondary text is below 4.5:1 on its page', () => {
    // 4.4989:1 on white.
    const theme = createPublicBrandTheme({
      overrides: { other: { gdsCssVariables: { '--gds-text-secondary': '#0078d7', '--gds-bg-page': '#ffffff' } } },
    });
    expect(failing(theme)).toContainEqual(expect.objectContaining({ scheme: 'light', surface: 'page', role: '--gds-text-secondary' }));
  });
});
