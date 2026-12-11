// Spacing decisions come from the density axis, not from literals.
//
// Style objects must name a space role through var(--gds-space-<role>); a step reference
// (var(--gds-space-md), var(--mantine-spacing-md)) is a violation, since a step does not say
// which role's density tier it stands for. JSX spacing props in gds-core and gds-admin components
// (gap, p*, m*, spacing, gutter, padding) must name a space role such as "stack-gap-tight"; a step
// name, a number other than 0, or a key gdsTheme.spacing does not declare is a violation.
//
// Two things are deliberately not violations:
//   `0`  — a reset is the absence of spacing, not a spacing decision.
//   `em` — scales with its own font size, which the step scale cannot express.
//
// Output: audit/density-token-adoption.json

import { readFileSync, readdirSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { DENSITY_ALLOWLIST } from './density-token-adoption.config.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const fail = (msg) => { console.error(`FAIL ${msg}`); process.exit(1); };

const { GDS_SPACE_STEPS, GDS_SPACE_ROLE_KEYS } = await import(join(ROOT, 'packages/gds-theme/dist/index.js'));
if (!GDS_SPACE_STEPS || !GDS_SPACE_ROLE_KEYS) fail('Could not load the density axis from packages/gds-theme/dist — run `npm run build` first.');
const KNOWN = new Set([...GDS_SPACE_STEPS, ...GDS_SPACE_ROLE_KEYS].map((s) => `--gds-space-${s}`));
const ROLE_KEYS = new Set(GDS_SPACE_ROLE_KEYS);
const STEPS = new Set(GDS_SPACE_STEPS);

const walk = (dir, out = []) => {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (!/node_modules|dist|__snapshots__/.test(e.name)) walk(p, out); }
    else if (/\.(ts|tsx)$/.test(e.name) && !e.name.includes('.test.')) out.push(p);
  }
  return out;
};

const PROP = /\b(padding|margin|gap|rowGap|columnGap)(Top|Bottom|Left|Right|Inline|Block)?\s*:\s*([^,;\n}]+)/g;
const violations = [];
const allowed = [];
let scanned = 0;
let adopted = 0;

