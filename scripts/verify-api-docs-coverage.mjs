// Every runtime name a public entry of gds-theme, gds-core or gds-admin exports has an entry in
// pattern-export-coverage.ts, and every entry names something a public entry exports, at
// runtime or as a type.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { readPublicExportSurface } from './lib/public-export-surface.mjs';

const root = process.cwd();
const apiRegistrySource = readFileSync(resolve(root, 'apps/playground/src/api-reference-registry.ts'), 'utf8');
const patternCoverageSource = readFileSync(resolve(root, 'apps/playground/src/pattern-export-coverage.ts'), 'utf8');
const { runtime: publicRuntime, types: publicTypes } = readPublicExportSurface(root);

const coverageEntries = [
  ...patternCoverageSource.matchAll(
    /\{\s*packageName:\s*'([^']+)'[\s\S]*?exportName:\s*'([^']+)'[\s\S]*?status:\s*'([^']+)'[\s\S]*?registryId:\s*'([^']+)'/g,
  ),
].map((match) => ({
  packageName: match[1],
  exportName: match[2],
  status: match[3],
  registryId: match[4],
}));

const failures = [];
const seenCoverage = new Set();

for (const entry of coverageEntries) {
  const key = `${entry.packageName}:${entry.exportName}`;
  if (seenCoverage.has(key)) {
    failures.push(`Duplicate pattern export coverage entry: ${key}`);
  }
  seenCoverage.add(key);
}

for (const [packageName, names] of publicRuntime) {
  for (const exportName of names) {
    const key = `${packageName}:${exportName}`;
    if (!seenCoverage.has(key)) {
      failures.push(`Missing API documentation registry source coverage for ${key}`);
    }
  }
}

for (const entry of coverageEntries) {
  if (!publicRuntime.get(entry.packageName)?.has(entry.exportName) && !publicTypes.get(entry.packageName)?.has(entry.exportName)) {
    failures.push(`${entry.packageName}:${entry.exportName} has a coverage entry but no public entry of the package exports it. Export it deliberately or remove the entry.`);
  }
}

for (const snippet of [
  'export interface ApiReferenceEntry',
  'export const apiReferenceEntries',
  'runtimeLane',
  'accessibility',
  'testing',
  'stability',
  'dependencyBoundary',
  'getApiReferenceSummary',
]) {
  if (!apiRegistrySource.includes(snippet)) {
    failures.push(`api-reference-registry.ts must include ${snippet}.`);
  }
}

for (const entry of coverageEntries) {
  for (const field of [entry.packageName, entry.exportName, entry.registryId]) {
    if (!apiRegistrySource.includes(field) && !patternCoverageSource.includes(field)) {
      failures.push(`API registry cannot resolve ${field} for ${entry.packageName}:${entry.exportName}.`);
    }
  }
}

if (failures.length) {
  console.error('API docs coverage verification failed:');
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log(`API docs coverage verification passed for ${coverageEntries.length} documented exports.`);
