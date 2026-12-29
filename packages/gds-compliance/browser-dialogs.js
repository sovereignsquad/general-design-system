// Calls to the browser's alert(), confirm() and prompt().
import { expressionEnd } from './declarations.js';
import { parseImports } from './import-parser.js';
import { parseSource } from './source-tokens.js';

const DIALOGS = new Set(['alert', 'confirm', 'prompt']);
const GLOBAL_OBJECTS = new Set(['window', 'globalThis', 'self']);
const BLOCK_KEYWORDS = new Set(['if', 'while', 'for', 'switch', 'with']);
const HANDLER_MARKUP = /<script\b|<[a-z][^>]*\son[a-z]+\s*=|<[a-z][^>]*=\s*["']?javascript:/i;
const DIALOG_IN_MARKUP = /(?<![\w.$])(?:(?:window|globalThis|self)\.)?(?:alert|confirm|prompt)\(/;

/** Whether markup text calls a browser dialog from a script, an event handler or an address. */
export const isDialogMarkup = (html) => HANDLER_MARKUP.test(html) && DIALOG_IN_MARKUP.test(html);

/** Whether an address runs a browser dialog. */
export const isDialogAddress = (address) => /^\s*javascript:/i.test(address) && DIALOG_IN_MARKUP.test(address);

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

const MEMBER_PREFIXES = new Set(['{', '}', ';', ',', '@', 'async', 'static', 'public', 'private', 'protected', 'get', 'set', 'abstract', 'override', 'readonly', 'declare', 'accessor']);
const ASSIGNMENTS = new Set([',', '=', '+=', '-=', '*=', '/=', '%=', '**=', '|=', '&=', '^=', '&&=', '||=', '??=']);
const BEFORE_TYPED_PARAMETERS = new Set(['=', '(', ',', ':', '{', '}', ';', '>', '=>']);
const EXPRESSION_PREFIXES = new Set(['=', '(', ',', ':', '?', '[', '!', '&&', '||', '??', '=>', 'return']);

/** True when the name at `i` can start a class, object or interface member. */
function isMemberPosition({ source, tokens, partners }, i) {
  const previous = tokens[i - 1];
  if (!previous || MEMBER_PREFIXES.has(previous.value)) return true;
  if (previous.value === '*') return isMemberPosition({ source, tokens, partners }, i - 1);
  // Decorators: `@bound` and `@bound()`.
  if (tokens[i - 2]?.value === '@') return true;
  if (previous.value === ')' && tokens[(partners.get(i - 1) ?? 0) - 2]?.value === '@') return true;
  const endsMember = previous.type !== 'punct' || [')', ']', '>'].includes(previous.value);
  return endsMember && source.slice(previous.end, tokens[i].start).includes('\n');
}

/** True when a `:` after the `)` of the list opened at `open` can start a return type. */
function takesReturnType(parsed, open) {
  const previous = parsed.tokens[open - 1];
  if (!previous || BEFORE_TYPED_PARAMETERS.has(previous.value)) return true;
  if (previous.type !== 'id' || previous.value === 'case') return false;
  return previous.value === 'async' || previous.value === 'function'
    || parsed.tokens[open - 2]?.value === 'function' || isMemberPosition(parsed, open - 1);
}

/** Index of the last token of the statement that starts at `start`. */
function statementEnd(parsed, start) {
  const { tokens, partners } = parsed;
  const value = tokens[start]?.value;
  const after = (open) => (partners.get(open) ?? tokens.length) + 1;
  if (value === undefined) return tokens.length;
  if (value === '{') return partners.get(start) ?? tokens.length;
  if (value === 'if') {
    const end = statementEnd(parsed, after(start + 1));
    return tokens[end + 1]?.value === 'else' ? statementEnd(parsed, end + 2) : end;
  }
  if (value === 'for' || value === 'while' || value === 'with' || value === 'switch') {
    return statementEnd(parsed, after(tokens[start + 1]?.value === 'await' ? start + 2 : start + 1));
  }
  if (value === 'try') {
    let end = statementEnd(parsed, start + 1);
    while (tokens[end + 1]?.value === 'catch' || tokens[end + 1]?.value === 'finally') {
      end = statementEnd(parsed, tokens[end + 2]?.value === '(' ? after(end + 2) : end + 2);
    }
    return end;
  }
  if (value === 'do') {
    const end = statementEnd(parsed, start + 1);
    if (tokens[end + 1]?.value !== 'while') return end;
    const close = partners.get(end + 2) ?? tokens.length;
    return tokens[close + 1]?.value === ';' ? close + 1 : close;
  }
  // A labelled statement.
  if (tokens[start].type === 'id' && tokens[start + 1]?.value === ':') return statementEnd(parsed, start + 2);
  let at = start;
  while (['return', 'throw', 'yield', 'delete', '*', '++', '--'].includes(tokens[at]?.value)) at += 1;
  let end = expressionEnd(parsed, at);
  while (ASSIGNMENTS.has(tokens[end]?.value)) end = expressionEnd(parsed, end + 1);
  return tokens[end]?.value === ';' ? end : end - 1;
}

/** Index of the `}` that closes the body of the named function or class expression at `start`. */
function expressionBodyEnd(parsed, start) {
  const { tokens, partners } = parsed;
  const isClass = tokens[start].value === 'class';
  let generics = 0;
  for (let i = start + 2; i < tokens.length; i += 1) {
    const { value } = tokens[i];
    if (value === '<') generics += 1;
    else if (value === '>') generics -= 1;
    else if (value === '(') {
      const close = partners.get(i) ?? tokens.length;
      // The body follows the parameter list and any return type.
      if (!isClass && generics <= 0) return partners.get(functionBodyStart(parsed, close)) ?? tokens.length;
      i = close;
    } else if (value === '{') {
      if (generics <= 0) return partners.get(i) ?? tokens.length;
      i = partners.get(i) ?? i;
    }
  }
  return tokens.length;
}

/** Index of the `=>` or body `{` that follows a parameter list closing at `close`, or -1. */
function functionBodyStart(parsed, close) {
  const { tokens, partners } = parsed;
  let i = close + 1;
  if (tokens[i]?.value === ':') {
    if (!takesReturnType(parsed, partners.get(close))) return -1;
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
    else if (type === 'id' && (value === 'const' || value === 'let' || value === 'var') && tokens[i - 1]?.value !== 'as') {
      const keyword = tokens[i - 2]?.value === 'await' ? i - 3 : i - 2;
      const inForHeader = value !== 'var' && tokens[i - 1]?.value === '(' && tokens[keyword]?.value === 'for';
      const [first, last] = inForHeader ? [i, statementEnd(parsed, (partners.get(i - 1) ?? tokens.length) + 1)] : [from, to];
      let at = i + 1;
      for (;;) {
        const patternStart = at;
        at = (tokens[at]?.value === '{' || tokens[at]?.value === '[') ? (partners.get(at) ?? at) + 1 : at + 1;
        bind(patternNames(parsed, patternStart, at), first, last);
        while (at < tokens.length && ![',', ';', '=', 'of', 'in', ')', '}'].includes(tokens[at].value)) {
          at = (partners.get(at) ?? at) + 1;
        }
        if (tokens[at]?.value === '=') at = expressionEnd(parsed, at + 1);
        if (tokens[at]?.value !== ',') break;
        at += 1;
      }
    } else if (type === 'id' && (value === 'function' || value === 'class')) {
      if (!DIALOGS.has(tokens[i + 1]?.value)) continue;
      // A named function or class expression is visible only inside itself.
      const introducer = tokens[i - 1]?.value === 'async' ? tokens[i - 2] : tokens[i - 1];
      const [first, last] = EXPRESSION_PREFIXES.has(introducer?.value) ? [i, expressionBodyEnd(parsed, i)] : [from, to];
      bind([tokens[i + 1].value], first, last);
    } else if (value === '(') {
      const close = partners.get(i);
      const forAwait = tokens[i - 1]?.value === 'await' && tokens[i - 2]?.value === 'for';
      if (close === undefined || forAwait || BLOCK_KEYWORDS.has(tokens[i - 1]?.value)) continue;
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
function isDefinition(parsed, i) {
  const { tokens, partners } = parsed;
  const previous = tokens[i - 1]?.value;
  if (previous === 'function' || previous === '#') return true;
  const close = partners.get(i + 1);
  const next = close === undefined ? undefined : tokens[close + 1]?.value;
  return (next === '{' || next === ':') && isMemberPosition(parsed, i);
}

/**
 * True when comment-free source calls a browser dialog: a `window`, `globalThis` or `self`
 * member, or a bare `alert`, `confirm` or `prompt` with no local binding in scope. Strings
 * count only when they are markup with script or event handlers.
 */
export function hasBrowserDialog(content) {
  const parsed = parseSource(content);
  const { tokens } = parsed;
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
