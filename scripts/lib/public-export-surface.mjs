// The public export surface of gds-theme, gds-core and gds-admin as recorded in
// apps/playground/src/generated-export-surface.ts (kept current with the built packages by
// `verify:site-facts`). Runtime names cover every public entry (root, /client, /server and the
// other subpaths); type names are those the root declares only as types.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const COVERED_PACKAGES = ['@sovereignsquad/gds-theme', '@sovereignsquad/gds-core', '@sovereignsquad/gds-admin'];

export function readPublicExportSurface(root = process.cwd()) {
  const source = readFileSync(resolve(root, 'apps/playground/src/generated-export-surface.ts'), 'utf8');
  const readConst = (name) => {
    const match = source.match(new RegExp(`export const ${name}:[^=]*= (\\{[\\s\\S]*?\\n\\});`));
    if (!match) throw new Error(`Cannot read ${name} from generated-export-surface.ts.`);
    return JSON.parse(match[1]);
  };
  const exportSurface = readConst('exportSurface');
  const typeOnlyExports = readConst('typeOnlyExports');
  const runtime = new Map();
  const types = new Map();
  for (const name of COVERED_PACKAGES) {
    runtime.set(name, new Set(Object.values(exportSurface[name] ?? {}).flat()));
    types.set(name, new Set(typeOnlyExports[name] ?? []));
    if (runtime.get(name).size === 0) {
      throw new Error(`No public runtime exports recorded for ${name} — refusing to check coverage against an empty surface.`);
    }
  }
  return { runtime, types };
}
