// The colour-literal grammar shared by the colour rules.
import { stripReferences } from './generated-design-values.js';

export const CSS_NAMED_COLORS = `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue
blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan
darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon
darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey
dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey
honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral
lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue
lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue
mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue
mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen
paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue
saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen
steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen`.split(/\s+/);

const NAMED = new Set(CSS_NAMED_COLORS);
// Mantine theme colour keys. Outside a style context, a data value or component prop with one of
// these names is a theme token.
const MANTINE_THEME_KEYS = new Set(['dark', 'gray', 'red', 'pink', 'grape', 'violet', 'indigo', 'blue', 'cyan', 'teal', 'green', 'lime', 'yellow', 'orange', 'white', 'black']);

const SHORT_HEX = /^#(?:[0-9a-fA-F]{3,4})$/;
const SHORT_HEX_WORD = /(?<![\w&#-])#(?:[0-9a-fA-F]{3,4})(?![\w-])/;
const NAMED_WORD = new RegExp(`(?<![\\w#./$-])(?:${CSS_NAMED_COLORS.join('|')})(?![\\w.(-])`, 'i');
const CSS_VALUE_SHAPE = /gradient\(|\b(?:solid|dashed|dotted|double|inset)\b|(?:^|\s)-?\d*\.?\d+(?:px|rem|em)?\s/;

/** Property and attribute names whose value is a colour. */
export const COLOR_KEY = /^(?:color|c|bg|fill|stroke|background|backgroundColor|background-color|border(?:[A-Z]\w*)?Color|outlineColor|textDecorationColor|caretColor|accentColor|stopColor|floodColor|lightingColor|fillStyle|strokeStyle)$/;
const MARKUP_ATTRIBUTE = /(?<![\w-])(?:fill|stroke|color|bgcolor|stop-color)=\\?["']([^"'\\<>]*)\\?["']/g;

/** True when `value`, written in a colour position, is or contains a short hex or named colour. */
function isColorValue(value, { named = true, themeKeys = false } = {}) {
  const text = value.replace(/var\([^()]*\)|url\([^)]*\)|!important/g, ' ').trim();
  if (SHORT_HEX.test(text)) return true;
  if (named && NAMED.has(text.toLowerCase())) return !(themeKeys && MANTINE_THEME_KEYS.has(text));
  if (!CSS_VALUE_SHAPE.test(text)) return false;
  return SHORT_HEX_WORD.test(text) || (named && NAMED_WORD.test(text));
}

const CSS_HEX = /(?<![\w&#-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/;
const CSS_FUNCTION = /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/gi;
// Stylesheet properties whose value can hold a colour, logical and vendor forms included.
const CSS_COLOR_PROPERTY = /^(?:--[\w-]+|(?:[\w-]+-)?color|(?:-webkit-)?(?:background|border|outline|column-rule|text-decoration|text-emphasis|text-stroke|box-shadow|text-shadow|box-reflect|filter|backdrop-filter|fill|stroke)(?:-[\w-]+)?)$/;

/**
 * True when a relative colour, `rgb(from var(--c) 255 0 0)`, takes no channel from its origin.
 * Keeping one, `hsl(from var(--c) h s 30%)`, or computing one is a derivation of the origin.
 */
function replacesEveryChannel(args) {
  let channels = args.replace(/^\s*from\b/i, ' ');
  for (let previous = ''; previous !== channels;) {
    previous = channels;
    channels = channels.replace(/[\w-]+\([^()]*\)/g, 'x');
  }
  const words = channels.split('/')[0].trim().split(/\s+/);
  const literal = words.filter((word) => /^(?:[+-]?\d*\.?\d+(?:%|deg|grad|rad|turn)?|none)$/i.test(word));
  return literal.length >= 3 && !words.some((word) => /^(?:[rgbhslwacxyz]|alpha)$/i.test(word));
}

/**
 * True when a colour function's arguments, with every `var()` blanked, still write a channel.
 * A `calc()` on a token channel and an alpha beside token channels, `rgb(var(--rgb), 0.5)` or `rgb(var(--rgb) / 0.5)`, is not one.
 */
function hasLiteralChannel(text, from) {
  let depth = 1;
  let end = from;
  for (; end < text.length && depth > 0; end += 1) {
    if (text[end] === '(') depth += 1;
    else if (text[end] === ')') depth -= 1;
  }
  const args = text.slice(from, depth ? end : end - 1);
  if (/^\s*from\b/i.test(args)) return replacesEveryChannel(args);
  // A `calc()` missing an operand did its arithmetic on a `var()`.
  // The leading word is `color()`'s colour space, which may hold digits.
  const body = args
    .replace(/calc\(\s*[*/+-][^()]*\)|calc\([^()]*[*/+-]\s*\)/gi, ' ')
    .replace(/^\s*[a-z][\w-]*/i, '');
  const items = body.split('/')[0].split(',');
  const isAlpha = items.length === 4 || (items.length === 2 && !items[0].trim());
  return /\d/.test((isAlpha ? items.slice(0, -1) : items).join(' '));
}

/**
 * The first colour literal in a stylesheet value that holds no strings, `url()` or `var()`,
 * or null. Named colours count only for a colour property or a custom property.
 */
export function cssValueColor(property, value) {
  const hex = value.match(CSS_HEX);
  if (hex) return hex[0];
  for (const match of value.matchAll(CSS_FUNCTION)) {
    if (hasLiteralChannel(value, match.index + match[0].length)) return `${match[0]})`;
  }
  return CSS_COLOR_PROPERTY.test(property) ? value.match(NAMED_WORD)?.[0] ?? null : null;
}

/** True when `value`, written as a colour, is a literal rather than a token or a theme colour name. */
export function isColorLiteral(value, { named = true, themeKeys = false } = {}) {
  const text = stripReferences(value);
  return cssValueColor('', text) !== null || isColorValue(text, { named, themeKeys });
}

/** The colour literal in a colour attribute of markup text, or null. */
export function markupColor(text) {
  for (const match of text.matchAll(MARKUP_ATTRIBUTE)) {
    if (isColorLiteral(match[1])) return match[1];
  }
  return null;
}
