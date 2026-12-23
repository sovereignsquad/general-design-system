import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { runComplianceCheck } from './index.js';
import { ACCENT_BACKGROUND_VARIABLES } from './generated-accent-background-vars.js';
import { ACCENT, ACCENT_BACKGROUND_VECTORS } from './design-rule-vectors.fixtures.js';

const fixtures = [];
afterAll(() => fixtures.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function accentFindings(code) {
  const dir = mkdtempSync(join(tmpdir(), 'gds-accent-'));
  fixtures.push(dir);
  writeFileSync(join(dir, 'gds-adoption.json'), JSON.stringify({ compliance: {} }));
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src/A.tsx'), code);
  return runComplianceCheck({ manifestPath: join(dir, 'gds-adoption.json') }).findings
    .filter((finding) => finding.rule === 'design-rule.accent-as-background');
}

const tokenOf = (finding) => finding.message.split('"')[1];

describe('design-rule.accent-as-background declaration matching (#776)', () => {
  it.each(ACCENT_BACKGROUND_VECTORS)('$name', ({ code, tokens }) => {
    expect(accentFindings(code).map(tokenOf)).toEqual(tokens);
  });

  it('ignores accent definitions in a 200 KB single-line bundle', () => {
    const definitions = ACCENT_BACKGROUND_VARIABLES.map((name) => `"${name}":x`).join(',');
    const unit = `var m={${definitions}};var b={background:x.page};`;
    const bundle = unit.repeat(50) + 'var q=1;'.repeat(30000);
    expect(bundle.length).toBeGreaterThan(200000);
    expect(accentFindings(bundle)).toEqual([]);
  });

  it('reports the line and column of the token, with CRLF line endings', () => {
    const findings = accentFindings(`const s = {\r\n  background:\r\n    'var(${ACCENT})',\r\n};\r\n`);
    expect(findings.map((finding) => finding.file)).toEqual(['src/A.tsx:3:10']);
  });

  it('counts columns from after a byte order mark', () => {
    const findings = accentFindings(`\uFEFFconst s = { bg: '${ACCENT}' };`);
    expect(findings.map((finding) => finding.file)).toEqual(['src/A.tsx:1:18']);
  });

  it('reads past a regex literal that contains a quote', () => {
    const findings = accentFindings(`const r = /'/g; const s = { bg: 'var(${ACCENT})' };`);
    expect(findings).toHaveLength(1);
  });
});
