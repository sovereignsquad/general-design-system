// Every stylesheet a GDS package exports, through the PostCSS plugins a Next.js webpack build runs
// on it. Fails on any warning, such as autoprefixer's for `align-items: end` in a flex container.
//
// The plugins and their options are Next.js's own defaults (next/dist/build/webpack/config/blocks/
// css/plugins.js). Two probes, one faulty and one clean, prove first that they still warn.
//
// Needs the packages built first (npm run build): gds-core exports a sheet from dist.
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
const PACKAGES = ['gds', 'gds-theme', 'gds-core', 'gds-admin', 'gds-a11y'];
const fromNext = createRequire(join(ROOT, 'apps/reference-next/package.json'));
const postcss = fromNext('postcss');
const presetEnv = fromNext('next/dist/compiled/postcss-preset-env');
const flexbugs = fromNext('next/dist/compiled/postcss-flexbugs-fixes');

async function warningsOf(css, from) {
  const plugins = [flexbugs, presetEnv({ browsers: ['defaults'], autoprefixer: { flexbox: 'no-2009' }, stage: 3, features: { 'custom-properties': false } })];
  const result = await postcss(plugins).process(css, { from, map: false });
  return result.warnings().map(({ line, text }) => `${relative(ROOT, from)}:${line}: ${text}`);
}

const problems = [];
const probe = join(ROOT, 'probe.css');
if ((await warningsOf('a { display: flex; align-items: end; }', probe)).length !== 1) problems.push('The plugins no longer warn about `align-items: end` in a flex container, so this check proves nothing.');
if ((await warningsOf('a { display: grid; align-items: end; }', probe)).length !== 0) problems.push('The plugins warn about `align-items: end` in a grid container.');

const sheets = PACKAGES.flatMap((name) => {
  const { exports = {} } = JSON.parse(readFileSync(join(ROOT, 'packages', name, 'package.json'), 'utf8'));
  return Object.values(exports).filter((target) => typeof target === 'string' && target.endsWith('.css')).map((target) => join(ROOT, 'packages', name, target));
});
if (sheets.length === 0) problems.push('No package exports a stylesheet.');
for (const sheet of sheets) {
  if (existsSync(sheet)) problems.push(...await warningsOf(readFileSync(sheet, 'utf8'), sheet));
  else problems.push(`${relative(ROOT, sheet)} is missing; run npm run build first.`);
}

if (problems.length > 0) {
  console.error(`Stylesheet prefixing failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`Stylesheet prefixing passed: ${sheets.length} exported stylesheets give no warning in the PostCSS plugins of a Next.js build.`);
