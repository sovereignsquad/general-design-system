import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { GDS_MIN_TARGET_PX, resolveGdsAxisTokens } from './axes';
import { createBrandTheme, deriveBrandSemanticTokens } from './brand-tokens';
import { createPublicBrandTheme, gdsDarkPublicTheme, gdsTheme } from './theme';
import { createGdsFontStack } from './font-lanes';
import { contrastRatio } from './color-math';
import { GDS_GREY_WHEN_TEXT_ROLES } from './semantic-token-source';
import { getGdsDefaultLaneCssVariables, getGdsVibeThemeCssVariables } from './vibe-themes';

const stylesCss = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '..', 'styles.css'), 'utf8');
const START = '/* gds:axis-defaults:start';
const END = '/* gds:axis-defaults:end */';

function declarationsIn(css: string): Record<string, string> {
  return Object.fromEntries([...css.matchAll(/(--gds-[\w-]+)\s*:\s*([^;]+);/g)].map((match) => [match[1], match[2].trim()]));
}

/** Removes every `@media (forced-colors: active) { … }` block, matching nested braces. */
function withoutForcedColors(css: string): string {
  let out = css;
  for (let at = out.indexOf('@media (forced-colors: active)'); at !== -1; at = out.indexOf('@media (forced-colors: active)')) {
    let depth = 0;
    let end = out.indexOf('{', at);
    for (; end < out.length; end += 1) {
      if (out[end] === '{') depth += 1;
      else if (out[end] === '}' && (depth -= 1) === 0) break;
    }
    out = out.slice(0, at) + out.slice(end + 1);
  }
  return out;
}

const block = stylesCss.slice(stylesCss.indexOf(START), stylesCss.indexOf(END));
const declared = declarationsIn(block);
const axisDefaults = resolveGdsAxisTokens(undefined);
const axisDefaultsDark = resolveGdsAxisTokens(undefined, 'theme', 'dark');

const brandOptions = {
  brandColors: { navy: '#0b223e', terracotta: '#ca8570', sage: '#90a287', cream: '#faf7f1', slate: '#434c59' },
  fonts: { display: 'Fraunces', body: 'Lora' },
};

