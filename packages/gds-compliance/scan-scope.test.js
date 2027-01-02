import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runComplianceCheck } from './index.js';

const RAW = "export const c = '#abcdef';\n";
const tempDirs = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function manifest({ compliance, ...rest } = {}) {
  return JSON.stringify({
    schemaVersion: 1,
    gdsVersion: '7.23.0',
    productArchetype: 'public',
    requiredContracts: ['PageHeader'],
    localAdapters: [],
    approvedExceptions: [],
    migrationStatus: 'partial',
    owner: 'platform-ui',
    lastReviewedAt: '2026-10-01',
    ...rest,
    ...(compliance ? { compliance } : {}),
  });
}

function exception(scope, extra = {}) {
  return {
    surface: 'Legacy',
    category: 'migration-bridge',
    scope,
    reason: 'r',
    allowedImplementation: ['a'],
    mustStillUse: ['b'],
    mustNotDo: ['c'],
    exitCondition: 'd',
    owner: 'o',
    reviewDate: '2027-01-01',
    status: 'approved',
    ...extra,
  };
}

function write(dir, files) {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
}

function fixture(files, options) {
  const dir = mkdtempSync(join(tmpdir(), 'gds-scope-'));
  tempDirs.push(dir);
  write(dir, { 'gds-adoption.json': manifest(options), ...files });
  return dir;
}

function git(dir, ...args) {
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: dir, stdio: 'ignore' });
}

const check = (dir) => runComplianceCheck({ manifestPath: join(dir, 'gds-adoption.json') });
const flagged = (report, dir, rule = 'forbidden-color') => report.findings
  .filter((finding) => finding.rule === rule)
  .map((finding) => finding.file.replace(`${dir}/`, ''))
  .sort();

describe('structural skips', () => {
  it('skips nested repositories, virtualenvs and Python package directories', () => {
    const dir = fixture({
      '.claude/worktrees/w1/.git': 'gitdir: /elsewhere\n',
      '.claude/worktrees/w1/src/a.ts': RAW,
      'vendor/sub/.git/HEAD': 'ref\n',
      'vendor/sub/a.ts': RAW,
      '.venv/pyvenv.cfg': '',
      '.venv/x.js': "alert('x'); export const c = '#abcdef';\n",
      '.venv311/pyvenv.cfg': '',
      '.venv311/x.js': RAW,
      'env/pyvenv.cfg': '',
      'env/x.js': RAW,
      'lib/site-packages/x.js': RAW,
      '__pycache__/x.js': RAW,
      'venv/keep.js': RAW,
      'src/a.ts': RAW,
    }, { compliance: { strictMode: true } });
    const report = check(dir);

    expect(flagged(report, dir)).toEqual(['src/a.ts', 'venv/keep.js']);
    expect(flagged(report, dir, 'strict.browser-dialog')).toEqual([]);
    expect(report.scanScope.structuralSkips).toEqual(expect.arrayContaining([
      { path: '.claude/worktrees/w1', reason: 'nested-repository' },
      { path: 'vendor/sub', reason: 'nested-repository' },
      { path: '.venv', reason: 'python-virtualenv' },
      { path: 'lib/site-packages', reason: 'python-packages' },
      { path: '__pycache__', reason: 'python-cache' },
    ]));
    expect(report.scanScope.structuralSkips).toHaveLength(7);
  });

  it('never skips the manifest root and reports the whole scope on a passing run', () => {
    const dir = fixture({ '.git': 'gitdir: /nowhere\n', 'pyvenv.cfg': '', 'src/a.ts': 'export {};\n' });
    const report = check(dir);

    expect(report.findings).toEqual([]);
    expect(report.scanScope).toEqual({
      defaultIgnoredDirectories: ['node_modules', '.git', '.next', 'dist', 'coverage'],
      structuralSkips: [],
      gitIgnoreApplied: false,
      ignorePaths: [],
      scannedFileCount: 1,
    });
  });
});

