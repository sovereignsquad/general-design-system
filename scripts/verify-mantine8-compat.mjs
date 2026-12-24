import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { MANTINE_CONSUMER_MATRICES } from './lib/tested-versions.mjs';

const root = process.cwd();
const version = execFileSync('cat', ['VERSION'], { cwd: root, encoding: 'utf8' }).trim();
const workspaceRoot = mkdtempSync(join(tmpdir(), 'gds-m8-'));
const packsDir = join(workspaceRoot, 'packs');
const appDir = join(workspaceRoot, 'app');

mkdirSync(packsDir, { recursive: true });
mkdirSync(appDir, { recursive: true });

const workspaces = ['@sovereignsquad/gds-theme', '@sovereignsquad/gds-core', '@sovereignsquad/gds-admin', '@sovereignsquad/gds'];
const matrices = MANTINE_CONSUMER_MATRICES;

for (const workspace of workspaces) {
  execFileSync('npm', ['pack', '--pack-destination', packsDir, '--workspace', workspace], {
    cwd: root,
    stdio: 'ignore',
  });
}

writeFileSync(
  join(appDir, 'tsconfig.json'),
  JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2022',
        module: 'ESNext',
        jsx: 'react-jsx',
        moduleResolution: 'Bundler',
        strict: true,
        skipLibCheck: true,
        noEmit: true,
        types: ['node'],
      },
      include: ['index.tsx'],
    },
    null,
    2,
  ),
);

writeFileSync(
  join(appDir, 'index.tsx'),
  `import React from 'react';
import { AppShell, BrowseSurface, EditorialHero, GdsProvider, MediaField, PageHeader, ResponsiveDataView } from '@sovereignsquad/gds/client';
import type { ActionBarAction } from '@sovereignsquad/gds-core';
import { MediaPreviewCard } from '@sovereignsquad/gds-core';
import type { AdminResourceAction } from '@sovereignsquad/gds-admin';

const save: ActionBarAction = { action: 'save', label: 'Save setup', id: 'save' };
const archive: AdminResourceAction<{ id: string; title: string }> = { id: 'archive', label: 'Archive', semanticAction: 'records:archive' };

const demo = (
  <GdsProvider>
    <AppShell primaryNavigation={<a href="/">Home</a>}>
      <PageHeader title="Records" description="Shared admin contract" />
      <BrowseSurface title="Browse" content={<div>Results</div>} />
      <EditorialHero title="Hero" />
      <MediaPreviewCard title="Setup" alt="Setup" status={archive.label} statusTone="success" actions={{ primary: save }} />
      <MediaField label="Media" uploadControl={<button type="button">Upload</button>} />
      <ResponsiveDataView columns={[{ key: 'name', label: 'Name' }]} data={[]} renderCard={() => <div />} />
    </AppShell>
  </GdsProvider>
);

console.log(Boolean(demo));
`,
);

try {
  for (const matrix of matrices) {
    if (existsSync(join(appDir, 'node_modules'))) {
      rmSync(join(appDir, 'node_modules'), { recursive: true, force: true });
    }
    if (existsSync(join(appDir, 'package-lock.json'))) {
      rmSync(join(appDir, 'package-lock.json'), { force: true });
    }

    writeFileSync(
      join(appDir, 'package.json'),
      JSON.stringify(
        {
          name: 'gds-mantine-compat-smoke',
          private: true,
          type: 'module',
          scripts: {
            build: 'tsc --noEmit',
          },
          dependencies: {
            '@sovereignsquad/gds': `file:../packs/sovereignsquad-gds-${version}.tgz`,
            '@sovereignsquad/gds-theme': `file:../packs/sovereignsquad-gds-theme-${version}.tgz`,
            '@sovereignsquad/gds-core': `file:../packs/sovereignsquad-gds-core-${version}.tgz`,
            '@sovereignsquad/gds-admin': `file:../packs/sovereignsquad-gds-admin-${version}.tgz`,
            '@mantine/core': matrix.mantineVersion,
            '@mantine/hooks': matrix.mantineVersion,
            '@mantine/modals': matrix.mantineVersion,
            '@mantine/notifications': matrix.mantineVersion,
            '@mantine/dates': matrix.mantineVersion,
            dayjs: '1.11.21',
            '@tabler/icons-react': '3.35.0',
            react: matrix.reactVersion,
            'react-dom': matrix.reactVersion,
          },
          devDependencies: {
            '@types/node': '24.10.1',
            '@types/react': matrix.reactTypesVersion,
            '@types/react-dom': matrix.reactDomTypesVersion,
            typescript: '6.0.2',
          },
        },
        null,
        2,
      ),
    );

    // Install and compat check are different failure classes. This install re-resolves the
    // full tree from the registry, so it can fail on registry state alone; retried with
    // backoff, and a failure that survives is reported as an install failure, not a Mantine
    // incompatibility.
    let installed = false;
    for (let attempt = 1; attempt <= 3 && !installed; attempt += 1) {
      try {
        execFileSync('npm', ['install', '--no-audit', '--no-fund'], { cwd: appDir, stdio: 'inherit' });
        installed = true;
      } catch (error) {
        if (attempt === 3) {
          console.error(
            `${matrix.label}: DEPENDENCY INSTALL FAILED after ${attempt} attempts. This is a registry/`
            + 'network resolution failure, NOT a Mantine compatibility result — the compatibility '
            + 'check never ran. Retry the job before investigating this repository.',
          );
          throw error;
        }
        console.warn(`${matrix.label}: install attempt ${attempt} failed; retrying in ${attempt * 15}s.`);
        execFileSync('sleep', [String(attempt * 15)]);
      }
    }
    execFileSync('npm', ['run', 'build'], { cwd: appDir, stdio: 'inherit' });
    console.log(`${matrix.label} compatibility smoke passed.`);
  }
} finally {
  rmSync(workspaceRoot, { recursive: true, force: true });
}
