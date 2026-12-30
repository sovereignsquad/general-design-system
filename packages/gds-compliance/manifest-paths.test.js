import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createAdoptionReport, formatReport, runComplianceCheck, scannedExtensions } from './index.js';

const tempDirs = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const FILES = {
  'templates/review.html': '<div class="bg-red-500 rounded-lg"></div>\n',
  'static/review.css': '.a { color: red; }\n',
  'app/styles/theme.css': ':root {}\n',
  'src/A.tsx': 'export const A = () => <div className="bg-red-500 px-2" />;\n',
};

function fixture({ scope, protectedSurfacePaths, files = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'gds-paths-'));
  tempDirs.push(dir);
  const manifest = {
    schemaVersion: 1,
    gdsVersion: '7.15.0',
    productArchetype: 'public',
    requiredContracts: ['PageHeader'],
    localAdapters: [],
    approvedExceptions: scope ? [{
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
    }] : [],
    migrationStatus: 'partial',
    owner: 'platform-ui',
    lastReviewedAt: '2026-10-01',
    ...(protectedSurfacePaths ? { compliance: { protectedSurfacePaths } } : {}),
  };
  for (const [path, content] of Object.entries({ 'gds-adoption.json': JSON.stringify(manifest), ...FILES, ...files })) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  return dir;
}

const check = (dir) => runComplianceCheck({ manifestPath: join(dir, 'gds-adoption.json') });
const rules = (report) => report.findings.map((finding) => finding.rule);
const noticed = (report) => report.notices.map((notice) => notice.path).sort();

describe('exception scopes', () => {
  it('accepts a scope over files no rule reads and lists them as not scanned', () => {
    const report = check(fixture({ scope: ['templates/review.html', 'static/review.css'] }));

    expect(rules(report)).toEqual([]);
    expect(noticed(report)).toEqual(['static/review.css', 'templates/review.html']);
    expect(report.notices).toContainEqual({
      rule: 'path-not-scanned', field: 'approvedExceptions[].scope', surface: 'Legacy', path: 'static/review.css', extension: '.css',
    });
  });

  it('fails a scope that matches no repository file and names it', () => {
    const report = check(fixture({ scope: ['static/missing.css'] }));

    expect(rules(report)).toEqual(['exception-scope-no-matches']);
    expect(report.findings[0].message).toContain('static/missing.css');
    expect(report.notices).toEqual([]);
  });

  it('adds nothing for a scanned file, and one notice for the other half of a mixed scope', () => {
    expect(check(fixture({ scope: ['src/A.tsx'] })).notices).toEqual([]);
    expect(noticed(check(fixture({ scope: ['src/A.tsx', 'static/*.css'] })))).toEqual(['static/review.css']);
  });

  it('compares extensions case-insensitively', () => {
    const report = check(fixture({
      scope: ['src/B.TSX', 'THEME.CSS'],
      files: { 'src/B.TSX': "export const c = '#abcdef';\n", 'THEME.CSS': '' },
    }));

    expect(report.findings.map((finding) => finding.rule)).toContain('forbidden-color');
    expect(noticed(report)).toEqual(['THEME.CSS']);
  });

  it('accepts Windows separators', () => {
    const report = check(fixture({ scope: ['app\\styles\\theme.css'] }));

    expect(rules(report)).toEqual([]);
    expect(noticed(report)).toEqual(['app/styles/theme.css']);
  });
});

describe('protected surface paths', () => {
  it.each([
    ['app/styles/theme.css', '.css'],
    ['templates/review.html', '.html'],
    ['app/styles', null],
    ['./app/styles/', null],
    ['app\\styles\\theme.css', '.css'],
  ])('reports %s as not scanned', (entry, extension) => {
    const report = check(fixture({ protectedSurfacePaths: [entry] }));

    expect(rules(report)).toEqual([]);
    expect(report.notices).toEqual([expect.objectContaining({
      rule: 'path-not-scanned', field: 'compliance.protectedSurfacePaths', path: entry, extension,
    })]);
  });

  it('runs the drift rule on a directory with scanned files and adds no notice', () => {
    const report = check(fixture({ protectedSurfacePaths: ['src/'], files: { 'src/a.css': '' } }));

    expect(rules(report)).toEqual(['protected-surface-utility-drift']);
    expect(report.notices).toEqual([]);
  });

  it('fails a missing path without a notice', () => {
    const report = check(fixture({ protectedSurfacePaths: ['app/styles/missing.css'] }));

    expect(rules(report)).toEqual(['missing-protected-surface']);
    expect(report.notices).toEqual([]);
  });

  it('names why a skipped surface is not scanned', () => {
    const report = check(fixture({ protectedSurfacePaths: ['env'], files: { 'env/pyvenv.cfg': '', 'env/a.js': '' } }));

    expect(report.notices[0].reason).toBe('a Python virtualenv');
  });

  it('follows a symlinked file', () => {
    const dir = fixture({ protectedSurfacePaths: ['linked.css'] });
    symlinkSync(join(dir, 'static/review.css'), join(dir, 'linked.css'));

    expect(noticed(check(dir))).toEqual(['linked.css']);
  });
});

describe('notices', () => {
  it('leave findings, the score and the exit code alone, and print after the pass line', () => {
    const dir = fixture({ protectedSurfacePaths: ['app/styles/theme.css'] });
    const report = check(dir);
    const cli = execFileSync('node', [resolve(__dirname, 'bin/gds-compliance.js'), 'check', '--manifest', join(dir, 'gds-adoption.json')], { encoding: 'utf8' });

    expect(createAdoptionReport(report).score).toBe(createAdoptionReport({ ...report, notices: [] }).score);
    expect(cli).toContain('passed');
    expect(cli.indexOf('Not scanned:')).toBeGreaterThan(cli.indexOf('passed'));
    expect(cli).toContain('- compliance.protectedSurfacePaths: app/styles/theme.css (.css)');
    expect(JSON.parse(formatReport(report, 'json')).notices).toHaveLength(1);
  });
});

describe('documented read file types', () => {
  it('match the exported extension list', () => {
    const toolkit = readFileSync(resolve(__dirname, '../../COMPLIANCE_TOOLKIT.md'), 'utf8');
    const line = toolkit.split('\n').find((entry) => entry.startsWith('- **File types.**'));

    expect([...line.matchAll(/`(\.[a-z]+)`/g)].map((match) => match[1])).toEqual([...scannedExtensions]);
  });

  it('are described on both schema fields', () => {
    const schema = JSON.parse(readFileSync(resolve(__dirname, '../../schemas/gds-adoption.schema.json'), 'utf8'));

    expect(schema.properties.approvedExceptions.items.properties.scope.description).toContain('COMPLIANCE_TOOLKIT.md');
    expect(schema.properties.compliance.properties.protectedSurfacePaths.description).toContain('COMPLIANCE_TOOLKIT.md');
  });
});
