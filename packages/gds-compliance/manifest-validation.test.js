import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { formatReport, runComplianceCheck, validateManifest } from './index.js';

const root = resolve(__dirname, '../..');
const CLI = resolve(__dirname, 'bin/gds-compliance.js');
const tempDirs = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const valid = () => ({
  schemaVersion: 1,
  gdsVersion: '7.20.0',
  productArchetype: 'public',
  requiredContracts: ['PageHeader'],
  localAdapters: [],
  approvedExceptions: [],
  migrationStatus: 'partial',
  owner: 'platform-ui',
  lastReviewedAt: '2026-10-01',
});

const adapter = (status, extra = {}) => ({ contract: 'X', path: 'src/missing.tsx', status, ...extra });

function fixture(manifest, source = 'export {};\n') {
  const dir = mkdtempSync(join(tmpdir(), 'gds-manifest-'));
  tempDirs.push(dir);
  writeFileSync(join(dir, 'gds-adoption.json'), typeof manifest === 'string' ? manifest : JSON.stringify(manifest));
  writeFileSync(join(dir, 'a.ts'), source);
  return join(dir, 'gds-adoption.json');
}

const cli = (command, manifestPath, ...args) => spawnSync('node', [CLI, command, '--manifest', manifestPath, ...args], { encoding: 'utf8' });
const schemaFindings = (findings) => findings.filter((finding) => finding.rule.startsWith('manifest.schema.'));

const VIOLATIONS = [
  ['migrationStatus', { migrationStatus: 'direct' }, 'enum', '/migrationStatus'],
  ['productArchetype', { productArchetype: 'lms-game' }, 'enum', '/productArchetype'],
  ['adapter status', { localAdapters: [adapter('compatibility-adapter')] }, 'enum', '/localAdapters/0/status'],
  ['entry point', { supportedEntryPoints: ['@sovereignsquad/gds-nope'] }, 'enum', '/supportedEntryPoints/0'],
  ['timestamp', { lastReviewedAt: '2026-08-24T00:00:00.000Z' }, 'pattern', '/lastReviewedAt'],
  ['version', { gdsVersion: 'v6' }, 'pattern', '/gdsVersion'],
  ['root key', { extra: 1 }, 'additionalProperties', '/extra'],
  ['compliance key', { compliance: { scopedBannedImports: [] } }, 'additionalProperties', '/compliance/scopedBannedImports'],
  ['adapter key', { localAdapters: [adapter('planned', { exitCondition: 'x' })] }, 'additionalProperties', '/localAdapters/0/exitCondition'],
  ['owner type', { owner: 4 }, 'type', '/owner'],
  ['duplicate entry', { compliance: { bannedImports: ['a', 'a'] } }, 'uniqueItems', '/compliance/bannedImports'],
  ['missing owner', { owner: undefined }, 'required', '/owner'],
];

describe('schema validation', () => {
  it('accepts every code entry point the packages export', () => {
    const supportedEntryPoints = ['gds', 'gds-theme', 'gds-core', 'gds-admin'].flatMap((name) => {
      const { exports } = JSON.parse(readFileSync(join(root, 'packages', name, 'package.json'), 'utf8'));
      return Object.keys(exports).filter((key) => !key.endsWith('.css') && !key.includes('*')).map((key) => `@sovereignsquad/${name}${key.slice(1)}`);
    });
    expect(supportedEntryPoints).toContain('@sovereignsquad/gds-core/locales/lazy');
    expect(schemaFindings(validateManifest({ ...valid(), supportedEntryPoints }))).toEqual([]);
  });

  it.each(VIOLATIONS)('reports %s in the export, the command and check', (_label, patch, keyword, path) => {
    const manifest = JSON.parse(JSON.stringify({ ...valid(), ...patch }));
    const expected = expect.objectContaining({ rule: `manifest.schema.${keyword}`, severity: 'error', path });
    const manifestPath = fixture(manifest);
    const command = cli('validate-manifest', manifestPath, '--format', 'json');

    expect(schemaFindings(validateManifest(manifest))).toEqual([expected]);
    expect(command.status).toBe(1);
    expect(schemaFindings(JSON.parse(command.stdout).findings)).toEqual([
      expect.objectContaining({ path, file: manifestPath }),
    ]);
    expect(schemaFindings(runComplianceCheck({ manifestPath }).findings)).toEqual([expected]);
  });

  it('names the value and the allowed values, and the expected form', () => {
    const [enumeration] = schemaFindings(validateManifest({ ...valid(), migrationStatus: 'direct' }));
    const [date] = schemaFindings(validateManifest({ ...valid(), lastReviewedAt: '24/08/2026' }));

    expect(enumeration.message).toContain('"direct"');
    expect(enumeration.message).toContain('planned, partial, governed, blocked, deprecated');
    expect(date.message).toContain('YYYY-MM-DD');
  });

  it.each([null, [], 'x', 3])('reports a root of %j as one type error without crashing', (root_) => {
    expect(validateManifest(root_).map((finding) => finding.rule)).toEqual(['manifest.schema.type']);
    expect(runComplianceCheck({ manifestPath: fixture(JSON.stringify(root_)) }).findings).toHaveLength(1);
  });

  it('does not crash check on wrongly typed lists', () => {
    const manifestPath = fixture({
      ...valid(),
      localAdapters: [null, { status: 'active' }],
      approvedExceptions: { surface: 'x' },
      compliance: { strictMode: true, protectedSurfacePaths: 'src', approvedShellPrimitives: 4, bannedImports: [null] },
    });
    const rules = runComplianceCheck({ manifestPath }).findings.map((finding) => finding.rule);

    expect(rules).toContain('manifest.schema.type');
    expect(rules).toContain('manifest.invalidComplianceConfig');
  });

  it('adds no conditional branch errors to a category-less exception', () => {
    const findings = schemaFindings(validateManifest({
      ...valid(),
      approvedExceptions: [{ surface: 's', reason: 'r', owner: 'o', reviewDate: '2027-01-01' }],
    }));

    expect(findings).toEqual([]);
  });

  it('accepts $schema', () => {
    expect(validateManifest({ ...valid(), $schema: './node_modules/@sovereignsquad/gds-compliance/gds-adoption.schema.json' })).toEqual([]);
  });

  it('applies the exception rules that need no repository', () => {
    const rules = validateManifest({
      ...valid(),
      approvedExceptions: [{ surface: 's', reason: 'r', owner: 'o', reviewDate: '2027-01-01' }],
    }).map((finding) => finding.rule);

    expect(rules).toEqual(['exception-required-fields']);
  });

  it.each([
    'TEMPLATES/gds-adoption.json.template',
    'apps/playground/gds-adoption.json',
    'apps/reference-vite/gds-adoption.json',
    'apps/reference-next/gds-adoption.json',
  ])('passes %s', (path) => {
    expect(validateManifest(JSON.parse(readFileSync(join(root, path), 'utf8')))).toEqual([]);
  });
});

