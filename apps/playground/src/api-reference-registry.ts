import {
  patternExportCoverage,
  type ExportCoveragePackage,
  type ExportCoverageStability,
  type ExportCoverageStatus,
  type ExportDependencyBoundary,
} from './pattern-export-coverage';
import { exportSurface, typeOnlyExports } from './generated-export-surface';

const UMBRELLA = '@sovereignsquad/gds';

export type ApiAudience = 'developer' | 'product-owner' | 'operator';
export type ApiExportKind = 'component' | 'provider' | 'hook' | 'helper' | 'registry' | 'theme' | 'type';
export type ApiRuntimeLane = 'client' | 'server' | 'universal' | 'tooling' | 'types' | 'internal';

export interface ApiReferenceEntry {
  packageName: ExportCoveragePackage | '@sovereignsquad/gds';
  exportName: string;
  exportKind: ApiExportKind;
  runtimeLane: ApiRuntimeLane;
  /** Where the export is defined. */
  sourcePath: string;
  /** The umbrella entry to import it from, or the source package when the umbrella does not re-export it. */
  importPath: string;
  status: ExportCoverageStatus;
  stability: ExportCoverageStability;
  dependencyBoundary: ExportDependencyBoundary;
  registryId: string;
  audience: ApiAudience[];
  summary: string;
  contract: string;
  accessibility: string;
  states: string[];
  testing: string;
  docsPath: string;
}

export const apiReferenceEntries: ApiReferenceEntry[] = patternExportCoverage.map((entry) => ({
  packageName: entry.packageName,
  exportName: entry.exportName,
  exportKind: inferExportKind(entry.packageName, entry.exportName),
  runtimeLane: runtimeLaneOf(entry.packageName, entry.exportName),
  sourcePath: entry.packageName,
  importPath: umbrellaImportPath(entry.packageName, entry.exportName),
  status: entry.status,
  stability: entry.stability ?? inferStability(entry.status, entry.exportName),
  dependencyBoundary: entry.dependencyBoundary ?? inferDependencyBoundary(entry.packageName, entry.exportName),
  registryId: entry.registryId,
  audience: inferAudience(entry.packageName, entry.exportName),
  summary: entry.rationale,
  contract: buildContract(entry.packageName, entry.exportName),
  accessibility: buildAccessibility(entry.exportName, entry.status),
  states: inferStates(entry.exportName, entry.status),
  testing: `Covered by pattern export coverage and ${entry.status === 'live-proof' ? 'live route rendering' : 'API contract verification'}.`,
  docsPath: `/patterns/${entry.registryId}`,
}));

export const apiReferencePackages = [
  '@sovereignsquad/gds-theme',
  '@sovereignsquad/gds-core',
  '@sovereignsquad/gds-admin',
  '@sovereignsquad/gds',
] as const;

/** Documented names no public entry exports (issue 1041); kept out of the public table. */
export const internalApiReferenceEntries = apiReferenceEntries.filter((entry) => entry.runtimeLane === 'internal');

export function getApiReferenceEntries(packageName?: string) {
  const publicEntries = apiReferenceEntries.filter((entry) => entry.runtimeLane !== 'internal');
  const entries = packageName
    ? publicEntries.filter((entry) => entry.packageName === packageName)
    : publicEntries;

  return [...entries].sort((a, b) => `${a.packageName}:${a.exportName}`.localeCompare(`${b.packageName}:${b.exportName}`));
}

type ApiSummaryDimension = 'packageName' | 'status' | 'stability' | 'dependencyBoundary' | 'runtimeLane';

/** Public entry counts per value, kept separate per dimension: `status` and `stability` share value names. */
export function getApiReferenceSummary(): Record<ApiSummaryDimension, Record<string, number>> {
  const summary: Record<ApiSummaryDimension, Record<string, number>> = {
    packageName: {}, status: {}, stability: {}, dependencyBoundary: {}, runtimeLane: {},
  };
  for (const entry of getApiReferenceEntries()) {
    for (const dimension of Object.keys(summary) as ApiSummaryDimension[]) {
      const value = String(entry[dimension]);
      summary[dimension][value] = (summary[dimension][value] ?? 0) + 1;
    }
  }
  return summary;
}

function inferStability(status: ExportCoverageStatus, exportName: string): ExportCoverageStability {
  if (status === 'compatibility' || exportName.includes('Compatibility')) return 'compatibility';
  if (status === 'support-api') return 'support-api';
  return 'canonical';
}

