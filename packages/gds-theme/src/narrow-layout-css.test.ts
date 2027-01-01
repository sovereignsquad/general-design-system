import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const stylesCss = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '..', 'styles.css'), 'utf8');

describe('narrow-container layout rules in styles.css (#982)', () => {
  it('never lets text break anywhere: anywhere drops min-content to one character', () => {
    expect(stylesCss).not.toMatch(/overflow-wrap:\s*anywhere/);
    expect(stylesCss).toMatch(/\.mantine-Anchor-root:where\(:not\(\[data-gds-fixed-tone\]\)\) \{\s*overflow-wrap: break-word;/);
  });

  it('caps stack and non-growing group children at the container width', () => {
    expect(stylesCss).toMatch(/\.mantine-Stack-root > \*,\s*\.mantine-Group-root:not\(\[data-grow\]\) > \* \{\s*max-width: 100%;/);
  });

  it('keeps inline code whole on its line', () => {
    expect(stylesCss).toMatch(/\.mantine-Code-root:not\(\[data-block\]\) \{\s*display: inline-block;\s*max-width: 100%;/);
  });

  it('does not compound insets for nested containers and nested section panels on compact screens', () => {
    const compact = stylesCss.slice(stylesCss.indexOf('@media (max-width: 47.99em) {\n  .mantine-Container-root > .mantine-Container-root'));
    expect(compact).toMatch(/\.mantine-Container-root > \.mantine-Container-root \{\s*padding-inline: 0;/);
    expect(compact).toMatch(/\[data-gds-section-panel\] \[data-gds-section-panel\] \{\s*padding-inline: 0;\s*border-inline-width: 0;/);
  });
});

describe('DiscoveryShell phone bottom bar rules in styles.css (#1182)', () => {
  const rule = (target: string) => {
    const start = stylesCss.indexOf(`[data-gds-bottom-bar] [data-gds-nav-orientation='horizontal'] ${target} {`);
    expect(start).toBeGreaterThan(-1);
    return stylesCss.slice(start, stylesCss.indexOf('}', start));
  };

  it('stacks each item and lets the items share the width without shrinking below their text', () => {
    const item = rule('.gds-navlink');
    expect(item).toMatch(/display: grid;/);
    expect(item).toMatch(/flex: 1 0 0;/);
    expect(item).toMatch(/min-width: max-content;/);
    expect(rule('.gds-navlink-body')).toMatch(/grid-row: 2;/);
    expect(rule('.mantine-Group-root:has(.gds-navlink)')).toMatch(/flex: 1 0 auto;/);
  });
});

describe('long words in form fields', () => {
  it('breaks field labels and lets fields shrink to their container', () => {
    expect(stylesCss).toMatch(/\[data-gds-form-field-label\],\s*:where\(legend\) \{\s*overflow-wrap: break-word;\s*max-width: 100%;/);
    expect(stylesCss).toMatch(/\[data-gds-form-field\],\s*:where\(fieldset\) \{\s*min-width: 0;/);
  });

  it('drops the automatic minimum width in accessibility mode without outranking any rule', () => {
    expect(stylesCss).toMatch(/:where\(html\[data-gds-accessibility-mode='on'\] main \*\) \{\s*min-width: 0;/);
  });
});

describe('bottom toasts and a phone bottom bar', () => {
  it('lifts the toasts by the bar height while a bar is on screen', () => {
    const lifted = /\[data-gds-toast-viewport\^='bottom'\] \{\s*margin-bottom: calc\(var\(--gds-layout-bottom-bar-height, 64px\)/g;
    expect(stylesCss.match(lifted)).toHaveLength(3);
    expect(stylesCss).toMatch(/html:has\(\[data-gds-bottom-bar\]\) \[data-gds-toast-viewport/);
    expect(stylesCss).toMatch(/html:has\(\[data-gds-adaptive-nav\]\) \[data-gds-toast-viewport/);
    expect(stylesCss).toMatch(/@media \(max-width: 47\.99em\) \{\s*html:has\(\[data-gds-tab-bar\]:not\(\[data-gds-viewport-frame\] \*\)\)/);
  });
});

describe('current item in a horizontal navigation', () => {
  it('is underlined', () => {
    expect(stylesCss).toMatch(/\[data-gds-nav-orientation='horizontal'\] \.gds-navlink:where\(\[data-active\], \[aria-current='page'\]\) \{\s*box-shadow: inset 0 calc\(-1 \* var\(--gds-focus-ring-width\)\) 0 var\(--gds-nav-active-indicator\);/);
  });
});
