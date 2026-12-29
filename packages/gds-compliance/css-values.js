// Reads the declarations of a stylesheet and reports the values that are typed by hand.
import { cssValueColor } from './color-literals.js';
import { findRawValues, stripReferences, suggestToken } from './generated-design-values.js';

/** Blocks whose declarations are descriptors of a font or a registered property, not styles. */
const DESCRIPTOR_BLOCKS = /^@(?:font-face|font-palette-values|property|counter-style)\b/i;

/**
 * Yields `{ property, value, line }` for each declaration. Selectors and at-rule conditions,
 * such as `@media (max-width: 600px)`, are not declarations.
 */
export function* stylesheetDeclarations(css) {
  const source = css.replace(/\/\*[\s\S]*?(?:\*\/|$)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/g,
    (match, string) => string ?? match.replace(/[^\n]/g, ' '));
  const blocks = [];
  let start = 0;
  let depth = 0;
  let quote = null;
  let line = 1;
  let startLine = 1;

  for (let i = 0; i <= source.length; i += 1) {
    const ch = source[i];
    if (ch === '\n') line += 1;
    if (quote) {
      if (ch === '\\') i += 1;
      else if (ch === quote || ch === '\n') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === undefined || (depth === 0 && (ch === '{' || ch === ';' || ch === '}'))) {
      const segment = source.slice(start, i);
      const text = segment.trim();
      if (ch === '{') {
        blocks.push(text);
      } else {
        const declaration = text.match(/^(-{0,2}[a-zA-Z_][\w-]*)\s*:\s*([\s\S]+)$/);
        if (declaration && blocks.length && !blocks.some((block) => DESCRIPTOR_BLOCKS.test(block))) {
          const lead = segment.slice(0, segment.length - segment.trimStart().length);
          const property = declaration[1].startsWith('--') ? declaration[1] : declaration[1].toLowerCase();
          yield { property, value: declaration[2], line: startLine + (lead.match(/\n/g)?.length ?? 0) };
        }
        if (ch === '}') blocks.pop();
      }
      start = i + 1;
      startLine = line;
    }
  }
}

/**
 * `{ property, value, kind, line, message }` for each hand-written value. `kind` is `value`,
 * `color` or `important`; one declaration gives at most one finding of each kind.
 */
export function findRawCssValues(css) {
  const findings = [];
  for (const { property, value, line } of stylesheetDeclarations(css)) {
    const plain = value.replace(/\s*!\s*important\s*$/i, '').replace(/\s+/g, ' ').trim();
    const report = (kind, message) => findings.push({ property, value: plain, kind, line, message });

    const raw = findRawValues(property, plain);
    if (raw.length) report('value', `Raw value ${raw.join(', ')} in ${property}. ${suggestToken(property, raw[0])}`);

    const color = cssValueColor(property, stripReferences(plain));
    if (color) report('color', `Colour literal ${color} in ${property}. Use a --gds-* colour token, or define the colour in the theme file.`);

    if (/!\s*important\s*$/i.test(value)) {
      report('important', `!important on ${property}. Use a component prop or a GDS theme option instead of overriding with priority.`);
    }
  }
  return findings;
}
