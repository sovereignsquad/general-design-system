import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { gdsBreakpointByAlias } from '../gds-core/src/breakpoints';
import { BREAKPOINTS } from './css-values.js';
import { createExceptionLifecycleReport, formatReport, runComplianceCheck, updateCssBaseline, validateManifest } from './index.js';

const CLI = resolve(__dirname, 'bin/gds-compliance.js');
const directories = [];
afterEach(() => directories.splice(0).forEach((directory) => rmSync(directory, { recursive: true, force: true })));

const manifest = (extra = {}) => ({
  schemaVersion: 1,
  gdsVersion: '7.14.0',
  productArchetype: 'public',
  requiredContracts: ['DiscoveryShell'],
  localAdapters: [],
  migrationStatus: 'governed',
  owner: 'platform-ui',
  lastReviewedAt: '2026-10-01',
  ...extra,
});

function project(files, extra) {
  const directory = mkdtempSync(join(tmpdir(), 'gds-aligned-'));
  directories.push(directory);
  for (const [path, content] of Object.entries({ 'gds-adoption.json': JSON.stringify(manifest(extra)), ...files })) {
    mkdirSync(dirname(join(directory, path)), { recursive: true });
    writeFileSync(join(directory, path), content);
  }
  return join(directory, 'gds-adoption.json');
}

const check = (files, extra) => runComplianceCheck({ manifestPath: project(files, extra) });
const errors = (report) => report.findings.filter(({ severity }) => severity === 'error').map(({ rule, file }) => `${rule} ${file}`);
const cli = (command, manifestPath) => spawnSync('node', [CLI, command, '--manifest', manifestPath], { encoding: 'utf8' });

