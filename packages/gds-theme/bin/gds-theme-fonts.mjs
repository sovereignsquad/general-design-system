#!/usr/bin/env node
// Copies the bundled fonts next to a page that no bundler builds:
//   gds-theme-fonts <directory> [--languages zh,ja,ko]
// Writes fonts.css, its files and licences, and fonts/<language>.css with the files of each language.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

const LANGUAGES = { zh: 'noto-sans-sc', ja: 'noto-sans-jp', ko: 'noto-sans-kr' };
const args = process.argv.slice(2);
const flag = args.indexOf('--languages');
const languages = flag === -1 ? [] : (args[flag + 1] ?? '').split(',').filter(Boolean);
const target = args.find((arg, index) => !arg.startsWith('--') && (flag === -1 || index !== flag + 1));
const unknown = languages.filter((language) => !(language in LANGUAGES));

if (!target || unknown.length > 0 || (flag !== -1 && languages.length === 0)) {
  console.error(unknown.length > 0
    ? `Unknown language: ${unknown.join(', ')}. Use ${Object.keys(LANGUAGES).join(', ')}.`
    : 'Usage: gds-theme-fonts <directory> [--languages zh,ja,ko]');
  process.exit(1);
}

const root = resolve(import.meta.dirname, '..');
const out = resolve(target);
const require = createRequire(import.meta.url);
mkdirSync(join(out, 'fonts'), { recursive: true });
cpSync(join(root, 'fonts.css'), join(out, 'fonts.css'));
for (const directory of ['files', 'licenses']) cpSync(join(root, 'fonts', directory), join(out, 'fonts', directory), { recursive: true });
for (const language of languages) {
  const source = dirname(require.resolve(`@fontsource-variable/${LANGUAGES[language]}/package.json`));
  const css = readFileSync(join(source, 'wght.css'), 'utf8');
  for (const [, file] of css.matchAll(/url\(\.\/files\/([^)]+)\)/g)) cpSync(join(source, 'files', file), join(out, 'fonts/files', file));
  cpSync(join(source, 'LICENSE'), join(out, 'fonts/licenses', `${LANGUAGES[language]}.txt`));
  writeFileSync(join(out, 'fonts', `${language}.css`), css);
}
console.log(`Copied the GDS fonts to ${out}${languages.length ? `, with ${languages.join(', ')}` : ''}.`);
