// The umbrella-only consumer: it depends on @sovereignsquad/gds, React and a bundler, and leaves
// every other package to the package manager.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const STYLESHEETS = ['styles.css', 'dates.css', 'styles-no-fonts.css'];
/** The entry of the second Vite build, which loads the GDS rules without a web font. */
export const NO_FONTS_ENTRY = 'no-fonts.html';

/** The whole content an umbrella stylesheet may have: one import of the gds-theme sheet. */
export function checkUmbrellaStylesheet(name, contents) {
  const expected = `@import '@sovereignsquad/gds-theme/${name}';`;
  return contents.replace(/\/\*[\s\S]*?\*\//g, '').trim() === expected
    ? []
    : [`packages/gds/${name} must contain only ${expected}`];
}

const CSS_EXPECTATIONS = [
  [/\[data-gds-viewport-gated=(["']?)sm\1\]/, "the GDS selector [data-gds-viewport-gated='sm']"],
  [/\.mantine-focus-auto\b/, 'the Mantine core selector .mantine-focus-auto'],
  [/forced-colors:\s*active/, 'a forced-colors rule'],
  [/prefers-reduced-motion:\s*reduce/, 'a reduced-motion rule'],
];

export function checkBuiltCss(css, label, extra = []) {
  return [...CSS_EXPECTATIONS, ...extra]
    .filter(([pattern]) => !pattern.test(css))
    .map(([, description]) => `${label}: the built CSS lacks ${description}.`);
}

// A URL can hold semicolons (`wght@400;500`), quoted or not.
const LEADING_STATEMENT = /^\s*(?:@charset\s+"[^"]*"\s*;|@layer\s[^{;]*;|@import\s+(?:url\([^)]*\)|"[^"]*"|'[^']*')[^;{}]*;)/;

/** The `@import`s a browser follows: those with no rule before them. */
export function leadingImports(css) {
  let rest = css.replace(/^\uFEFF/, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const imports = [];
  for (let match = LEADING_STATEMENT.exec(rest); match; match = LEADING_STATEMENT.exec(rest)) {
    if (match[0].trimStart().startsWith('@import')) imports.push(match[0].trim());
    rest = rest.slice(match[0].length);
  }
  return imports;
}

/** `sheets` are the stylesheets one page links; one of them has to load the static font lane. */
export function checkStaticFontLane(sheets, fontUrl, label) {
  return sheets.some((css) => leadingImports(css).some((statement) => statement.includes(fontUrl)))
    ? []
    : [`${label}: no linked stylesheet starts with the @import of ${fontUrl}, so a browser never loads the font.`];
}

/** An app on system fonts asks no other host for a font. */
export function checkNoWebFont(css, label) {
  const url = /https?:\/\/fonts\.[^'")\s]+|@font-face/.exec(css)?.[0];
  return url ? [`${label}: the built CSS still loads a web font (${url}).`] : [];
}

/** GDS rules override Mantine's by order, so they have to come later in what a page links. */
export function checkStylesheetOrder(sheets, label) {
  const css = sheets.join('\n');
  const mantine = css.lastIndexOf('.mantine-focus-auto');
  const gds = css.search(/\[data-gds-viewport-gated=/);
  return mantine >= 0 && gds > mantine ? [] : [`${label}: the GDS rules do not follow the Mantine rules.`];
}

/** The contents of the stylesheets a built page links, given the directory its `/_next/` URLs map to. */
export function readLinkedCss(html, nextDir) {
  const links = html.match(/<link\b[^>]*>/g) ?? [];
  return links
    .filter((link) => /\brel="stylesheet"/.test(link))
    .map((link) => /\bhref="\/_next\/([^"?]+)/.exec(link)?.[1])
    .filter(Boolean)
    .map((path) => readFileSync(join(nextDir, decodeURIComponent(path)), 'utf8'));
}

export function checkCommandOutput(output, label) {
  const lines = output.split('\n').filter((line) => /\bwarn(ing)?\b|⚠|deprecat/i.test(line));
  return lines.length ? [`${label} printed a warning:\n${lines.join('\n')}`] : [];
}

export function consumerManifest(dependencies, tarballs = {}) {
  return {
    name: 'gds-umbrella-consumer',
    private: true,
    type: 'module',
    dependencies,
    ...(Object.keys(tarballs).length ? { overrides: tarballs } : {}),
  };
}

export function pnpmWorkspaceYaml(tarballs = {}) {
  const overrides = Object.entries(tarballs).map(([name, spec]) => `  '${name}': '${spec}'`);
  return [
    'nodeLinker: isolated',
    'hoist: false',
    'autoInstallPeers: true',
    'allowBuilds:',
    '  esbuild: false',
    '  sharp: false',
    ...(overrides.length ? ['overrides:', ...overrides] : []),
    '',
  ].join('\n');
}

/** Writes the check that both stylesheets resolve from the consumer's own root. */
export function writeResolveProbe(dir) {
  writeFileSync(
    join(dir, 'resolve.mjs'),
    STYLESHEETS.map((name) => `console.log(import.meta.resolve('@sovereignsquad/gds/${name}'));`).join('\n'),
  );
}

export function writeViteApp(dir) {
  writeFileSync(join(dir, 'index.html'), '<!doctype html><html lang="en"><body><script type="module" src="/main.js"></script></body></html>\n');
  writeFileSync(join(dir, 'main.js'), ['styles.css', 'dates.css'].map((name) => `import '@sovereignsquad/gds/${name}';`).join('\n'));
  writeFileSync(join(dir, NO_FONTS_ENTRY), '<!doctype html><html lang="en"><body><script type="module" src="/no-fonts.js"></script></body></html>\n');
  writeFileSync(join(dir, 'no-fonts.js'), "import '@sovereignsquad/gds/styles-no-fonts.css';\n");
  writeFileSync(join(dir, 'vite.no-fonts.config.mjs'), `export default { build: { outDir: 'dist-no-fonts', rollupOptions: { input: '${NO_FONTS_ENTRY}' } } };\n`);
}

/** The prerendered page of each Next.js router, by path in `.next/server`. */
export const NEXT_PAGES = { 'App Router': 'app/index.html', 'Pages Router': 'pages/pages-router.html' };

export function writeNextApp(dir) {
  mkdirSync(join(dir, 'app'), { recursive: true });
  mkdirSync(join(dir, 'pages'), { recursive: true });
  // The app's own rules come first, so the font @import is not at the top by position alone.
  writeFileSync(join(dir, 'own.css'), '.consumer { display: block; }\n');
  writeFileSync(
    join(dir, 'pages/_app.js'),
    `import '../own.css';
import '@sovereignsquad/gds/styles.css';

export default function App({ Component, pageProps }) {
  return <Component {...pageProps} />;
}
`,
  );
  writeFileSync(join(dir, 'pages/pages-router.js'), 'export default function Page() {\n  return <main>GDS</main>;\n}\n');
  writeFileSync(
    join(dir, 'app/layout.js'),
    `import '../own.css';
import '@sovereignsquad/gds/styles.css';

export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
`,
  );
  writeFileSync(join(dir, 'app/page.js'), 'export default function Page() {\n  return <main>GDS</main>;\n}\n');
}

export function readCssFiles(dir) {
  return readdirSync(dir, { recursive: true })
    .filter((file) => String(file).endsWith('.css'))
    .map((file) => readFileSync(join(dir, String(file)), 'utf8'));
}

export function readCss(dir) {
  return readCssFiles(dir).join('\n');
}
