// Finds the value that belongs to a property, prop or CSS declaration.

const BINARY_OPERATORS = new Set(['+', '-', '*', '/', '%', '**', '??', '||', '&&', '===', '!==', '==', '!=', '=>', '|', '&']);
const COMPARISONS = new Set(['<', '>', '<=', '>=']);
const PREFIXES = new Set(['!', '-', '+', '~', '...', 'typeof', 'await', 'new', 'async', 'void']);
const OPENERS = new Set(['(', '[', '{', '`']);

/** Index after the expression that starts at `start`. */
export function expressionEnd({ tokens, partners }, start) {
  let i = start;
  let ternaries = 0;
  const attributeString = tokens[start]?.type === 'str';
  while (i < tokens.length) {
    while (PREFIXES.has(tokens[i]?.value) && tokens[i].type !== 'str') i += 1;
    const operand = tokens[i];
    if (!operand) break;
    if (OPENERS.has(operand.value) && operand.type !== 'str') {
      i = (partners.get(i) ?? tokens.length - 1) + 1;
    } else if (operand.type === 'punct' || operand.type === 'tplEnd') {
      break;
    } else {
      i += 1;
    }
    for (;;) {
      const next = tokens[i];
      if (!next || next.type === 'str') break;
      if (next.value === '(' || next.value === '[' || next.type === 'tplStart') {
        i = (partners.get(i) ?? tokens.length - 1) + 1;
      } else if (next.value === '.' || next.value === '?.') {
        i += 2;
      } else if (next.value === 'as' || next.value === 'satisfies') {
        i += 2;
      } else if (next.value === '!') {
        i += 1;
      } else {
        break;
      }
    }
    const operator = tokens[i];
    if (!operator || operator.type !== 'punct') break;
    if (operator.value === '?') {
      ternaries += 1;
    } else if (operator.value === ':' && ternaries > 0) {
      ternaries -= 1;
    } else if (!BINARY_OPERATORS.has(operator.value) && !(COMPARISONS.has(operator.value) && !attributeString)) {
      break;
    }
    i += 1;
  }
  return i;
}

/**
 * Yields `{ key, kind, start, end }` for each object property, JSX attribute or assignment
 * whose name satisfies `isKey`. `kind` is `property`, `attribute`, `member`, `variable` or
 * `default`; `start` and `end` bound the value in `tokens`.
 */
export function* keyedValues(parsed, isKey) {
  const { tokens } = parsed;
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if ((token.type !== 'id' && token.type !== 'str') || token.chunk || !isKey(token.value)) continue;
    const previous = tokens[i - 1];
    const next = tokens[i + 1];
    let kind;
    if (next?.value === ':' && next.type === 'punct' && (!previous || previous.value === '{' || previous.value === ',')) {
      kind = 'property';
    } else if (token.type === 'id' && next?.value === '=' && next.type === 'punct') {
      const value = tokens[i + 2];
      if (previous?.value === '.' || previous?.value === '?.') kind = 'member';
      else if (['const', 'let', 'var'].includes(previous?.value)) kind = 'variable';
      else if (previous && !['{', ',', '(', ';'].includes(previous.value) && (value?.type === 'str' || value?.value === '{' || value?.type === 'tplStart')) kind = 'attribute';
      else kind = 'default';
    } else {
      continue;
    }
    yield { key: token.value, kind, index: i, start: i + 2, end: expressionEnd(parsed, i + 2) };
  }
}

/** True when the string at `index` is an object key or a comparison operand, not a value. */
export function isNonValueString(tokens, index) {
  const previous = tokens[index - 1]?.value;
  const next = tokens[index + 1]?.value;
  if (next === ':' && (previous === '{' || previous === ',')) return true;
  return [previous, next].some((value) => value === '===' || value === '!==' || value === '==' || value === '!=');
}

/** The text of every string and template literal, with its offset in the source. */
export function* literals({ source, tokens, partners }) {
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.type === 'str' && !token.chunk) {
      yield { text: token.value, offset: token.start + 1 };
    } else if (token.type === 'tplStart') {
      const close = tokens[partners.get(i)];
      if (close) yield { text: source.slice(token.end, close.start), offset: token.end };
    }
  }
}

/** End of a CSS value in literal text: `;`, `}` or a closing quote outside `(...)` and `${...}`. */
function cssValueEnd(text, start) {
  let parens = 0;
  let braces = 0;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '(') parens += 1;
    else if (ch === ')') parens -= 1;
    else if (ch === '$' && text[i + 1] === '{') { braces += 1; i += 1; } else if (ch === '{' && braces > 0) braces += 1;
    else if (ch === '}' && braces > 0) braces -= 1;
    else if (parens <= 0 && braces === 0) {
      if (ch === ';' || ch === '}' || ch === '{' || ch === '"' || ch === "'" || ch === '<') return i;
    }
  }
  return text.length;
}

/** Yields `{ property, start, end }` for CSS declarations of the named properties in `text`. */
export function* cssDeclarations(text, propertyPattern) {
  const declaration = new RegExp(`(?<![^\\s;{"'\`])(${propertyPattern})\\s*:`, 'g');
  for (const match of text.matchAll(declaration)) {
    let start = match.index + match[0].length;
    while (/\s/.test(text[start] ?? '')) start += 1;
    yield { property: match[1], start, end: cssValueEnd(text, start) };
  }
}
