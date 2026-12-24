// The stylesheets of an umbrella-only install (#758).
//
// Packs gds-theme, gds-core, gds-admin and the umbrella as `npm publish` would, installs the
// umbrella with React into a temporary consumer, and fails when:
//
// - an umbrella stylesheet is anything but one import of its gds-theme counterpart;
// - with pnpm (isolated linker, hoist=false) or npm, @sovereignsquad/gds/styles.css or
//   /dates.css does not resolve from the consumer;
// - a Vite production build (pnpm and npm) or a Next.js App Router production build (pnpm) drops
//   the stylesheet rules;
// - an install or build prints a warning.
//
// Needs the packages built first (npm run build) and network access to the npm registry.

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { UMBRELLA_CONSUMER } from './lib/tested-versions.mjs';
import {
  STYLESHEETS,
  checkBuiltCss,
  checkCommandOutput,
  checkUmbrellaStylesheet,
  consumerManifest,
  pnpmWorkspaceYaml,
  readCss,
  writeNextApp,
  writeResolveProbe,
  writeViteApp,
} from './lib/umbrella-consumer.mjs';

const root = resolve(import.meta.dirname, '..');
const PACKAGES = ['gds-theme', 'gds-core', 'gds-admin', 'gds'];
const { pnpm, vite, next, react } = UMBRELLA_CONSUMER;

const failures = STYLESHEETS.flatMap((name) => checkUmbrellaStylesheet(name, readFileSync(join(root, 'packages/gds', name), 'utf8')));
const work = mkdtempSync(join(tmpdir(), 'gds-umbrella-css-'));

/** Returns stdout and stderr together: npm, Vite and Next write warnings to either. */
function run(command, args, cwd, label) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }, maxBuffer: 64 * 1024 * 1024 });
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  if (result.error || result.status !== 0) {
    throw new Error(`${label} failed:\n${result.error?.message ?? output.trim().split('\n').slice(-40).join('\n')}`);
  }
  return output;
}

/** A class selector of the installed Mantine dates stylesheet, which dates.css has to carry. */
function datesExpectation(app) {
  const file = readdirSync(app, { recursive: true }).map(String).find((entry) => /@mantine[/\\]dates[/\\]styles\.css$/.test(entry));
  if (!file) throw new Error('@mantine/dates was not installed in the consumer.');
  const selector = /\.m_[0-9a-z]+/.exec(readFileSync(join(app, file), 'utf8'))[0];
  return [new RegExp(`\\${selector}\\b`), `the Mantine dates selector ${selector}`];
}

try {
  if (failures.length) throw new Error('Install and build checks skipped until the umbrella stylesheets are fixed.');
  const tarballDir = join(work, 'tarballs');
  mkdirSync(tarballDir);
  run('npm', ['pack', ...PACKAGES.map((name) => `--workspace=@sovereignsquad/${name}`), `--pack-destination=${tarballDir}`], root, 'npm pack');
  const tarballs = Object.fromEntries(readdirSync(tarballDir).map((file) => {
    const name = PACKAGES.find((p) => new RegExp(`^sovereignsquad-${p}-\\d`).test(file));
    return [`@sovereignsquad/${name}`, `file:${join(tarballDir, file)}`];
  }));
  const umbrella = tarballs['@sovereignsquad/gds'];
  const base = { '@sovereignsquad/gds': umbrella, react, 'react-dom': UMBRELLA_CONSUMER['react-dom'] };

  for (const manager of ['pnpm', 'npm']) {
    const app = join(work, manager);
    mkdirSync(app);
    const dependencies = { ...base, vite, ...(manager === 'pnpm' ? { next } : {}) };
    writeFileSync(join(app, 'package.json'), `${JSON.stringify(consumerManifest(dependencies, manager === 'npm' ? tarballs : {}), null, 2)}\n`);
    writeResolveProbe(app);
    writeViteApp(app);

    const pnpmExec = (args, label) => run('npx', ['--yes', `pnpm@${pnpm}`, ...args], app, label);
    let installed;
    if (manager === 'pnpm') {
      writeFileSync(join(app, 'pnpm-workspace.yaml'), pnpmWorkspaceYaml(tarballs));
      installed = pnpmExec(['install', '--reporter=append-only'], 'pnpm install');
    } else {
      installed = run('npm', ['install', '--no-audit', '--no-fund', '--loglevel=warn'], app, 'npm install');
    }
    failures.push(...checkCommandOutput(installed, `${manager} install`));

    run('node', ['resolve.mjs'], app, `${manager}: resolving the umbrella stylesheets`);
    const exec = manager === 'pnpm'
      ? (args, label) => pnpmExec(['exec', ...args], label)
      : (args, label) => run('npx', args, app, label);
    const dates = datesExpectation(join(app, 'node_modules'));
    failures.push(...checkCommandOutput(exec(['vite', 'build'], `${manager}: vite build`), `${manager}: vite build`));
    failures.push(...checkBuiltCss(readCss(join(app, 'dist')), `${manager} + Vite`, [dates]));

    if (manager === 'pnpm') {
      writeNextApp(app);
      // Under CI, Next warns when this directory is missing; the consumer is always a cold build.
      mkdirSync(join(app, '.next', 'cache'), { recursive: true });
      const built = exec(['next', 'build'], 'pnpm: next build');
      failures.push(...checkCommandOutput(built, 'pnpm: next build'));
      failures.push(...checkBuiltCss(readCss(join(app, '.next/static')), 'pnpm + Next.js'));
    }
  }
} catch (error) {
  failures.push(error.message);
} finally {
  rmSync(work, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error(`Umbrella stylesheet verification failed (${failures.length}):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`Umbrella stylesheet verification passed: styles.css and dates.css resolve from an umbrella-only consumer with pnpm ${pnpm} (isolated, hoist=false) and npm, and survive Vite ${vite} and Next.js ${next} production builds.`);
