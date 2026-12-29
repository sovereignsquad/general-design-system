import { describe, expect, it } from 'vitest';
import { gdsScaleWithText } from './text-scale';

describe('gdsScaleWithText', () => {
  it('multiplies a pixel size by the text scale', () => {
    expect(gdsScaleWithText(240)).toBe('calc(240px * var(--gds-text-scale, 1))');
    expect(gdsScaleWithText('var(--gds-layout-side-rail-width, 240px)')).toBe('calc(var(--gds-layout-side-rail-width, 240px) * var(--gds-text-scale, 1))');
  });

  it('leaves rem and em lengths, which follow the root font size', () => {
    expect(gdsScaleWithText('18rem')).toBe('18rem');
    expect(gdsScaleWithText('2.5em')).toBe('2.5em');
  });
});
