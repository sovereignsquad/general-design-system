/**
 * A small Markdown parser that produces a node tree, never HTML. Raw HTML in the source stays
 * text. Shared by `GdsMarkdown` and any other GDS Markdown preview.
 */

export type GdsMarkdownInline =
  | { type: 'text'; value: string }
  | { type: 'break' }
  | { type: 'code'; value: string }
  | { type: 'strong' | 'em'; children: GdsMarkdownInline[] }
  | { type: 'link'; href: string; children: GdsMarkdownInline[] };

export interface GdsMarkdownListItem {
  /** Set on a task item: `[ ]` or `[x]`. */
  checked?: boolean;
  inline: GdsMarkdownInline[];
  blocks: GdsMarkdownBlock[];
}

export type GdsMarkdownBlock =
  | { type: 'paragraph'; inline: GdsMarkdownInline[] }
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; inline: GdsMarkdownInline[] }
  | { type: 'code'; value: string }
  | { type: 'quote'; blocks: GdsMarkdownBlock[] }
  | { type: 'list'; ordered: boolean; start: number; items: GdsMarkdownListItem[] }
  | { type: 'rule' };

export interface GdsMarkdownParseOptions {
  /** Keep single newlines inside a paragraph as line breaks. */
  lineBreaks?: boolean;
  /** Extra domain endings that become links without `https://` or `www.`. */
  linkDomainEndings?: readonly string[];
}

/** Deepest nesting of quotes, lists and emphasis; deeper source is kept as text. */
const MAX_DEPTH = 8;
/** Longest span searched for a closing delimiter, which bounds the work on unmatched ones. */
const MAX_SPAN = 2000;

const SAFE_SCHEMES = new Set(['http', 'https', 'mailto', 'tel']);

/** Returns the address when its scheme is safe or it is relative, else `null`. */
export function safeGdsMarkdownHref(raw: string): string | null {
  // Browsers ignore control characters and whitespace inside a scheme, so drop them first.
  // eslint-disable-next-line no-control-regex
  const href = raw.replace(/[\u0000-\u0020\u007f-\u009f]/g, '');
  if (!href) return null;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(href);
  return !scheme || SAFE_SCHEMES.has(scheme[1].toLowerCase()) ? href : null;
}

const TLDS = 'com|org|net|io|dev|app|ai|co|eu|info|biz|edu|gov|me|tv|xyz|tech|at|ch|cn|de|es|fr|hu|il|it|jp|kr|nl|pl|ru|uk|us';
const autolinkFor = (endings: string) => new RegExp(
  `(?:https?:\\/\\/|www\\.)[^\\s<>"]+|(?:[a-z0-9](?:[a-z0-9-]{0,62})\\.){1,8}(?:${endings})(?![a-z0-9-])(?:[/?#][^\\s<>"]*)?`,
  'iy',
);
const AUTOLINK = autolinkFor(TLDS);
const ENDING = /^[a-z0-9-]+(?:\.[a-z0-9-]+)*$/i;
/** The last extra endings and their expression: one document asks for the same list many times. */
let extended: { key: string; pattern: RegExp } | undefined;

function autolink(endings: readonly string[] | undefined): RegExp {
  const extra = (endings ?? []).map((ending) => ending.replace(/^\./, '')).filter((ending) => ENDING.test(ending));
  if (!extra.length) return AUTOLINK;
  const key = extra.join('|');
  if (extended?.key !== key) extended = { key, pattern: autolinkFor(`${key.replace(/\./g, '\\.')}|${TLDS}`) };
  return extended.pattern;
}

function trimAddress(address: string): string {
  let end = address.length;
  while (end > 0) {
    const last = address[end - 1];
    if ('.,;:!?\'*_~]'.includes(last)) end -= 1;
    else if (last === ')') {
      const part = address.slice(0, end);
      if (part.split(')').length > part.split('(').length) end -= 1;
      else break;
    } else break;
  }
  return address.slice(0, end);
}

const isWord = (char: string | undefined) => char !== undefined && /[\p{L}\p{N}]/u.test(char);
const isSpace = (char: string | undefined) => char === undefined || /\s/.test(char);

function findCloser(source: string, from: number, delimiter: string): number {
  const window = source.slice(from, from + MAX_SPAN);
  let at = window.indexOf(delimiter, 1);
  while (at !== -1) {
    const before = window[at - 1];
    const after = source[from + at + delimiter.length];
    const intraword = delimiter[0] === '_' && isWord(after);
    // A single `*` or `_` never closes on half of a double one.
    const doubled = delimiter.length === 1 && (before === delimiter || after === delimiter);
    if (!isSpace(before) && !intraword && !doubled) return from + at;
    at = window.indexOf(delimiter, at + 1);
  }
  return -1;
}