const GDS = "from '@sovereignsquad/gds/client'";
const PLANTED = [
  ['a size in a stylesheet', 'src/a.css', '.a { gap: 6px; }', 'strict.raw-css-value'],
  ['a size in a preprocessor file', 'src/a.scss', '.a { .b { padding: 7px; } }', 'strict.raw-css-value'],
  ['a colour in a stylesheet', 'src/a.css', '.a { color: #123456; }', 'strict.raw-css-value'],
  ['!important', 'src/a.css', '.a { display: none !important; }', 'strict.raw-css-value'],
  ['a Mantine class selector', 'src/a.css', '.mantine-Button-root { opacity: 1; }', 'strict.internal-selector'],
  ['a GDS attribute selector', 'src/a.css', '[data-gds-card] > * { opacity: 1; }', 'strict.internal-selector'],
  ['a Mantine variable override', 'src/a.css', ':root { --mantine-radius-md: var(--gds-radius-card); }', 'strict.raw-css-value'],
  ['a hand-written breakpoint', 'src/a.css', '@media (max-width: 611px) { .a { display: none; } }', 'strict.raw-breakpoint'],
  ['a Mantine stylesheet import', 'src/a.css', '@import "@mantine/core/styles.css";', 'strict.import.mantine-styles'],
  ['a page style', 'public/a.html', '<html><style>.a { gap: 6px; }</style></html>', 'strict.raw-css-value'],
  ['a page style attribute', 'public/a.html', '<p style="color: #123456">x</p>', 'strict.raw-css-value'],
  ['a web app manifest colour', 'public/app.webmanifest', '{ "theme_color": "#123456" }', 'strict.raw-css-value'],
  ['a style object size', 'src/A.tsx', 'export const A = ({ on }) => <div style={{ padding: on ? 13 : 0 }} />;', 'strict.raw-value'],
  ['a style object colour', 'src/A.tsx', "export const A = () => <div style={{ color: '#123456' }} />;", 'strict.raw-color'],
  ['a fixed inline style', 'src/A.tsx', "export const A = () => <div style={{ display: 'flex' }} />;", 'strict.inline-style'],
  ['letter spacing in em', 'src/A.tsx', `import { TextInput } ${GDS}; export const A = () => <TextInput styles={{ input: { letterSpacing: '0.3em' } }} />;`, 'strict.raw-value'],
  ['a dialog in a script address', 'src/A.tsx', 'export const A = () => <a href="javascript:alert(1)">x</a>;', 'strict.browser-dialog'],
  ['a dialog in rendered markup', 'src/a.ts', "element.innerHTML = '<p onclick=\"confirm(1)\">x</p>';", 'strict.browser-dialog'],
  ['a local sign-in guard', 'src/Guard.tsx', "export function ProtectedRoute({ user, children }) { return user ? children : <p>Access denied</p>; }", 'strict.access.local-auth-wrapper'],
  ['a local upload', 'src/Box.tsx', 'export function UploadBox() { return <input type="file" />; }', 'strict.media.local-upload-wrapper'],
  ['a dialog in application code', 'src/a.ts', "export const remove = () => { if (window.confirm('Remove?')) return 1; };", 'strict.browser-dialog'],
  ['a style prop', 'src/A.tsx', `import { GdsBox } ${GDS}; export const A = () => <GdsBox w={220} />;`, 'strict.raw-value'],
  ['a slot style', 'src/A.tsx', `import { Button } ${GDS}; export const A = () => <Button styles={{ root: { padding: 13 } }}>x</Button>;`, 'strict.raw-value'],
  ['a class selector in a slot style', 'src/A.tsx', `import { Button } ${GDS}; export const A = () => <Button sx={{ '& .mantine-Button-label': { opacity: 1 } }}>x</Button>;`, 'strict.internal-selector'],
  ['a constant from another file', 'src/A.tsx', "import { GAP } from './gap'; export const A = () => <div style={{ gap: GAP }} />;", 'strict.raw-value', { 'src/gap.ts': 'export const GAP = 13;' }],
  ['a value set on an element', 'src/a.ts', "element.style.width = '213px';", 'strict.raw-value'],
  ['a media query in code', 'src/a.ts', "window.matchMedia('(max-width: 611px)');", 'strict.raw-breakpoint'],
  ['a document colour', 'src/a.ts', "export const viewport = { themeColor: '#123456' };", 'strict.raw-color'],
  ['a Mantine part', 'src/A.tsx', "import { Button } from '@mantine/core'; export const A = () => <Button />;", 'strict.import.mantine-core'],
  ['a renamed Mantine part', 'src/A.tsx', "import * as M from '@mantine/core'; export const A = () => <M.Button />;", 'strict.import.mantine-core'],
  ['a loaded Mantine part', 'src/a.ts', "const { Button } = await import('@mantine/core');", 'strict.import.mantine-core'],
  ['a re-exported Mantine package', 'src/a.ts', "export * from '@mantine/core';", 'strict.import.mantine-core'],
  ['a Tabler icon', 'src/A.tsx', "import { IconTrash } from '@tabler/icons-react'; export const A = () => <IconTrash />;", 'strict.import.tabler-icons'],
  ['another icon library', 'src/A.tsx', "import { Trash } from 'lucide-react'; export const A = () => <Trash />;", 'strict.import.icon-library'],
  ['a native control', 'src/A.tsx', 'export const A = () => <button>x</button>;', 'strict.raw-control'],
  ['a native table', 'src/A.tsx', 'export const A = () => <table />;', 'strict.raw-table'],
  ['a browser dialog', 'src/a.ts', "window.confirm('x');", 'strict.browser-dialog'],
  ['a parallel theme', 'src/theme/theme.ts', "import { createTheme } from '@mantine/core'; export const theme = createTheme({});", 'theme.parallel-branding-layer'],
];

/** Every way a manifest could once allow a violation, over the whole application. */
const ALLOWANCES = [
  ['nothing', () => ({})],
  ['an approved exception', (path) => ({
    approvedExceptions: [{ surface: 'All', category: 'package-coverage-gap', scope: [path, 'src/**'], allowImports: ['@mantine/core', 'lucide-react'], reason: 'r', owner: 'o', reviewDate: '2027-01-01', status: 'approved' }],
  })],
  ['a temporary exception and strict mode off', () => ({ compliance: { strictMode: false, approvedTemporaryExceptions: ['All'], rawCssValues: { enabled: false } } })],
  ['a baseline', () => ({ compliance: { rawCssValues: { enabled: true, baseline: 'baseline.json' } } })],
  ['theme ownership', (path) => ({ compliance: { themeOwnershipPaths: [path] } })],
];