describe('git ignore rules', () => {
  it('skips ignored files, keeps tracked and negated ones', () => {
    const dir = fixture({
      '.gitignore': 'static/gds/\nout/*\n!out/keep.js\nlocal.js\n',
      'static/gds/assets/vendor.js': RAW,
      'out/drop.js': RAW,
      'out/keep.js': RAW,
      'local.js': RAW,
      'src/tracked/local.js': RAW,
      'excluded/a.js': RAW,
      'global-only/a.js': RAW,
      'src/a.ts': RAW,
    });
    git(dir, 'init', '-q');
    git(dir, 'add', '-f', 'src/tracked/local.js');
    writeFileSync(join(dir, '.git/info/exclude'), 'excluded/\n');
    writeFileSync(join(dir, '.git/global-excludes'), 'global-only/\n');
    git(dir, 'config', 'core.excludesFile', join(dir, '.git/global-excludes'));
    const report = check(dir);

    expect(report.scanScope.gitIgnoreApplied).toBe(true);
    expect(flagged(report, dir)).toEqual(['out/keep.js', 'src/a.ts', 'src/tracked/local.js']);
  });

  it('applies the repository rules to a manifest in a subdirectory', () => {
    const dir = fixture({
      '.gitignore': 'generated/\n',
      'apps/web/generated/a.js': RAW,
      'apps/web/src/a.ts': RAW,
      'apps/web/gds-adoption.json': manifest(),
    });
    git(dir, 'init', '-q');
    const report = runComplianceCheck({ manifestPath: join(dir, 'apps/web/gds-adoption.json') });

    expect(report.scanScope.gitIgnoreApplied).toBe(true);
    expect(flagged(report, dir)).toEqual(['apps/web/src/a.ts']);
  });

  it('does not let an ignored manifest directory empty the scan', () => {
    const dir = fixture({
      '.gitignore': '*\n',
      'app/src/a.ts': RAW,
      'app/gds-adoption.json': manifest(),
    });
    git(dir, 'init', '-q');
    const report = runComplianceCheck({ manifestPath: join(dir, 'app/gds-adoption.json') });

    expect(report.scanScope.gitIgnoreApplied).toBe(false);
    expect(flagged(report, dir)).toEqual(['app/src/a.ts']);
  });
});

describe('compliance.ignorePaths', () => {
  it('removes matching files and reports the patterns', () => {
    const dir = fixture(
      { 'web/static/gds/assets/vendor.js': RAW, 'src/a.ts': RAW },
      { compliance: { ignorePaths: ['web/static/gds/**'] } },
    );
    const report = check(dir);

    expect(flagged(report, dir)).toEqual(['src/a.ts']);
    expect(report.scanScope.ignorePaths).toEqual(['web/static/gds/**']);
    expect(report.scanScope.scannedFileCount).toBe(1);
  });

  it.each([
    ['**', ['frontend/src']],
    ['frontend/**', ['frontend/src']],
    ['frontend/src', ['./frontend/src/']],
    ['frontend/src/vendor/**', ['frontend/src']],
  ])('rejects %s over protected surface %j', (pattern, protectedSurfacePaths) => {
    const dir = fixture(
      { 'frontend/src/a.ts': '', 'frontend/src/vendor/v.js': '' },
      { compliance: { ignorePaths: [pattern], protectedSurfacePaths } },
    );

    expect(check(dir).findings).toEqual(expect.arrayContaining([
      expect.objectContaining({ rule: 'ignore-path-hides-governed-surface', severity: 'error' }),
    ]));
  });

  it('rejects a pattern that hides every file of an exception scope, and allows a partial one', () => {
    const files = { 'legacy/a.js': '', 'legacy/b.js': '' };
    const hidden = check(fixture(files, {
      approvedExceptions: [exception(['legacy/*.js'])],
      compliance: { ignorePaths: ['legacy/**'] },
    }));
    const partial = check(fixture(files, {
      approvedExceptions: [exception(['legacy/*.js'])],
      compliance: { ignorePaths: ['legacy/a.js'] },
    }));

    expect(hidden.findings.map((finding) => finding.rule)).toEqual(['ignore-path-hides-governed-surface']);
    expect(partial.findings).toEqual([]);
  });

  it.each([
    ['not an array', 'web/**'],
    ['an empty string', ['']],
    ['duplicates', ['a/**', 'a/**']],
    ['a non-string', [1]],
  ])('rejects %s', (_label, ignorePaths) => {
    const report = check(fixture({ 'src/a.ts': '' }, { compliance: { ignorePaths } }));

    expect(report.findings.map((finding) => finding.rule).filter((rule) => !rule.startsWith('manifest.schema.'))).toEqual(['manifest.invalidComplianceConfig']);
  });

  it('is declared in the schema', () => {
    const schema = JSON.parse(readFileSync(resolve(__dirname, '../../schemas/gds-adoption.schema.json'), 'utf8'));
    const property = schema.properties.compliance.properties.ignorePaths;

    expect(property).toMatchObject({ type: 'array', uniqueItems: true, items: { type: 'string', minLength: 1 } });
    expect(property.description).toBeTruthy();
  });
});

