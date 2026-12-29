const FAMILIES_BY_PROPERTY = [
  ['spacing', /^(?:margin|padding|scroll-margin|scroll-padding|inset)(?:-[a-z-]+)?$|^(?:grid-)?(?:row-|column-)?gap$|^(?:top|right|bottom|left|text-indent|word-spacing)$/],
  ['radius', /^border(?:-[a-z]+){0,2}-radius$/],
  ['fontSize', /^(?:font-size|font)$/],
  ['lineHeight', /^line-height$/],
  ['weight', /^font-weight$/],
  ['zIndex', /^z-index$/],
  ['tracking', /^letter-spacing$/],
  ['stroke', /^(?:border(?:-(?:top|right|bottom|left|block|inline))?(?:-(?:start|end))?|outline|column-rule)(?:-width)?$|^outline-offset$/],
  ['shadow', /^(?:box|text)-shadow$/],
  ['motion', /^(?:transition|animation)(?:-duration|-delay)?$/],
  ['size', /^(?:(?:min|max)-)?(?:width|height|inline-size|block-size)$|^(?:flex|flex-basis|grid-template-columns|grid-template-rows|grid-auto-columns|grid-auto-rows)$/],
];

/** Properties whose plain numbers are ratios or counts, never pixels. */
const UNITLESS_PROPERTIES = new Set(['flex', 'grid-template-columns', 'grid-template-rows', 'grid-auto-columns', 'grid-auto-rows']);

const RAW_LENGTH = /(?<![\w.#-])[-+]?(\d+(?:\.\d+)?|\.\d+)(px|rem|pt|pc|cm|mm|q|in|(?:[dsl])?v(?:h|w|i|b|min|max))(?![\w-])/gi;
const RAW_TRACKING = /(?<![\w.#-])[-+]?(\d+(?:\.\d+)?|\.\d+)(px|r?em|ch)(?![\w-])/gi;
const RAW_TIME = /(?<![\w.#-])-?(\d+(?:\.\d+)?|\.\d+)m?s(?![\w-])/gi;
const BARE_NUMBER = /^[-+]?(?:\d+(?:\.\d+)?|\.\d+)$/;

/** The design family of a kebab-case CSS property, or null when its values are not checked. */
export function propertyFamily(property) {
  const name = property.replace(/^-(?:webkit|moz|ms|o)-/, '');
  return FAMILIES_BY_PROPERTY.find(([, pattern]) => pattern.test(name))?.[0] ?? null;
}

/** `value` without comments, strings, `url()` and the contents of `var()` and `env()`, fallbacks included. */
export function stripReferences(value) {
  const text = value.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, ' ');
  const call = /(?<![\w-])(?:var|env|url)\(/gi;
  let out = '';
  let from = 0;
  for (let match = call.exec(text); match; match = call.exec(text)) {
    let depth = 1;
    let end = call.lastIndex;
    for (; end < text.length && depth > 0; end += 1) {
      if (text[end] === '(') depth += 1;
      else if (text[end] === ')') depth -= 1;
    }
    out += `${text.slice(from, match.index)} `;
    from = end;
    call.lastIndex = end;
  }
  return out + text.slice(from);
}

/**
 * The hand-written values in one declaration: lengths other than 0, durations of a transition or
 * animation, and for `font-weight`, `line-height` and `z-index` a plain number (`line-height: 1`
 * and every 0 are allowed).
 * A custom property is checked for lengths only.
 */
export function findRawValues(property, value) {
  const family = property.startsWith('--') ? 'custom' : propertyFamily(property);
  if (!family) return [];
  const text = stripReferences(value).replace(/!\s*important/gi, ' ').trim();
  const found = [...text.matchAll({ motion: RAW_TIME, tracking: RAW_TRACKING }[family] ?? RAW_LENGTH)].filter((match) => Number(match[1]) !== 0).map((match) => match[0].toLowerCase());
  if (BARE_NUMBER.test(text) && Number(text) !== 0) {
    if (family === 'weight' || family === 'zIndex' || (family === 'lineHeight' && Number(text) !== 1)) found.push(text);
  }
  return found;
}

const FAMILY_LABELS = {
  spacing: 'spacing', radius: 'radius', fontSize: 'font size', lineHeight: 'line height', weight: 'weight', stroke: 'stroke', size: 'size',
};

function inPixels(raw) {
  const number = Math.abs(parseFloat(raw));
  if (raw.endsWith('rem')) return number * 16;
  return raw.endsWith('px') || BARE_NUMBER.test(raw) ? number : null;
}

/** Whether a size token suits a property: a layout width is not a height, and avatar and icon sizes are not limits. */
function suits(name, property) {
  if (/^--gds-layout-/.test(name)) return name.endsWith(/height|block-size/.test(property) ? '-height' : '-width');
  return !(/^(?:min|max)-/.test(property) && /^--gds-(?:avatar|icon)-/.test(name));
}

/** The token whose default value equals or is nearest to `raw`, or null. Sizes match exactly or not at all. */
export function findToken(family, raw, property = 'width') {
  const all = DESIGN_VALUE_TOKENS[family];
  const tokens = family === 'size' ? all.filter(([, name]) => suits(name, property)) : all;
  const value = family === 'lineHeight' && !BARE_NUMBER.test(raw) ? null : inPixels(raw);
  if (!tokens || value === null) return null;
  let best = null;
  for (const [tokenValue, name] of tokens) {
    const distance = Math.abs(tokenValue - value);
    if (!best || distance < best.distance) best = { name, value: tokenValue, distance, exact: distance < 0.05 };
  }
  return best && (best.exact || family !== 'size') ? best : null;
}

/** One sentence naming the token to use for `raw` in `property`. */
export function suggestToken(property, raw) {
  if (property.startsWith('--')) return 'Reference a --gds-* token, or set the value in the theme through the GDS theme API.';
  const family = propertyFamily(property);
  if (family === 'zIndex') return 'Use a gdsZIndexToken tier, such as var(--mantine-z-index-popover).';
  if (family === 'tracking') return 'Set letter spacing in the theme through the GDS theme API.';
  if (family === 'shadow') return 'Use a --gds-elevation-* token.';
  if (family === 'motion') return 'Use a --gds-motion-duration-* token.';
  if (/v(?:h|w|i|b|min|max)$/.test(raw)) return 'Use var(--gds-viewport-height) or a --gds-layout-* token.';
  const token = findToken(family, raw, property);
  const sign = raw.startsWith('-') ? '-' : '';
  const reference = token && (sign ? `calc(-1 * var(${token.name}))` : `var(${token.name})`);
  if (token?.exact) return `Use ${reference}.`;
  if (token) {
    const unit = family === 'weight' || family === 'lineHeight' ? '' : 'px';
    return `No ${FAMILY_LABELS[family]} token equals it; the nearest is ${reference} (${sign}${token.value}${unit}).`;
  }
  return `No GDS ${FAMILY_LABELS[family] ?? 'size'} token equals it; use a GDS part that owns this size, or open a GDS issue.`;
}