describe('a violation fails the check whatever the manifest says', () => {
  describe.each(PLANTED)('%s', (_label, path, content, rule, others = {}) => {
    it.each(ALLOWANCES)('with %s', (_allowance, extra) => {
      const report = check({ [path]: content, 'baseline.json': JSON.stringify({ version: 1, entries: [{ file: path, count: 99 }] }), ...others }, extra(path));

      expect(errors(report).map((entry) => entry.split(' ')[0])).toContain(rule);
    });
  });

  it('exits 1 and names the part, the theme and the issue route', () => {
    const manifestPath = project({ 'src/a.css': '.a { gap: 6px; }' }, ALLOWANCES[1][1]('src/a.css'));
    const result = cli('check', manifestPath);

    expect(result.status).toBe(1);
    expect(result.stdout).toContain('Use the GDS part or token the finding names.');
    expect(result.stdout).toContain('Set a brand choice in the theme');
    expect(result.stdout).toContain('Open a GDS issue (https://github.com/sovereignsquad/general-design-system/issues)');
  });
});

describe('manifest entries without effect', () => {
  const extra = {
    approvedExceptions: [{ surface: 'Map embed', scope: ['src/Map.tsx'] }],
    compliance: { strictMode: false, approvedTemporaryExceptions: ['MapPanel'], rawCssValues: { enabled: false, baseline: 'base.json' } },
  };

  it('are named one by one, with what to do, and change neither the schema result nor the exit code', () => {
    const manifestPath = project({ 'src/a.ts': 'export {};' }, extra);
    const report = runComplianceCheck({ manifestPath });

    expect(validateManifest(manifest(extra))).toEqual([]);
    expect(report.findings.map(({ rule, severity, file }) => [rule, severity, file])).toEqual([
      'approvedExceptions', 'compliance.approvedTemporaryExceptions', 'compliance.rawCssValues.baseline', 'compliance.rawCssValues.enabled', 'compliance.strictMode',
    ].map((field) => ['exception-without-effect', 'warn', field]));
    expect(report.findings[0].message).toBe('"Map embed" (src/Map.tsx) no longer allows a violation. Fix what this check reports, then remove the entry.');
    expect(cli('check', manifestPath).status).toBe(0);
    expect(createExceptionLifecycleReport(report.manifest).totalExceptions).toBe(5);
  });

  it('leave nothing to say about empty lists', () => {
    expect(check({ 'src/a.ts': 'export {};' }, { approvedExceptions: [], compliance: { approvedTemporaryExceptions: [], strictMode: true, rawCssValues: { enabled: true } } }).findings).toEqual([]);
  });

  it('are served by the deprecated commands without allowing anything', () => {
    const manifestPath = project({ 'src/a.css': '.a { gap: 6px; }' }, extra);

    expect(() => updateCssBaseline()).toThrow('nothing to update');
    for (const command of ['exceptions', 'expire-check', 'update-baseline']) {
      const result = cli(command, manifestPath);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(`gds-compliance ${command} is deprecated and will be removed in 10.0.0.`);
    }
    expect(cli('exceptions', manifestPath).stdout).toContain('- approvedExceptions: Map embed');
  });
});

