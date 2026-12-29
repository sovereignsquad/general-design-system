import { describe, expect, it } from 'vitest';
import { findRawCssValues } from './css-values.js';

const found = (css) => findRawCssValues(css).map(({ property, kind }) => `${property}:${kind}`);
const rule = (declaration) => found(`.a { ${declaration} }`);

describe('findRawCssValues', () => {
  it.each([
    'margin: 4px', 'padding: 0 0 0.5rem', 'gap: 6px', 'top: -2px', 'width: 240px', 'min-height: 44px',
    'height: calc(100dvh - 4rem)', 'font-size: 13px', 'font: 600 14px/1.4 sans-serif', 'font-weight: 650',
    'line-height: 1.5', 'line-height: 20px', 'border-radius: 8px', 'border-top-left-radius: 0.5rem', 'z-index: 6',
    'letter-spacing: 1px', 'flex: 0 0 200px', 'grid-template-columns: repeat(auto-fill, minmax(240px, 1fr))',
    '--app-row: 44px', 'width: calc(var(--gds-space-md) - 2px)',
    '-webkit-border-radius: 4px', '-moz-padding-start: 4px', '-webkit-margin-before: 4px', 'gap: 4PX', 'width: 10q', 'height: 50svmin',
  ])('reports %s', (declaration) => {
    expect(rule(declaration)).toEqual([`${declaration.split(':')[0]}:value`]);
  });

  it.each([
    'margin: 0', 'padding: 0px', 'margin: 0 auto', 'width: 100%', 'height: auto', 'line-height: 1', 'font-weight: bold',
    'z-index: auto', 'gap: var(--gds-space-md)', 'gap: var(--gds-space-md, 16px)',
    'padding-top: env(safe-area-inset-top, 0px)', 'width: calc(var(--gds-control-height-md) * 1.5)',
    'z-index: calc(var(--mantine-z-index-modal) + 1)', 'margin: 1em', 'max-width: 65ch', 'flex: 1',
    'border: var(--gds-stroke-width) solid var(--gds-border)', 'color: var(--gds-text-primary, #111)', 'color: currentColor',
    'background: url("data:image/svg+xml;utf8,<svg fill=\'#000\' width=\'12px\'/>")', 'content: "#123 4px"',
    'white-space: nowrap', 'font-family: Tan, serif',
  ])('allows %s', (declaration) => {
    expect(rule(declaration)).toEqual([]);
  });

  it('reports colour literals and !important', () => {
    expect(rule('color: #112233')).toEqual(['color:color']);
    expect(rule('background: linear-gradient(red, var(--a))')).toEqual(['background:color']);
    expect(rule('box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2)')).toEqual(['box-shadow:value', 'box-shadow:color']);
    expect(rule('border: 1px solid var(--gds-border)')).toEqual(['border:value']);
    expect(rule('--app-accent: oklch(0.6 0.1 200)')).toEqual(['--app-accent:color']);
    expect(rule('display: none !important')).toEqual(['display:important']);
    expect(rule('padding: 4px !important')).toEqual(['padding:value', 'padding:important']);
    expect(rule('margin: 4px 8px 4px 8px')).toHaveLength(1);
  });

  it.each([
    'color: rgb(var(--brand-rgb))', 'color: rgba(var(--brand-rgb), 0.5)', 'color: rgb(var(--brand-rgb) / 50%)',
    'color: rgb(var(--r), var(--g), var(--b), 0.5)', 'color: hsl(var(--h) var(--s) var(--l))',
    'color: color(display-p3 var(--r) var(--g) var(--b))', 'color: color(a98-rgb var(--channels) / 0.5)',
    'color: rgb(var(--brand-rgb, 0, 0, 0))', 'color: rgb(calc(var(--r) * 2) var(--g) var(--b))',
    'color: hsl(var(--h) calc(var(--s) * 1%) var(--l))', '--app-glow: rgb(var(--brand-rgb) / var(--a, 0.2))',
  ])('allows token channels in %s', (declaration) => {
    expect(rule(declaration)).toEqual([]);
  });

  it.each([
    'color: rgb(0, 0, 0)', 'color: rgb(0 0 0 / var(--a))', 'color: rgba(0, 0, 0, var(--a))', 'color: rgb(var(--r), 0, 0)',
    'color: hsl(var(--h) 50% 50%)', 'color: color(srgb 1 0 0)', 'background: color(display-p3 1 0 0)',
    'box-shadow: 0 0 0 0 rgb(var(--rgb)), 0 0 0 0 rgb(1 2 3)',
  ])('reports literal channels in %s', (declaration) => {
    expect(rule(declaration)).toContain(`${declaration.split(':')[0]}:color`);
  });

  it.each([
    'border-inline-color: red', 'border-block-start-color: red', 'border-inline-start: 1px solid red',
    'text-decoration: underline red', 'column-rule-color: red', 'text-emphasis-color: red', 'flood-color: red',
    '-webkit-text-stroke: 1px red', 'scrollbar-color: red blue', 'filter: drop-shadow(0 0 0 red)',
  ])('reports a named colour in %s', (declaration) => {
    expect(rule(declaration)).toContain(`${declaration.split(':')[0]}:color`);
  });

  it.each([
    'color: rgb(from var(--gds-text-primary) 255 0 0)', 'color: hsl(from var(--gds-text-primary) 120 100% 50%)',
    'color: color(from var(--gds-text-primary) srgb 1 0 0)', 'color: oklch(from var(--c) 0.6 0.1 200 / 0.5)',
  ])('reports a relative colour that replaces every channel, %s', (declaration) => {
    expect(rule(declaration)).toContain(`${declaration.split(':')[0]}:color`);
  });

  it.each([
    'color: rgb(from var(--c) r g b)', 'color: rgb(from var(--c) r g b / 50%)', 'color: hsl(from var(--c) h s 30%)',
    'color: oklch(from var(--c) calc(l * 0.8) c h)', 'color: color(from var(--c) display-p3 r g b)',
  ])('allows a colour derived from its origin, %s', (declaration) => {
    expect(rule(declaration)).toEqual([]);
  });

  it('keeps the sign of a negative value in the suggested token', () => {
    const message = (css) => findRawCssValues(css)[0].message;
    expect(message('.a { margin: -16px }')).toBe('Raw value -16px in margin. Use calc(-1 * var(--gds-space-md)).');
    expect(message('.a { margin: -15px }')).toContain('nearest is calc(-1 * var(--gds-space-md)) (-16px)');
  });

  it('reads declarations, not selectors, conditions, comments or descriptors', () => {
    expect(found('@media (min-width: 48em) { .a:hover { gap: var(--gds-space-md) } }')).toEqual([]);
    expect(found('@container card (min-width: 400px) { .a { display: grid } }')).toEqual([]);
    expect(found('@supports (width: 100dvh) { a[data-x="{;}"] > b { color: inherit } }')).toEqual([]);
    expect(found('@font-face { font-family: A; font-weight: 400 700 }')).toEqual([]);
    expect(found('/* .a { gap: 4px } */ @import url("a.css");')).toEqual([]);
    expect(findRawCssValues('.a {\n  /* note\n */\n  .b { gap: 4px; }\n  padding: 8px\n}\n').map(({ line }) => line)).toEqual([4, 5]);
  });

  it('names the token to use', () => {
    const [finding] = findRawCssValues('.a { padding: 6px }');
    expect(finding.message).toBe('Raw value 6px in padding. Use var(--gds-space-text-gap).');
  });
});
