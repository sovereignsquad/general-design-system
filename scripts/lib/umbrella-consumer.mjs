// The umbrella-only consumer: it depends on @sovereignsquad/gds, React and a bundler, and leaves
// every other package to the package manager.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const STYLESHEETS = ['styles.css', 'dates.css'];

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

export function checkInstallOutput(output, label) {
  const lines = output.split('\n').filter((line) => /\bWARN\b|\bwarn\b|⚠|deprecat/i.test(line));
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
  writeFileSync(join(dir, 'main.js'), STYLESHEETS.map((name) => `import '@sovereignsquad/gds/${name}';`).join('\n'));
}

export function writeNextApp(dir) {
  mkdirSync(join(dir, 'app'), { recursive: true });
  writeFileSync(
    join(dir, 'app/layout.js'),
    `import '@sovereignsquad/gds/styles.css';

export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
`,
  );
  writeFileSync(join(dir, 'app/page.js'), 'export default function Page() {\n  return <main>GDS</main>;\n}\n');
}

export function readCss(dir) {
  return readdirSync(dir, { recursive: true })
    .filter((file) => String(file).endsWith('.css'))
    .map((file) => readFileSync(join(dir, String(file)), 'utf8'))
    .join('\n');
}
