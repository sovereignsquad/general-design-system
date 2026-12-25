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
