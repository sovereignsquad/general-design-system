// Resolves the values an expression can take, following constants, simple functions and
// relative imports. Works on the token stream of source-tokens.js.
import { expressionEnd } from './declarations.js';

/** Stands for a part of a string that is only known at runtime. */
export const HOLE = ' var(--runtime) ';
const UNKNOWN = Object.freeze([]);
const MAX_DEPTH = 12;
const UNIT_HELPERS = new Set(['rem', 'em']);
const COMPARISONS = new Set(['===', '!==', '==', '!=', '<', '>', '<=', '>=']);

const isPunct = (token, value) => token?.type === 'punct' && token.value === value;
const numberOf = (text) => Number(text.replace(/_/g, ''));

/** Indexes from `start` to `end` that are outside any nested bracket. */
function* topLevel({ tokens, partners }, start, end) {
  for (let i = start; i < end; i += 1) {
    yield i;
    const token = tokens[i];
    if (token?.type === 'tplStart' || (token?.type === 'punct' && '([{'.includes(token.value))) i = partners.get(i) ?? i;
  }
}

function readDeclarations(parsed) {
  const { tokens, partners } = parsed;
  const declared = new Map();
  const add = (name, entry) => declared.set(name, [...(declared.get(name) ?? []), entry]);
  for (let i = 0; i < tokens.length; i += 1) {
    const { type, value } = tokens[i];
    if (type !== 'id' || isPunct(tokens[i - 1], '.')) continue;
    if (['const', 'let', 'var'].includes(value) && tokens[i + 1]?.type === 'id') {
      let at = i + 2;
      let annotation = '';
      if (isPunct(tokens[at], ':')) {
        for (at += 1; at < tokens.length && !isPunct(tokens[at], '=') && !isPunct(tokens[at], ';'); at += 1) {
          annotation += tokens[at].value;
          if (tokens[at].type === 'punct' && '([{'.includes(tokens[at].value)) at = partners.get(at) ?? at;
        }
      }
      if (isPunct(tokens[at], '=')) {
        add(tokens[i + 1].value, { index: i, start: at + 1, end: expressionEnd(parsed, at + 1), annotation, constant: value === 'const' });
      }
    } else if (value === 'function' && tokens[i + 1]?.type === 'id' && isPunct(tokens[i + 2], '(')) {
      let body = (partners.get(i + 2) ?? i + 2) + 1;
      while (body < tokens.length && !isPunct(tokens[body], '{')) body += 1;
      if (partners.has(body)) add(tokens[i + 1].value, { index: i, body, annotation: '' });
    } else if (value === 'default' && tokens[i - 1]?.value === 'export') {
      add('default', { index: i, start: i + 1, end: expressionEnd(parsed, i + 1), annotation: '' });
    }
  }
  return declared;
}

/**
 * A parsed file whose values can be resolved. `imports` are the entries of `readImports`;
 * `load(specifier)` returns the module a relative specifier names, or null.
 */
