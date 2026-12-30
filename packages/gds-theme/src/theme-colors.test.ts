import { describe, expect, it } from 'vitest';
import { createBrandTheme } from './brand-tokens';
import { getGdsThemeColorMeta, getGdsThemeColors } from './theme-colors';
import { getGdsVibeThemes } from './vibe-themes';

describe('getGdsThemeColors', () => {
  it('resolves opaque colours for every preset in both schemes', () => {
    for (const { id } of getGdsVibeThemes()) {
      const colors = getGdsThemeColors(id);
      for (const scheme of ['light', 'dark'] as const) {
        for (const value of Object.values(colors[scheme])) expect(value, `${id} ${scheme}`).toMatch(/^#[0-9a-f]{6}$/);
      }
      expect(colors.light.page, id).not.toBe(colors.dark.page);
    }
  });

  it('reads the light and dark values of a brand theme', () => {
    const brand = createBrandTheme({
      brandColors: { navy: '#171717', terracotta: '#ff7166', sage: '#166534', cream: '#f7f5ef', slate: '#5c574f' },
      fonts: { display: 'Anton', body: 'Inter' },
    });
    const colors = getGdsThemeColors(brand);
    expect(colors.light.page).toBe(brand.cssVariables['--gds-bg-page']);
    expect(colors.dark.page).toBe('#090909');
    expect(colors.light.brand).toBe('#171717');
    expect(colors.dark.brand).toBe('#f7f5ef');
  });

  it('lays a translucent surface over the page', () => {
    const cssVariables = { '--gds-bg-page': '#fafafa', '--gds-bg-page-dark': '#101010', '--gds-bg-card': 'rgba(255, 255, 255, 0.5)', '--gds-bg-card-dark': 'rgba(255, 255, 255, 0.1)', '--gds-brand-primary': '#123' };
    const colors = getGdsThemeColors({ cssVariables });
    expect(colors.light).toMatchObject({ page: '#fafafa', surface: '#fdfdfd', brand: '#112233' });
    expect(colors.dark).toMatchObject({ page: '#101010', surface: '#282828', brand: '#112233' });
  });

  it('names a variable that is not a literal colour', () => {
    expect(() => getGdsThemeColors({ cssVariables: { '--gds-bg-page': 'var(--page)' } })).toThrow(/--gds-bg-page is "var\(--page\)" in the light scheme/);
    expect(() => getGdsThemeColors({ cssVariables: {} })).toThrow(/--gds-bg-page is "undefined"/);
  });
});

describe('getGdsThemeColorMeta', () => {
  it('returns one tag per system colour scheme', () => {
    const { light, dark } = getGdsThemeColors('cosmic');
    expect(getGdsThemeColorMeta('cosmic')).toEqual([
      { name: 'theme-color', media: '(prefers-color-scheme: light)', content: light.page },
      { name: 'theme-color', media: '(prefers-color-scheme: dark)', content: dark.page },
    ]);
    expect(getGdsThemeColorMeta('cosmic', 'brand').map((meta) => meta.content)).toEqual([light.brand, dark.brand]);
  });
});
