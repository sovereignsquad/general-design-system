import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { hasUseClientDirective } from './lib/use-client-directive.mjs';

const script = resolve(import.meta.dirname, 'check-export-contract.mjs');
const NAMES = ['gds-theme', 'gds-core', 'gds-admin', 'gds'];
let root;

function write(path, contents) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), contents);
}

function run(overrides = {}, exportsOfUmbrella = {}) {
  root = mkdtempSync(join(tmpdir(), 'gds-export-contract-'));
  const files = {};
  for (const name of NAMES) {
    const base = `packages/${name}`;
    files[`${base}/package.json`] = JSON.stringify({ name, exports: name === 'gds' ? exportsOfUmbrella : {} });
    files[`${base}/src/client.ts`] = "export * from './Panel';\n";
    files[`${base}/src/Panel.tsx`] = "'use client';\nexport const Panel = 1;\n";
    files[`${base}/dist/client.mjs`] = 'export * from "./Panel.mjs";\n';
    files[`${base}/dist/client.js`] = '"use strict";\n';
    files[`${base}/dist/Panel.mjs`] = '"use client";\nexport const Panel = 1;\n';
    files[`${base}/dist/Panel.js`] = '"use strict";\n"use client";\n';
  }
  for (const [path, contents] of Object.entries({ ...files, ...overrides })) write(path, contents);
  try {
    return { status: 0, output: execFileSync('node', [script], { cwd: root, encoding: 'utf8', stdio: 'pipe' }) };
  } catch (error) {
    return { status: error.status, output: `${error.stdout}${error.stderr}` };
  }
}

afterEach(() => root && rmSync(root, { recursive: true, force: true }));

describe('hasUseClientDirective', () => {
  it('reads either quote style, after comments and other directives', () => {
    expect(hasUseClientDirective("// a\n/* b */\n'use client';\n")).toBe(true);
    expect(hasUseClientDirective('"use strict";\n"use client";\n')).toBe(true);
    expect(hasUseClientDirective('import x from "y";\n"use client";\n')).toBe(false);
  });
});

describe('check-export-contract', () => {
  it('passes a build that keeps each directive', () => {
    expect(run().status).toBe(0);
  });

  it('fails when a built module loses its directive', () => {
    const result = run({ 'packages/gds-core/dist/Panel.mjs': 'export const Panel = 1;\n' });
    expect(result.status).toBe(1);
    expect(result.output).toContain('dist/Panel.mjs lost');
  });

  it.each(['server.mjs', 'index.js', 'client.mjs', 'chunk-AB12.mjs'])('fails when %s carries a directive', (file) => {
    const result = run({ [`packages/gds-admin/dist/${file}`]: '"use client";\n' });
    expect(result.status).toBe(1);
    expect(result.output).toContain(`dist/${file} carries`);
  });

  it('fails when an export target is missing', () => {
    const result = run({}, { './styles.css': './styles.css' });
    expect(result.status).toBe(1);
    expect(result.output).toContain('missing published export target ./styles.css');
  });
});