function inferDependencyBoundary(packageName: ExportCoveragePackage, exportName: string): ExportDependencyBoundary {
  if (exportName === 'GdsIcon' || exportName === 'GdsIcons' || exportName.includes('Icon')) {
    return 'tabler-backed';
  }
  if (packageName === '@sovereignsquad/gds-theme' || exportName.includes('Theme') || exportName.includes('Provider')) {
    return 'mantine-backed';
  }
  return 'gds-contract';
}

function inferExportKind(packageName: ExportCoveragePackage, exportName: string): ApiExportKind {
  if (packageName === '@sovereignsquad/gds-theme') {
    if (exportName.includes('Provider')) return 'provider';
    if (exportName.startsWith('use')) return 'hook';
    if (exportName.includes('Theme')) return 'theme';
    return 'helper';
  }

  if (exportName.startsWith('use')) return 'hook';
  if (exportName.endsWith('Provider')) return 'provider';
  if (exportName.startsWith('create') || exportName.startsWith('emit') || exportName.startsWith('get') || exportName.startsWith('resolve') || exportName.startsWith('validate') || exportName.startsWith('is')) return 'helper';
  if (exportName.includes('Registry')) return 'registry';
  if (exportName.endsWith('Types') || exportName.endsWith('Reasons')) return 'registry';
  if (/^[A-Z]/.test(exportName)) return 'component';
  return 'type';
}

// An export in the package's /server entry works in Server and Client Components (universal);
// any other runtime export needs a client component.
// A name only the declaration files export is `types`; a name no public entry exports is
// `internal` (issue 1041).
function runtimeLaneOf(packageName: ExportCoveragePackage, exportName: string): ApiRuntimeLane {
  const surface = exportSurface[packageName];
  if (!surface) return 'tooling';
  if (surface.server.includes(exportName)) return 'universal';
  if (Object.values(surface).some((names) => names.includes(exportName))) return 'client';
  if (typeOnlyExports[packageName]?.includes(exportName)) return 'types';
  return 'internal';
}

function umbrellaImportPath(packageName: ExportCoveragePackage, exportName: string): string {
  const umbrella = exportSurface[UMBRELLA];
  const lane = runtimeLaneOf(packageName, exportName);
  if (lane === 'universal' && umbrella.server.includes(exportName)) return `${UMBRELLA}/server`;
  if (umbrella.client.includes(exportName)) return `${UMBRELLA}/client`;
  if (umbrella.root.includes(exportName)) return UMBRELLA;
  const source = exportSurface[packageName];
  if (source?.server.includes(exportName)) return `${packageName}/server`;
  if (source?.client.includes(exportName)) return `${packageName}/client`;
  const subpath = Object.entries(source ?? {}).find(([entry, names]) => !['root', 'client', 'server'].includes(entry) && names.includes(exportName));
  if (subpath) return `${packageName}/${subpath[0]}`;
  if (source?.root.includes(exportName) || lane === 'types') return packageName;
  return '';
}

/** Runtime exports of the umbrella package, re-exported from gds-theme, gds-core and gds-admin. */
export function getUmbrellaExportCount() {
  return exportSurface[UMBRELLA].root.length;
}

function inferAudience(packageName: ExportCoveragePackage, exportName: string): ApiAudience[] {
  if (packageName === '@sovereignsquad/gds-admin') return ['developer', 'operator'];
  if (exportName.includes('Theme') || exportName.includes('Compliance') || exportName.includes('Registry')) return ['developer', 'product-owner'];
  return ['developer'];
}

function buildContract(packageName: ExportCoveragePackage, exportName: string) {
  return `${exportName} is a published ${packageName} contract. Consumers must import it from the documented package path, keep UI composition inside GDS primitives, and avoid product-local replacements for the same capability.`;
}

function buildAccessibility(exportName: string, status: ExportCoverageStatus) {
  if (status === 'support-api') {
    return `${exportName} supports accessible UI indirectly through the documented primitive or registry family. Do not use it to bypass semantic labels, focus states, contrast, or reduced-motion rules.`;
  }

  return `${exportName} must preserve keyboard operation, accessible names, visible focus, non-color-only state, and GDS theme contrast in every consumer implementation.`;
}

function inferStates(exportName: string, status: ExportCoverageStatus) {
  if (status === 'support-api') return ['ready', 'invalid configuration', 'fallback'];
  if (exportName.includes('Table') || exportName.includes('Data')) return ['loading', 'empty', 'error', 'ready', 'filtered'];
  if (exportName.includes('Form') || exportName.includes('Field')) return ['idle', 'dirty', 'invalid', 'submitting', 'success', 'error'];
  if (exportName.includes('Modal') || exportName.includes('Drawer') || exportName.includes('Dialog')) return ['closed', 'opening', 'open', 'submitting', 'recovering'];
  return ['loading', 'empty', 'error', 'ready'];
}
