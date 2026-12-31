// The umbrella-only consumer: it depends on @sovereignsquad/gds, React and a bundler, and leaves
// every other package to the package manager.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const STYLESHEETS = ['styles.css', 'dates.css', 'fonts/zh.css', 'fonts/ja.css', 'fonts/ko.css'];
/** A family each stylesheet of the consumer declares, as the package names it. */
export const FONT_FAMILIES = ['Inter', 'Noto Sans SC Variable', 'Noto Sans JP Variable', 'Noto Sans KR Variable'];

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

/**
 * Every font file the page's stylesheets name is one the build wrote (or an inlined one), and each
 * expected family has a file. `fileExists` takes the URL as written.
 */
export function checkFontFiles(sheets, fileExists, label, families = FONT_FAMILIES) {
  const css = sheets.join('\n');
  const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => ({
    family: /font-family:\s*["']?([^;"']+)/.exec(body)?.[1].trim(),
    url: /url\(\s*["']?([^"')]+)/.exec(body)?.[1],
  }));
  const failures = families.filter((family) => !faces.some((face) => face.family === family && face.url))
    .map((family) => `${label}: no linked stylesheet declares a file of ${family}.`);
  const missing = faces.filter(({ url }) => url && !url.startsWith('data:') && !fileExists(url)).map(({ url }) => url);
  if (missing.length > 0) failures.push(`${label}: the build has no file for ${missing.length} font URLs, such as ${missing[0]}.`);
  return failures;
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

/** Writes the check that every stylesheet resolves from the consumer's own root. */
export function writeResolveProbe(dir) {
  writeFileSync(
    join(dir, 'resolve.mjs'),
    STYLESHEETS.map((name) => `console.log(import.meta.resolve('@sovereignsquad/gds/${name}'));`).join('\n'),
  );
}

export function writeViteApp(dir) {
  writeFileSync(join(dir, 'index.html'), '<!doctype html><html lang="en"><body><script type="module" src="/main.js"></script></body></html>\n');
  writeFileSync(join(dir, 'main.js'), STYLESHEETS.map((name) => `import '@sovereignsquad/gds/${name}';`).join('\n'));
}

/** The prerendered page of each Next.js router, by path in `.next/server`. */
export const NEXT_PAGES = { 'App Router': 'app/index.html', 'Pages Router': 'pages/pages-router.html' };

const FONT_IMPORTS = STYLESHEETS.filter((name) => name !== 'dates.css').map((name) => `import '@sovereignsquad/gds/${name}';`).join('\n');

export function writeNextApp(dir) {
  mkdirSync(join(dir, 'app'), { recursive: true });
  mkdirSync(join(dir, 'pages'), { recursive: true });
  // The app's own rules come first, as they often do.
  writeFileSync(join(dir, 'own.css'), '.consumer { display: block; }\n');
  writeFileSync(
    join(dir, 'pages/_app.js'),
    `import '../own.css';
${FONT_IMPORTS}

export default function App({ Component, pageProps }) {
  return <Component {...pageProps} />;
}
`,
  );
  writeFileSync(join(dir, 'pages/pages-router.js'), 'export default function Page() {\n  return <main>GDS</main>;\n}\n');
  writeFileSync(
    join(dir, 'app/layout.js'),
    `import '../own.css';
${FONT_IMPORTS}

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
