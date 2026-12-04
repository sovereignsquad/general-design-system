import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkReleasePolicy, readDeprecations, readMajorReleases, readReleases } from './release-policy.mjs';

const changelog = (sections) => `# Changelog\n\n## Unreleased\n\n- work\n\n${sections.join('\n\n')}\n`;
const deprecation = (overrides = {}) => ({ file: 'packages/gds-core/src/A.ts', line: 1, name: 'oldName', deprecatedIn: '6.10.0', removedIn: '8.0.0', notScheduled: false, ...overrides });

describe('readReleases and readMajorReleases (#1049)', () => {
  it('reads dated headings, ignores Unreleased, and finds migration sections', () => {
    const text = changelog([
      '## 7.0.0 - 2027-01-10 — Breaking\n\n### Migration\n\n- rename',
      '## 6.13.0 - 2026-12-02 — Minor\n\n- change',
      '## 6.0.0 - 2026-08-09 — Breaking\n\n- no notes',
    ]);
    expect(readReleases(text).map((release) => release.version)).toEqual(['7.0.0', '6.13.0', '6.0.0']);
    expect(readMajorReleases(text)).toEqual([
      { version: '6.0.0', major: 6, date: '2026-08-09', hasMigrationSection: false },
      { version: '7.0.0', major: 7, date: '2027-01-10', hasMigrationSection: true },
    ]);
  });
});

describe('checkReleasePolicy (#1049)', () => {
  const releases = readReleases(changelog(['## 6.13.0 - 2026-12-02 — Minor\n\n- change']));

  it('passes a deprecation kept through one full major', () => {
    expect(checkReleasePolicy({ releases, deprecations: [deprecation()], currentVersion: '6.13.0' })).toEqual([]);
  });

  it('accepts a deprecation that is not scheduled for removal', () => {
    expect(checkReleasePolicy({ releases, deprecations: [deprecation({ removedIn: null, notScheduled: true })], currentVersion: '6.13.0' })).toEqual([]);
  });

  it('rejects a removal in the next major', () => {
    expect(checkReleasePolicy({ releases, deprecations: [deprecation({ removedIn: '7.0.0' })], currentVersion: '6.13.0' })).toEqual([
      'packages/gds-core/src/A.ts:1 (oldName): deprecated in 6.10.0, so it is kept until at least 8.0.0, not removed in 7.0.0.',
    ]);
  });

  it('rejects notes without versions, removals that are not majors, and removals already due', () => {
    expect(checkReleasePolicy({ releases, deprecations: [deprecation({ deprecatedIn: null })], currentVersion: '6.13.0' })[0]).toContain('does not say "Deprecated in x.y.z."');
    expect(checkReleasePolicy({ releases, deprecations: [deprecation({ removedIn: null })], currentVersion: '6.13.0' })[0]).toContain('neither "Removed in x.0.0." nor');
    expect(checkReleasePolicy({ releases, deprecations: [deprecation({ removedIn: '8.1.0' })], currentVersion: '6.13.0' })[0]).toContain('is not a major release');
    expect(checkReleasePolicy({ releases, deprecations: [deprecation()], currentVersion: '8.0.0' })).toContain(
      'packages/gds-core/src/A.ts:1 (oldName): scheduled for removal in 8.0.0, but the current version is 8.0.0.',
    );
  });

  it('requires a migration section and one major per quarter from the enforced major on', () => {
    const history = readReleases(changelog([
      '## 8.0.0 - 2027-02-20 — Breaking\n\n### Migration\n\n- step',
      '## 7.0.0 - 2027-01-10 — Breaking\n\n- no notes',
      '## 6.0.0 - 2026-08-09 — Breaking\n\n- exempt',
      '## 5.0.0 - 2026-08-09 — Breaking\n\n- exempt',
    ]));
    expect(checkReleasePolicy({ releases: history, deprecations: [], currentVersion: '8.0.0' })).toEqual([
      'CHANGELOG.md 7.0.0: a major release needs a "### Migration" section.',
      'CHANGELOG.md: 8.0.0, 7.0.0 are 2 majors in 2027-Q1; the limit is 1.',
    ]);
  });
});

describe('readDeprecations (#1049)', () => {
  let root;
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('reads the versions, the declared name and the owning type of each note', () => {
    root = mkdtempSync(join(tmpdir(), 'gds-release-policy-'));
    mkdirSync(join(root, 'packages/gds-core/src'), { recursive: true });
    writeFileSync(join(root, 'packages/gds-core/src/A.tsx'), [
      '/** @deprecated Use `next`. Deprecated in 6.10.0. Removed in 8.0.0. */',
      'export const old = 1;',
      'export interface Props {',
      '  /**',
      '   * @deprecated Use `tip`. Deprecated in 6.1.0.',
      '   * Not scheduled for removal.',
      '   */',
      '  parentTip?: string;',
      '}',
    ].join('\n'));
    writeFileSync(join(root, 'packages/gds-core/src/A.test.tsx'), '/** @deprecated ignored */\nexport const x = 1;\n');
    expect(readDeprecations(root)).toEqual([
      { package: '@sovereignsquad/gds-core', file: 'packages/gds-core/src/A.tsx', line: 1, name: 'old', member: null, deprecatedIn: '6.10.0', removedIn: '8.0.0', notScheduled: false },
      { package: '@sovereignsquad/gds-core', file: 'packages/gds-core/src/A.tsx', line: 4, name: 'parentTip', member: 'Props', deprecatedIn: '6.1.0', removedIn: null, notScheduled: true },
    ]);
  });
});
