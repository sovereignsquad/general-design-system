import { cssDeclarations, isNonValueString, keyedValues, literals } from './declarations.js';
import { createLocator, parseSource } from './source-tokens.js';

const BACKGROUND_KEYS = new Set(['background', 'backgroundColor', 'background-color', 'bg']);
const CUSTOM_PROPERTY = /(?<![\w-])--[\w-]+/g;

/**
 * Accent tokens used as the value of a background property, prop, member assignment or CSS
 * declaration, as `{ token, line, column }`. A custom-property definition is not a use.
 */
export function findAccentBackgrounds(content, accentTokens) {
  const parsed = parseSource(content);
  const accents = new Set(accentTokens);
  const found = new Map();

  const collect = (text, offset) => {
    for (const match of text.matchAll(CUSTOM_PROPERTY)) {
      if (accents.has(match[0])) found.set(offset + match.index, match[0]);
    }
  };

  for (const { kind, start, end } of keyedValues(parsed, (key) => BACKGROUND_KEYS.has(key))) {
    if (kind === 'variable' || kind === 'default') continue;
    for (let i = start; i < end; i += 1) {
      const token = parsed.tokens[i];
      if (token?.type === 'str' && !isNonValueString(parsed.tokens, i)) collect(token.value, token.start + 1);
    }
  }

  for (const { text, offset } of literals(parsed)) {
    if (!text.includes('background')) continue;
    for (const { start, end } of cssDeclarations(text, 'background-color|background')) {
      collect(text.slice(start, end), offset + start);
    }
  }

  const locate = createLocator(parsed.source);
  return [...found.entries()]
    .sort(([a], [b]) => a - b)
    .map(([offset, token]) => ({ token, ...locate(offset) }));
}
