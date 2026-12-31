import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyGdsFontLane, createGdsFontStack, getGdsCjkFontFamilies, getGdsFontLanes, resolveGdsFontLane, toGdsCssFontStack } from './font-lanes';
import { createBrandTheme } from './brand-tokens';
import { resetGdsDevWarnings } from './dev-warnings';
import { warnMissingLanguageFont } from './language-font-warning';
import { createPublicBrandTheme, gdsTheme } from './theme';

const cjk = 'var(--gds-font-family-cjk, "Noto Sans SC"';
const first = (stack: string | undefined) => stack?.split(',')[0];

describe('createGdsFontStack', () => {
  it('leads with the family and ends in the fallback of every language', () => {
    const stack = createGdsFontStack('Lora');
    expect(stack).toMatch(/^Lora, "Lora Variable", Inter, "Inter Fallback", "Noto Sans", /);
    expect(stack).toContain(cjk);
    expect(stack).toMatch(/sans-serif$/);
    expect(createGdsFontStack('Open Sans')).toMatch(/^"Open Sans", "Open Sans Variable", Inter, /);
    expect(createGdsFontStack("'Open Sans'")).toBe(createGdsFontStack('Open Sans'));
    expect(createGdsFontStack('Open Sans Variable')).toMatch(/^"Open Sans Variable", Inter, /);
  });

  it('uses the sized stand-in of a family fonts.css ships', () => {
    expect(createGdsFontStack('Playfair Display', 'serif')).toMatch(/^"Playfair Display", "Playfair Display Fallback", "Source Serif 4", /);
    expect(createGdsFontStack('Inter')).toBe(toGdsCssFontStack(resolveGdsFontLane('inter').body));
    expect(createGdsFontStack('JetBrains Mono', 'mono')).toBe(toGdsCssFontStack(resolveGdsFontLane('inter').mono));
  });

  it('keeps a list and a variable at the front and drops an early generic keyword', () => {
    expect(createGdsFontStack('"Fraunces", Georgia, serif', 'serif')).toMatch(/^Fraunces, "Fraunces Variable", Georgia, "Source Serif 4", /);
    expect(createGdsFontStack('var(--font-brand, "A, B")')).toMatch(/^var\(--font-brand, "A, B"\), Inter, /);
  });

  it('leaves a finished stack, a GDS variable and a keyword alone, and rejects an empty name', () => {
    const stack = createGdsFontStack('Lora');
    expect(createGdsFontStack(stack)).toBe(stack);
    expect(createGdsFontStack('var(--gds-font-family-body)')).toBe('var(--gds-font-family-body)');
    expect(createGdsFontStack('inherit')).toBe('inherit');
    expect(() => createGdsFontStack(' ')).toThrow('empty');
  });
});

describe('font lanes', () => {
  it('lead with a family the app serves', () => {
    for (const lane of getGdsFontLanes()) {
      expect(lane.loadStrategy, lane.id).toBe('self-hosted');
      for (const stack of [lane.body, lane.heading, lane.mono]) expect(first(stack), lane.id).not.toMatch(/system-ui|^ui-|Georgia/);
    }
  });

  it('leave the order of Chinese, Japanese and Korean to the page language', () => {
    expect(applyGdsFontLane(gdsTheme, 'manrope').fontFamily).toContain(cjk);
    expect(getGdsCjkFontFamilies('ja')).toMatch(/^"Noto Sans JP", "Noto Sans JP Variable", "Noto Sans SC"/);
  });
});

describe('brand themes', () => {
  const roles = { primary: '#0b5fff', page: '#ffffff', text: '#16181d' };
  const variables = (theme: { other?: Record<string, unknown> }) => theme.other?.gdsCssVariables as Record<string, string>;

  it('createPublicBrandTheme takes a family by name, also for text outside Mantine', () => {
    const theme = createPublicBrandTheme({ overrides: { fontFamily: 'Lora', headings: { fontFamily: 'Fraunces, serif' }, fontFamilyMonospace: 'Fira Code' } });
    expect(theme.fontFamily).toBe(createGdsFontStack('Lora'));
    expect(theme.headings.fontFamily).toBe(createGdsFontStack('Fraunces', 'serif'));
    expect(theme.fontFamilyMonospace).toBe(createGdsFontStack('Fira Code', 'mono'));
    expect(variables(theme)['--gds-font-family-display']).toBe(theme.headings.fontFamily);
    expect(createPublicBrandTheme().fontFamily).toMatch(/^var\(--gds-font-family-body, Inter,/);
  });

  it('createBrandTheme takes a family by name and defaults to the lane variables', () => {
    const branded = createBrandTheme({ roles, fonts: { body: 'Lora', display: 'Fraunces' } });
    expect(branded.mantineTheme.fontFamily).toBe(createGdsFontStack('Lora'));
    expect(branded.cssVariables['--gds-font-family-display']).toBe(createGdsFontStack('Fraunces'));
    expect(createBrandTheme({ roles }).mantineTheme.fontFamily).toMatch(/^var\(--gds-font-family-body, Inter,/);
  });
});

describe('language font warning', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const declare = (...families: string[]) => {
    document.fonts.forEach = (visit) => families.forEach((family) => visit({ family } as FontFace, { family } as FontFace, document.fonts));
  };
  beforeEach(() => { vi.useFakeTimers(); warn.mockClear(); resetGdsDevWarnings(); });
  afterEach(() => { vi.useRealTimers(); Reflect.deleteProperty(document.fonts, 'forEach'); });

  it('names the stylesheet a Japanese page lacks', () => {
    declare('Inter');
    warnMissingLanguageFont('ja');
    vi.runAllTimers();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('@sovereignsquad/gds/fonts/ja.css'));
  });

  it('is silent when the font is declared, for another language and after clean-up', () => {
    declare('"Noto Sans JP Variable"');
    warnMissingLanguageFont('ja');
    warnMissingLanguageFont('hu');
    warnMissingLanguageFont('ko')?.();
    vi.runAllTimers();
    expect(warn).not.toHaveBeenCalled();
  });
});