for (const file of walk(join(ROOT, 'packages'))) {
  const rel = relative(ROOT, file);
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    for (const m of line.matchAll(PROP)) {
      scanned += 1;
      const value = m[3].trim().replace(/,$/, '').trim();
      const at = `${rel}:${i + 1}`;

      const refs = [...value.matchAll(/var\(\s*--(gds-space|mantine-spacing)-([a-z0-9-]+)/g)];
      if (refs.length) {
        for (const [, , key] of refs) {
          if (!KNOWN.has(`--gds-space-${key}`)) violations.push({ at, value, why: `--gds-space-${key} is not a declared space step or role — it would resolve to nothing.` });
          else if (STEPS.has(key) && key !== 'none') violations.push({ at, value, why: `"${key}" is a spacing step; name the space role and tier it stands for, e.g. var(--gds-space-stack-gap-tight).` });
          else adopted += 1;
        }
        continue;
      }
      if (/^['"]?0['"]?$/.test(value)) continue;                                  // reset, not a decision
      if (/em\b/.test(value) && !/rem\b/.test(value)) continue;                   // font-relative by intent
      if (!/^['"]?[\d.]/.test(value)) continue;                                   // expression, not judgeable statically

      const entry = DENSITY_ALLOWLIST[at];
      if (entry) {
        if (!entry.reason?.trim()) fail(`Density allowlist entry ${at} has no reason.`);
        if (!entry.reviewBy) fail(`Density allowlist entry ${at} has no reviewBy.`);
        if (Date.parse(entry.reviewBy) < Date.now()) fail(`Density allowlist entry ${at} expired ${entry.reviewBy}.`);
        allowed.push({ at, value, reason: entry.reason, reviewBy: entry.reviewBy });
        continue;
      }
      violations.push({ at, value, why: 'hardcoded spacing — read it from the density axis via var(--gds-space-<step>) or allowlist it with a reason.' });
    }
  });
}

if (!scanned) fail('No spacing declarations found. Extraction is broken, not the system spaceless.');

// ── JSX spacing props: component source names a space role, never a step ───
const JSX_PROP = /\s(gap|rowGap|columnGap|padding|p|px|py|pt|pb|pl|pr|ps|pe|m|mx|my|mt|mb|ml|mr|ms|me|spacing|verticalSpacing|horizontalSpacing|gutter)=("[^"]*"|\{)/g;
const KEEP = new Set(['0', 'none', 'auto']);
let propsScanned = 0;
let propsOnRoles = 0;
const judge = (value) => {
  if (KEEP.has(value)) return null;
  if (ROLE_KEYS.has(value)) { propsOnRoles += 1; return null; }
  if (STEPS.has(value)) return `"${value}" is a spacing step; name the space role and tier it stands for, e.g. "stack-gap-tight".`;
  if (/^-?[\d.]+(px|rem)?$/.test(value)) return `${value} is a literal length; name a space role.`;
  return `"${value}" is not a key of gdsTheme.spacing, so it resolves to an undefined variable.`;
};
for (const dir of ['packages/gds-core/src', 'packages/gds-admin/src']) {
  for (const file of walk(join(ROOT, dir))) {
    if (!file.endsWith('.tsx')) continue;
    const rel = relative(ROOT, file);
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(JSX_PROP)) {
      propsScanned += 1;
      const at = `${rel}:${text.slice(0, m.index).split('\n').length}`;
      if (m[2] !== '{') {
        const why = judge(m[2].slice(1, -1));
        if (why) violations.push({ at, value: `${m[1]}=${m[2]}`, why });
        continue;
      }
      let depth = 1;
      let end = m.index + m[0].length;
      while (depth && end < text.length) { if (text[end] === '{') depth += 1; else if (text[end] === '}') depth -= 1; end += 1; }
      const expr = text.slice(m.index + m[0].length, end - 1);
      // Quoted strings and numbers in value position; identifiers are props passed through, and a
      // string compared with ===/!== is a condition, not a value.
      const values = [
        ...[...expr.matchAll(/(!==?|===?)?\s*(?:'([^']*)'|"([^"]*)")/g)].filter((q) => !q[1]).map((q) => q[2] ?? q[3]),
        ...[...expr.replace(/'[^']*'|"[^"]*"/g, '').matchAll(/(?:^|[?:,]\s*|\b(?:base|xs|sm|md|lg|xl)\s*:\s*)(-?\d+(?:\.\d+)?)(?=\s*(?:[,}:]|$))/g)].map((n) => n[1]),
      ];
      for (const value of values) {
        const why = judge(value);
        if (why) violations.push({ at, value: `${m[1]}={${expr.trim().replace(/\s+/g, ' ')}}`, why });
      }
    }
  }
}
if (!propsScanned) fail('No JSX spacing props found in gds-core or gds-admin. Extraction is broken.');

mkdirSync(join(ROOT, 'audit'), { recursive: true });
writeFileSync(join(ROOT, 'audit/density-token-adoption.json'), `${JSON.stringify({
  declarationsScanned: scanned, adopted, jsxSpacingProps: propsScanned, jsxPropsOnRoles: propsOnRoles, allowlisted: allowed.length, violationCount: violations.length, allowed, violations,
}, null, 2)}\n`);

console.log('Density token adoption (issue 556)\n');
console.log(`  spacing declarations  ${String(scanned).padStart(4)}`);
console.log(`  token-governed        ${String(adopted).padStart(4)}`);
console.log(`  JSX spacing props     ${String(propsScanned).padStart(4)}`);
console.log(`  on a space role       ${String(propsOnRoles).padStart(4)}`);
console.log(`  allowlisted           ${String(allowed.length).padStart(4)}`);
console.log(`  violations            ${String(violations.length).padStart(4)}`);

if (violations.length) {
  console.error('');
  for (const v of violations) console.error(`FAIL ${v.at} — ${v.value}\n     ${v.why}`);
  console.error(`\n${violations.length} hardcoded spacing value(s).`);
  process.exit(1);
}
console.log('\nEvery spacing declaration is token-governed, a reset, or allowlisted with a reason.');