interface Link { label: string; destination: string; end: number }

function readLink(source: string, open: number): Link | null {
  let depth = 0;
  let close = -1;
  const limit = Math.min(source.length, open + MAX_SPAN);
  for (let i = open; i < limit; i += 1) {
    if (source[i] === '\\') i += 1;
    else if (source[i] === '[') depth += 1;
    else if (source[i] === ']') {
      depth -= 1;
      if (depth === 0) { close = i; break; }
    }
  }
  if (close === -1 || source[close + 1] !== '(') return null;
  let parens = 0;
  const stop = Math.min(source.length, close + 1 + MAX_SPAN);
  for (let i = close + 1; i < stop; i += 1) {
    if (source[i] === '(') parens += 1;
    else if (source[i] === ')') {
      parens -= 1;
      if (parens === 0) {
        const target = source.slice(close + 2, i).trim();
        const destination = target.replace(/\s+(["'])[^\n]*\1$/, '').replace(/^<(.*)>$/, '$1');
        return { label: source.slice(open + 1, close), destination, end: i + 1 };
      }
    }
  }
  return null;
}

export function parseGdsMarkdownInline(source: string, options: GdsMarkdownParseOptions = {}, depth = 0, inLink = false): GdsMarkdownInline[] {
  const nodes: GdsMarkdownInline[] = [];
  let text = '';
  const flush = () => {
    if (text) nodes.push({ type: 'text', value: text });
    text = '';
  };
  let i = 0;
  while (i < source.length) {
    const char = source[i];
    if (char === '\\' && /[!-/:-@[-`{-~]/.test(source[i + 1] ?? '')) {
      text += source[i + 1];
      i += 2;
      continue;
    }
    if (char === '\n') {
      const hard = options.lineBreaks || text.endsWith('  ') || text.endsWith('\\');
      if (hard) {
        text = text.replace(/(?: +|\\)$/, '');
        flush();
        nodes.push({ type: 'break' });
      } else text += '\n';
      i += 1;
      continue;
    }
    if (char === '`') {
      let run = 1;
      while (source[i + run] === '`') run += 1;
      const fence = '`'.repeat(run);
      let close = source.indexOf(fence, i + run);
      while (close !== -1 && source[close + run] === '`') {
        while (source[close] === '`') close += 1;
        close = source.indexOf(fence, close);
      }
      if (close === -1) {
        text += fence;
        i += run;
      } else {
        flush();
        nodes.push({ type: 'code', value: source.slice(i + run, close).replace(/\n/g, ' ').replace(/^ (.+) $/, '$1') });
        i = close + run;
      }
      continue;
    }
    if (depth < MAX_DEPTH && (char === '*' || char === '_')) {
      const delimiter = source[i + 1] === char ? char + char : char;
      const start = i + delimiter.length;
      const opens = !isSpace(source[start]) && !(char === '_' && isWord(source[i - 1]));
      const close = opens ? findCloser(source, start, delimiter) : -1;
      if (close !== -1) {
        flush();
        nodes.push({
          type: delimiter.length === 2 ? 'strong' : 'em',
          children: parseGdsMarkdownInline(source.slice(start, close), options, depth + 1, inLink),
        });
        i = close + delimiter.length;
      } else {
        text += delimiter;
        i += delimiter.length;
      }
      continue;
    }
    // An image is shown as a link to it, so reading a message loads nothing remote.
    const open = char === '!' && source[i + 1] === '[' ? i + 1 : char === '[' ? i : -1;
    if (!inLink && depth < MAX_DEPTH && open !== -1) {
      const link = readLink(source, open);
      if (link) {
        const href = safeGdsMarkdownHref(link.destination);
        const children = parseGdsMarkdownInline(link.label || link.destination, options, depth + 1, true);
        flush();
        if (href) nodes.push({ type: 'link', href, children });
        else nodes.push(...children);
        i = link.end;
        continue;
      }
    }
    if (!inLink && /[a-z0-9]/i.test(char) && !/[\p{L}\p{N}@._\-/:]/u.test(source[i - 1] ?? '')) {
      const pattern = autolink(options.linkDomainEndings);
      pattern.lastIndex = i;
      const match = pattern.exec(source);
      // `name@host.com` is an email address, not a link to the host.
      if (match && source[i + match[0].length] !== '@') {
        const address = trimAddress(match[0]);
        const href = safeGdsMarkdownHref(/^https?:\/\//i.test(address) ? address : `https://${address}`);
        if (href && address.includes('.') || (href && /^https?:\/\/./i.test(address))) {
          flush();
          nodes.push({ type: 'link', href, children: [{ type: 'text', value: address }] });
          i += address.length;
          continue;
        }
      }
      // Skip the rest of the word so a domain cannot start in the middle of it.
      const word = /[\p{L}\p{N}]+/uy;
      word.lastIndex = i;
      const run = word.exec(source)?.[0] ?? char;
      text += run;
      i += run.length;
      continue;
    }
    text += char;
    i += 1;
  }
  flush();
  return nodes;
}

const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*))?$/;
const RULE = /^ {0,3}(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$/;
const QUOTE = /^ {0,3}>[ \t]?/;
const ITEM = /^( *)([-*+]|\d{1,9}[.)])(?:[ \t]+|$)/;

const startsBlock = (line: string) => FENCE.test(line) || HEADING.test(line) || RULE.test(line) || QUOTE.test(line) || ITEM.test(line);

export function parseGdsMarkdown(source: string, options: GdsMarkdownParseOptions = {}, depth = 0): GdsMarkdownBlock[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: GdsMarkdownBlock[] = [];
  const inline = (value: string) => parseGdsMarkdownInline(value, options);
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i += 1; continue; }

    const fence = FENCE.exec(line);
    if (fence) {
      const body: string[] = [];
      i += 1;
      // A closing fence is the opening character only, at least as many as opened the block.
      const closes = (value: string) => value.startsWith(fence[1]) && value === fence[1][0].repeat(value.length);
      while (i < lines.length && !closes(lines[i].trim())) body.push(lines[i++]);
      i += 1;
      blocks.push({ type: 'code', value: body.join('\n') });
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1].length as 1, inline: inline((heading[2] ?? '').replace(/[ \t]+#+[ \t]*$/, '')) });
      i += 1;
      continue;
    }
    if (RULE.test(line)) { blocks.push({ type: 'rule' }); i += 1; continue; }
    if (depth < MAX_DEPTH && QUOTE.test(line)) {
      const body: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i])) body.push(lines[i++].replace(QUOTE, ''));
      blocks.push({ type: 'quote', blocks: parseGdsMarkdown(body.join('\n'), options, depth + 1) });
      continue;
    }
    const first = ITEM.exec(line);
    if (depth < MAX_DEPTH && first) {
      const indent = first[1].length;
      const ordered = /\d/.test(first[2]);
      const items: GdsMarkdownListItem[] = [];
      while (i < lines.length) {
        const marker = ITEM.exec(lines[i]);
        if (!marker || RULE.test(lines[i]) || marker[1].length !== indent || /\d/.test(marker[2]) !== ordered) break;
        const width = marker[0].length;
        const body = [lines[i++].slice(width)];
        // Indented lines, and blank lines followed by one, belong to this item.
        while (i < lines.length) {
          const next = lines[i];
          const spaces = next.length - next.trimStart().length;
          if (next.trim() && spaces > indent) body.push(lines[i++].slice(Math.min(spaces, width)));
          else if (!next.trim()) {
            const later = lines.slice(i + 1).find((candidate) => candidate.trim());
            if (!later || later.length - later.trimStart().length <= indent) break;
            body.push('');
            i += 1;
          } else break;
        }
        const task = /^\[([ xX])\][ \t]+/.exec(body[0]);
        if (task) body[0] = body[0].slice(task[0].length);
        let lead = 1;
        while (lead < body.length && body[lead].trim() && !startsBlock(body[lead])) lead += 1;
        items.push({
          checked: task ? task[1] !== ' ' : undefined,
          inline: inline(body.slice(0, lead).join('\n')),
          blocks: parseGdsMarkdown(body.slice(lead).join('\n'), options, depth + 1),
        });
        while (i < lines.length && !lines[i].trim() && ITEM.exec(lines[i + 1] ?? '')?.[1].length === indent) i += 1;
      }
      blocks.push({ type: 'list', ordered, start: ordered ? parseInt(first[2], 10) : 1, items });
      continue;
    }

    const paragraph = [line.trimStart()];
    i += 1;
    while (i < lines.length && lines[i].trim() && !(depth < MAX_DEPTH && startsBlock(lines[i]))) paragraph.push(lines[i++].trimStart());
    blocks.push({ type: 'paragraph', inline: inline(paragraph.join('\n')) });
  }
  return blocks;
}
