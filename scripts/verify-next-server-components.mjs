// The published packages work in a Next.js App Router consumer's Server Components (#1002).
//
// Packs gds-theme, gds-core, gds-admin and the umbrella exactly as `npm publish` would, installs
// the tarballs into the fixture app in scripts/fixtures/next-rsc-consumer (a Next 16 App Router
// app set up as INSTALLATION_GUIDE.md describes, with optimizePackageImports on), and fails when:
//
// - `next build`, with webpack or with Turbopack, fails or prints a warning, which is what happens when a /server entry evaluates client-only code
//   in a Server Component, or passes a function across the client boundary;
// - a server-rendered page lacks the GDS output it renders: the icon and shell on `/` and the
//   table rows on `/table`, from @sovereignsquad/gds-core/server in Server Components;
// - `/client-entries`, a Server Component that imports from every package's `/client` and
//   `/server` entry with serializable props only, lacks any of that output.
//
// Needs the packages built first (npm run build) and network access to the npm registry for the
// fixture's third-party dependencies.

import { spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { NEXT_RSC_CONSUMER } from './lib/tested-versions.mjs';
import { checkCommandOutput } from './lib/umbrella-consumer.mjs';

const root = resolve(import.meta.dirname, '..');
const fixture = resolve(root, 'scripts/fixtures/next-rsc-consumer');
const PACKAGES = ['gds-theme', 'gds-core', 'gds-admin', 'gds'];
// Exact versions, so a run is reproducible; Next 16 is the line consumers reported.
const THIRD_PARTY = NEXT_RSC_CONSUMER;
const PORT = Number(process.env.GDS_NEXT_RSC_PORT ?? 3197);

const work = mkdtempSync(join(tmpdir(), 'gds-next-rsc-'));
const app = join(work, 'app');
const failures = [];
let server;

/** Returns stdout and stderr together: npm, Vite and Next write warnings to either. */
function run(cmd, args, cwd, label) {
  const result = spawnSync(cmd, args, { cwd, encoding: 'utf8', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }, maxBuffer: 64 * 1024 * 1024 });
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  if (result.error || result.status !== 0) {
    throw new Error(`${label} failed:\n${result.error?.message ?? output.trim().split('\n').slice(-40).join('\n')}`);
  }
  return output;
}

