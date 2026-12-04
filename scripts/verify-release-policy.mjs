// Checks the repository against the versioning and deprecation policy (scripts/lib/release-policy.mjs):
// every @deprecated note in packages/*/src states when it was deprecated and when it is removed, the
// removal leaves at least one full major in between and has not already passed, and every major from
// RELEASE_POLICY.enforcedFromMajor on has a migration section and respects the quarterly limit.
//
// Run: node scripts/verify-release-policy.mjs

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { checkReleasePolicy, readDeprecations, readReleases } from './lib/release-policy.mjs';

const root = process.cwd();
const currentVersion = readFileSync(resolve(root, 'VERSION'), 'utf8').trim();
const releases = readReleases(readFileSync(resolve(root, 'CHANGELOG.md'), 'utf8'));
const deprecations = readDeprecations(root);
const problems = checkReleasePolicy({ releases, deprecations, currentVersion });

if (problems.length) {
  console.error(`Release policy: ${problems.length} problem(s):\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`Release policy: ${deprecations.length} deprecation notes and ${releases.length} releases checked.`);