describe('validate-manifest', () => {
  it('reads the manifest only', () => {
    const manifestPath = fixture(valid(), "export const c = '#abcdef';\n");

    expect(cli('validate-manifest', manifestPath, '--current-date', '2030-01-01').status).toBe(0);
    expect(cli('check', manifestPath).status).toBe(1);
  });

  it.each([
    ['{\n  "a": 1,\n  oops\n}', 3, 3],
    ['{\n  "a": tru\n}', 2, 8],
    ['{"a": 1', 1, 8],
  ])('reports %j as manifest.parse with line and column', (text, line, column) => {
    const manifestPath = fixture(text);
    for (const command of ['validate-manifest', 'check']) {
      const result = cli(command, manifestPath, '--format', 'json');

      expect(result.status).toBe(1);
      expect(result.stderr).toBe('');
      expect(JSON.parse(result.stdout).findings).toEqual([
        expect.objectContaining({ rule: 'manifest.parse', message: expect.stringContaining(`line ${line}, column ${column}`) }),
      ]);
    }
  });
});

describe('a manifest that cannot be read', () => {
  it.each(['check', 'adoption-report', 'exceptions', 'expire-check', 'check-design-rules'])('fails %s with the finding', (command) => {
    const result = cli(command, fixture('{'));

    expect(result.status).toBe(1);
    expect(result.stdout).toContain('manifest.parse');
  });
});

describe('skippedAdapters', () => {
  const adapters = [adapter('planned'), adapter('deprecated'), adapter('brand-composition'), adapter('active')];

  it('lists adapters excluded by status without adding findings', () => {
    const report = runComplianceCheck({ manifestPath: fixture({ ...valid(), localAdapters: adapters }) });

    expect(report.skippedAdapters.map((entry) => entry.status)).toEqual(['planned', 'deprecated', 'brand-composition']);
    expect(report.skippedAdapters[0].reason).toBe('status planned: not checked for path existence or strict rules');
    expect(report.findings.map((finding) => finding.rule).sort()).toEqual(['manifest.schema.enum', 'missing-adapter']);
    expect(formatReport(report)).toContain('Skipped adapters:\n- X (src/missing.tsx): status planned');
  });

  it('is printed by validate-manifest', () => {
    const manifestPath = fixture({ ...valid(), localAdapters: [adapter('planned')] });
    const output = execFileSync('node', [CLI, 'validate-manifest', '--manifest', manifestPath], { encoding: 'utf8' });

    expect(output).toContain('Skipped adapters:');
    expect(output).not.toContain('Scanned');
  });
});

describe('packaged schema', () => {
  it('is exported, published and identical to schemas/', () => {
    const pkg = JSON.parse(readFileSync(join(__dirname, 'package.json'), 'utf8'));

    expect(pkg.files).toContain('gds-adoption.schema.json');
    expect(pkg.exports['./gds-adoption.schema.json']).toBe('./gds-adoption.schema.json');
    expect(readFileSync(join(__dirname, 'gds-adoption.schema.json'), 'utf8'))
      .toBe(readFileSync(join(root, 'schemas/gds-adoption.schema.json'), 'utf8'));
  });
});
