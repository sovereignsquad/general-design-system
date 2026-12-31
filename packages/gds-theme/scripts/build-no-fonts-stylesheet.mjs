// Writes dist/styles-no-fonts.css: styles.css without the font @import, for apps that use system
// fonts or host their own. styles.css stays the only source of the rules.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const FONT_IMPORT = /^(?:\/\*(?:(?!\*\/)[\s\S])*\*\/\s*)?@import '\.\/fonts\.css';\n/;

/** `styles.css` without its first `@import`; throws when a font would still load. */
export function withoutFontImport(source) {
  if (!FONT_IMPORT.test(source)) throw new Error("styles.css does not start with @import './fonts.css'.");
  const css = source.replace(FONT_IMPORT, '');
  if (/fonts\.css|https?:|@font-face/.test(css.replace(/\/\*[\s\S]*?\*\//g, ''))) {
    throw new Error('styles.css loads a font outside its first @import.');
  }
  return css;
}

const packageRoot = resolve(import.meta.dirname, '..');
if (process.argv[1] === import.meta.filename) {
  mkdirSync(resolve(packageRoot, 'dist'), { recursive: true });
  writeFileSync(resolve(packageRoot, 'dist/styles-no-fonts.css'), withoutFontImport(readFileSync(resolve(packageRoot, 'styles.css'), 'utf8')));
}
