import { isNonValueString, keyedValues, literals } from './declarations.js';
import { findGoogleFontHosts, findOtherFonts, leadingOtherFont } from './generated-google-fonts.js';
import { createLocator, parseSource } from './source-tokens.js';

const FAMILY_KEYS = new Set(['fontFamily', 'fontFamilyMonospace', 'font-family', 'ff']);
const BRAND_FONT_KEYS = new Set(['display', 'body']);
/** Mantine's own values of the `ff` prop: they read the theme. */
const THEME_FONTS = new Set(['text', 'heading', 'monospace']);
const LANE_URL_READERS = new Set(['cssImportUrl', 'getGdsFontLaneStylesheetUrls']);

/** The strings and templates among tokens `start` to `end` that can lead a font stack. */
function* stackStarts({ source, tokens, partners }, start, end) {
  for (let i = start; i < end; i += 1) {
    const token = tokens[i];
    if (!token || tokens[i - 1]?.value === '+') continue;
    if (token.type === 'str' && !token.chunk && !isNonValueString(tokens, i)) yield { text: token.value, offset: token.start };
    if (token.type === 'tplStart') {
      const close = tokens[partners.get(i)];
      if (close) yield { text: source.slice(token.end, close.start), offset: token.start };
    }
  }
}

/**
 * Font findings of a script file, as `{ kind, name, line, column }`: `other-font` for a value led by
 * a family that is no Google font, `google-request` for a Google font server or a lane's URL.
 */
export function findFontsInScript(content) {
  const parsed = parseSource(content);
  const { tokens } = parsed;
  const found = new Map();
  const collect = (start, end, isPropValue = false) => {
    for (const { text, offset } of stackStarts(parsed, start, end)) {
      const family = isPropValue && THEME_FONTS.has(text) ? null : leadingOtherFont(text);
      if (family) found.set(offset, { kind: 'other-font', name: family });
    }
  };

  for (const { key, kind, start, end } of keyedValues(parsed, (name) => FAMILY_KEYS.has(name) || name === 'fonts')) {
    if (kind === 'variable' || kind === 'default') continue;
    if (key !== 'fonts') {
      collect(start, end, key === 'ff');
      continue;
    }
    if (tokens[start]?.value !== '{') continue;
    for (const inner of keyedValues(parsed, (name) => BRAND_FONT_KEYS.has(name))) {
      if (inner.kind === 'property' && inner.start > start && inner.end <= end) collect(inner.start, inner.end);
    }
  }
  tokens.forEach((token, index) => {
    if (token.type !== 'id') return;
    if (token.value === 'createGdsFontStack' && tokens[index + 1]?.value === '(') collect(index + 2, index + 3);
    if (LANE_URL_READERS.has(token.value)) found.set(token.start, { kind: 'google-request', name: token.value });
  });
  for (const { text, offset } of literals(parsed)) {
    for (const { family, index } of findOtherFonts(text)) found.set(offset + index, { kind: 'other-font', name: family });
    for (const { host, index } of findGoogleFontHosts(text)) found.set(offset + index, { kind: 'google-request', name: host });
  }
  return located(parsed.source, found);
}

/** The same findings of a stylesheet or an HTML page. */
export function findFontsInMarkup(content) {
  const text = content.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, (comment) => comment.replace(/[^\n]/g, ' '));
  const found = new Map();
  for (const { family, index } of findOtherFonts(text)) found.set(index, { kind: 'other-font', name: family });
  for (const { host, index } of findGoogleFontHosts(text)) found.set(index, { kind: 'google-request', name: host });
  return located(text, found);
}

function located(source, found) {
  const locate = createLocator(source);
  return [...found].sort(([a], [b]) => a - b).map(([offset, finding]) => ({ ...finding, ...locate(offset) }));
}
