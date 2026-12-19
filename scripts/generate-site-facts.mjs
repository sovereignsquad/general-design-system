// Facts the reference site states about the published packages, read from the sources that
// define them: VERSION and its CHANGELOG.md release date, the umbrella package manifest (licence, homepage, bugs, repository,
// peer ranges), the consumer gates' tested versions (scripts/lib/tested-versions.mjs), the
// reference apps' manifests, the CI workflow's Node version and Mantine matrix, the browsers and
// browser-driven gates, the release policy, the major releases in CHANGELOG.md and
// the @deprecated notes in packages/*/src.
//
// Output: apps/playground/src/generated-site-facts.ts (committed; --check fails on drift).
// Run: node scripts/generate-site-facts.mjs [--check]   (wired into artifacts:refresh)

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MANTINE_CONSUMER_MATRICES, NEXT_RSC_CONSUMER } from './lib/tested-versions.mjs';
import { RUNTIME_GATE_BROWSERS } from './lib/browser-runtime.mjs';
import { RELEASE_POLICY, readDeprecations, readMajorReleases } from './lib/release-policy.mjs';

const root = process.cwd();
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const json = (path) => JSON.parse(read(path));
const outPath = resolve(root, 'apps/playground/src/generated-site-facts.ts');
const check = process.argv.includes('--check');

const problems = [];
const umbrella = json('packages/gds/package.json');
const version = read('VERSION').trim();
if (umbrella.version !== version) problems.push(`packages/gds/package.json version ${umbrella.version} differs from VERSION ${version}.`);
for (const field of ['license', 'homepage']) if (!umbrella[field]) problems.push(`packages/gds/package.json has no "${field}".`);
if (!umbrella.bugs?.url || !umbrella.bugs?.email) problems.push('packages/gds/package.json "bugs" needs a url and an email.');
const repositoryUrl = String(umbrella.repository?.url ?? '').replace(/^git\+/, '').replace(/\.git$/, '');
if (!/^https:\/\/github\.com\//.test(repositoryUrl)) problems.push(`packages/gds/package.json repository.url is not a GitHub URL: ${umbrella.repository?.url}`);

const releaseHeading = read('CHANGELOG.md').match(new RegExp(`^## ${version.replace(/\./g, '\\.')} - (\\d{4}-\\d{2}-\\d{2})`, 'm'));
if (!releaseHeading) problems.push(`CHANGELOG.md has no dated "## ${version} - YYYY-MM-DD" heading.`);

const workflow = read('.github/workflows/quality.yml');
const nodeVersions = [...new Set([...workflow.matchAll(/node-version:\s*['"]?(\d+)/g)].map((m) => m[1]))];
if (nodeVersions.length !== 1) problems.push(`quality.yml should use one Node version; found ${JSON.stringify(nodeVersions)}.`);
const ciMantine = workflow.match(/mantine-version:\s*\[([^\]]+)\]/)?.[1].split(',').map((v) => v.trim()) ?? [];
if (ciMantine.length === 0) problems.push('quality.yml has no mantine-version matrix.');

const referenceNextManifest = json('apps/reference-next/package.json');
const referenceNext = referenceNextManifest.dependencies?.next ?? referenceNextManifest.devDependencies?.next;
if (!referenceNext) problems.push('apps/reference-next/package.json has no next dependency.');

const peerOrder = ['react', 'react-dom', '@mantine/core', '@mantine/hooks', '@mantine/dates', '@mantine/modals', '@mantine/notifications', '@tabler/icons-react', 'dayjs'];
const peers = Object.entries(umbrella.peerDependencies ?? {})
  .sort(([a], [b]) => (peerOrder.indexOf(a) + 1 || 99) - (peerOrder.indexOf(b) + 1 || 99) || a.localeCompare(b))
  .map(([name, range]) => ({ name, range, optional: Boolean(umbrella.peerDependenciesMeta?.[name]?.optional) }));
if (peers.length === 0) problems.push('packages/gds/package.json declares no peerDependencies.');

const majorReleases = readMajorReleases(read('CHANGELOG.md'));
const deprecations = readDeprecations(root).map((item) => ({
  name: item.member ? `${item.member}.${item.name}` : item.name,
  package: item.package,
  deprecatedIn: item.deprecatedIn,
  removedIn: item.removedIn,
}));

if (problems.length) {
  console.error(`Site facts: ${problems.length} problem(s):\n- ${problems.join('\n- ')}`);
  process.exit(1);
}

const facts = {
  version,
  releaseDate: releaseHeading?.[1],
  license: umbrella.license,
  homepage: umbrella.homepage,
  repositoryUrl,
  issuesUrl: umbrella.bugs.url,
  supportEmail: umbrella.bugs.email,
  npmUrl: `https://www.npmjs.com/package/${umbrella.name}`,
  releasesUrl: `${repositoryUrl}/releases`,
  peers,
  testedConsumers: [
    ...MANTINE_CONSUMER_MATRICES.map((m) => ({
      gate: 'verify:mantine',
      label: m.label,
      react: m.reactVersion,
      mantine: m.mantineVersion,
      next: null,
    })),
    {
      gate: 'verify:next-server-components',
      label: `Next.js ${NEXT_RSC_CONSUMER.next.split('.')[0]} App Router, Server Components`,
      react: NEXT_RSC_CONSUMER.react,
      mantine: NEXT_RSC_CONSUMER['@mantine/core'],
      next: NEXT_RSC_CONSUMER.next,
    },
  ],
  referenceNextRange: referenceNext,
  ciNode: nodeVersions[0],
  ciMantineMajors: ciMantine,
  // The Next.js app verify:next-server-components builds on every release, and its config.
  nextFixtureUrl: `${repositoryUrl}/tree/main/scripts/fixtures/next-rsc-consumer`,
  nextFixtureConfig: readFileSync(resolve(root, 'scripts/fixtures/next-rsc-consumer/next.config.mjs'), 'utf8').trim(),
  discussionsUrl: `${repositoryUrl}/discussions`,
  // The browsers the browser-driven gates launch (scripts/lib/browser-runtime.mjs).
  testedBrowsers: RUNTIME_GATE_BROWSERS.map(({ name, engine, gates }) => ({ name, engine, gates })),
  releasePolicy: RELEASE_POLICY,
  majorReleases: majorReleases.map(({ version, date, hasMigrationSection }) => ({ version, date, hasMigrationSection })),
  deprecations,
};

const output = `// Generated by scripts/generate-site-facts.mjs from VERSION, CHANGELOG.md, packages/gds/package.json, the\n`
  + `// consumer gates' tested versions, the Next.js gate fixture, .github/workflows/quality.yml, the browser-driven gates,\n`
  + `// the release policy and the @deprecated notes in packages/*/src. Do not edit; regenerate via artifacts:refresh.\n\n`
  + `export const siteFacts = ${JSON.stringify(facts, null, 2)} as const;\n`;

if (check) {
  const current = existsSync(outPath) ? readFileSync(outPath, 'utf8') : '';
  if (current !== output) {
    console.error('generated-site-facts.ts has drifted. Run `node scripts/generate-site-facts.mjs` and commit.');
    process.exit(1);
  }
  console.log(`Site facts are current (${version}, ${facts.license}, ${peers.length} peers, ${facts.testedConsumers.length} tested consumer lines).`);
} else {
  writeFileSync(outPath, output);
  console.log(`Site facts written: ${version}, ${facts.license}, ${peers.length} peers, ${facts.testedConsumers.length} tested consumer lines.`);
}
