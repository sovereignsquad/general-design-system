import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { hasUseClientDirective } from './lib/use-client-directive.mjs';

const root = process.cwd();

const packages = [
  'packages/gds-theme',
  'packages/gds-core',
  'packages/gds-admin',
  'packages/gds',
];

const mismatches = [];

function walk(dir, found = []) {
  for (const entry of readdirSync(dir)) {
    const entryPath = join(dir, entry);
    const stats = statSync(entryPath);
    if (stats.isDirectory()) {
      walk(entryPath, found);
    } else {
      found.push(entryPath);
    }
  }

  return found;
}

for (const packageDir of packages) {
  const packageRoot = resolve(root, packageDir);
  const pkg = JSON.parse(readFileSync(resolve(packageRoot, 'package.json'), 'utf8'));

  for (const exportConfig of Object.values(pkg.exports)) {
    const exportTargets =
      typeof exportConfig === 'string' ? [exportConfig] : Object.values(exportConfig);

    for (const exportTarget of exportTargets) {
      const resolvedTarget = resolve(packageRoot, exportTarget.replace(/\*$/, ''));
      if (!existsSync(resolvedTarget) || (exportTarget.endsWith('*') && walk(resolvedTarget).length === 0)) {
        mismatches.push(`${pkg.name} is missing published export target ${exportTarget}`);
      }
    }
  }

  // What a server entry may reach is checked by verify-server-entry-boundaries.mjs. Here: the
  // build keeps each module's 'use client' directive, and the public barrels carry none (a
  // directive there would turn every export into a client reference, and Next.js rejects
  // `export *` in a client module).
  const sourceRoot = resolve(packageRoot, 'src');
  for (const sourcePath of walk(sourceRoot)) {
    const relativePath = sourcePath.slice(sourceRoot.length + 1);
    if (!/\.tsx?$/.test(relativePath) || /\.(test|test-fixture|d)\.tsx?$/.test(relativePath)) continue;
    if (!hasUseClientDirective(readFileSync(sourcePath, 'utf8'))) continue;
    for (const extension of ['.mjs', '.js']) {
      const output = `dist/${relativePath.replace(/\.tsx?$/, extension)}`;
      const outputPath = resolve(packageRoot, output);
      if (!existsSync(outputPath) || !hasUseClientDirective(readFileSync(outputPath, 'utf8'))) {
        mismatches.push(`${pkg.name} ${output} lost the 'use client' directive of src/${relativePath}`);
      }
    }
  }

  const distRoot = resolve(packageRoot, 'dist');
  for (const filePath of walk(distRoot)) {
    const relativePath = filePath.slice(distRoot.length + 1);
    if (!/^((index|client|server)|(.*\/)?chunk-[^/]+)\.m?js$/.test(relativePath)) continue;
    if (hasUseClientDirective(readFileSync(filePath, 'utf8'))) {
      mismatches.push(`${pkg.name} dist/${relativePath} carries a 'use client' directive; entry barrels and shared chunks must not`);
    }
  }
}

if (mismatches.length) {
  console.error('Export contract verification failed:');
  for (const mismatch of mismatches) {
    console.error(`- ${mismatch}`);
  }
  process.exit(1);
}

console.log('Export contract verification passed.');
