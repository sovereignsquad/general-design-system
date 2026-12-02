import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { readPublicExportSurface } from './lib/public-export-surface.mjs';

const root = process.cwd();
const registryPath = resolve(root, 'apps/playground/src/pattern-registry.ts');
const coveragePath = resolve(root, 'apps/playground/src/pattern-export-coverage.ts');

const registrySource = readFileSync(registryPath, 'utf8');
const coverageSource = readFileSync(coveragePath, 'utf8');

const registryIds = new Set([...registrySource.matchAll(/id:\s*'([^']+)'/g)].map((match) => match[1]));
const registryStatus = new Map();
const registrySourceComponents = new Map();

// Status is derived from the generated proven-pattern list, not read as a registry field.
const provenSource = readFileSync(resolve(root, 'apps/playground/src/generated-pattern-coverage.ts'), 'utf8');
const provenIds = new Set([...provenSource.matchAll(/"([^"]+)"/g)].map((match) => match[1]));
if (provenIds.size === 0) {
  throw new Error('Parsed 0 proven pattern ids — refusing to evaluate coverage against an empty set.');
}

for (const block of registrySource.matchAll(/\{\s*id:\s*'([^']+)'[\s\S]*?\n\s*\},/g)) {
  const id = block[1];
  const body = block[0];
  const status = provenIds.has(id) ? 'live-proof' : 'static-reference';
  const sourceComponent = /sourceComponent:\s*'([^']+)'/.exec(body)?.[1];

  if (status) {
    registryStatus.set(id, status);
  }
  if (sourceComponent) {
    registrySourceComponents.set(id, sourceComponent);
  }
}

const coverageEntries = [
  ...coverageSource.matchAll(
    /\{\s*packageName:\s*'([^']+)'[\s\S]*?exportName:\s*'([^']+)'[\s\S]*?status:\s*'([^']+)'[\s\S]*?registryId:\s*'([^']+)'/g,
  ),
].map((match) => ({
  packageName: match[1],
  exportName: match[2],
  status: match[3],
  registryId: match[4],
}));

const packageNames = new Set(['@sovereignsquad/gds-theme', '@sovereignsquad/gds-core', '@sovereignsquad/gds-admin']);
const { runtime: publicRuntime } = readPublicExportSurface(root);



const coveredByPackage = new Map();
for (const entry of coverageEntries) {
  const key = `${entry.packageName}:${entry.exportName}`;
  if (coveredByPackage.has(key)) {
    throw new Error(`Duplicate export coverage entry: ${key}`);
  }
  coveredByPackage.set(key, entry);
}

const failures = [];

for (const entry of coverageEntries) {
  if (!packageNames.has(entry.packageName)) {
    failures.push(`Unknown package in export coverage: ${entry.packageName}`);
    continue;
  }

  if (!registryIds.has(entry.registryId)) {
    failures.push(`${entry.packageName} ${entry.exportName} points to missing registry id: ${entry.registryId}`);
    continue;
  }

  if (entry.status === 'live-proof') {
    const status = registryStatus.get(entry.registryId);
    if (status !== 'live-proof') {
      failures.push(`${entry.packageName} ${entry.exportName} requires live-proof coverage, but ${entry.registryId} is ${status ?? 'unknown'}.`);
    }

    const sourceComponent = registrySourceComponents.get(entry.registryId);
    if (!sourceComponent || !sourceComponent.includes(entry.exportName)) {
      failures.push(`${entry.packageName} ${entry.exportName} requires sourceComponent evidence on ${entry.registryId}.`);
    }
  }
}

for (const [packageName, names] of publicRuntime) {
  for (const exportName of names) {
    const key = `${packageName}:${exportName}`;
    if (!coveredByPackage.has(key)) {
      failures.push(`Missing export coverage entry for ${key}`);
    }
  }
}

if (failures.length) {
  console.error('Pattern export coverage verification failed:');
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log('Pattern export coverage verification passed.');
