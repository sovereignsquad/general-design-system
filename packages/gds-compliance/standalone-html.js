// HTML documents built in strings, where GDS and Mantine stylesheets are not loaded.
import { literals } from './declarations.js';
import { createLocator, parseSource } from './source-tokens.js';

const DOCUMENT = /<html[\s>]|<!doctype html/i;
// A reference with a fallback renders the fallback.
const REFERENCE = /var\(\s*(--(?:mantine|gds)-[\w-]+)\s*\)/g;
const LINKS_GDS_STYLESHEET = /(?:<link\b[^>]*href=\\?["']|@import\s+(?:url\()?\\?["']?)[^"')>]*gds[\w./-]*\.css/i;
// A stylesheet supplied through a template hole cannot be read.
const INTERPOLATED_STYLESHEET = /<link\b[^>]*href=\\?["'][^"']*\$\{|<style[^>]*>\s*\$\{/i;
const DEFINES_GDS_PROPERTIES = /(?<![\w(-])--gds-[\w-]+\s*:/;

/** `{ name, line }` for the first unresolved variable of each standalone HTML literal. */
export function findUnresolvedHtmlVars(content) {
  if (!DOCUMENT.test(content)) return [];
  const parsed = parseSource(content);
  const locate = createLocator(parsed.source);
  const findings = [];
  for (const { text, offset } of literals(parsed)) {
    if (!DOCUMENT.test(text) || LINKS_GDS_STYLESHEET.test(text) || INTERPOLATED_STYLESHEET.test(text) || DEFINES_GDS_PROPERTIES.test(text)) continue;
    const reference = [...text.matchAll(REFERENCE)].find((match) => !new RegExp(`${match[1]}\\s*:`).test(text));
    if (reference) findings.push({ name: reference[1], line: locate(offset + reference.index).line });
  }
  return findings;
}
