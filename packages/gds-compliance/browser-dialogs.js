// Calls to the browser's alert(), confirm() and prompt().
import { expressionEnd, literals } from './declarations.js';
import { parseImports } from './import-parser.js';
import { parseSource } from './source-tokens.js';

const DIALOGS = new Set(['alert', 'confirm', 'prompt']);
const GLOBAL_OBJECTS = new Set(['window', 'globalThis', 'self']);
const BLOCK_KEYWORDS = new Set(['if', 'while', 'for', 'switch', 'with']);
const HANDLER_MARKUP = /<script\b|<[a-z][^>]*\son[a-z]+\s*=|javascript:/i;
const DIALOG_IN_MARKUP = /(?<![\w.$])(?:(?:window|globalThis|self)\.)?(?:alert|confirm|prompt)\(/;

/** Dialog names bound by a parameter list or destructuring pattern between `start` and `end`. */
function patternNames(parsed, start, end, names = []) {
  const { tokens, partners } = parsed;
  for (let i = start; i < end; i += 1) {
    const token = tokens[i];
    if (token.value === '{' || token.value === '[') {
      const close = partners.get(i) ?? end;
      patternNames(parsed, i + 1, close, names);
      i = close;
    } else if (token.value === '=') {
      i = expressionEnd(parsed, i + 1) - 1;
    } else if (token.type === 'id' && DIALOGS.has(token.value)) {
      const next = tokens[i + 1]?.value;
      if (i + 1 >= end || [',', '=', '?', ':', '}', ']', ')'].includes(next)) {
        // `{ confirm: ask }` binds `ask`, not `confirm`.
        if (next !== ':' || tokens[i - 1]?.value === '(' || tokens[start - 1]?.value === '(') names.push(token.value);
      }
    }
  }
  return names;
}

/** Index of the `=>` or body `{` that follows a parameter list closing at `close`, or -1. */
function functionBodyStart({ tokens, partners }, close) {
  let i = close + 1;
  if (tokens[i]?.value === ':') {
    let generics = 0;
    for (i += 1; i < tokens.length; i += 1) {
      const { value } = tokens[i];
      const typeLiteral = value === '{' && [':', '|', '&', '<', ','].includes(tokens[i - 1].value);
      if (typeLiteral || value === '(' || value === '[') i = partners.get(i) ?? i;
      else if (value === '<') generics += 1;
      else if (value === '>') generics -= 1;
      else if (generics <= 0 && [';', ',', ')', '}', '=', '{', '=>'].includes(value)) break;
    }
  }
  return tokens[i]?.value === '=>' || tokens[i]?.value === '{' ? i : -1;
}

/** `{ name, from, to }` token ranges in which a dialog name refers to a local binding. */
function findBindings(parsed, content) {
  const { tokens, partners } = parsed;
  const bindings = [];
  const bind = (names, from, to) => names.forEach((name) => bindings.push({ name, from, to }));

  for (const entry of parseImports(content)) {
    if (entry.reExport) continue;
    const locals = [entry.defaultBinding, entry.namespaceBinding, ...entry.named.map((binding) => binding.local)];
    bind(locals.filter((name) => DIALOGS.has(name)), 0, tokens.length);
  }

  const blocks = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const { value, type } = tokens[i];
    const block = blocks[blocks.length - 1];
    const [from, to] = block === undefined ? [0, tokens.length] : [block, partners.get(block) ?? tokens.length];
    if (value === '{' && type === 'punct') blocks.push(i);
    else if (value === '}' && type === 'punct') blocks.pop();
    else if (type === 'id' && (value === 'const' || value === 'let' || value === 'var')) {
      let at = i + 1;
      for (;;) {
        const patternStart = at;
        at = (tokens[at]?.value === '{' || tokens[at]?.value === '[') ? (partners.get(at) ?? at) + 1 : at + 1;
        bind(patternNames(parsed, patternStart, at), from, to);
        while (at < tokens.length && ![',', ';', '=', 'of', 'in', ')', '}'].includes(tokens[at].value)) {
          at = (partners.get(at) ?? at) + 1;
        }
        if (tokens[at]?.value === '=') at = expressionEnd(parsed, at + 1);
        if (tokens[at]?.value !== ',') break;
        at += 1;
      }
    } else if (type === 'id' && (value === 'function' || value === 'class')) {
      if (DIALOGS.has(tokens[i + 1]?.value)) bind([tokens[i + 1].value], from, to);
    } else if (value === '(') {
      const close = partners.get(i);
      if (close === undefined || BLOCK_KEYWORDS.has(tokens[i - 1]?.value)) continue;
      const body = functionBodyStart(parsed, close);
      if (body === -1) continue;
      let end = body;
      if (tokens[body].value === '{') end = partners.get(body) ?? tokens.length;
      else if (tokens[body + 1]?.value === '{') end = partners.get(body + 1) ?? tokens.length;
      else end = expressionEnd(parsed, body + 1);
      bind(patternNames(parsed, i + 1, close), i, end);
    } else if (type === 'id' && DIALOGS.has(value) && tokens[i + 1]?.value === '=>') {
      const end = tokens[i + 2]?.value === '{' ? partners.get(i + 2) ?? tokens.length : expressionEnd(parsed, i + 2);
      bind([value], i, end);
    }
  }
  return bindings;
}

/** True when the name at `i`, followed by `(`, declares a function or method. */
function isDefinition({ tokens, partners }, i) {
  const previous = tokens[i - 1]?.value;
  if (previous === 'function' || previous === '#') return true;
  const close = partners.get(i + 1);
  const next = close === undefined ? undefined : tokens[close + 1]?.value;
  return next === '{' || (next === ':' && previous !== '?' && previous !== 'case');
}

/**
 * True when comment-free source calls a browser dialog: a `window`, `globalThis` or `self`
 * member, or a bare `alert`, `confirm` or `prompt` with no local binding in scope. Strings
 * count only when they are markup with script or event handlers.
 */
export function hasBrowserDialog(content) {
  const parsed = parseSource(content);
  const { tokens } = parsed;
  for (const { text } of literals(parsed)) {
    if (HANDLER_MARKUP.test(text) && DIALOG_IN_MARKUP.test(text)) return true;
  }

  let bindings;
  const isBound = (name, at) => {
    bindings ??= findBindings(parsed, content);
    return bindings.some((binding) => binding.name === name && at >= binding.from && at <= binding.to);
  };

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.type !== 'id' || !DIALOGS.has(token.value)) continue;
    const call = tokens[i + 1]?.value === '?.' ? tokens[i + 2] : tokens[i + 1];
    if (call?.value !== '(') continue;
    // "prompt (optional)" is prose.
    if (token.value === 'prompt' && tokens[i + 1].start !== token.end) continue;
    const previous = tokens[i - 1]?.value;
    if (previous === '.' || previous === '?.') {
      const object = tokens[i - 2]?.value;
      if (GLOBAL_OBJECTS.has(object) && tokens[i - 3]?.value !== '.') return true;
    } else if (!isDefinition(parsed, i) && !isBound(token.value, i)) {
      return true;
    }
  }
  return false;
}
