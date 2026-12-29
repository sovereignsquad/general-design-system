import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runComplianceCheck } from './index.js';

const RAW = "document.body.style.color = '#abcdef';\n";
const tempDirs = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function manifest({ compliance, ...rest } = {}) {
  return JSON.stringify({
    schemaVersion: 1,
    gdsVersion: '7.14.0',
    productArchetype: 'public',
    requiredContracts: ['PageHeader'],
    localAdapters: [],
    migrationStatus: 'partial',
    owner: 'platform-ui',
    lastReviewedAt: '2026-10-01',
    ...rest,
    ...(compliance ? { compliance } : {}),
  });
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
const flagged = (report, rule = 'strict.raw-color') => report.findings
  .filter((finding) => finding.rule === rule)
  .map((finding) => finding.file.replace(/:\d+$/, ''))
  .sort();

describe('structural skips', () => {
  it('skips nested repositories, virtualenvs and Python package directories', () => {
    const dir = fixture({
      '.claude/worktrees/w1/.git': 'gitdir: /elsewhere\n',
      '.claude/worktrees/w1/src/a.ts': RAW,
      'vendor/sub/.git/HEAD': 'ref\n',
      'vendor/sub/a.ts': RAW,
      '.venv/pyvenv.cfg': '',
      '.venv/x.js': "alert('x');\n",
      '.venv311/pyvenv.cfg': '',
      '.venv311/x.js': RAW,
      'env/pyvenv.cfg': '',
      'env/x.js': RAW,
      'lib/site-packages/x.js': RAW,
      '__pycache__/x.js': RAW,
      'venv/keep.js': RAW,
      'src/a.ts': RAW,
    });
    const report = check(dir);

    expect(flagged(report)).toEqual(['src/a.ts', 'venv/keep.js']);
    expect(flagged(report, 'strict.browser-dialog')).toEqual([]);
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
      scannedStylesheetCount: 0,
      scannedPageCount: 0,
      testFileCount: 0,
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
    expect(flagged(report)).toEqual(['out/keep.js', 'src/a.ts', 'src/tracked/local.js']);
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
    expect(flagged(report)).toEqual(['src/a.ts']);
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
    expect(flagged(report)).toEqual(['src/a.ts']);
  });
});

describe('compliance.ignorePaths', () => {
  it('removes matching files and reports the patterns', () => {
    const dir = fixture(
      { 'web/static/gds/assets/vendor.js': RAW, 'src/a.ts': RAW },
      { compliance: { ignorePaths: ['web/static/gds/**'] } },
    );
    const report = check(dir);

    expect(flagged(report)).toEqual(['src/a.ts']);
    expect(report.scanScope.ignorePaths).toEqual(['web/static/gds/**']);
    expect(report.scanScope.scannedFileCount).toBe(1);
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

describe('protected surface names', () => {
  it.each(['coverage', 'dist', '__pycache__'])('does not take an extensionless file named %s for a directory', (name) => {
    const dir = fixture({ [`tools/${name}`]: '' }, { compliance: { protectedSurfacePaths: [`tools/${name}`] } });

    expect(check(dir).notices).toEqual([expect.not.objectContaining({ reason: expect.anything() })]);
  });
});
