import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

/** The copy of Lightning CSS that Vite's build uses. */
const fromVite = createRequire(createRequire(import.meta.url).resolve('vite'));
const { transform } = fromVite('lightningcss') as {
  transform: (options: { filename: string; code: Uint8Array; targets: Record<string, number>; minify: boolean }) => { code: Uint8Array };
};

const lowered = Buffer.from(transform({
  filename: 'styles.css',
  code: readFileSync('packages/gds-theme/styles.css'),
  targets: { chrome: 111 << 16, safari: (16 << 16) | (4 << 8) },
  minify: true,
}).code).toString();

/** The declarations of every rule with exactly this selector. */
const rule = (selector: string) => lowered.split('}')
  .filter((part) => part.slice(part.lastIndexOf('}') + 1).split('{').at(-2) === selector)
  .map((part) => part.split('{').at(-1))
  .join(';');

describe('light-dark() after a build that lowers it', () => {
  it('is lowered to the two switch properties', () => {
    expect(lowered).not.toContain('light-dark(');
    expect(lowered).toContain('var(--lightningcss-light,');
  });

  it.each([
    ['light', '--lightningcss-light:initial;--lightningcss-dark: '],
    ['dark', '--lightningcss-light: ;--lightningcss-dark:initial'],
  ])('sets the switch for the %s scheme', (scheme, switches) => {
    expect(rule(`[data-mantine-color-scheme=${scheme}]`)).toContain(switches);
  });

  it('follows the device before a scheme is known', () => {
    const selector = ':root:not([data-mantine-color-scheme])';
    expect(lowered).toContain(`${selector}{--lightningcss-light:initial;--lightningcss-dark: `);
    expect(lowered).toContain(`@media (prefers-color-scheme:dark){${selector}{--lightningcss-light: ;--lightningcss-dark:initial`);
  });
});
