// Policy: every font lane renders every language GDS supports, in fonts the app serves.
//
// Locales, scripts and lanes come from the built package. Fails when:
// - a lane leaves out a supported language, or its stacks name no font of a script;
// - the leading family of a stack has no `@font-face` in fonts.css, or a face lacks
//   `font-display: swap` or a file in the package;
// - the font of a script has no face for a sample of that script's characters;
// - a stylesheet of a package asks another host for anything.
//
// `scripts/verify-self-hosted-fonts-runtime.mjs` checks in a browser that the files hold the glyphs.

import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

import { LANGUAGE_FONTS, SCRIPT_SAMPLES, coversText, readFontFaces } from './lib/font-families.mjs';

const root = process.cwd();
const themeDir = resolve(root, 'packages/gds-theme');
const { getGdsFontLanes, getGdsLocaleIds, getGdsLocaleScripts } = await import(join(themeDir, 'dist/index.js'));

const failures = [];
const localeIds = getGdsLocaleIds();
const scripts = getGdsLocaleScripts();
const lanes = getGdsFontLanes();
if (localeIds.length === 0) failures.push('The locale catalog is empty.');
if (scripts.length === 0) failures.push('The script catalog is empty.');
if (lanes.length === 0) failures.push('The font lane table is empty.');

const themeRequire = createRequire(join(themeDir, 'package.json'));
const fontsCss = readFileSync(join(themeDir, 'fonts.css'), 'utf8');
const faces = readFontFaces(fontsCss);
const familyOf = (face) => face['font-family'].replace(/["']/g, '');

for (const face of faces.filter((entry) => entry.src.includes('url('))) {
  const file = /url\("\.\/(fonts\/files\/[^"]+)"\)/.exec(face.src)?.[1];
  if (!file || !existsSync(join(themeDir, file))) failures.push(`${familyOf(face)}: the package has no file for ${face.src}. Run npm run build --workspace=@sovereignsquad/gds-theme.`);
  if (face['font-display'] !== 'swap') failures.push(`${familyOf(face)}: a face has no font-display: swap.`);
}

const languageFaces = LANGUAGE_FONTS.flatMap(({ language, family, package: name }) => {
  const sheet = readFileSync(join(themeDir, `fonts/${language}.css`), 'utf8').trim();
  if (sheet !== `@import '${name}/wght.css';`) failures.push(`fonts/${language}.css is not the import of ${name}.`);
  return readFontFaces(readFileSync(themeRequire.resolve(`${name}/wght.css`), 'utf8')).map((face) => ({ ...face, 'font-family': family }));
});
const facesByFamily = Map.groupBy([...faces, ...languageFaces], familyOf);

const familiesOf = (stack) => stack.split(',').map((entry) => entry.trim().replace(/["']/g, ''));

for (const script of scripts) {
  if (!SCRIPT_SAMPLES[script]) failures.push(`scripts/lib/font-families.mjs has no sample for the script "${script}".`);
}
for (const lane of lanes) {
  const missing = localeIds.filter((locale) => !lane.localeCoverage.includes(locale));
  if (missing.length > 0) failures.push(`Font lane "${lane.id}" does not cover ${missing.join(', ')}.`);
  for (const [name, stack] of [['body', lane.body], ['heading', lane.heading], ['mono', lane.mono]]) {
    const families = familiesOf(stack);
    if (!facesByFamily.has(families[0])) failures.push(`Font lane "${lane.id}": fonts.css does not declare "${families[0]}", which leads the ${name} stack.`);
    for (const script of scripts) {
      const covered = families.some((family) => coversText(facesByFamily.get(family) ?? [], SCRIPT_SAMPLES[script] ?? ''));
      if (!covered) failures.push(`Font lane "${lane.id}": no font of the ${name} stack covers ${script}.`);
    }
  }
}

for (const [dir, names] of [['gds-theme', ['fonts.css', 'styles.css', 'dates.css', 'fonts/zh.css', 'fonts/ja.css', 'fonts/ko.css']], ['gds', ['styles.css', 'dates.css', 'fonts/zh.css', 'fonts/ja.css', 'fonts/ko.css']]]) {
  for (const name of names) {
    const css = readFileSync(resolve(root, 'packages', dir, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    if (/(?:url\(|@import)\s*["']?(?:https?:)?\/\//.test(css)) failures.push(`packages/${dir}/${name} loads a file from another host.`);
  }
}

if (failures.length > 0) {
  console.error('Font lane coverage verification failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`Font lane coverage verification passed (${lanes.length} lanes cover ${localeIds.length} locales in ${scripts.length} scripts; ${faces.length} faces in fonts.css, all served from the package).`);
