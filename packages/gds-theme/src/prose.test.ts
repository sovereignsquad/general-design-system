import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getGdsContrastRatio } from './contrast';

const styles = readFileSync(resolve(process.cwd(), 'packages/gds-theme/styles.css'), 'utf8');
const prose = styles.slice(styles.indexOf('/* gds:prose:start */'), styles.indexOf('/* gds:prose:end */'));

describe('prose rules (issue 819)', () => {
  it('use tokens only', () => {
    expect(prose.length).toBeGreaterThan(100);
    expect(prose).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|\b\d*\.?\d+(px|rem)\b|--mantine-color-/i);
  });

  it('use logical properties only', () => {
    expect(prose).not.toMatch(/\b(left|right)\b\s*:|-(left|right)\b/);
  });

  it('keep element selectors at zero specificity', () => {
    for (const [, selector] of prose.matchAll(/^\s*([^@\s/*}][^{\n]*)\{/gm)) {
      if (selector.startsWith('.gds-prose')) continue;
      expect(selector.trim().startsWith(':where(')).toBe(true);
    }
  });

  it('give the default lane link role 4.5:1 on the default page and card', () => {
    const [, light, dark] = /--gds-text-link: light-dark\((#\w+), (#\w+)\)/.exec(styles)!;
    for (const background of ['#f8fafc', '#ffffff']) expect(getGdsContrastRatio(light, background)).toBeGreaterThanOrEqual(4.5);
    for (const background of ['#0f172a', '#1e293b']) expect(getGdsContrastRatio(dark, background)).toBeGreaterThanOrEqual(4.5);
  });
});
