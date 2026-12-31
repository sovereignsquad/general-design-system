const families = new Set(GOOGLE_FONT_FAMILIES.map((family) => family.toLowerCase()));

/** Whether `name` is a Google font, under its own name, the npm package's or a sized stand-in's. */
export const isGoogleFont = (name) => families.has(name.toLowerCase().replace(/ (?:variable|fallback)$/, ''));

/** The parts of a `font-family` value that commas separate; quotes and brackets keep theirs. */
const splitStack = (value) => value.match(/(?:"[^"]*"|'[^']*'|\((?:[^()]|\([^()]*\))*\)|[^,"'()])+/g) ?? [];

/**
 * The family that leads `value` when it is not a Google font, or null. A variable, an
 * interpolation and a CSS-wide keyword take their font from elsewhere.
 */
export function leadingOtherFont(value) {
  const first = (splitStack(value)[0] ?? '').replace(/\s*!important\s*$/, '').trim().replace(/^(["'])(.*)\1$/, '$2').trim();
  if (first === '' || /[(${}<>]/.test(first) || /^(?:inherit|initial|unset|revert|revert-layer)$/i.test(first)) return null;
  return isGoogleFont(first) ? null : first;
}

const FONT_DECLARATION = /(?<![\w-])(font-family|--gds-font-family-[a-z]+|font)\s*:\s*((?:"[^"]*"|'[^']*'|\([^)]*\)|[^;{}"'()<])+)/gi;
const SHORTHAND_FAMILY = /(?:^|\s)[\d.]+(?:px|rem|em|pt|%|vw|vh|ch)(?:\s*\/\s*[\w.%]+)?\s+(.+)$/s;
const GOOGLE_FONT_HOST = /\bfonts\.(?:googleapis|gstatic)\.com\b/g;

/** The CSS declarations in `text` led by another font, as `{ family, index }`. */
export function findOtherFonts(text) {
  // The name in an `@font-face` is a definition; its use is reported.
  const css = text.replace(/@font-face\s*\{[^}]*\}/gi, (block) => block.replace(/[^\n]/g, ' '));
  return [...css.matchAll(FONT_DECLARATION)].flatMap((match) => {
    const stack = match[1].toLowerCase() === 'font' ? SHORTHAND_FAMILY.exec(match[2].trim())?.[1] : match[2];
    const family = stack ? leadingOtherFont(stack) : null;
    return family ? [{ family, index: match.index }] : [];
  });
}

/** Where `text` names a Google font server, as `{ host, index }`. */
export const findGoogleFontHosts = (text) => [...text.matchAll(GOOGLE_FONT_HOST)].map((match) => ({ host: match[0], index: match.index }));
