import { describe, expect, it } from 'vitest';
import { GDS_DEFAULT_TYPOGRAPHY_AXIS, GDS_HEADING_LEVELS, resolveGdsTypographyTokens } from './axes';
import { gdsTheme } from './theme';

const maxSize = (axis?: Parameters<typeof resolveGdsTypographyTokens>[0]) => resolveGdsTypographyTokens(axis)['--gds-heading-max-size'];

describe('--gds-heading-max-size', () => {
  it('is never below the largest heading at 100% text', () => {
    expect(maxSize()).toBe('max(calc(40px * var(--mantine-scale)), 10vw)');
    expect(maxSize({ headings: { h1: { size: '3.5rem' } } })).toBe('max(calc(56px * var(--mantine-scale)), 10vw)');
  });

  it('takes a theme value and rejects anything but a length', () => {
    expect(maxSize({ headingMaxSize: '100vw' })).toBe('max(calc(40px * var(--mantine-scale)), 100vw)');
    expect(() => maxSize({ headingMaxSize: '50%' })).toThrow(/heading maximum size is "50%"/);
  });

  it('leaves a heading whose size only the browser can resolve unlimited', () => {
    expect(maxSize({ scale: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.scale, overrides: { '4xl': 'clamp(2rem, 6vw, 4rem)' } }, headings: { h1: { size: '4xl' } } }))
      .toBe('max(calc(28px * var(--mantine-scale)), var(--gds-heading-h1-size), 10vw)');
  });

  it('limits every heading level of the theme', () => {
    for (const level of GDS_HEADING_LEVELS) {
      expect(gdsTheme.headings?.sizes?.[level]?.fontSize).toBe(`min(var(--gds-heading-${level}-size), var(--gds-heading-max-size))`);
    }
  });
});
