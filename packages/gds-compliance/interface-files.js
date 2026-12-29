// Decides which files are the application's interface. Tests, and paths in
// `compliance.ignorePaths`, are left out only when the application does not load them.
import { existsSync, lstatSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { isStylesheet } from './css-values.js';
import { readImportCalls, readImports } from './import-parser.js';
import { findSkipReason, walkRepository } from './scan-scope.js';
import { createModule } from './source-values.js';
import { parseSource } from './source-tokens.js';

const SOURCE = /\.(?:[cm]?[jt]s|[jt]sx)$/i;
const isHtml = (path) => /\.html?$/i.test(path);
const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts', '.json', '.css', '.scss', '.less', '.pcss'];
const GDS_PACKAGE = /^@sovereignsquad\/gds(?:-|\/|$)/;

const TEST_FILE = /[._-](?:test|spec|cy|e2e)\.[cm]?[jt]sx?$/i;
const STORY_FILE = /\.stories\.[cm]?[jt]sx?$/i;
const TEST_CALL = /\b(?:describe|it|test|suite|bench|expect)\s*(?:\.\w+\s*)*\(/;
const TEST_DIRECTORY = /(?:^|\/)(?:__tests__|__mocks__|__fixtures__|cypress|\.storybook)\//;
/** Directory names that are also route names, so they count only outside a route tree. */
const TEST_FOLDER = /(?:^|\/)(?:tests?|e2e|fixtures)\//;
const ROUTE_TREE = /(?:^|\/)(?:app|pages|routes)\//;
const SERVED_DIRECTORY = /(?:^|\/)(?:public|static|assets)\//;

function isTest(path, read) {
  if (TEST_FILE.test(path)) return TEST_CALL.test(read());
  return STORY_FILE.test(path) || TEST_DIRECTORY.test(path) || (TEST_FOLDER.test(path) && !ROUTE_TREE.test(path));
}

const isMinified = (text) => text.length > 1000 && text.length / text.split('\n').length > 300;

const isFile = (path) => existsSync(path) && statSync(path).isFile();

function resolveFile(base) {
  const stem = base.replace(/\.[cm]?jsx?$/, '');
  for (const candidate of [base, stem]) {
    for (const extension of EXTENSIONS) if (isFile(candidate + extension)) return candidate + extension;
  }
  return EXTENSIONS.slice(1).map((extension) => join(base, `index${extension}`)).find(isFile) ?? null;
}

/** The directory of a first-party package that a workspace links into `node_modules`, or null. */
function workspacePackage(root, specifier) {
  const name = specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
  if (GDS_PACKAGE.test(name)) return null;
  for (let directory = root; ; directory = dirname(directory)) {
    const linked = join(directory, 'node_modules', name);
    if (existsSync(linked)) {
      const real = lstatSync(linked).isSymbolicLink() ? realpathSync(linked) : null;
      return real && !real.includes('/node_modules/') ? real : null;
    }
    if (directory === dirname(directory)) return null;
  }
}

/**
 * The files of the application's interface under `root`.
 * `files` are `/`-separated paths relative to `root`; `notApplied` lists the ignore patterns that
 * match interface files, with those files and the reason each is still checked.
 */
export function collectInterface({ root, ignorePaths = [], protectedPaths = [], matches }) {
  const walked = walkRepository(root);
  const texts = new Map();
  const modules = new Map();
  const absolute = (path) => resolve(root, path);
  const toPath = (file) => relative(root, file).replace(/\\/g, '/');

  const read = (path) => {
    if (!texts.has(path)) texts.set(path, readFileSync(absolute(path), 'utf8'));
    return texts.get(path);
  };

  /** Candidate files a reference written in `from` names. */
  function locate(from, specifier) {
    const target = specifier.replace(/[?#].*$/, '');
    if (!target || /^[a-z][a-z\d+.-]*:|^\/\//i.test(target)) return null;
    const bases = /^\.{1,2}(?:\/|$)/.test(target)
      ? [resolve(dirname(absolute(from)), target)]
      : /^(?:[@~#]?\/)/.test(target)
        ? ['', 'src', 'app', 'public'].map((directory) => join(root, directory, target.replace(/^[@~#]?\//, '')))
        : isHtml(from) || isStylesheet(from) ? [resolve(dirname(absolute(from)), target)] : [];
    for (const base of bases) {
      const file = resolveFile(base);
      if (file && !toPath(file).includes('node_modules/')) return toPath(file);
    }
    return null;
  }

  /** The module of a script or JSON file, or null. */
  function moduleOf(path) {
    if (!modules.has(path)) {
      if (/\.json$/i.test(path)) {
        const parsed = parseSource(`export default ${read(path)}`);
        modules.set(path, createModule({ parsed }));
      } else if (SOURCE.test(path)) {
        const parsed = parseSource(read(path));
        const load = (specifier) => {
          const file = locate(path, specifier);
          return file ? moduleOf(file) : null;
        };
        modules.set(path, createModule({ parsed, imports: readImports(parsed), load }));
      } else {
        modules.set(path, null);
      }
    }
    return modules.get(path);
  }

  function references(path) {
    if (SOURCE.test(path)) {
      const { imports, parsed } = moduleOf(path);
      return [...imports.filter((item) => !item.typeOnly), ...readImportCalls(parsed)].map(({ specifier }) => specifier);
    }
    if (isStylesheet(path)) {
      return [...read(path).matchAll(/@(?:import|use|forward)\s+(?:url\(\s*)?["']?([^"')\s;]+)/g)].map((match) => match[1]);
    }
    if (isHtml(path)) {
      return [...read(path).matchAll(/<(?:script|link)\b[^>]*\s(?:src|href)\s*=\s*["']([^"']+)["']/gi)].map((match) => match[1]);
    }
    return [];
  }

  const reads = (path) => SOURCE.test(path) || isStylesheet(path) || isHtml(path);
  const isProtected = (path) => protectedPaths.some((surface) => surface === '' || path === surface || path.startsWith(`${surface}/`));
  const patternOf = (path) => ignorePaths.find((pattern) => matches(path, [pattern]));

  const held = new Map();
  const files = new Set();
  for (const path of walked.files) {
    if (patternOf(path)) held.set(path, 'ignored');
    else if (reads(path) && isTest(path, () => read(path))) held.set(path, 'test');
    else files.add(path);
  }

  const reasons = new Map();
  const packages = new Set();
  const queue = [...files];

  const include = (path, reason) => {
    if (files.has(path) || !existsSync(absolute(path))) return;
    // A file git ignores is not in the repository, so a build wrote it from sources that are checked.
    if (!path.startsWith('../') && findSkipReason(root, path, walked.ignored) === 'git-ignore') return;
    if (held.get(path) === 'ignored') reasons.set(path, reason);
    held.delete(path);
    files.add(path);
    queue.push(path);
  };

  /** Held files an alias or a mention in source text may name; both err towards checking the file. */
  function includeMentioned(path, specifiers) {
    for (const [candidate, state] of [...held]) {
      if (state !== 'ignored' && state !== 'test') continue;
      const stem = candidate.replace(/\.[^./]+$/, '').replace(/\/index$/, '');
      const aliased = specifiers.some((specifier) => {
        const tail = specifier.replace(/^[^/]*\//, '').replace(/\.[cm]?[jt]sx?$/, '');
        return !specifier.startsWith('.') && tail.includes('/') && `/${stem}`.endsWith(`/${tail}`);
      });
      const served = state === 'ignored' && (isStylesheet(candidate) || /\.[cm]?js$/i.test(candidate)) && read(path).includes(`/${basename(candidate)}`);
      if (aliased || served) include(candidate, 'the application loads it');
    }
  }

  const follow = () => {
    while (queue.length) {
      const path = queue.shift();
      if (!reads(path)) continue;
      const specifiers = references(path);
      for (const specifier of specifiers) {
        const file = locate(path, specifier);
        if (file) {
          if (reads(file)) include(file, 'the application loads it');
        } else if (SOURCE.test(path) && !/^[./#~]|^@\//.test(specifier)) {
          const directory = workspacePackage(root, specifier);
          if (directory && !packages.has(directory)) {
            packages.add(directory);
            for (const member of walkRepository(directory).files) {
              const file = toPath(join(directory, member));
              if (reads(file) && !isTest(member, () => read(file))) include(file, 'the application loads it');
            }
          }
        }
      }
      if (held.size) includeMentioned(path, specifiers);
    }
  };
  follow();

  for (const [path, state] of [...held]) {
    if (state !== 'ignored' || !reads(path) || !held.has(path)) continue;
    const reason = isProtected(path) ? 'it is a protected surface' : interfaceEvidence(path, read(path), () => moduleOf(path));
    if (reason && !isTest(path, () => read(path))) include(path, reason);
  }
  follow();

  const notApplied = ignorePaths.flatMap((pattern) => {
    const matched = [...reasons].filter(([path]) => matches(path, [pattern]));
    return matched.length ? [{ pattern, files: matched.map(([path]) => path), reason: matched[0][1] }] : [];
  });
  return {
    files: [...files].sort(), read, moduleOf, notApplied, walked,
    testFileCount: [...held.values()].filter((state) => state === 'test').length,
  };
}

/** Why a file nothing references is still interface code, or null. Build output is not. */
function interfaceEvidence(path, text, loadModule) {
  if (isMinified(text)) return null;
  if (isHtml(path)) {
    const built = /(?:src|href)\s*=\s*["'][^"']*(?:_next\/static\/|[-.][\w-]{8,}\.(?:js|css))/i.test(text);
    return built ? null : 'it is a hand-written page';
  }
  if (isStylesheet(path)) return SERVED_DIRECTORY.test(`/${path}`) ? 'it is a stylesheet the application serves' : null;
  const { imports, parsed: { tokens } } = loadModule();
  if (imports.some(({ specifier, typeOnly }) => !typeOnly && /^(?:react(?:-dom)?(?:\/|$)|next\/|@mantine\/|@tabler\/icons|@sovereignsquad\/gds)/.test(specifier))) {
    return 'it renders interface code';
  }
  const jsx = /x$/i.test(extname(path)) && tokens.some((token, i) => token.value === '</' || (token.value === '/>' && tokens[i - 1]));
  return jsx ? 'it renders interface code' : null;
}
