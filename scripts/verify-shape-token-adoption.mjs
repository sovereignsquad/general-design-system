// Checks that package code takes every corner shape from a `--gds-radius-*` token: no literal
// radius in styles, no `radius` prop on a size key or number, no Mantine radius variable.
// Token declarations (axes.ts, presets/) are the source of the values and are not scanned.
// Output: audit/shape-token-adoption.json

import { readFileSync, readdirSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { SHAPE_ALLOWLIST } from './shape-token-adoption.config.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const fail = (msg) => { console.error(`FAIL ${msg}`); process.exit(1); };

const { GDS_RADIUS_STEPS, GDS_RADIUS_ROLES } = await import(join(ROOT, 'packages/gds-theme/dist/index.js'));
if (!GDS_RADIUS_STEPS) fail('Could not load the shape axis from packages/gds-theme/dist — run `npm run build` first.');
const KNOWN = new Set([...GDS_RADIUS_STEPS, ...GDS_RADIUS_ROLES]);

const SKIP = /(\.test\.|\.stories\.|packages\/gds-theme\/src\/(axes\.ts|presets\/))/;
const walk = (dir, out = []) => {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (!/node_modules|dist|__snapshots__/.test(e.name)) walk(p, out); }
    else if (/\.(ts|tsx|css)$/.test(e.name) && !SKIP.test(relative(ROOT, p))) out.push(p);
  }
  return out;
};

// Comments keep their line breaks so reported line numbers stay right.
const stripComments = (text) => text
  .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
  .replace(/^\s*\/\/.*$/gm, '');

const SIZE_OR_LENGTH = /^(xs|sm|md|lg|xl|-?[\d.]+(px|rem|em|%)?)$/;
const MANTINE_RADIUS = /var\(\s*--mantine-radius-/;
const LITERAL_FALLBACK = /var\(\s*--[\w-]+\s*,\s*-?[\d.]+(px|rem|em|%)?\s*\)/;
const badLiteral = (value) => SIZE_OR_LENGTH.test(value) || MANTINE_RADIUS.test(value) || LITERAL_FALLBACK.test(value);
const literalsIn = (expr) => [...expr.matchAll(/'([^']*)'|"([^"]*)"|`([^`]*)`/g)].map((m) => m[1] ?? m[2] ?? m[3]);

/** Declarations in one source, as { index, text, bad }. */
function declarations(source, isCss) {
  const found = [];
  const add = (m, values) => found.push({ index: m.index, text: m[0], bad: values.find(badLiteral) });

  if (isCss || /border(-[a-z]+)*-radius\s*:/.test(source)) {
    for (const m of source.matchAll(/border(?:-(?:top|bottom|start|end|left|right))*-radius\s*:\s*([^;}`"']+(?:'[^']*')?)/g)) {
      const value = m[1].replace(/!important/, '').trim();
      const tokenless = !value.includes('var(') && !value.includes('${') && !/^(inherit|initial|unset)$/.test(value);
      found.push({ index: m.index, text: m[0], bad: tokenless || MANTINE_RADIUS.test(value) || LITERAL_FALLBACK.test(value) ? value : undefined });
    }
    if (isCss) return found;
  }
  // Style objects: borderRadius, borderTopLeftRadius and the like.
  for (const m of source.matchAll(/border[A-Za-z]*Radius\s*:\s*([^,;\n}]+)/g)) {
    const expr = m[1].trim();
    const values = /^-?[\d.]+$/.test(expr) ? [expr] : literalsIn(expr);
    const unstyled = values.filter((v) => !v.includes('var(--') && !/^(inherit|initial|unset)$/.test(v) && /\d/.test(v));
    found.push({ index: m.index, text: m[0], bad: unstyled[0] ?? values.find(badLiteral) });
  }
  // `radius` props, parameter defaults and object fields.
  for (const m of source.matchAll(/\bradius\s*=\s*"([^"]*)"/g)) add(m, [m[1]]);
  for (const m of source.matchAll(/\bradius\s*=\s*\{([^{}]*)\}/g)) {
    add(m, /^\s*-?[\d.]+\s*$/.test(m[1]) ? [m[1].trim()] : literalsIn(m[1]));
  }
  for (const m of source.matchAll(/\bradius\s*=\s*'([^']*)'/g)) add(m, [m[1]]);
  for (const m of source.matchAll(/\bradius\s*:\s*(?:'([^']*)'|"([^"]*)"|(-?\d[\d.]*))/g)) add(m, [m[1] ?? m[2] ?? m[3]]);
  return found;
}

const violations = [];
const allowed = [];
const matchedKeys = new Set();
let scanned = 0;

for (const file of walk(join(ROOT, 'packages'))) {
  const rel = relative(ROOT, file);
  const raw = readFileSync(file, 'utf8');
  const source = stripComments(raw);
  const lines = raw.split('\n');
  const lineOf = (index) => source.slice(0, index).split('\n').length;

  for (const m of source.matchAll(/var\(\s*--gds-radius-([a-zA-Z-]+)/g)) {
    // A token the axis does not define renders as nothing at all.
    if (!KNOWN.has(m[1])) violations.push({ at: `${rel}:${lineOf(m.index)}`, value: m[0], why: `--gds-radius-${m[1]} is not a declared step or role.` });
  }

  for (const d of declarations(source, file.endsWith('.css'))) {
    scanned += 1;
    if (d.bad === undefined) continue;
    const line = lineOf(d.index);
    const key = `${rel}::${lines[line - 1].trim()}`;
    const entry = SHAPE_ALLOWLIST[key];
    if (entry) {
      matchedKeys.add(key);
      if (!entry.reason?.trim()) fail(`Shape allowlist entry ${key} has no reason.`);
      if (!entry.reviewBy) fail(`Shape allowlist entry ${key} has no reviewBy.`);
      if (Date.parse(entry.reviewBy) < Date.now()) fail(`Shape allowlist entry ${key} expired ${entry.reviewBy}.`);
      allowed.push({ at: `${rel}:${line}`, value: d.bad, reviewBy: entry.reviewBy });
      continue;
    }
    violations.push({ at: `${rel}:${line}`, value: d.text.trim(), why: 'literal corner shape — use a theme default or var(--gds-radius-<role>).' });
  }
}

if (!scanned) fail('No radius declarations found. Extraction is broken, not the system shapeless.');

const unused = Object.keys(SHAPE_ALLOWLIST).filter((k) => !matchedKeys.has(k));

mkdirSync(join(ROOT, 'audit'), { recursive: true });
writeFileSync(join(ROOT, 'audit/shape-token-adoption.json'), `${JSON.stringify({
  declarationsScanned: scanned,
  allowlisted: allowed.length,
  violationCount: violations.length,
  allowed,
  violations,
}, null, 2)}\n`);

console.log('Shape token adoption\n');
console.log(`  radius declarations  ${String(scanned).padStart(4)}`);
console.log(`  allowlisted          ${String(allowed.length).padStart(4)}`);
console.log(`  violations           ${String(violations.length).padStart(4)}`);

if (violations.length || unused.length) {
  console.error('');
  for (const v of violations) console.error(`FAIL ${v.at} — ${v.value}\n     ${v.why}`);
  for (const k of unused) console.error(`FAIL ${k}\n     allowlist entry matches no declaration. Delete the entry.`);
  console.error(`\n${violations.length} violation(s), ${unused.length} stale allowlist entr(ies).`);
  process.exit(1);
}
console.log('\nEvery corner shape is token-governed or allowlisted with a reason.');
