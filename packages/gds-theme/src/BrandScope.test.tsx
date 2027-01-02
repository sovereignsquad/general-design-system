import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { GdsBrandScope } from './BrandScope.client';
import { getGdsBrandScopeColors } from './brand-scope';
import { getGdsContrastRatio, getGdsExactContrastRatio } from './contrast';
import { getGdsThemeColors } from './theme-colors';
import { getGdsThemePresets } from './theme-presets';
import { GdsVibeThemeScope } from './VibeThemeScope';

const COLOURS = ['#ffffff', '#000000', '#ffee00', '#0b223e', '#7c3aed', '#f8d7e3', 'rgba(255, 0, 0, 0.3)'];

describe('getGdsBrandScopeColors', () => {
  it('keeps every colour visible and readable on both schemes of every preset', () => {
    for (const { id } of getGdsThemePresets()) {
      const surfaces = getGdsThemeColors(id);
      for (const colour of COLOURS) {
        const colors = getGdsBrandScopeColors(colour, id)!;
        for (const scheme of ['light', 'dark'] as const) {
          const { fill, onFill, text } = colors[scheme];
          const name = `${id} ${scheme} ${colour}`;
          for (const under of [surfaces[scheme].page, surfaces[scheme].surface]) {
            expect(getGdsExactContrastRatio(fill, under), name).toBeGreaterThanOrEqual(3);
            expect(getGdsExactContrastRatio(text, under), name).toBeGreaterThanOrEqual(4.5);
          }
          expect(getGdsExactContrastRatio(fill, scheme === 'dark' ? '#424242' : '#e9ecef'), name).toBeGreaterThanOrEqual(3);
          expect(getGdsExactContrastRatio(onFill, fill), name).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('leaves a colour with enough contrast alone, and says when it changed one', () => {
    const colors = getGdsBrandScopeColors('#0b223e')!;
    expect(getGdsContrastRatio(colors.light.fill, '#0b223e')).toBe(1);
    expect([colors.light.adjusted, colors.dark.adjusted]).toEqual([false, true]);
    expect(getGdsBrandScopeColors('var(--x)')).toBeNull();
  });
});

describe('GdsBrandScope', () => {
  const scope = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-gds-brand-scope]');

  it('sets both schemes for its content', () => {
    const { container } = render(<GdsBrandScope color="#ffffff">Survey</GdsBrandScope>);
    const { light, dark } = getGdsBrandScopeColors('#ffffff')!;
    expect(scope(container)!.style.getPropertyValue('--gds-brand-primary')).toBe(`light-dark(${light.fill}, ${dark.fill})`);
    expect(scope(container)).toHaveTextContent('Survey');
  });

  it('follows the preset and scheme of a surrounding theme scope', () => {
    const { container } = render(<GdsVibeThemeScope presetId="high-contrast" scheme="dark"><GdsBrandScope color="#000000" /></GdsVibeThemeScope>);
    expect(scope(container)!.style.getPropertyValue('--gds-brand-primary')).toBe(getGdsBrandScopeColors('#000000', 'high-contrast')!.dark.fill);
  });

  it('keeps the theme for a value that is not a colour', () => {
    const { container } = render(<GdsBrandScope color="customer">Survey</GdsBrandScope>);
    expect(scope(container)).toBeNull();
    expect(container).toHaveTextContent('Survey');
  });

  it('works with a preset name it does not know', () => {
    document.documentElement.setAttribute('data-gds-theme-preset', 'house-style');
    try {
      const { container } = render(<GdsBrandScope color="#0b223e">Survey</GdsBrandScope>);
      expect(scope(container)).not.toBeNull();
    } finally {
      document.documentElement.removeAttribute('data-gds-theme-preset');
    }
  });

  it('marks the height it hands on, also for a value that is not a colour', () => {
    const { container, rerender } = render(<GdsBrandScope color="customer" fillHeight>Survey</GdsBrandScope>);
    expect(container.querySelector('[data-gds-brand-scope-fill]')).not.toBeNull();
    rerender(<GdsBrandScope color="customer">Survey</GdsBrandScope>);
    expect(container.querySelector('[data-gds-brand-scope-fill]')).toBeNull();
  });
});
