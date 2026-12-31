import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, '../styles.css'), 'utf8');
const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]*\[data-gds-button-wrap\][^{}]*)\{([^}]*)\}/g)];
const body = rules.map((rule) => rule[2]).join('');

describe('[data-gds-button-wrap]', () => {
  it('lets the label wrap and the button grow from a control-step floor', () => {
    expect(body).toContain('white-space: normal');
    expect(body).toContain('height: auto');
    expect(body).toContain('min-height: max(var(--button-height, 0px), var(--gds-control-height-md, 2.75rem))');
  });

  it('forces nothing and writes no length outside a token fallback', () => {
    expect(body).not.toContain('!important');
    expect(body.replace(/var\([^()]*\)/g, '')).not.toMatch(/\d(px|rem|em)\b/);
  });
});

describe('a label longer than its button (#1326)', () => {
  const rule = (selector: string) => [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((match) => match[1].replace(/\/\*[\s\S]*?\*\//g, '').trim() === selector).map((match) => match[2]).join('');

  it('runs to more lines and grows the button from its size', () => {
    expect(rule('.mantine-Button-label')).toContain('white-space: normal');
    expect(rule('.mantine-Button-root')).toContain('height: auto');
    expect(rule('.mantine-Button-root')).toContain('min-height: var(--button-height)');
  });

  it('stays on one line in a table cell', () => {
    expect(rule('.mantine-Table-table .mantine-Button-label')).toContain('white-space: nowrap');
  });
});

describe('button labels in accessibility mode', () => {
  it('lays the label out as a block, so a long word can break', () => {
    expect(css).toMatch(/html\[data-gds-accessibility-mode='on'\] \.mantine-Button-label \{\s*display: block;\s*height: auto;\s*min-width: 0;/);
    expect(body).toContain('display: block');
    expect(body).toContain('text-box-trim: none');
    expect(css).toMatch(/html\[data-gds-accessibility-mode='on'\] \.mantine-Button-label \{[^}]*text-box-trim: none;/);
  });
});

describe('button loading layer', () => {
  it('stays inside the button, so it adds no scrollable overflow', () => {
    expect(css).toMatch(/:root \.mantine-Button-root::before \{\s*inset: 0;\s*\}/);
  });
});
