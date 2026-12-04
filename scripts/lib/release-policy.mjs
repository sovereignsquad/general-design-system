// The versioning and deprecation policy, and the readers that check the repository against it.
// verify:release-policy enforces it; generate-site-facts publishes it with the release history.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

export const RELEASE_POLICY = {
  // Majors from this one on must carry a migration section and respect the quarterly limit.
  enforcedFromMajor: 7,
  // A deprecated name stays exported through at least this many full majors after the one that deprecated it.
  minFullMajorsKept: 1,
  maxMajorsPerQuarter: 1,
  migrationHeading: '### Migration',
};

const parseVersion = (value) => {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(value);
  return match ? { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) } : null;
};

/** Every dated release heading in CHANGELOG.md, newest first, with the body under it. */
export function readReleases(changelog) {
  const lines = changelog.split('\n');
  const releases = [];
  let current = null;
  for (const line of lines) {
    const heading = /^## (\d+\.\d+\.\d+) - (\d{4}-\d{2}-\d{2})/.exec(line);
    if (heading) {
      current = { version: heading[1], date: heading[2], ...parseVersion(heading[1]), body: [] };
      releases.push(current);
    } else if (/^## /.test(line)) {
      current = null;
    } else if (current) {
      current.body.push(line);
    }
  }
  return releases.map((release) => ({ ...release, body: release.body.join('\n') }));
}

/** The x.0.0 releases, oldest first. */
export function readMajorReleases(changelog) {
  return readReleases(changelog)
    .filter((release) => release.minor === 0 && release.patch === 0)
    .map(({ version, major, date, body }) => ({ version, major, date, hasMigrationSection: body.split('\n').some((line) => line.trim() === RELEASE_POLICY.migrationHeading) }))
    .reverse();
}

const quarterOf = (date) => `${date.slice(0, 4)}-Q${Math.floor((Number(date.slice(5, 7)) - 1) / 3) + 1}`;

const SOURCE_EXTENSIONS = /\.(ts|tsx)$/;
const SKIPPED = /\.(test|spec|stories)\.(ts|tsx)$/;

function walk(dir) {
  const files = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) files.push(...walk(path));
    else if (SOURCE_EXTENSIONS.test(entry) && !SKIPPED.test(entry)) files.push(path);
  }
  return files;
}

// The name a JSDoc block documents: the identifier on the first code line after it.
function documentedName(lines, endIndex) {
  for (let index = endIndex + 1; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) continue;
    const match = /^(?:export\s+)?(?:declare\s+)?(?:const|let|function|type|interface|class)\s+([A-Za-z_$][\w$]*)/.exec(line)
      ?? /^(?:readonly\s+)?([A-Za-z_$][\w$]*)\??\s*:/.exec(line);
    return match ? match[1] : null;
  }
  return null;
}

// For a member, the interface or object type that declares it.
function enclosingType(lines, startIndex) {
  for (let index = startIndex - 1; index >= 0; index -= 1) {
    const line = lines[index];
    if (/^}/.test(line)) return null;
    const match = /^(?:export\s+)?(?:interface\s+([A-Za-z_$][\w$]*)|type\s+([A-Za-z_$][\w$]*)\s*=\s*\{)/.exec(line);
    if (match) return match[1] ?? match[2];
  }
  return null;
}