describe('ignore paths and tests', () => {
  const RAW = "import { GdsBox } from '@sovereignsquad/gds/client'; export const A = () => <GdsBox w={220} />;";
  const ignore = (pattern, extra = {}) => ({ compliance: { ignorePaths: [pattern], ...extra } });

  it.each([
    ['the whole application', { 'src/A.tsx': RAW }, '**'],
    ['a rendered component nothing imports', { 'src/A.tsx': RAW }, 'src/A.tsx'],
    ['an imported file', { 'src/main.ts': "import './vendor/b';", 'src/vendor/b.js': "element.style.width = '213px';" }, 'src/vendor/**'],
    ['an aliased import', { 'src/main.ts': "import '~/vendor/b';", 'src/vendor/b.js': "element.style.width = '213px';" }, 'src/vendor/**'],
    ['an imported stylesheet', { 'src/main.ts': "import './vendor/b.css';", 'src/vendor/b.css': '.b { gap: 6px; }' }, 'src/vendor/**'],
    ['a stylesheet another stylesheet imports', { 'src/a.css': '@import "./b.css";', 'src/b.css': '.b { gap: 6px; }' }, 'src/b.css'],
    ['a served stylesheet', { 'public/b.css': '.b { gap: 6px; }' }, 'public/**'],
    ['a hand-written page', { 'public/b.html': '<p style="color: #123456">x</p>' }, 'public/**'],
  ])('still check %s and say so', (_label, files, pattern) => {
    const manifestPath = project(files, ignore(pattern));
    const report = runComplianceCheck({ manifestPath });

    expect(errors(report)).not.toEqual([]);
    expect(report.notices).toEqual([expect.objectContaining({ rule: 'ignore-path-not-applied', field: 'compliance.ignorePaths', path: pattern })]);
    expect(formatReport(report)).toContain('checked anyway');
  });

  it('still check a protected surface', () => {
    const report = check({ 'src/kit/b.js': "element.style.width = '213px';" }, ignore('src/kit/**', { protectedSurfacePaths: ['src/kit'] }));
    expect(errors(report)).toEqual(['strict.raw-value src/kit/b.js:1']);
  });

  it.each([
    ['a vendored script nothing loads', { 'tools/vendor/b.js': "element.style.width = '213px';" }, 'tools/vendor/**'],
    ['build output', { 'web/out/index.html': '<script src="/assets/index-Ab12Cd34.js"></script><style>.a{gap:6px}</style>' }, 'web/out/**'],
  ])('leave out %s', (_label, files, pattern) => {
    const report = check(files, ignore(pattern));

    expect(report.findings).toEqual([]);
    expect(report.notices).toEqual([]);
  });

  it('leave out what a build writes to a git-ignored path, and check the same file once it is committed', () => {
    const manifestPath = project({
      '.gitignore': 'public/gds-tokens.css\n',
      'public/a.html': '<html><link rel="stylesheet" href="/gds-tokens.css"></html>',
      'public/gds-tokens.css': ':root { --gds-space-md: 16px; }',
    });
    const git = (...args) => spawnSync('git', args, { cwd: dirname(manifestPath) });
    git('init', '-q');
    expect(errors(runComplianceCheck({ manifestPath }))).toEqual([]);

    git('add', '-f', 'public/gds-tokens.css');
    expect(errors(runComplianceCheck({ manifestPath }))).toEqual(['strict.raw-css-value public/gds-tokens.css:1']);
  });

  it('leave out a test, but not application code named or placed like one', () => {
    const test = `import { it } from 'vitest';\n${RAW}\nit('renders', () => {});`;

    expect(errors(check({ 'src/A.test.tsx': test }))).toEqual([]);
    expect(errors(check({ 'src/A.test.tsx': RAW }))).toHaveLength(1);
    expect(errors(check({ 'app/tests/page.tsx': RAW }))).toHaveLength(1);
    expect(errors(check({ 'src/main.ts': "import './A.test';", 'src/A.test.tsx': test }))).toHaveLength(1);
  });

  it('check an application file that a build directory or theme directory holds', () => {
    expect(errors(check({ 'src/main.ts': "import '../dist/a';", 'dist/a.js': "element.style.width = '213px';" }))).toEqual(['strict.raw-value dist/a.js:1']);
    expect(errors(check({ 'src/theme/a.css': '.a { gap: 6px; }', 'docs/a.css': '.a { gap: 6px; }' }))).toHaveLength(2);
  });
});

