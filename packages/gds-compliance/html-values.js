// Reads HTML documents and markup fragments for hand-written design values.
import { markupColor, isColorLiteral } from './color-literals.js';
import { findRawCssValues } from './css-values.js';

const attribute = (tag, name) => tag.match(new RegExp(`\\s${name}\\s*=\\s*\\\\?(["'])([\\s\\S]*?)\\\\?\\1`, 'i'))?.[2] ?? null;

/** `{ kind, line, message }` for each hand-written value in `html`. Scripts and comments are not read. */
export function findRawHtmlValues(html) {
  const findings = [];
  const blank = (text) => text.replace(/[^\n]/g, ' ');
  const source = html.replace(/<!--[\s\S]*?-->/g, blank).replace(/(<script\b[^>]*>)([\s\S]*?)(?=<\/script)/gi, (match, open, body) => open + blank(body));
  const lineAt = (offset) => source.slice(0, offset).split('\n').length;
  const color = (offset, value, where) => findings.push({
    kind: 'color', line: lineAt(offset), message: `Colour literal ${value} in ${where}. Use a --gds-* colour token, or derive the value from a GDS theme export when the page is built.`,
  });

  for (const match of source.matchAll(/<style\b[^>]*>([\s\S]*?)(?:<\/style|$)/gi)) {
    const start = lineAt(match.index + match[0].indexOf('>') + 1);
    findings.push(...findRawCssValues(match[1]).map((finding) => ({ ...finding, line: start + finding.line - 1 })));
  }
  for (const match of source.matchAll(/<([a-z][\w-]*)(\s(?:"[^"]*"|'[^']*'|[^"'>])*)>/gi)) {
    const [, name, attributes] = match;
    const style = attribute(attributes, 'style');
    if (style) findings.push(...findRawCssValues(`x{${style}}`).map((finding) => ({ ...finding, line: lineAt(match.index) })));
    const painted = markupColor(attributes);
    if (painted) color(match.index, painted, `an attribute of <${name}>`);
    if (name.toLowerCase() === 'meta' && attribute(attributes, 'name') === 'theme-color') {
      const content = attribute(attributes, 'content');
      if (content && isColorLiteral(content)) color(match.index, content, 'the theme-color meta tag');
    }
  }
  return findings;
}