/** Every `@deprecated` JSDoc block under packages/<name>/src, with the versions it states. */
export function readDeprecations(root) {
  const packagesDir = join(root, 'packages');
  const deprecations = [];
  for (const packageName of readdirSync(packagesDir).sort()) {
    const srcDir = join(packagesDir, packageName, 'src');
    let files;
    try {
      files = walk(srcDir);
    } catch {
      continue;
    }
    for (const file of files.sort()) {
      const lines = readFileSync(file, 'utf8').split('\n');
      for (let start = 0; start < lines.length; start += 1) {
        if (!lines[start].includes('/**')) continue;
        let end = start;
        while (end < lines.length && !lines[end].includes('*/')) end += 1;
        const block = lines.slice(start, end + 1).join(' ').replace(/\s*\*\s*/g, ' ');
        if (!block.includes('@deprecated')) {
          start = end;
          continue;
        }
        const deprecatedIn = /Deprecated in (\d+\.\d+\.\d+)\./.exec(block)?.[1] ?? null;
        const removedIn = /Removed in (\d+\.\d+\.\d+)\./.exec(block)?.[1] ?? null;
        deprecations.push({
          package: `@sovereignsquad/${packageName}`,
          file: relative(root, file),
          line: start + 1,
          name: documentedName(lines, end),
          member: /^\s/.test(lines[start]) ? enclosingType(lines, start) : null,
          deprecatedIn,
          removedIn,
          notScheduled: /Not scheduled for removal\./.test(block),
        });
        start = end;
      }
    }
  }
  return deprecations;
}

/** Policy violations for the given release history, deprecations and current version. */
export function checkReleasePolicy({ releases, deprecations, currentVersion }) {
  const problems = [];
  const current = parseVersion(currentVersion);
  if (!current) problems.push(`Current version "${currentVersion}" is not x.y.z.`);

  for (const item of deprecations) {
    const where = `${item.file}:${item.line}${item.name ? ` (${item.name})` : ''}`;
    if (!item.name) problems.push(`${where}: no declaration follows the @deprecated note.`);
    if (!item.deprecatedIn) {
      problems.push(`${where}: the @deprecated note does not say "Deprecated in x.y.z."`);
      continue;
    }
    if (item.removedIn && item.notScheduled) {
      problems.push(`${where}: the note gives both a removal version and "Not scheduled for removal."`);
      continue;
    }
    if (!item.removedIn && !item.notScheduled) {
      problems.push(`${where}: the note says neither "Removed in x.0.0." nor "Not scheduled for removal."`);
      continue;
    }
    if (!item.removedIn) continue;
    const deprecated = parseVersion(item.deprecatedIn);
    const removed = parseVersion(item.removedIn);
    if (removed.minor !== 0 || removed.patch !== 0) problems.push(`${where}: removal ${item.removedIn} is not a major release.`);
    const earliest = deprecated.major + RELEASE_POLICY.minFullMajorsKept + 1;
    if (removed.major < earliest) problems.push(`${where}: deprecated in ${item.deprecatedIn}, so it is kept until at least ${earliest}.0.0, not removed in ${item.removedIn}.`);
    if (current && current.major >= removed.major) problems.push(`${where}: scheduled for removal in ${item.removedIn}, but the current version is ${currentVersion}.`);
    if (current && (deprecated.major > current.major || (deprecated.major === current.major && deprecated.minor > current.minor))) {
      problems.push(`${where}: deprecated in ${item.deprecatedIn}, later than the current version ${currentVersion}.`);
    }
  }

  const majors = releases.filter((release) => release.minor === 0 && release.patch === 0 && release.major >= RELEASE_POLICY.enforcedFromMajor);
  const perQuarter = new Map();
  for (const release of majors) {
    if (!release.body.split('\n').some((line) => line.trim() === RELEASE_POLICY.migrationHeading)) {
      problems.push(`CHANGELOG.md ${release.version}: a major release needs a "${RELEASE_POLICY.migrationHeading}" section.`);
    }
    const quarter = quarterOf(release.date);
    perQuarter.set(quarter, [...(perQuarter.get(quarter) ?? []), release.version]);
  }
  for (const [quarter, versions] of perQuarter) {
    if (versions.length > RELEASE_POLICY.maxMajorsPerQuarter) {
      problems.push(`CHANGELOG.md: ${versions.join(', ')} are ${versions.length} majors in ${quarter}; the limit is ${RELEASE_POLICY.maxMajorsPerQuarter}.`);
    }
  }
  return problems;
}
