// Reads the declarations of a stylesheet and reports the values that are typed by hand.
import { cssValueColor } from './color-literals.js';
import { findRawValues, stripReferences, suggestToken } from './generated-design-values.js';

export const isStylesheet = (path) => /\.(?:css|scss|less|pcss)$/i.test(path);

/** Selectors and variables that belong to GDS and Mantine, not to a client. */
const INTERNAL_SELECTOR = /\.mantine-[\w-]*|\[\s*class\s*[*^$~|]?=\s*["']?[^"'\]]*mantine-[^\]]*\]|\[\s*data-gds-[^\]]*\]/;
const MANTINE_STYLESHEET = /["'(]@mantine\/[^"')]+\.css/;
/** Width boundaries of `gdsBreakpointByAlias` in em. css-values.test.js compares them with the source. */
export const BREAKPOINTS = [36, 48, 62, 75, 88, 100];

/** Blocks whose declarations are descriptors of a font or a registered property, not styles. */
const DESCRIPTOR_BLOCKS = /^@(?:font-face|font-palette-values|property|counter-style)\b/i;

/** Sass and Less written as CSS: line comments blanked, `$name:` and `@name:` read as custom properties. */
function preprocessed(css) {
  return css
    .replace(/(^|[^:\\"'(\w])\/\/[^\n]*/g, (match, lead) => lead + ' '.repeat(match.length - lead.length))
    .replace(/(^|[;{}]\s*|\n\s*)[$@]([\w-]+)(\s*:)/g, '$1--$2$3');
}

/**
 * Yields `{ property, value, line }` for each declaration, `{ prelude, line }` for the selector or
 * at-rule that opens a block, and `{ statement, line }` for an at-rule without a block.
 */
function* readStylesheet(css, { preprocessor = false } = {}) {
  const source = (preprocessor ? preprocessed(css) : css).replace(/\/\*[\s\S]*?(?:\*\/|$)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/g,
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
      const lead = segment.slice(0, segment.length - segment.trimStart().length);
      const at = startLine + (lead.match(/\n/g)?.length ?? 0);
      if (ch === '{') {
        blocks.push(text);
        yield { prelude: text, line: at };
      } else {
        const declaration = text.match(/^(-{0,2}[a-zA-Z_][\w-]*)\s*:\s*([\s\S]+)$/);
        if (text.startsWith('@')) yield { statement: text, line: at };
        if (declaration && (blocks.length || (preprocessor && declaration[1].startsWith('--'))) && !blocks.some((block) => DESCRIPTOR_BLOCKS.test(block))) {
          const property = declaration[1].startsWith('--') ? declaration[1] : declaration[1].toLowerCase();
          yield { property, value: declaration[2], line: at };
        }
        if (ch === '}') blocks.pop();
      }
      start = i + 1;
      startLine = line;
    }
  }
}

/** The declarations of a stylesheet as `{ property, value, line }`. */
export function* stylesheetDeclarations(css, options) {
  for (const entry of readStylesheet(css, options)) {
    if (entry.property) yield entry;
  }
}

/** The GDS or Mantine internal a selector targets, or null. */
export const internalSelector = (selector) => selector.match(INTERNAL_SELECTOR)?.[0] ?? null;

/** The first width in a media condition that is not a GDS breakpoint, or null. */
export function rawBreakpoint(condition) {
  for (const [, before, raw] of condition.matchAll(/(width\s*(?::|[<>]=?)\s*)?(?<![\w.-])(\d*\.?\d+(?:px|r?em))(?=\s*(?:\)|and\b|[<>]=?\s*width))/gi)) {
    if (!before && !/[<>]/.test(condition)) continue;
    const em = parseFloat(raw) / (raw.toLowerCase().endsWith('px') ? 16 : 1);
    // `max-width` queries stop just below the boundary.
    if (!BREAKPOINTS.some((edge) => em <= edge && edge - em <= 0.0626)) return raw;
  }
  return null;
}

export const breakpointMessage = (raw) =>
  `Hand-written breakpoint ${raw}. GDS breakpoints are ${BREAKPOINTS.map((edge) => `${edge}em`).join(', ')} (gdsBreakpointByAlias). Use GdsResponsiveVisibility, useGdsBreakpoint or one of these values.`;

/**
 * `{ property, value, kind, message }` for the hand-written parts of one declaration. `kind` is
 * `value`, `color`, `important` or `override`; a declaration gives at most one finding of each kind.
 */
export function checkDeclaration(property, value) {
  const findings = [];
  const plain = value.replace(/\s*!\s*important\s*$/i, '').replace(/\s+/g, ' ').trim();
  const report = (kind, message) => findings.push({ property, value: plain, kind, message });

  const raw = findRawValues(property, plain);
  if (raw.length) report('value', `Raw value ${raw.join(', ')} in ${property}. ${suggestToken(property, raw[0])}`);

  const color = cssValueColor(property, stripReferences(plain));
  if (color) report('color', `Colour literal ${color} in ${property}. Use a --gds-* colour token, or set the colour in the theme through the GDS theme API.`);

  if (/!\s*important\s*$/i.test(value)) {
    report('important', `!important on ${property}. Use a component prop or a GDS theme option instead of overriding with priority.`);
  }
  if (property.startsWith('--mantine-')) {
    report('override', `${property} belongs to Mantine and is set by the GDS theme. Set the value in the theme through the GDS theme API.`);
  }
  return findings;
}

/** `checkDeclaration` findings with a `line`, plus `selector`, `breakpoint` and `import` findings. */
export function findRawCssValues(css, options) {
  const findings = [];
  for (const { property, value, prelude, statement, line } of readStylesheet(css, options)) {
    if (property) {
      findings.push(...checkDeclaration(property, value).map((finding) => ({ ...finding, line })));
    } else if (statement) {
      if (/^@import\b/i.test(statement) && MANTINE_STYLESHEET.test(statement)) {
        findings.push({ kind: 'import', line, message: 'The GDS stylesheet already loads the Mantine stylesheets. Import @sovereignsquad/gds/styles.css instead.' });
      }
    } else if (/^@(?:media|custom-media)\b/i.test(prelude)) {
      const raw = rawBreakpoint(prelude);
      if (raw) findings.push({ kind: 'breakpoint', line, message: breakpointMessage(raw) });
    } else {
      const internal = internalSelector(prelude);
      if (internal) {
        findings.push({ kind: 'selector', line, message: `Selector ${internal} targets the inside of a GDS part. Use a prop of the part or the GDS theme API.` });
      }
    }
  }
  return findings;
}