async function fetchPage(path) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}${path}`);
      if (response.ok) return await response.text();
    } catch { /* server still starting */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`GET ${path} never answered on port ${PORT}.`);
}

try {
  const tarballs = join(work, 'tarballs');
  mkdirSync(tarballs);
  run('npm', ['pack', ...PACKAGES.map((p) => `--workspace=@sovereignsquad/${p}`), `--pack-destination=${tarballs}`], root, 'npm pack');
  const packed = Object.fromEntries(readdirSync(tarballs).map((file) => {
    const name = PACKAGES.find((p) => file.startsWith(`sovereignsquad-${p}-`) && /^\d/.test(file.slice(`sovereignsquad-${p}-`.length)));
    return [`@sovereignsquad/${name}`, `file:${join(tarballs, file)}`];
  }));

  cpSync(fixture, app, { recursive: true });
  writeFileSync(join(app, 'package.json'), `${JSON.stringify({
    name: 'gds-next-rsc-consumer',
    private: true,
    dependencies: { ...THIRD_PARTY, ...packed },
    overrides: Object.fromEntries(Object.entries(packed)),
  }, null, 2)}\n`);
  const installed = run('npm', ['install', '--no-audit', '--no-fund', '--loglevel=warn'], app, 'npm install');
  failures.push(...checkCommandOutput(installed, 'npm install'));
  // Under CI, Next warns when this directory is missing; the fixture is always a cold build.
  mkdirSync(join(app, '.next', 'cache'), { recursive: true });
  const webpack = run('npx', ['next', 'build', '--webpack'], app, 'next build --webpack');
  failures.push(...checkCommandOutput(webpack, 'next build --webpack'));
  rmSync(join(app, '.next'), { recursive: true, force: true });
  mkdirSync(join(app, '.next', 'cache'), { recursive: true });
  const build = run('npx', ['next', 'build'], app, 'next build');
  failures.push(...checkCommandOutput(build, 'next build'));
  const routes = build.split('\n').filter((line) => /^[├└┌]/.test(line.trim())).map((l) => l.trim());

  server = spawn('npx', ['next', 'start', '-p', String(PORT)], { cwd: app, stdio: 'ignore', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }, detached: true });
  const home = await fetchPage('/');
  if (!home.includes('data-gds-icon="Search"')) failures.push('/ does not contain the server-rendered GdsIcon (data-gds-icon="Search").');
  if (!/<header[\s>]/.test(home)) failures.push('/ does not contain the PublicShell header.');
  const table = await fetchPage('/table');
  const rows = (table.match(/<tr[\s>]/g) ?? []).length;
  if (rows < 3) failures.push(`/table has ${rows} table row(s); expected a header row and two body rows from SimpleDataTable.`);
  const map = await fetchPage('/map');
  if (!map.includes('data-probe="map-box"')) failures.push('/map does not render its page.');
  const entries = await fetchPage('/client-entries');
  for (const [marker, origin] of [
    ['Server entries', 'PageHeader from @sovereignsquad/gds/server'],
    ['Umbrella client entry', 'AdminPageHeader from @sovereignsquad/gds/client'],
    ['Ada Lovelace', 'GdsGeneratedAvatar from @sovereignsquad/gds/client'],
    ['Generated mark', 'GdsGeneratedMark from @sovereignsquad/gds/client'],
    ['data-probe="contrast-target">AA<', 'GDS_DEFAULT_DESIGN_RULE_PROFILE from @sovereignsquad/gds/server'],
    ['data-probe="core-client"', 'SemanticButton from @sovereignsquad/gds-core/client'],
    ['>harbor<', 'getGdsThemePresets from @sovereignsquad/gds-theme/server'],
    ['admin-client-row', 'DataTable from @sovereignsquad/gds-admin/client'],
    ['admin-table-row', 'AdminDataTable from @sovereignsquad/gds-admin/client'],
    ['admin-sorted-row', 'AdminDataTable with a sortable column from @sovereignsquad/gds-admin/client'],
    ['aria-label="Sort by Sortable name"', 'the sort control of AdminDataTable'],
    ['Text field', 'AdminTextInput'],
    ['Textarea field', 'AdminTextarea'],
    ['Checkbox field', 'AdminCheckbox'],
    ['Select field', 'AdminSelect'],
    ['File field', 'AdminFileUpload'],
    ['Period field', 'PeriodSelector from @sovereignsquad/gds-core/client'],
    ['Nav button', 'PublicNav from @sovereignsquad/gds-core/client'],
    ['admin-server-stat', 'StatsStrip from @sovereignsquad/gds-admin/server'],
    ['core-server-row', 'SimpleDataTable from @sovereignsquad/gds-core/server'],
  ]) {
    if (!entries.includes(marker)) failures.push(`/client-entries lacks the output of ${origin}.`);
  }
  if (!/<button[^>]*data-probe="core-client"/.test(entries)) failures.push('/client-entries does not render SemanticButton as a button.');
  if (failures.length === 0) console.log(`Next.js server components verification passed: ${routes.length} routes built with Next ${THIRD_PARTY.next}, webpack and Turbopack, from the packed packages; /, /table and /client-entries render GDS output from the /server and /client entries in Server Components.`);
} catch (error) {
  failures.push(error.message);
} finally {
  if (server?.pid) { try { process.kill(-server.pid, 'SIGTERM'); } catch { /* already stopped */ } }
  rmSync(work, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error(`Next.js server components verification failed (${failures.length}):`);
  for (const f of failures) console.error(`- ${f}`);
  process.exit(1);
}
process.exit(0);
