// Dependency-free tokenizer for JavaScript, TypeScript and JSX source.
// A template literal is a bracket pair (`tplStart`, `tplEnd`) holding its text chunks as `str`
// tokens and its `${...}` holes as ordinary tokens inside `{` `}`. Comments are dropped.

const PUNCTUATORS = [
  '>>>=', '...', '===', '!==', '**=', '<<=', '>>=', '&&=', '||=', '??=',
  '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '|=', '&=', '^=', '</',
];
const IDENTIFIER = /[A-Za-z_$\u0080-\uFFFF][\w$\u0080-\uFFFF]*/y;
const NUMBER = /\d[\w.]*/y;
const SINGLE_QUOTED = /'(?:\\[\s\S]|[^'\\\n])*'/y;
const DOUBLE_QUOTED = /"(?:\\[\s\S]|[^"\\\n])*"/y;
// JSX attribute values may span lines and have no escapes.
const SINGLE_QUOTED_ATTRIBUTE = /'[^']*'/y;
const DOUBLE_QUOTED_ATTRIBUTE = /"[^"]*"/y;
const REGEX_LITERAL = /\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\/[a-z]*/y;
// What may follow a JSX attribute value; the strict form overrides a JavaScript reading.
const ATTRIBUTE_FOLLOWER = /(?=\s*\/?>|\s+[\w:-]+(?=[\s=/>])|\s*\{|\s*$)/y;
const STRICT_ATTRIBUTE_FOLLOWER = /(?=\s*\/?>|\s+[\w:-]+=["'{])/y;
const ENGLISH_CONTRACTION = /'(?:s|re|ve|ll|d|t|m)(?![\w'])/y;
const KEYWORDS_BEFORE_STRING = new Set(['return', 'typeof', 'case', 'of', 'in', 'delete', 'void', 'throw', 'new', 'else', 'do', 'yield', 'await', 'from', 'import', 'default', 'instanceof', 'as', 'extends']);
const KEYWORDS_BEFORE_REGEX = new Set(['return', 'typeof', 'case', 'of', 'in', 'delete', 'void', 'throw', 'new', 'else', 'do', 'yield', 'await']);
const PUNCT_BEFORE_REGEX_ARROW = new Set(['(', ',', '=', ':', '[', '!', '&&', '||', '?', '{', ';']);

function sticky(pattern, source, index) {
  pattern.lastIndex = index;
  const match = pattern.exec(source);
  return match ? match[0] : null;
}

function startsRegex(previous, next) {
  if (!previous) return true;
  if (previous.type === 'id') return KEYWORDS_BEFORE_REGEX.has(previous.value);
  if (previous.type !== 'punct') return false;
  // `/>` closes a JSX element unless an expression is expected.
  if (next === '>') return PUNCT_BEFORE_REGEX_ARROW.has(previous.value);
  return ![')', ']', '}', '<', '</'].includes(previous.value);
}

/** False for an apostrophe in JSX text such as `Don't` or `{name}'s`. */
function opensString(source, index, previous) {
  if (!previous) return true;
  if (previous.end === index && (previous.type === 'num' || (previous.type === 'id' && !KEYWORDS_BEFORE_STRING.has(previous.value)))) return false;
  const before = source[index - 1];
  return !((before === '}' || before === '>') && sticky(ENGLISH_CONTRACTION, source, index));
}

/** The text of the quoted string at `index`, quotes included, or null. */
function readQuoted(source, index, previous) {
  const double = source[index] === '"';
  const text = sticky(double ? DOUBLE_QUOTED : SINGLE_QUOTED, source, index);
  if (previous?.value !== '=') return text;
  const attribute = sticky(double ? DOUBLE_QUOTED_ATTRIBUTE : SINGLE_QUOTED_ATTRIBUTE, source, index);
  if (!attribute) return text;
  const follows = (pattern) => sticky(pattern, source, index + attribute.length) !== null;
  if (!text) return follows(ATTRIBUTE_FOLLOWER) ? attribute : null;
  // `separator="\"`: the backslash is literal in JSX, and an escape in JavaScript.
  const escapesItsQuote = attribute.slice(1, -1).match(/\\*$/)[0].length % 2 === 1;
  return escapesItsQuote && follows(STRICT_ATTRIBUTE_FOLLOWER) ? attribute : text;
}

export function tokenize(source) {
  const tokens = [];
  const failedTemplates = new Set();
  const push = (type, value, start, end) => tokens.push({ type, value, start, end });

  /** Reads code from `index`; inside a template hole, returns at the unmatched `}`. */
  function readCode(index, inHole) {
    let depth = 0;
    let i = index;
    while (i < source.length) {
      const ch = source[i];
      const next = source[i + 1];
      if (/\s/.test(ch)) { i += 1; continue; }
      if (ch === '/' && next === '/') {
        const end = source.indexOf('\n', i);
        i = end === -1 ? source.length : end;
        continue;
      }
      if (ch === '/' && next === '*') {
        const end = source.indexOf('*/', i + 2);
        i = end === -1 ? source.length : end + 2;
        continue;
      }
      const previous = tokens[tokens.length - 1];
      if (ch === '"' || ch === "'") {
        const text = opensString(source, i, previous) ? readQuoted(source, i, previous) : null;
        if (text) {
          push('str', text.slice(1, -1), i, i + text.length);
          i += text.length;
          continue;
        }
        push('punct', ch, i, i + 1);
        i += 1;
        continue;
      }
      if (ch === '`') {
        const end = failedTemplates.has(i) ? null : readTemplate(i);
        if (end === null) {
          push('punct', ch, i, i + 1);
          i += 1;
        } else {
          i = end;
        }
        continue;
      }
      if (ch === '/') {
        const regex = startsRegex(previous, next) ? sticky(REGEX_LITERAL, source, i) : null;
        if (regex) {
          push('regex', regex, i, i + regex.length);
          i += regex.length;
          continue;
        }
        const value = next === '>' ? '/>' : next === '=' ? '/=' : '/';
        push('punct', value, i, i + value.length);
        i += value.length;
        continue;
      }
      const word = sticky(IDENTIFIER, source, i);
      if (word) {
        push('id', word, i, i + word.length);
        i += word.length;
        continue;
      }
      const number = sticky(NUMBER, source, i);
      if (number) {
        push('num', number, i, i + number.length);
        i += number.length;
        continue;
      }
      if (ch === '{') depth += 1;
      if (ch === '}') {
        if (inHole && depth === 0) return i;
        depth -= 1;
      }
      const punct = PUNCTUATORS.find((candidate) => source.startsWith(candidate, i)) ?? ch;
      push('punct', punct, i, i + punct.length);
      i += punct.length;
    }
    return inHole ? null : i;
  }

  /** Returns the index after the closing backtick, or null (and no tokens) when unterminated. */
  function readTemplate(start) {
    const mark = tokens.length;
    push('tplStart', '`', start, start + 1);
    let chunkStart = start + 1;
    let i = chunkStart;
    const flush = () => {
      if (i > chunkStart) {
        tokens.push({ type: 'str', chunk: true, value: source.slice(chunkStart, i), start: chunkStart - 1, end: i });
      }
    };
    while (i < source.length) {
      if (source[i] === '\\') { i += 2; continue; }
      if (source[i] === '`') {
        flush();
        push('tplEnd', '`', i, i + 1);
        return i + 1;
      }
      if (source[i] === '$' && source[i + 1] === '{') {
        flush();
        push('punct', '{', i + 1, i + 2);
        const close = readCode(i + 2, true);
        if (close === null) break;
        push('punct', '}', close, close + 1);
        i = close + 1;
        chunkStart = i;
        continue;
      }
      i += 1;
    }
    tokens.length = mark;
    failedTemplates.add(start);
    return null;
  }

  readCode(0, false);
  return tokens;
}

/** Maps the index of every bracket token to the index of its partner. */
export function matchBrackets(tokens) {
  const partners = new Map();
  const open = [];
  const closers = { ')': '(', ']': '[', '}': '{' };
  tokens.forEach((token, index) => {
    if (token.type === 'tplStart' || (token.type === 'punct' && ['(', '[', '{'].includes(token.value))) {
      open.push(index);
      return;
    }
    const expected = token.type === 'tplEnd' ? '`' : token.type === 'punct' ? closers[token.value] : undefined;
    if (!expected) return;
    for (let depth = open.length - 1; depth >= 0; depth -= 1) {
      if (tokens[open[depth]].value === expected) {
        partners.set(open[depth], index);
        partners.set(index, open[depth]);
        open.length = depth;
        return;
      }
    }
  });
  return partners;
}

/** Parses source once for every rule that reads tokens. */
export function parseSource(content) {
  const source = content.charCodeAt(0) === 0xFEFF ? content.slice(1) : content;
  const tokens = tokenize(source);
  return { source, tokens, partners: matchBrackets(tokens) };
}

/** The source at the same length with comments and the text of strings, templates and regular expressions blanked. */
export function readCode({ source, tokens }) {
  const blank = (text) => text.replace(/[^\n]/g, ' ');
  let code = '';
  for (const { type, value, start, end } of tokens) {
    const from = Math.max(start, code.length);
    code += blank(source.slice(code.length, from));
    code += type === 'str' || type === 'regex' ? blank(source.slice(from, end)) : value.slice(from - start);
  }
  return code + blank(source.slice(code.length));
}

/** 1-based `line` and `column` for offsets into one source string. */
export function createLocator(source) {
  const lineStarts = [0];
  for (let index = source.indexOf('\n'); index !== -1; index = source.indexOf('\n', index + 1)) {
    lineStarts.push(index + 1);
  }
  return (offset) => {
    let low = 0;
    let high = lineStarts.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (lineStarts[middle] <= offset) low = middle;
      else high = middle - 1;
    }
    return { line: low + 1, column: offset - lineStarts[low] + 1 };
  };
}