describe('exception scopes that only match skipped files', () => {
  it.each([
    ['node_modules/pkg/a.js', 'the default ignored directory'],
    ['env/a.js', 'a Python virtualenv'],
    ['ignored/a.js', 'git ignore rules'],
  ])('names why %s is not scanned', (path, cause) => {
    const dir = fixture(
      { [path]: '', 'env/pyvenv.cfg': '', '.gitignore': 'ignored/\n' },
      { approvedExceptions: [exception([path])] },
    );
    git(dir, 'init', '-q');
    const [finding] = check(dir).findings;

    expect(finding.rule).toBe('exception-scope-no-matches');
    expect(finding.message).toContain(cause);
  });
});

describe('explaining an unmatched exception scope', () => {
  const unmatched = (scope, files) => {
    const dir = fixture(files, { approvedExceptions: [exception([scope])] });
    git(dir, 'init', '-q');
    return check(dir).findings.find((finding) => finding.rule === 'exception-scope-no-matches').message;
  };

  it('does not search skipped trees for a scope that does not point into one', () => {
    const message = unmatched('**/Missing.tsx', {
      'node_modules/pkg/Missing.tsx': '',
      'env/pyvenv.cfg': '',
      'env/Missing.tsx': '',
      'wt/.git': 'gitdir: /elsewhere\n',
      'wt/Missing.tsx': '',
    });

    expect(message).toContain('does not match any files');
  });

  it.each([
    ['node_modules/pkg/*.js', {}, 'the default ignored directory'],
    ['env/**', { 'env/pyvenv.cfg': '' }, 'a Python virtualenv'],
    ['src/*.gen.js', { '.gitignore': '*.gen.js\n', 'src/a.gen.js': '' }, 'git ignore rules'],
  ])('names why %s is not scanned', (scope, files, cause) => {
    expect(unmatched(scope, { 'node_modules/pkg/a.js': '', 'env/a.js': '', ...files })).toContain(cause);
  });

  it('calls a missing file in a skipped directory unmatched', () => {
    expect(unmatched('env/gone.js', { 'env/pyvenv.cfg': '' })).toContain('does not match any files');
  });

  it.each(['packages/*/dist/i.js', 'packages/*/dist/**'])('names a skipped directory after a wildcard in %s', (scope) => {
    expect(unmatched(scope, { 'packages/a/dist/i.js': '' })).toContain('the default ignored directory');
  });

  it.each([{}, { 'src/sub/keep.ts': '' }])('does not take an ignored directory for a file `src/*` matches, beside %j', (files) => {
    expect(unmatched('src/*', { '.gitignore': 'gen/\n', 'src/gen/a.js': '', ...files })).toContain('does not match any files');
  });

  it('gives no reason for a scope that leaves the manifest directory', () => {
    const dir = fixture({
      'app/gds-adoption.json': manifest({ approvedExceptions: [exception(['../nothing/**'])] }),
    });
    git(dir, 'init', '-q');
    const report = runComplianceCheck({ manifestPath: join(dir, 'app/gds-adoption.json') });

    expect(report.findings.find((finding) => finding.rule === 'exception-scope-no-matches').message)
      .toContain('does not match any files');
  });

  it.each(['coverage', 'dist', '__pycache__'])('does not take an extensionless file named %s for a directory', (name) => {
    const dir = fixture({ [`tools/${name}`]: '' }, { compliance: { protectedSurfacePaths: [`tools/${name}`] } });

    expect(check(dir).notices).toEqual([expect.not.objectContaining({ reason: expect.anything() })]);
  });
});