describe('default axis tokens in styles.css (#765)', () => {
  it('declares every resolveGdsAxisTokens(undefined) key with its light value, paired with the dark one where they differ', () => {
    expect(block.length).toBeGreaterThan(0);
    for (const [name, value] of Object.entries(axisDefaults)) {
      const dark = axisDefaultsDark[name];
      expect(declared[name], name).toBe(dark === value ? value : `light-dark(${value}, ${dark})`);
    }
  });

  it('pairs only the accent shade and shade glyph tokens with a separate dark value', () => {
    const paired = Object.keys(axisDefaults).filter((name) => axisDefaults[name] !== axisDefaultsDark[name]);
    expect(paired.length).toBeGreaterThan(0);
    for (const name of paired) expect(name).toMatch(/^--gds-accent-[a-z]+-(base|deep|deeper|deepest)(-on)?$/);
  });

  it('resolves the canonical focus role to --gds-vibe-focus, and declares the accent --gds-focus-ring role (#769)', () => {
    expect(axisDefaults['--gds-focus-ring-color']).toBe('var(--gds-vibe-focus)');
    expect(declared['--gds-focus-ring-color']).toBe('var(--gds-vibe-focus)');
    const light = getGdsVibeThemeCssVariables('default', 'light')['--gds-focus-ring'];
    const dark = getGdsVibeThemeCssVariables('default', 'dark')['--gds-focus-ring'];
    expect(declared['--gds-focus-ring']).toBe(`light-dark(${light}, ${dark})`);
  });

  it('declares no axis key a second time outside the generated block, except the forced-colours and accessibility-mode mappings', () => {
    const remaps = stylesCss.slice(stylesCss.indexOf('/* gds:accessibility-mode-spacing:start */'), stylesCss.indexOf('/* gds:accessibility-mode-spacing:end */'));
    expect(remaps).toContain('data-gds-accessibility-mode');
    const outside = declarationsIn(withoutForcedColors(stylesCss.replace(block, '').replace(remaps, '')));
    for (const name of Object.keys(axisDefaults)) {
      expect(outside[name], name).toBeUndefined();
    }
  });

  it('keeps a page gutter in accessibility mode at phone width', () => {
    const remaps = stylesCss.slice(stylesCss.indexOf('/* gds:accessibility-mode-spacing:start */'), stylesCss.indexOf('/* gds:accessibility-mode-spacing:end */'));
    const rule = /:is\(\[data-gds-text-size='125'\], \[data-gds-text-size='150'\], \[data-gds-text-size='175'\]\) \{\s*--gds-space-md: var\(--gds-space-xs\) !important;/;
    expect(remaps).toMatch(rule);
  });

  it('gives the NavLink floor a resolved value: --gds-control-height-md is the minimum target size', () => {
    expect(gdsTheme.components.NavLink.styles.root.minHeight).toBe('var(--gds-control-height-md)');
    expect(declared['--gds-control-height-md']).toBe(`${GDS_MIN_TARGET_PX}px`);
  });
});

describe('default badge, brand and state roles in styles.css (#968)', () => {
  const lane = getGdsDefaultLaneCssVariables();
  const pair = (name: string) => {
    const dark = lane[`${name}-dark`] ?? lane[name];
    return lane[name] === dark ? lane[name] : `light-dark(${lane[name]}, ${dark})`;
  };
  const blockOf = (marker: string) => declarationsIn(stylesCss.slice(stylesCss.indexOf(`/* gds:${marker}:start`), stylesCss.indexOf(`/* gds:${marker}:end */`)));

  it('declares every default-lane badge role as its light/dark pair', () => {
    const badges = blockOf('badge-defaults');
    const names = Object.keys(lane).filter((name) => name.startsWith('--gds-badge-') && !name.endsWith('-dark'));
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) expect(badges[name], name).toBe(pair(name));
  });

  it('declares brand and state roles, with brand primary and state info on the muted grey', () => {
    const brand = blockOf('brand-defaults');
    for (const name of ['--gds-brand-primary', '--gds-brand-primary-fg', '--gds-brand-accent', '--gds-brand-accent-action-fg', '--gds-state-success', '--gds-state-danger', '--gds-state-info']) {
      expect(brand[name], name).toBe(pair(name));
    }
    for (const role of GDS_GREY_WHEN_TEXT_ROLES) {
      expect(lane[role]).toBe(lane['--gds-text-meta']);
      const dark = lane[`${role}-dark`];
      expect(contrastRatio(dark, lane['--gds-bg-card-dark'], lane['--gds-bg-card-dark']) ?? 0).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('never paints brand primary or state info with the body text colour', () => {
    for (const suffix of ['', '-dark']) {
      const text = lane[`--gds-text-body${suffix}`];
      for (const role of GDS_GREY_WHEN_TEXT_ROLES) {
        expect(lane[`${role}${suffix}`], `${role}${suffix}`).not.toBe(text);
        expect(contrastRatio(lane[`${role}${suffix}`], text, text) ?? 0, `${role}${suffix} vs body text`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('keeps brand primary legible as a fill and as text on the card in both schemes', () => {
    for (const suffix of ['', '-dark']) {
      const fill = lane[`--gds-brand-primary${suffix}`];
      const card = lane[`--gds-bg-card${suffix}`];
      expect(contrastRatio(lane[`--gds-brand-primary-fg${suffix}`], fill, fill) ?? 0).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(fill, card, card) ?? 0).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('the default lane carries the default preset values (#970)', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const preset = getGdsVibeThemeCssVariables('default', scheme);
      for (const role of ['--gds-brand-primary', '--gds-state-info', '--gds-badge-solid-info']) {
        expect(scheme === 'light' ? lane[role] : lane[`${role}-dark`] ?? lane[role], `${role} ${scheme}`).toBe(preset[role]);
      }
    }
  });
});

describe('lanes without the preset runtime (#765)', () => {
  it('generic createBrandTheme carries every axis key and leaves its semantic roles as they were', () => {
    const { cssVariables } = createBrandTheme(brandOptions);
    for (const [name, value] of Object.entries(axisDefaults)) {
      const brandFont = { '--gds-font-family-body': 'Lora', '--gds-font-family-display': 'Fraunces' }[name];
      expect(cssVariables[name], name).toBe(brandFont ? createGdsFontStack(brandFont) : value);
    }
    const semanticKeys = Object.keys(cssVariables).filter((name) => !(name in axisDefaults));
    expect(semanticKeys.length).toBeGreaterThanOrEqual(Object.keys(deriveBrandSemanticTokens(brandOptions.brandColors)).length);
  });

  it('gdsTheme, gdsDarkPublicTheme and createPublicBrandTheme inject no axis tokens inline; the :root defaults serve them', () => {
    for (const lane of [gdsTheme, gdsDarkPublicTheme, createPublicBrandTheme(), createPublicBrandTheme({ editorialSerif: true })]) {
      expect((lane.other as { gdsCssVariables?: unknown } | undefined)?.gdsCssVariables).toBeUndefined();
    }
  });

  it('the flat lane keeps the default elevation tokens, like the flat presets do', () => {
    const flat = createPublicBrandTheme({ flatSurfaces: true });
    expect((flat.other as { gdsCssVariables?: unknown } | undefined)?.gdsCssVariables).toBeUndefined();
    expect(declared['--gds-elevation-card']).not.toBe('none');
    for (const preset of ['meadow', 'linen'] as const) {
      expect(getGdsVibeThemeCssVariables(preset, 'light')['--gds-elevation-card']).not.toBe('none');
    }
  });
});

describe('form and badge rules in styles.css', () => {
  it('sizes the icon and the gap of a button with feedback from the control tokens', () => {
    const size = 'var(--gds-control-icon-size, var(--gds-control-icon-size-sm))';
    const rule = (selector: string) => stylesCss.split(`${selector} {\n`)[1]?.split('}')[0];
    expect(rule(':is(.gds-button-section, [data-gds-button-label-stack]) svg.tabler-icon')).toContain(`width: ${size};`);
    expect(rule('[data-gds-button-label-stack] [data-gds-button-icon-room]')).toContain(`width: ${size};`);
    expect(stylesCss).toMatch(/\[data-gds-button-label-stack\] > \* \{[^}]*gap: var\(--gds-control-gap, var\(--gds-control-gap-sm\)\);/);
  });

  it('leaves an input inside a Mantine input box to that box', () => {
    const rule = stylesCss.split('\n').find((line) => line.startsWith("html[data-gds-theme-preset] input:not([type='checkbox']"));
    expect(rule).toContain(':not(.mantine-Input-input, .mantine-Input-input *)');
    expect(stylesCss).toContain('.mantine-Input-input:where(:not([data-gds-fixed-tone])) input:where(:not([data-gds-fixed-tone]))::placeholder');
  });

  it('keeps a badge at its label width in a table cell', () => {
    expect(stylesCss).toMatch(/:where\(td, th\) \.mantine-Badge-root:where\([^{]*\{\s*min-width: max-content;/);
  });
});
