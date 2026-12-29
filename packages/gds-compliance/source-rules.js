// Finds hand-written design values, selectors and breakpoints in JavaScript, TypeScript and JSX.
// A value counts where it is rendered: a style, a style prop, CSS or markup text, a canvas or a
// drawing library. The same text held as data is not reported.
import { isDialogAddress, isDialogMarkup } from './browser-dialogs.js';
import { COLOR_KEY, isColorLiteral } from './color-literals.js';
import { breakpointMessage, checkDeclaration, findRawCssValues, internalSelector, rawBreakpoint } from './css-values.js';
import { keyedValues, literals } from './declarations.js';
import { findRawValues, propertyFamily, suggestToken } from './generated-design-values.js';
import { PASSTHROUGHS } from './gds-parts.js';
import { findRawHtmlValues } from './html-values.js';
import { createLocator } from './source-tokens.js';
import { HOLE } from './source-values.js';

/** Style props of Mantine and GDS components, by the CSS property each one sets. */
const STYLE_PROPS = {
  m: 'margin', mt: 'margin-top', mb: 'margin-bottom', ml: 'margin-left', mr: 'margin-right', ms: 'margin-inline-start', me: 'margin-inline-end', mx: 'margin-inline', my: 'margin-block',
  p: 'padding', pt: 'padding-top', pb: 'padding-bottom', pl: 'padding-left', pr: 'padding-right', ps: 'padding-inline-start', pe: 'padding-inline-end', px: 'padding-inline', py: 'padding-block',
  w: 'width', h: 'height', miw: 'min-width', maw: 'max-width', mih: 'min-height', mah: 'max-height', size: 'width',
  fz: 'font-size', fw: 'font-weight', lh: 'line-height', lts: 'letter-spacing', zIndex: 'z-index',
  top: 'top', left: 'left', bottom: 'bottom', right: 'right', inset: 'inset', radius: 'border-radius', bdrs: 'border-radius',
  gap: 'gap', rowGap: 'row-gap', columnGap: 'column-gap', spacing: 'gap', verticalSpacing: 'row-gap', horizontalSpacing: 'column-gap',
};
const STYLE_ATTRIBUTES = new Set(['style', 'styles', 'sx', 'css', 'vars']);
const STYLE_NAME = /^(?:style|styles|sx)$|(?:Style|Styles|Sx|_STYLE|_STYLES)$/;
const COLOR_NAME = /(?:[Cc]olou?r|COLOU?R)s?$/;
const DOCUMENT_COLORS = new Set(['theme_color', 'background_color', 'themeColor']);
const CANVAS_COLORS = new Set(['fillStyle', 'strokeStyle', 'shadowColor']);
const THEME_COLOR_PROPS = new Set(['color', 'c', 'bg']);
const GDS_PACKAGE = /^@sovereignsquad\/gds(?:-[a-z0-9]+)?(?:\/|$)/;
const PART_PACKAGE = /^@(?:sovereignsquad\/gds|mantine\/)/;
const THEME_FACTORY = /^(?:create\w*Theme|withGdsMotion)$/;
/** A component that edits colours takes them as data. */
const COLOR_EDITOR = /colou?r|swatch|palette/i;
const CSS_TAGS = new Set(['css', 'keyframes', 'injectGlobal', 'createGlobalStyle']);
const MARKUP = /<!doctype html|<html[\s>]|<style[\s>]|<[a-z][\w-]*\s[^<>]*\bstyle=\\?["']|<svg[\s>]|<font\s/i;
const ADDRESS_ATTRIBUTES = new Set(['href', 'src', 'action', 'formAction', 'xlinkHref']);
const MARKUP_CONTROL = /<(?:button|input(?![^>]*\btype\s*=\s*["']?hidden)|select|textarea|table(?![^>]*\brole\s*=\s*["']?presentation))(?=[\s>/])/i;
/** Keys that name a CSS property and nothing else. */
const CSS_ONLY_KEY = /^(?:border(?:Top|Right|Bottom|Left|Inline|Block)?(?:Start|End)?(?:Color)?|outline(?:Color)?|(?:box|text)Shadow|caretColor)$/;
/** An SVG document is an image: its colours are artwork. */
const SVG_DOCUMENT = /<svg\b[^>]*\sxmlns=/;

const cssName = (key) => (key.startsWith('--') ? key : key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`));
const isUnitless = (property) => ['weight', 'lineHeight', 'zIndex'].includes(propertyFamily(property))
  || property === 'flex' || /^grid-(?:area|row|column)(?:-(?:start|end))?$/.test(property);
const isPackage = (specifier) => !/^(?:[./#~]|@\/)/.test(specifier);

/** The local names bound to an export of a package that satisfies `test`. */
function boundNames(imports, test) {
  return new Set(imports.filter((item) => !item.reExport && !item.typeOnly && test(item.specifier))
    .flatMap((item) => [...item.named.map(({ local }) => local), item.defaultBinding, item.namespaceBinding].filter(Boolean)));
}

/** `{ name, start }` of the JSX element that owns the attribute at `index`; a member name keeps its root. */
function owner({ tokens, partners }, index) {
  for (let i = index - 1; i >= 0; i -= 1) {
    const { value, type } = tokens[i];
    if (type === 'str') continue;
    if (value === '}' || value === ')' || value === ']' || type === 'tplEnd') i = partners.get(i) ?? i;
    else if (value === '<') return { name: tokens[i + 1]?.value ?? '', start: i };
    else if (value === '>' || value === ';') break;
  }
  return { name: '', start: index };
}

/** Token ranges handed to a GDS theme factory, where a client's brand values belong. */
function themeRanges(module) {
  const { parsed: { tokens, partners }, imports } = module;
  const factories = new Set(imports.filter((item) => GDS_PACKAGE.test(item.specifier))
    .flatMap((item) => item.named.filter(({ imported }) => THEME_FACTORY.test(imported)).map(({ local }) => local)));
  const ranges = [];
  const add = (start, end, depth) => {
    ranges.push([start, end]);
    for (let i = start; i < end && depth < 4; i += 1) {
      const entry = tokens[i].type === 'id' && tokens[i - 1]?.value !== '.' && tokens[i + 1]?.value !== ':' ? module.find(tokens[i].value, i) : null;
      if (entry?.start !== undefined && !ranges.some(([from]) => from === entry.start)) add(entry.start, entry.end, depth + 1);
    }
  };
  tokens.forEach((token, i) => {
    if (token.type === 'id' && factories.has(token.value) && tokens[i + 1]?.value === '(') add(i + 2, partners.get(i + 1) ?? i + 2, 0);
  });
  return ranges;
}

/** The arguments of the call whose `(` is at `open`, as token ranges. */
function callArguments(module, open) {
  const { tokens, partners } = module.parsed;
  const close = partners.get(open) ?? open;
  const ranges = [];
  let start = open + 1;
  for (const i of module.topLevel(open + 1, close + 1)) {
    if (i !== close && tokens[i].value !== ',') continue;
    if (i > start) ranges.push([start, i]);
    start = i + 1;
  }
  return ranges;
}

/** Violations in one module from `createModule`, as `{ rule, line, message }`. */
export function findSourceViolations(module) {
  const { parsed, imports } = module;
  const { tokens, partners, source } = parsed;
  const locate = createLocator(source);
  const lineOf = (index) => locate(tokens[Math.min(index, tokens.length - 1)].start).line;
  const parts = boundNames(imports, (specifier) => PART_PACKAGE.test(specifier));
  const drawings = boundNames(imports, (specifier) => isPackage(specifier) && !PART_PACKAGE.test(specifier));
  /** Parts whose `size` is a named step. Drawn GDS parts, such as an avatar, document a length. */
  const stepped = new Set(imports.flatMap((item) => item.named
    .filter(({ imported }) => /^@mantine\//.test(item.specifier) || PASSTHROUGHS.has(imported) || /^GdsIcons?$/.test(imported)).map(({ local }) => local)));
  const inTheme = themeRanges(module);
  const found = new Map();
  const visited = new Set();

  const report = (rule, line, message) => found.set(`${rule}:${line}:${message}`, { rule, line, message });
  const skip = (index) => inTheme.some(([start, end]) => index >= start && index < end);

  const reportKind = (line, { kind, message }) => {
    const rule = { value: 'strict.raw-value', color: 'strict.raw-color', selector: 'strict.internal-selector', breakpoint: 'strict.raw-breakpoint' }[kind] ?? 'strict.style-override';
    report(rule, line, message);
  };
  const reportCss = (css, line) => findRawCssValues(css).forEach((finding) => reportKind(line + finding.line - 1, finding));
  const reportDialog = (line) => report('strict.browser-dialog', line, 'Use GDS confirmation and notification contracts instead of alert(), window.confirm(), or prompt().');
  const reportMarkup = (html, line) => {
    findRawHtmlValues(html).forEach((finding) => reportKind(line + finding.line - 1, finding));
    if (isDialogMarkup(html)) reportDialog(line);
  };
  const colorMessage = (value, name) =>
    `Colour literal ${value.trim().slice(0, 60)} in ${name}. Use a --gds-* colour token or a tone of the part, or set the colour in the theme through the GDS theme API.`;

  /** Reports the colours `entries` can take; a property read is matched with the data this file can see. */
  function checkColors(entries, name, line, options) {
    for (const { value, read, object } of entries) {
      if (typeof value === 'string' && isColorLiteral(value, options)) report('strict.raw-color', line, colorMessage(value, name));
      if (object?.array) checkColors([...object.properties()].flatMap(({ start, end }) => object.module.resolve(start, end)), name, line, options);
      if (!read) continue;
      for (const other of [module, ...module.neighbours()]) {
        for (const { kind, start, end } of keyedValues(other.parsed, (key) => key === read)) {
          const token = other.parsed.tokens[start];
          if (kind === 'property' && token?.type === 'str' && end === start + 1 && isColorLiteral(token.value, options)) {
            report('strict.raw-color', line, colorMessage(token.value, name));
          }
        }
      }
    }
  }

  function checkValue(property, value, line, written = property) {
    const number = typeof value === 'number' ? value : /^\s*-?\d*\.?\d+\s*$/.test(value) ? Number(value) : null;
    if (number === null) {
      checkDeclaration(property, value).forEach((finding) => reportKind(line, finding));
      return;
    }
    if (number === 0 || !propertyFamily(property)) return;
    const [raw] = isUnitless(property) ? findRawValues(property, String(number)) : [`${number}px`];
    if (raw) report('strict.raw-value', line, `Raw value ${raw} in ${written}. ${suggestToken(property, raw)}`);
  }

  /** Checks every declaration of a style object, nested selectors and slots included. */
  function checkStyle(entries, at, depth = 0) {
    for (const { object } of entries) {
      if (!object || depth > 8) continue;
      for (const property of object.properties()) {
        const owned = object.module === module && !property.module;
        const index = owned ? property.index : at;
        if (owned && !property.spread) {
          if (visited.has(property.start) || skip(index)) continue;
          visited.add(property.start);
        }
        const values = (property.module ?? object.module).resolve(property.start, property.end);
        const line = lineOf(index);
        if (/^@media\b/.test(property.key)) {
          const raw = rawBreakpoint(property.key);
          if (raw) report('strict.raw-breakpoint', line, breakpointMessage(raw));
        }
        const internal = internalSelector(property.key);
        if (internal) report('strict.internal-selector', line, `Selector ${internal} targets the inside of a GDS part. Use a prop of the part or the GDS theme API.`);
        const name = cssName(property.key);
        for (const entry of values) {
          if (entry.value !== undefined) checkValue(name, entry.value, line);
          else if (entry.object && !entry.object.array) checkStyle([entry], index, depth + 1);
          else if (COLOR_KEY.test(property.key) || COLOR_NAME.test(property.key)) checkColors([entry], name, line);
        }
      }
    }
  }

  /** Colour-named properties anywhere in the expression `start..end`. */
  function checkNestedColors(start, end) {
    for (const { key, kind, index, start: from, end: to } of keyed) {
      if (kind === 'property' && index >= start && index < end && isColorName(key) && !skip(index)) {
        checkColors(module.resolve(from, to), key, lineOf(index), { themeKeys: true });
      }
    }
  }
  const isColorName = (key) => COLOR_KEY.test(key) || COLOR_NAME.test(key);

  function checkMedia(entries, line) {
    for (const { value } of entries) {
      const raw = typeof value === 'string' ? value.match(/width\s*(?::|[<>]=?)\s*(\d*\.?\d+(?:px|r?em))|(\d*\.?\d+(?:px|r?em))\s*[<>]=?\s*width/) : null;
      if (raw) {
        report('strict.raw-breakpoint', line,
          `Hand-written breakpoint ${raw[1] ?? raw[2]} in a media query. Build the query from gdsBreakpointByAlias, or use useGdsBreakpoint or GdsResponsiveVisibility.`);
      }
    }
  }

  /** A fixed declaration in a `style` attribute. Computed values and custom properties are runtime data. */
  function checkInlineStyle(entries, line) {
    for (const { object } of entries) {
      const fixed = [...(object?.properties() ?? [])].find((property) => !property.key.startsWith('--')
        && (property.module ?? object.module).resolve(property.start, property.end).some(({ value }) => value !== undefined && !String(value).includes(HOLE.trim())));
      if (fixed) {
        report('strict.inline-style', line, `Inline style sets a fixed ${cssName(fixed.key)}. Use GdsSafeBox, GdsMediaFrame, GdsOverflowFrame, GdsResponsiveVisibility or a GDS layout primitive.`);
      }
    }
  }

  const texts = (entries) => entries.filter(({ value }) => typeof value === 'string').map(({ value }) => value);
  const keyed = [...keyedValues(parsed, (key) => key.length > 0)];

  function checkAttribute({ key, index, start, end }) {
    const { name, start: open } = owner(parsed, index);
    const line = lineOf(index);
    const [from, to] = tokens[start]?.value === '{' && tokens[start].type === 'punct' ? [start + 1, partners.get(start) ?? end] : [start, end];
    const values = module.resolve(from, to);
    const isComponent = /^[A-Z]/.test(name) || tokens[open + 2]?.value === '.';

    if (STYLE_ATTRIBUTES.has(key)) {
      checkStyle(values, index);
      if (key === 'style') checkInlineStyle(values, line);
      for (const text of texts(values)) if (text.includes(':')) reportCss(`x{${text}}`, line);
      return;
    }
    if (key === 'className') {
      for (const text of texts(values)) {
        const internal = text.match(/(?<![\w-])mantine-[A-Z][\w-]*/);
        if (internal) report('strict.internal-selector', line, `Class ${internal[0]} belongs to Mantine. Render the GDS part instead of copying its class.`);
      }
      return;
    }
    if (key === 'dangerouslySetInnerHTML') {
      if (name === 'script') return;
      for (const { object } of values) {
        for (const property of object?.properties() ?? []) {
          for (const text of texts((property.module ?? object.module).resolve(property.start, property.end))) {
            if (name === 'style') reportCss(text, line);
            else reportMarkup(text, line);
          }
        }
      }
      return;
    }
    if (key === 'srcDoc') {
      texts(values).forEach((text) => reportMarkup(text, line));
      return;
    }
    if (ADDRESS_ATTRIBUTES.has(key) && texts(values).some(isDialogAddress)) reportDialog(line);
    if (key === 'media' && !isComponent) checkMedia(values, line);
    if (key === 'content' && name === 'meta' && /theme-color/.test(source.slice(tokens[open].start, source.indexOf('>', tokens[end - 1].end)))) {
      checkColors(values, 'theme-color', line);
    }
    if (isColorName(key) && !(isComponent && COLOR_EDITOR.test(name))) {
      checkColors(values, key, line, { named: COLOR_KEY.test(key), themeKeys: isComponent && THEME_COLOR_PROPS.has(key) });
    }
    if (parts.has(name) && Object.hasOwn(STYLE_PROPS, key) && (key !== 'size' || stepped.has(name))) {
      const property = STYLE_PROPS[key];
      const check = (entries) => entries.forEach(({ value, object }) => {
        if (value !== undefined) checkValue(property, value, line, key);
        else if (object) for (const item of object.properties()) check((item.module ?? object.module).resolve(item.start, item.end));
      });
      check(values);
    } else if (drawings.has(name) && !COLOR_EDITOR.test(name)) {
      checkNestedColors(from, to);
    }
  }

  for (const entry of keyed) {
    const { key, kind, index, start, end } = entry;
    if (kind === 'attribute') {
      checkAttribute(entry);
      continue;
    }
    if (skip(index)) continue;
    if (kind === 'property' && STYLE_ATTRIBUTES.has(key)) checkStyle(module.resolve(start, end), index);
    if (kind === 'property' && CSS_ONLY_KEY.test(key)) {
      for (const text of texts(module.resolve(start, end))) if (isColorLiteral(text)) report('strict.raw-color', lineOf(index), colorMessage(text, cssName(key)));
    }
    if (DOCUMENT_COLORS.has(key) && (kind === 'property' || kind === 'member')) {
      const values = module.resolve(start, end);
      checkColors(values, `${key} (derive it from resolveGdsVibeTheme or getGdsWebAppManifest)`, lineOf(index));
      if (values.some(({ object }) => object)) checkNestedColors(start, end);
    }
    if (kind !== 'member') continue;
    const line = lineOf(index);
    if (CANVAS_COLORS.has(key)) checkColors(module.resolve(start, end), key, line);
    else if (key === 'href' && texts(module.resolve(start, end)).some(isDialogAddress)) reportDialog(line);
    else if (key === 'cssText') texts(module.resolve(start, end)).forEach((text) => reportCss(`x{${text}}`, line));
    else if (key === 'innerHTML' || key === 'outerHTML') texts(module.resolve(start, end)).forEach((text) => reportMarkup(text, line));
    else if (key === 'textContent' && /style/i.test(tokens[index - 2]?.value ?? '')) texts(module.resolve(start, end)).forEach((text) => reportCss(text, line));
    else if (tokens[index - 2]?.value === 'style' && tokens[index - 3]?.value === '.') {
      for (const { value } of module.resolve(start, end)) if (value !== undefined) checkValue(cssName(key), value, line);
    }
  }

  for (const [name, entries] of module.declared) {
    for (const { index, start, end, annotation } of entries) {
      if (start === undefined || skip(start)) continue;
      const typed = tokens.slice(start, end).some((token, i) => token.value === 'CSSProperties' && ['as', 'satisfies', '.'].includes(tokens[start + i - 1]?.value));
      if (STYLE_NAME.test(name) || /CSSProperties/.test(annotation) || typed) checkStyle(module.resolve(start, end), index);
    }
  }

  tokens.forEach((token, i) => {
    if (token.type === 'tplStart') {
      let tag = i - 1;
      while (tokens[tag]?.type === 'punct' && [')', '>'].includes(tokens[tag].value) && partners.has(tag)) tag = partners.get(tag) - 1;
      const root = tokens[tag - 1]?.value === '.' ? tokens[tag - 2]?.value : tokens[tag]?.value;
      const adjacent = tokens[i - 1]?.end === token.start;
      if (adjacent && tokens[tag]?.type === 'id' && (CSS_TAGS.has(tokens[tag].value) || root === 'styled')) {
        for (const text of texts(module.resolve(i, partners.get(i) + 1))) reportCss(tokens[tag].value === 'keyframes' ? text : `x{${text}}`, lineOf(i));
      }
      return;
    }
    if (token.type !== 'id') return;
    if (token.value === 'style' && tokens[i - 1]?.value === '<') {
      const open = tokens.findIndex((candidate, index) => index > i && candidate.type === 'punct' && candidate.value === '>');
      if (tokens[open + 1]?.value === '{') {
        for (const text of texts(module.resolve(open + 2, partners.get(open + 1) ?? open + 2))) reportCss(text, lineOf(open + 2));
      }
      return;
    }
    if (tokens[i + 1]?.value !== '(' || tokens[i + 1].type !== 'punct') return;
    const line = lineOf(i);
    const args = () => callArguments(module, i + 1).map(([start, end]) => module.resolve(start, end));
    const isMethod = tokens[i - 1]?.value === '.' || tokens[i - 1]?.value === '?.';
    if (token.value === 'matchMedia' || token.value === 'useMediaQuery') {
      checkMedia(args()[0] ?? [], line);
    } else if (isMethod && token.value === 'setProperty') {
      const [names = [], values = []] = args();
      const name = texts(names)[0];
      for (const { value } of name ? values : []) if (value !== undefined) checkValue(name, value, line);
      if (name?.startsWith('--mantine-') && !values.some(({ value }) => value !== undefined)) reportKind(line, checkDeclaration(name, 'inherit')[0]);
    } else if (isMethod && token.value === 'setAttribute') {
      const [names = [], values = []] = args();
      const name = texts(names)[0];
      if (name === 'style') texts(values).forEach((text) => reportCss(`x{${text}}`, line));
      else if (name && COLOR_KEY.test(name)) checkColors(values, name, line);
    } else if (isMethod && ['querySelector', 'querySelectorAll', 'closest', 'matches'].includes(token.value)) {
      for (const text of texts(args()[0] ?? [])) {
        const internal = internalSelector(text);
        if (internal) report('strict.internal-selector', line, `Selector ${internal} reads the inside of a GDS part. Use a ref, a prop or a callback of the part.`);
      }
    } else if (isMethod && ['insertRule', 'replaceSync', 'insertAdjacentHTML'].includes(token.value)) {
      const [first = [], second = []] = args();
      if (token.value === 'insertAdjacentHTML') texts(second).forEach((text) => reportMarkup(text, line));
      else texts(first).forEach((text) => reportCss(text, line));
    } else if (isMethod && token.value === 'assign' && tokens[i - 2]?.value === 'Object') {
      const [target, ...rest] = callArguments(module, i + 1);
      if (target && tokens[target[1] - 1]?.value === 'style') rest.forEach(([start, end]) => checkStyle(module.resolve(start, end), i));
    } else {
      let root = i;
      while (tokens[root - 1]?.value === '.' && tokens[root - 2]?.type === 'id') root -= 2;
      if (drawings.has(tokens[root].value) && !COLOR_EDITOR.test(tokens[root].value)) {
        for (const [start, end] of callArguments(module, i + 1)) if (tokens[start].value === '{') checkNestedColors(start, end);
      }
    }
  });

  checkMarkupLiterals();
  return [...found.values()].sort((a, b) => a.line - b.line);

  /** The name token of the JSX tag that closes at `index`. */
  function tagName(index) {
    for (let i = index - 1; i >= 0; i -= 1) if (tokens[i].type === 'punct' && tokens[i].value === '<') return i + 1;
    return -1;
  }

  /** Markup built in strings. Markup held as a property or shown by an element is sample text. */
  function checkMarkupLiterals() {
    const starts = new Map(tokens.map((token, index) => [token.start, index]));
    for (const { text, offset } of literals(parsed)) {
      const control = text.match(MARKUP_CONTROL);
      if (!(MARKUP.test(text) || control || isDialogMarkup(text)) || SVG_DOCUMENT.test(text) && !/<(?:html|body|style|div|p|table)[\s>]/i.test(text)) continue;
      const index = starts.get(offset - 1);
      if (index === undefined) continue;
      const data = keyed.find(({ start, end, kind }) => (kind === 'property' || kind === 'attribute') && index >= start && index < end);
      if (data && !/^(?:__)?html$/i.test(data.key)) continue;
      const declaration = [...module.declared].find(([, entries]) => entries.some(({ start, end }) => index >= start && index < end))?.[0];
      if (declaration && keyed.some(({ kind, key, start }) => kind === 'attribute' && key !== 'srcDoc'
        && tokens[start]?.value === '{' && tokens[start + 1]?.value === declaration)) continue;
      if (declaration && tokens.some(({ value }, i) => value === declaration && tokens[i - 1]?.value === '{' && tokens[i - 2]?.value === '>'
        && tokens[i + 1]?.value === '}' && !/^(?:style|script)$/.test(tokens[tagName(i - 2)]?.value ?? ''))) continue;
      if (control) {
        const table = /table/i.test(control[0]);
        report(table ? 'strict.raw-table' : 'strict.raw-control', lineOf(index), `${control[0]}> is written as markup text. Render the GDS part instead.`);
      }
      reportMarkup(text, lineOf(index));
    }
  }
}

