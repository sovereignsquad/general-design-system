import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, '../styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]*\.mantine-Badge-root:not\(\[data-circle\]\)[^{}]*)\{([^}]*)\}/g)];

describe('badge label wrapping', () => {
  it('applies in accessibility mode and to data-gds-badge-wrap, never to circle badges', () => {
    expect(rules).toHaveLength(2);
    for (const [, selector] of rules) {
      expect(selector).toContain("html[data-gds-accessibility-mode='on']");
      expect(selector).toContain('[data-gds-badge-wrap]');
    }
    const body = rules.map((rule) => rule[2]).join('');
    expect(body).toContain('white-space: normal');
    expect(body).toContain('height: auto');
    expect(body).not.toContain('!important');
    expect(body.replace(/var\([^()]*\)/g, '')).not.toMatch(/\d(px|rem|em)\b/);
  });
});
