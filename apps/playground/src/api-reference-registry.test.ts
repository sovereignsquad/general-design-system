import { describe, expect, it } from 'vitest';
import { apiReferenceEntries, getApiReferenceEntries, getUmbrellaExportCount, internalApiReferenceEntries } from './api-reference-registry';
import { exportSurface } from './generated-export-surface';

const entry = (packageName: string, exportName: string) =>
  apiReferenceEntries.find((candidate) => candidate.packageName === packageName && candidate.exportName === exportName);

describe('API reference runtime labels and import paths', () => {
  it('labels an export universal only when its package /server entry exports it', () => {
    for (const row of getApiReferenceEntries()) {
      if (row.runtimeLane !== 'universal') continue;
      expect(exportSurface[row.packageName].server).toContain(row.exportName);
    }
  });

  it('points each public export at an entry that exports it', () => {
    for (const row of getApiReferenceEntries()) {
      if (row.runtimeLane === 'types') continue;
      const [, scope, name, ...rest] = row.importPath.match(/^(@sovereignsquad)\/([^/]+)\/?(.*)$/) ?? [];
      expect(scope, `${row.exportName}: ${row.importPath}`).toBe('@sovereignsquad');
      const subpath = rest.join('/') || 'root';
      expect(exportSurface[`@sovereignsquad/${name}`][subpath], `${row.exportName} via ${row.importPath}`).toContain(row.exportName);
    }
  });

  it('uses the umbrella entries where they re-export the name', () => {
    expect(entry('@sovereignsquad/gds-theme', 'GdsProvider')?.importPath).toBe('@sovereignsquad/gds/client');
    expect(entry('@sovereignsquad/gds-theme', 'GdsProvider')?.runtimeLane).toBe('client');
    expect(entry('@sovereignsquad/gds-core', 'GdsMap')?.importPath).toBe('@sovereignsquad/gds-core/map');
  });

  it('keeps names no public entry exports out of the public table', () => {
    const publicNames = new Set(getApiReferenceEntries().map((row) => `${row.packageName}:${row.exportName}`));
    for (const row of internalApiReferenceEntries) {
      expect(publicNames.has(`${row.packageName}:${row.exportName}`)).toBe(false);
    }
  });

  it('counts the umbrella from what it actually re-exports', () => {
    expect(getUmbrellaExportCount()).toBe(exportSurface['@sovereignsquad/gds'].root.length);
    expect(getUmbrellaExportCount()).toBeGreaterThan(0);
  });
});
