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
  'templates/review.html': '<div></div>\n',
  'app/styles/logo.svg': '<svg/>',
  'src/A.tsx': 'export const A = () => <div className="bg-red-500 px-2" />;\n',
};

function fixture({ protectedSurfacePaths, files = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'gds-paths-'));
  tempDirs.push(dir);
  const manifest = {
    schemaVersion: 1,
    gdsVersion: '7.14.0',
    productArchetype: 'public',
    requiredContracts: ['PageHeader'],
    localAdapters: [],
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

describe('protected surface paths', () => {
  it.each([
    ['app/styles/logo.svg', '.svg'],
    ['app/styles', null],
    ['./app/styles/', null],
    ['app\\styles\\logo.svg', '.svg'],
  ])('reports %s as not scanned', (entry, extension) => {
    const report = check(fixture({ protectedSurfacePaths: [entry] }));

    expect(rules(report)).toEqual([]);
    expect(report.notices).toEqual([expect.objectContaining({
      rule: 'path-not-scanned', field: 'compliance.protectedSurfacePaths', path: entry, extension,
    })]);
  });

  it('runs the drift rule on a directory with scanned files and adds no notice', () => {
    const report = check(fixture({ protectedSurfacePaths: ['src/'], files: { 'src/a.svg': '' } }));

    expect(rules(report)).toEqual(['protected-surface-utility-drift']);
    expect(report.notices).toEqual([]);
  });

  it('fails a missing path without a notice', () => {
    const report = check(fixture({ protectedSurfacePaths: ['app/styles/missing.svg'] }));

    expect(rules(report)).toEqual(['missing-protected-surface']);
    expect(report.notices).toEqual([]);
  });

  it('names why a skipped surface is not scanned', () => {
    const report = check(fixture({ protectedSurfacePaths: ['env'], files: { 'env/pyvenv.cfg': '', 'env/a.js': '' } }));

    expect(report.notices[0].reason).toBe('a Python virtualenv');
  });

  it('follows a symlinked file', () => {
    const dir = fixture({ protectedSurfacePaths: ['linked.svg'] });
    symlinkSync(join(dir, 'app/styles/logo.svg'), join(dir, 'linked.svg'));

    expect(noticed(check(dir))).toEqual(['linked.svg']);
  });
});

describe('notices', () => {
  it('leave findings, the score and the exit code alone, and print after the pass line', () => {
    const dir = fixture({ protectedSurfacePaths: ['app/styles/logo.svg'] });
    const report = check(dir);
    const cli = execFileSync('node', [resolve(__dirname, 'bin/gds-compliance.js'), 'check', '--manifest', join(dir, 'gds-adoption.json')], { encoding: 'utf8' });

    expect(createAdoptionReport(report).score).toBe(createAdoptionReport({ ...report, notices: [] }).score);
    expect(cli).toContain('passed');
    expect(cli.indexOf('Not scanned:')).toBeGreaterThan(cli.indexOf('passed'));
    expect(cli).toContain('- compliance.protectedSurfacePaths: app/styles/logo.svg (.svg)');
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

    expect(schema.properties.compliance.properties.ignorePaths.description).toContain('COMPLIANCE_TOOLKIT.md');
    expect(schema.properties.compliance.properties.protectedSurfacePaths.description).toContain('COMPLIANCE_TOOLKIT.md');
  });
});
