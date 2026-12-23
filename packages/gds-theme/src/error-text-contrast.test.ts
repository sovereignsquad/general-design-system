import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DEFAULT_THEME, mergeMantineTheme } from '@mantine/core';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from './color-math';
import { gdsTheme } from './theme';
import { getGdsDefaultLaneCssVariables, getGdsVibeThemeCssVariables, getGdsVibeThemes } from './vibe-themes';

const root = resolve(__dirname, '../../..');
const styles = readFileSync(resolve(root, 'packages/gds-theme/styles.css'), 'utf8');
const SURFACES = ['--gds-bg-canvas', '--gds-bg-page', '--gds-bg-surface', '--gds-bg-card', '--gds-bg-raised', '--gds-bg-sidebar', '--gds-vibe-canvas', '--gds-vibe-surface'];
const { red } = mergeMantineTheme(DEFAULT_THEME, gdsTheme).colors;

function errorTextColors() {
  const match = styles.match(/--gds-text-danger:\s*light-dark\(var\(--mantine-color-red-(\d)\),\s*var\(--mantine-color-red-(\d)\)\)/);
  if (!match) throw new Error('styles.css does not declare --gds-text-danger');
  return { light: red[Number(match[1])], dark: red[Number(match[2])] };
}

function lanes(scheme: 'light' | 'dark') {
  const suffix = scheme === 'dark' ? '-dark' : '';
  const base = getGdsDefaultLaneCssVariables();
  const unpreset = Object.fromEntries(SURFACES.map((role) => [role, base[`${role}${suffix}`]]));
  return [['no preset', unpreset] as const, ...getGdsVibeThemes().map(({ id }) => [id, getGdsVibeThemeCssVariables(id, scheme)] as const)];
}

describe('error text contrast (#751)', () => {
  it.each(['light', 'dark'] as const)('is at least 4.5:1 on every %s surface', (scheme) => {
    const color = errorTextColors()[scheme];
    const failing: string[] = [];
    for (const [id, tokens] of lanes(scheme)) {
      for (const role of SURFACES) {
        if (!tokens[role]) continue;
        const ratio = contrastRatio(color, tokens[role], tokens['--gds-bg-canvas']) ?? 0;
        if (ratio < 4.5) failing.push(`${id} ${role} ${tokens[role]}: ${ratio.toFixed(2)}`);
      }
    }
    expect(failing).toEqual([]);
  });

  it('is the Mantine input error colour', () => {
    expect(styles).toMatch(/body\s*{[^}]*--mantine-color-error:\s*var\(--gds-text-danger\)/);
  });

  it('is what component text uses, never a raw red step', () => {
    const offenders = ['gds-core', 'gds-admin'].flatMap((name) => {
      const dir = resolve(root, 'packages', name, 'src');
      return readdirSync(dir)
        .filter((file) => file.endsWith('.tsx') && !file.endsWith('.test.tsx'))
        .filter((file) => /<Text\b[^>]*\bc=(["']red|\{[^}]*'red)/.test(readFileSync(resolve(dir, file), 'utf8')))
        .map((file) => `${name}/${file}`);
    });
    expect(offenders).toEqual([]);
  });
});
