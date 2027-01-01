import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '..');
const version = readFileSync(join(root, 'VERSION'), 'utf8').trim();
const folders = [];

function check({ listed = version, missingFile = '' } = {}) {
  const bin = mkdtempSync(join(tmpdir(), 'gds-registry-'));
  folders.push(bin);
  writeFileSync(
    join(bin, 'npm'),
    `#!/bin/sh\nif [ "$1" = view ]; then echo "${listed}"; exit 0; fi\n[ "$2" = "${missingFile}@${version}" ] && { echo E404 >&2; exit 1; }\nexit 0\n`,
    { mode: 0o755 },
  );
  return spawnSync(process.execPath, ['scripts/check-registry-publication.mjs'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}`, GDS_REGISTRY_RETRIES: '2', GDS_REGISTRY_DELAY_MS: '1' },
  });
}

afterEach(() => folders.splice(0).forEach((folder) => rmSync(folder, { recursive: true, force: true })));

describe.skipIf(process.platform === 'win32')('check-registry-publication', () => {
  it('passes once every version is listed and downloads', () => {
    expect(check().status).toBe(0);
  });

  it('fails when a listed version has no file yet', () => {
    const { status, stderr } = check({ missingFile: '@sovereignsquad/gds-core' });
    expect(status).toBe(1);
    expect(stderr).toContain(`@sovereignsquad/gds-core@${version} is listed, but its file could not be downloaded after 2 attempt(s)`);
  });

  it('fails when the registry still lists another version', () => {
    const { status, stderr } = check({ listed: '0.0.1' });
    expect(status).toBe(1);
    expect(stderr).toContain('last seen value: 0.0.1');
  });
});
