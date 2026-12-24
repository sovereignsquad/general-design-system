// Reference-site source names no GDS release other than the current one. A release number in
// page copy goes stale on the next release; copy reads the version from site-copy.ts
// (targetGdsVersion / stableGdsVersion), which the release process bumps. The release notes
// page and generated files are exempt, as are tests. "up to <last release without the umbrella
// stylesheets>" is a fixed historical cutoff and is allowed.
//
// GDS release numbers are the CHANGELOG's version headings, so third-party versions (React,
// Mantine, Next.js) in the same files are not mistaken for GDS releases.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { LAST_RELEASE_WITHOUT_UMBRELLA_SHEETS } from './lib/stylesheet-imports.mjs';

const root = process.cwd();
const current = readFileSync(resolve(root, 'VERSION'), 'utf8').trim();
const releases = new Set(
  [...readFileSync(resolve(root, 'CHANGELOG.md'), 'utf8').matchAll(/^## (\d+\.\d+\.\d+)\b/gm)].map((m) => m[1]),
);
if (releases.size < 2) {
  console.error('Site version mentions: fewer than two releases parsed from CHANGELOG.md — refusing to pass vacuously.');
  process.exit(1);
}

const siteDir = resolve(root, 'apps/playground/src');
const exempt = (file) => /(^|\/)generated-|\.test\.|release-notes/.test(file);
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(ts|tsx)$/.test(name) && !exempt(relative(siteDir, path))) files.push(path);
  }
})(siteDir);

const problems = [];
for (const file of files) {
  readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
    // Comments are not copy; WCAG success criteria (criterion: '1.3.1') are not versions.
    if (/^\s*(\/\/|\*|\/\*)/.test(line) || /criterion:\s*'/.test(line)) return;
    const copy = line.replaceAll(`up to ${LAST_RELEASE_WITHOUT_UMBRELLA_SHEETS}`, 'up to');
    for (const match of copy.matchAll(/(?<![\w.^~>=<-])(\d+\.\d+\.\d+)(?![\w.])/g)) {
      const version = match[1];
      if (version !== current && releases.has(version)) {
        problems.push(`${relative(root, file)}:${index + 1} names GDS ${version}; read the version from site-copy.ts instead.`);
      }
    }
  });
}

if (problems.length) {
  console.error(`Site version mentions failed (${problems.length}):\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`Site version mentions passed: ${files.length} site source files name no GDS release other than ${current} (${releases.size} releases known).`);