export function createModule({ parsed, imports = [], load = () => null }) {
  const declared = readDeclarations(parsed);
  const { tokens, partners } = parsed;
  const resolved = new Map();

  /** The result of `compute` for one declaration, once; a declaration that uses itself is unknown. */
  function once(entry, compute) {
    if (!resolved.has(entry)) {
      resolved.set(entry, UNKNOWN);
      resolved.set(entry, compute());
    }
    return resolved.get(entry);
  }

  /** The declaration of `name` in force at token `at`: the nearest one before it. */
  function find(name, at = tokens.length) {
    const entries = declared.get(name) ?? [];
    return entries.filter((entry) => entry.index < at).at(-1) ?? entries[0] ?? null;
  }

  function resolveName(name, at, depth) {
    const entry = find(name, at);
    if (entry) {
      if (entry.body !== undefined || entry.start <= at && at < entry.end) return UNKNOWN;
      return once(entry, () => resolve(entry.start, entry.end, depth + 1));
    }
    for (const item of imports) {
      if (item.typeOnly || item.reExport) continue;
      const binding = item.named.find(({ local }) => local === name);
      const imported = binding?.imported ?? (item.defaultBinding === name ? 'default' : null);
      if (imported) return load(item.specifier)?.resolveExport(imported, depth + 1) ?? UNKNOWN;
    }
    return UNKNOWN;
  }

  function returns(entry, depth) {
    const found = [];
    const close = partners.get(entry.body);
    for (let i = entry.body; i < close; i += 1) {
      if (tokens[i].type === 'id' && tokens[i].value === 'return' && !isPunct(tokens[i + 1], ';')) {
        found.push(...resolve(i + 1, expressionEnd(parsed, i + 1), depth + 1));
      }
    }
    return found;
  }

  function call(name, open, at, depth) {
    const close = partners.get(open) ?? open;
    const args = resolve(open + 1, close, depth + 1);
    if (UNIT_HELPERS.has(name)) return args.map((entry) => (typeof entry.value === 'number' ? { value: `${entry.value}px` } : entry));
    const entry = find(name, at);
    if (!entry) return UNKNOWN;
    if (entry.body !== undefined) return once(entry, () => returns(entry, depth));
    const arrow = [...topLevel(parsed, entry.start, entry.end)].find((i) => isPunct(tokens[i], '=>'));
    return arrow === undefined ? UNKNOWN : once(entry, () => resolve(entry.start, entry.end, depth + 1));
  }

  /** `entries` narrowed by `.name`, or by `[...]` when `name` is null. */
  function member(entries, name, depth) {
    return entries.flatMap((entry) => {
      if (!entry.object) return UNKNOWN;
      return [...entry.object.properties()]
        .filter((property) => name === null || property.key === name)
        .flatMap((property) => (property.module ?? entry.object.module).resolve(property.start, property.end, depth + 1));
    });
  }

  function chain(start, end, depth) {
    let i = start + 1;
    let entries;
    const name = tokens[start].value;
    if (name === 'Object' && tokens[start + 2]?.value === 'freeze' && isPunct(tokens[start + 3], '(')) {
      entries = resolve(start + 4, partners.get(start + 3), depth + 1);
      i = partners.get(start + 3) + 1;
    } else if (isPunct(tokens[i], '(') && i < end) {
      entries = call(name, i, start, depth);
      i = (partners.get(i) ?? i) + 1;
    } else {
      entries = resolveName(name, start, depth);
    }
    let read = null;
    while (i < end) {
      if (isPunct(tokens[i], '.') || isPunct(tokens[i], '?.')) {
        if (tokens[i + 1]?.type !== 'id') return UNKNOWN;
        read = tokens[i + 1].value;
        entries = member(entries, read, depth);
        i += 2;
      } else if (isPunct(tokens[i], '[')) {
        const key = resolve(i + 1, partners.get(i), depth + 1);
        entries = member(entries, key.length === 1 && key[0].value !== undefined ? String(key[0].value) : null, depth);
        i = (partners.get(i) ?? i) + 1;
        read = null;
      } else if (isPunct(tokens[i], '!')) {
        i += 1;
      } else {
        return UNKNOWN;
      }
    }
    return entries.length || !read ? entries : [{ read }];
  }

  function* properties(open) {
    const close = partners.get(open) ?? open;
    for (let i = open + 1; i < close;) {
      const token = tokens[i];
      if (isPunct(token, ',')) {
        i += 1;
      } else if (isPunct(token, '...')) {
        const end = expressionEnd(parsed, i + 1);
        for (const { object } of resolve(i + 1, end)) {
          if (object) yield* [...object.properties()].map((property) => ({ ...property, spread: true, index: i, module: property.module ?? object.module }));
        }
        i = Math.max(end, i + 1);
      } else if (isPunct(tokens[i + 1], ':') && token.type !== 'punct') {
        const end = expressionEnd(parsed, i + 2);
        yield { key: token.value, index: i, start: i + 2, end };
        i = Math.max(end, i + 3);
      } else if (isPunct(token, '[')) {
        const after = (partners.get(i) ?? i) + 1;
        const end = isPunct(tokens[after], ':') ? expressionEnd(parsed, after + 1) : after;
        const [name] = resolve(i + 1, partners.get(i) ?? i);
        if (end > after) yield { key: String(name?.value ?? ''), index: i, start: after + 1, end };
        i = end;
      } else if (token.type === 'id' && (isPunct(tokens[i + 1], ',') || i + 1 === close)) {
        yield { key: token.value, index: i, start: i, end: i + 1 };
        i += 1;
      } else {
        i += 1;
        while (i < close && !isPunct(tokens[i], ',')) i = (partners.get(i) > i ? partners.get(i) : i) + 1;
      }
    }
  }

  function template(open, depth) {
    const close = partners.get(open);
    let text = '';
    for (const i of topLevel(parsed, open + 1, close)) {
      if (tokens[i].type === 'str') {
        text += tokens[i].value;
      } else {
        const hole = resolve(i + 1, partners.get(i), depth + 1);
        text += hole.length === 1 && hole[0].value !== undefined ? hole[0].value : HOLE;
      }
    }
    return [{ value: text }];
  }

  function arithmetic(operator, left, right) {
    const [a, b] = [left, right].map((side) => (side.length === 1 && side[0].value !== undefined ? side[0].value : null));
    if (operator === '+' && (typeof a === 'string' || typeof b === 'string')) return [{ value: `${a ?? HOLE}${b ?? HOLE}` }];
    if (typeof a !== 'number' || typeof b !== 'number') return UNKNOWN;
    return [{ value: { '+': a + b, '-': a - b, '*': a * b, '/': a / b, '%': a % b }[operator] }];
  }

  /**
   * The values `tokens[start..end)` can take: `{ value }` for a number or string, `{ object }` for
   * an object or array literal, and `{ read }` for a property read from an unknown object.
   */
  function resolve(start, end, depth = 0) {
    if (depth > MAX_DEPTH || start >= end || end > tokens.length) return UNKNOWN;
    const at = [...topLevel(parsed, start, end)];
    const first = tokens[start];

    const cast = at.find((i) => i > start && tokens[i].type === 'id' && ['as', 'satisfies'].includes(tokens[i].value));
    if (cast) return resolve(start, cast, depth + 1);

    const arrow = at.find((i) => isPunct(tokens[i], '=>'));
    if (arrow !== undefined) {
      return isPunct(tokens[arrow + 1], '{') ? returns({ body: arrow + 1 }, depth) : resolve(arrow + 1, end, depth + 1);
    }

    const question = at.find((i) => isPunct(tokens[i], '?'));
    if (question !== undefined) {
      let nested = 0;
      const colon = at.find((i) => {
        if (i <= question) return false;
        if (isPunct(tokens[i], '?')) nested += 1;
        return isPunct(tokens[i], ':') && (nested -= 1) < 0;
      });
      return colon === undefined ? UNKNOWN : [...resolve(question + 1, colon, depth + 1), ...resolve(colon + 1, end, depth + 1)];
    }

    const logical = at.find((i) => ['??', '||', '&&'].some((operator) => isPunct(tokens[i], operator)));
    if (logical !== undefined) {
      const right = resolve(logical + 1, end, depth + 1);
      return tokens[logical].value === '&&' ? right : [...resolve(start, logical, depth + 1), ...right];
    }
    if (at.some((i) => tokens[i].type === 'punct' && COMPARISONS.has(tokens[i].value))) return UNKNOWN;

    for (const operators of ['+-', '*/%']) {
      const binary = at.filter((i) => i > start && tokens[i].type === 'punct' && operators.includes(tokens[i].value)
        && (tokens[i - 1].type !== 'punct' || ')]}!'.includes(tokens[i - 1].value))).at(-1);
      if (binary) return arithmetic(tokens[binary].value, resolve(start, binary, depth + 1), resolve(binary + 1, end, depth + 1));
    }

    if (first.type === 'punct') {
      const close = partners.get(start);
      if (first.value === '(') return close === end - 1 ? resolve(start + 1, close, depth + 1) : UNKNOWN;
      if (first.value === '-' || first.value === '+') {
        return resolve(start + 1, end, depth + 1).filter(({ value }) => value !== undefined)
          .map(({ value }) => ({ value: first.value === '+' ? value : typeof value === 'number' ? -value : `-${value.trim()}` }));
      }
      if (first.value === '{' && close === end - 1) return [{ object: { module: api, properties: () => properties(start) } }];
      if (first.value === '[' && close === end - 1) return [{ object: { module: api, array: true, properties: () => elements(start) } }];
      return UNKNOWN;
    }
    if (first.type === 'tplStart') return partners.get(start) === end - 1 ? template(start, depth) : UNKNOWN;
    if (end - start === 1 && first.type === 'str') return [{ value: first.value }];
    if (end - start === 1 && first.type === 'num') return Number.isNaN(numberOf(first.value)) ? UNKNOWN : [{ value: numberOf(first.value) }];
    return first.type === 'id' ? chain(start, end, depth) : UNKNOWN;
  }

  function* elements(open) {
    const close = partners.get(open) ?? open;
    let from = open + 1;
    let index = 0;
    for (const i of topLevel(parsed, open + 1, close + 1)) {
      if (i !== close && !isPunct(tokens[i], ',')) continue;
      if (i > from) yield { key: String(index), index: from, start: from, end: i };
      from = i + 1;
      index += 1;
    }
  }

  const api = {
    parsed,
    imports,
    declared,
    find,
    resolve,
    topLevel: (start, end) => topLevel(parsed, start, end),
    resolveExport(name, depth = 0) {
      const entry = find(name);
      if (entry) return entry.body === undefined ? resolve(entry.start, entry.end, depth) : UNKNOWN;
      const forwarded = imports.find((item) => item.reExport && item.named.some(({ local }) => local === name));
      const origin = forwarded?.named.find(({ local }) => local === name)?.imported;
      if (forwarded) return load(forwarded.specifier)?.resolveExport(origin, depth + 1) ?? UNKNOWN;
      return imports.filter((item) => item.reExport && !item.named.length && !item.typeOnly && depth < MAX_DEPTH)
        .flatMap((item) => load(item.specifier)?.resolveExport(name, depth + 1) ?? UNKNOWN);
    },
    /** Modules this one imports by a relative specifier. */
    neighbours: () => imports.filter((item) => !item.typeOnly).map((item) => load(item.specifier)).filter(Boolean),
  };
  return api;
}