describe('correct code passes', () => {
  it.each([
    ['tokens in a stylesheet', 'src/a.css', '.a { gap: var(--gds-space-md); border: var(--gds-stroke-width) solid var(--gds-border); width: 100%; }'],
    ['runtime geometry', 'src/A.tsx', 'export const A = ({ x, percent }) => <div style={{ transform: `translateX(${x}px)`, width: `${percent}%` }} />;'],
    ['GDS parts and tokens', 'src/A.tsx', `import { Button, GdsIcons, Stack } ${GDS}; export const A = () => <Stack gap="md"><Button size="sm" leftSection={<GdsIcons.Add size="var(--gds-icon-size-sm)" />}>Add</Button></Stack>;`],
    ['the documented length of a drawn part', 'src/A.tsx', `import { GdsGeneratedAvatar } ${GDS}; export const A = () => <GdsGeneratedAvatar name="A" size={56} />;`],
    ['a brand set through the theme API', 'src/theme.ts', `import { createPublicBrandTheme } ${GDS}; const ink = '#123456'; export const theme = createPublicBrandTheme({ overrides: { colors: { brand: [ink] }, radius: { md: '13px' } } });`],
    ['Mantine types and hooks', 'src/a.ts', "import type { MantineTheme } from '@mantine/core'; import { useDisclosure } from '@mantine/hooks'; export const useA = () => useDisclosure();"],
    ['user content', 'src/a.ts', "export const posts = [{ title: '12px is small', tag: '#fade', colour: '#123456', html: 'use !important' }];"],
    ['SVG path data', 'src/A.tsx', 'export const A = () => <svg viewBox="0 0 24 24"><path d="M12 4 L20px 6" fill="currentColor" /></svg>;'],
    ['SVG artwork', 'src/a.ts', "export const logo = '<svg xmlns=\"http://www.w3.org/2000/svg\"><path fill=\"#123456\" d=\"M0 0\"/></svg>';"],
    ['a sample shown as text', 'src/A.tsx', "const sample = '<p style=\"color: #123456\">x</p>'; export const A = () => <pre>{sample}</pre>;"],
    ['a server module named after sign-in', 'src/server/recovery.ts', "// Links a google account\nexport function startSocialLogin(name) { if (name !== 'google') throw new Error('Access denied'); return { redirect: `/start?with=${name}` }; }"],
    ['component code quoted in a documentation page', 'src/Guide.tsx', "import { DocsCodeBlock } from '@sovereignsquad/gds/client';\nconst sample = `export function ProtectedRoute({ children }) { const { user } = useAccount(); return user ? <button>Go</button> : <p>Access denied</p>; }`;\nexport const Guide = () => <DocsCodeBlock code={sample} />;"],
    ['upload, chart and card code quoted in a documentation page', 'src/Guide.tsx', "import { DocsCodeBlock } from '@sovereignsquad/gds/client';\nconst sample = `export function UploadBox() { return <input type=\"file\" />; } export function SalesChart() { return <canvas />; }`;\nexport const Guide = () => <DocsCodeBlock code={sample} />;"],
    ['a rejected script address in server code', 'src/server/address.ts', "const REFUSED = ['javascript:alert(1)', 'data:text/plain,confirm(2)'];\nexport const isRefused = (address) => REFUSED.includes(address);"],
    ['a dialog call quoted in a documentation page', 'src/Guide.tsx', "import { DocsCodeBlock } from '@sovereignsquad/gds/client';\nconst sample = `<script>alert('ready')</script>`;\nexport const Guide = () => <DocsCodeBlock code={sample} />;"],
    ['attack strings in a test', 'src/address.test.ts', "import { expect, it } from 'vitest'; import { isRefused } from './server/address';\nit('refuses', () => { expect(isRefused('javascript:alert(1)')).toBe(true); expect(isRefused('<img src=x onerror=\"alert(1)\">')).toBe(false); });"],
    ['a comment', 'src/a.ts', "// style={{ color: '#123456' }}\nexport {};"],
  ])('%s', (_label, path, content) => {
    expect(check({ [path]: content }).findings).toEqual([]);
  });

  it('warns, and does not fail, when GDS has no part for a name', () => {
    const manifestPath = project({ 'src/A.tsx': "import { Spoiler } from '@mantine/core'; export const A = () => <Spoiler />;" });
    const [finding] = runComplianceCheck({ manifestPath }).findings;

    expect(finding).toMatchObject({ rule: 'strict.import.no-gds-part', severity: 'warn' });
    expect(finding.message).toContain('Open a GDS issue');
  });

  it('compares breakpoints with the ones GDS exports', () => {
    expect(BREAKPOINTS).toEqual(Object.values(gdsBreakpointByAlias).map((value) => Number.parseFloat(value)).filter(Boolean).sort((a, b) => a - b));
  });
});
