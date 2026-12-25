// Checks that gds-core and gds-admin carry no hex colour: colours come from tokens.
// Strings, templates and stylesheets are read; comments are not.

import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';
import { COLOUR_ALLOWLIST } from './colour-literals.config.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const HEX = /(?<![&\w])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;

const walk = (dir, out = []) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (!/node_modules|dist|__snapshots__|locales/.test(e.name)) walk(p, out); }
    else if (/\.(ts|tsx|css)$/.test(e.name) && !/\.(test|stories)\./.test(e.name)) out.push(p);
  }
  return out;
};

function texts(file, source) {
  if (file.endsWith('.css')) return [{ text: source.replace(/\/\*[\s\S]*?\*\//g, ''), line: 1 }];
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const found = [];
  const visit = (node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) {
      found.push({ text: node.text, line: tree.getLineAndCharacterOfPosition(node.getStart()).line + 1 });
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return found;
}

const violations = [];
const matched = new Set();
let files = 0;

for (const pkg of ['gds-core', 'gds-admin']) {
  for (const file of walk(join(ROOT, 'packages', pkg, 'src'))) {
    files += 1;
    const rel = relative(ROOT, file);
    for (const { text, line } of texts(file, readFileSync(file, 'utf8'))) {
      for (const [hex] of text.matchAll(HEX)) {
        const key = `${rel}::${hex.toLowerCase()}`;
        const entry = COLOUR_ALLOWLIST[key];
        if (entry && entry.reason?.trim() && Date.parse(entry.reviewBy) >= Date.now()) matched.add(key);
        else violations.push(`${rel}:${line} — ${hex}${entry ? ' (allowlist entry expired or without a reason)' : ''}`);
      }
    }
  }
}

const unused = Object.keys(COLOUR_ALLOWLIST).filter((k) => !matched.has(k));
if (!files) { console.error('FAIL No source files scanned.'); process.exit(1); }
if (violations.length || unused.length) {
  for (const v of violations) console.error(`FAIL ${v}\n     hard-coded colour — read it from a token.`);
  for (const k of unused) console.error(`FAIL ${k}\n     allowlist entry matches nothing. Delete the entry.`);
  process.exit(1);
}
console.log(`Colour literals: ${files} files, no hex colour outside ${matched.size} allowlisted.`);
