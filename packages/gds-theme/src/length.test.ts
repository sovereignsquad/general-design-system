import { describe, expect, it } from 'vitest';
import { resolveGdsDensityTokens, resolveGdsTypographyTokens, GDS_SPACE_STEPS, GDS_TEXT_STEPS } from './index';
import { formatGdsLengthPx, resolveGdsLengthPx } from './length';

describe('resolveGdsLengthPx', () => {
  it('reads px, rem, zero and calc() products', () => {
    expect(resolveGdsLengthPx('0')).toBe(0);
    expect(resolveGdsLengthPx('44px')).toBe(44);
    expect(resolveGdsLengthPx('0.75rem')).toBe(12);
    expect(resolveGdsLengthPx('calc(0.625rem * var(--mantine-scale))')).toBe(10);
    expect(resolveGdsLengthPx('calc(1rem * 0.7023)')).toBe(11.24);
    expect(resolveGdsLengthPx('calc(1rem * var(--mantine-scale))', { scale: 1.25 })).toBe(20);
    expect(resolveGdsLengthPx('1rem', { rootFontPx: 20 })).toBe(20);
  });

  it('returns null for what it cannot resolve', () => {
    expect(resolveGdsLengthPx('calc(1rem + 2px)')).toBeNull();
    expect(resolveGdsLengthPx('clamp(1rem, 2vw, 2rem)')).toBeNull();
    expect(resolveGdsLengthPx('var(--gds-space-md)')).toBeNull();
    expect(resolveGdsLengthPx('1.5')).toBeNull();
  });

  it('formats a resolvable length as px and leaves the rest as written', () => {
    expect(formatGdsLengthPx('calc(0.625rem * var(--mantine-scale))')).toBe('10px');
    expect(formatGdsLengthPx('clamp(1rem, 2vw, 2rem)')).toBe('clamp(1rem, 2vw, 2rem)');
  });

  it('resolves every spacing step and font size the system ships', () => {
    const density = resolveGdsDensityTokens();
    for (const step of GDS_SPACE_STEPS) expect(resolveGdsLengthPx(density[`--gds-space-${step}`])).not.toBeNull();
    const type = resolveGdsTypographyTokens();
    for (const step of GDS_TEXT_STEPS) expect(resolveGdsLengthPx(type[`--gds-font-size-${step}`])).not.toBeNull();
  });
});
