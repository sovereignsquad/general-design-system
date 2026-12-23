import { parseSource } from './source-tokens.js';

/** `@sovereignsquad/gds` and `@sovereignsquad/gds-core`, each with an optional `/client` or `/server`. */
export const GDS_ENTRY_SPECIFIER = /^@sovereignsquad\/gds(?:-core)?(?:\/(?:client|server))?$/;

/** Reads `{ a, b as c, type d }` from the `{` at `open`; returns the runtime names and the closing index. */
function readNamed(tokens, partners, open) {
  const close = partners.get(open) ?? tokens.length;
  const named = [];
  let part = [];
  for (let i = open + 1; i <= close; i += 1) {
    if (i === close || tokens[i].value === ',') {
      const typeOnly = part[0] === 'type' && part.length > 1 && part[1] !== 'as';
      if (part.length && !typeOnly) named.push({ imported: part[0], local: part[2] ?? part[0] });
      part = [];
    } else {
      part.push(tokens[i].value);
    }
  }
  return { named, close };
}

/** The `import` or `export ... from` declaration that starts at token `i`, or null. */
function readDeclaration(tokens, partners, i) {
  const keyword = tokens[i].value;
  const entry = { specifier: '', defaultBinding: null, namespaceBinding: null, named: [], typeOnly: false, reExport: keyword === 'export' };
  let at = i + 1;
  if (tokens[at]?.value === 'type' && !['from', ',', '='].includes(tokens[at + 1]?.value)) {
    entry.typeOnly = true;
    at += 1;
  }
  if (keyword === 'import' && tokens[at]?.type === 'str') {
    return { ...entry, specifier: tokens[at].value };
  }
  if (keyword === 'import' && tokens[at]?.type === 'id') {
    entry.defaultBinding = tokens[at].value;
    at += 1;
    if (tokens[at]?.value === ',') at += 1;
  }
  if (tokens[at]?.value === '*') {
    if (tokens[at + 1]?.value === 'as') {
      entry.namespaceBinding = tokens[at + 2]?.value ?? null;
      at += 3;
    } else {
      at += 1;
    }
  } else if (tokens[at]?.value === '{') {
    const { named, close } = readNamed(tokens, partners, at);
    entry.named = named;
    at = close + 1;
  }
  if (tokens[at]?.value !== 'from' || tokens[at + 1]?.type !== 'str') return null;
  return { ...entry, specifier: tokens[at + 1].value };
}

/**
 * Static `import` and `export ... from` declarations as
 * `{ specifier, defaultBinding, namespaceBinding, named: [{ imported, local }], typeOnly, reExport }`.
 * Dynamic `import()` and `require()` are not read.
 */
export function parseImports(content) {
  const { tokens, partners } = parseSource(content);
  const imports = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const { type, value } = tokens[i];
    if (type !== 'id' || (value !== 'import' && value !== 'export') || tokens[i - 1]?.value === '.') continue;
    const declaration = readDeclaration(tokens, partners, i);
    if (declaration) imports.push(declaration);
  }
  return imports;
}

const matches = (specifier, expected) =>
  typeof expected === 'string' ? specifier === expected : expected.test(specifier);

/**
 * The JSX or local names under which `imported` is available at runtime from `specifier`:
 * named bindings, plus `Namespace.imported` for namespace imports.
 */
export function localNames(imports, specifier, imported) {
  const names = [];
  for (const entry of imports) {
    if (entry.typeOnly || !matches(entry.specifier, specifier)) continue;
    for (const binding of entry.named) {
      if (binding.imported === imported) names.push(binding.local);
    }
    if (entry.namespaceBinding && !entry.reExport) names.push(`${entry.namespaceBinding}.${imported}`);
  }
  return names;
}

/**
 * True when the file imports or re-exports one of `names` from `specifier`, or renders it
 * through a namespace import.
 */
export function importsAny(imports, content, specifier, names) {
  return names.some((name) => localNames(imports, specifier, name).some((local) =>
    !local.includes('.') || new RegExp(`<${local.replace(/[.$]/g, '\\$&')}(?![\\w$])`).test(content)));
}
