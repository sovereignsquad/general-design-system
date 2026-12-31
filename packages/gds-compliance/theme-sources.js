// Finds the palette modules a GDS theme is made from.
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { localNames, parseImports } from './import-parser.js';
import { parseSource, readCode } from './source-tokens.js';

const THEME_ENTRIES = /^@sovereignsquad\/gds(?:-theme)?(?:\/(?:client|server))?$/;
const THEME_FACTORIES = ['createBrandTheme', 'createPublicBrandTheme'];
const EXTENSION = /\.[cm]?[jt]sx?$/;
/** `Array<string>` in a TypeScript module is not an element. */
const NO_JSX = /\.[cm]?ts$/;
const JSX = /<\/?(?:[A-Za-z][\w.]*[\s/>]|>)/;
const LOGIC = /=>|\bfunction\b|\bclass\b/;

const stem = (path) => path.replace(EXTENSION, '').replace(/\/index$/, '');

/** True when `specifier`, written in the module `from`, names the module `path`. */
function pointsAt(specifier, from, path) {
  if (specifier.startsWith('.')) return stem(posix.join(posix.dirname(from), specifier)) === stem(path);
  const alias = /^[@~]\/(.+)$/.exec(specifier);
  return alias !== null && `/${stem(path)}`.endsWith(`/${stem(alias[1])}`);
}

/**
 * The palette modules among `files` (`{ path, absolutePath }`): modules that hold only data and that
 * nothing but a theme module or another such palette imports. A theme module calls a GDS brand theme
 * factory and renders nothing. A palette that a component also imports is not one: its values
 * reach the page past the theme.
 */
export function findPaletteModules(files) {
  const modules = files.filter(({ path }) => EXTENSION.test(path)).map(({ path, absolutePath }) => {
    const parsed = parseSource(readFileSync(absolutePath, 'utf8'));
    const code = readCode(parsed);
    const imports = parseImports(parsed.source).filter((entry) => !entry.typeOnly);
    const renders = !NO_JSX.test(path) && JSX.test(code);
    const factories = THEME_FACTORIES.flatMap((name) => localNames(imports, THEME_ENTRIES, name));
    return {
      path,
      imports,
      isTheme: !renders && factories.some((name) => code.includes(`${name}(`)),
      isData: !renders && !LOGIC.test(code),
    };
  });
  if (!modules.some((module) => module.isTheme)) return new Set();

  const importers = (target) => modules.filter((module) => module.imports.some(({ specifier }) => pointsAt(specifier, module.path, target.path)));
  const palettes = new Map(modules.filter((module) => module.isData && !module.isTheme).map((module) => [module.path, importers(module)]));
  for (let size = -1; size !== palettes.size;) {
    size = palettes.size;
    for (const [path, users] of palettes) {
      if (!users.every((user) => user.isTheme || palettes.has(user.path))) palettes.delete(path);
    }
  }
  // Every user is a theme or a palette by now; a palette counts once a theme module reaches it.
  const reached = new Set();
  for (let size = -1; size !== reached.size;) {
    size = reached.size;
    for (const [path, users] of palettes) {
      if (users.some((user) => user.isTheme || reached.has(user.path))) reached.add(path);
    }
  }
  return reached;
}
