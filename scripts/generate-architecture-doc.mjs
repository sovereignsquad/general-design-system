// Writes the generated tables in docs/ARCHITECTURE.md between `<!-- gds:generated:<name> -->`
// and `<!-- /gds:generated -->` markers. `--check` fails when a table is stale.
//
// Sources: every packages/*/package.json (name, description, exports, internal dependencies) and
// the preset registry (gdsThemePresetRegistry in packages/gds-theme/src/presets/index.ts, with
// each preset module's id and catalog entry).

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
export const ARCHITECTURE_DOC = 'docs/ARCHITECTURE.md';

const cell = (value) => String(value).replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();

export function readPackages(base = root) {
  return readdirSync(resolve(base, 'packages'))
    .map((dir) => {
      try {
        return { dir, manifest: JSON.parse(readFileSync(resolve(base, 'packages', dir, 'package.json'), 'utf8')) };
      } catch {
        return null;
      }
    })
    .filter((entry) => entry && !entry.manifest.private)
    .map(({ dir, manifest }) => ({
      name: manifest.name,
      dir: `packages/${dir}`,
      description: manifest.description ?? '',
      entries: Object.keys(manifest.exports ?? { '.': true }),
      dependsOn: Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies })
        .filter((name) => name.startsWith('@sovereignsquad/'))
        .sort(),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function readPresets(base = root) {
  const dir = resolve(base, 'packages/gds-theme/src/presets');
  const index = readFileSync(resolve(dir, 'index.ts'), 'utf8');
  const imports = new Map([...index.matchAll(/^import (\w+) from '\.\/([\w-]+)';$/gm)].map((m) => [m[1], m[2]]));
  const registry = index.match(/export const gdsThemePresetRegistry = \[([\s\S]*?)\] as const;/);
  if (!registry) throw new Error('gdsThemePresetRegistry not found in presets/index.ts');
  return registry[1].split(',').map((name) => name.trim()).filter(Boolean).map((name) => {
    const file = imports.get(name);
    if (!file) throw new Error(`preset ${name} has no import in presets/index.ts`);
    const source = readFileSync(resolve(dir, `${file}.ts`), 'utf8');
    const id = source.match(/^\s{2}id: '([^']+)'/m)?.[1];
    const catalog = source.match(/catalog: \{\s*label: (['"])(.*?)\1,\s*description: (['"])(.*?)\3/s);
    if (!id || !catalog) throw new Error(`preset module ${file}.ts has no id or catalog label/description`);
    return { id, label: catalog[2], description: catalog[4] };
  });
}

export function renderTables({ packages, presets }) {
  return {
    packages: [
      '| Package | Purpose | Entry points | Depends on |',
      '| --- | --- | --- | --- |',
      ...packages.map((p) => `| \`${p.name}\` (\`${p.dir}\`) | ${cell(p.description)} | ${p.entries.map((e) => `\`${e}\``).join(', ')} | ${p.dependsOn.length ? p.dependsOn.map((d) => `\`${d}\``).join(', ') : 'none'} |`),
    ].join('\n'),
    presets: [
      '| Preset id | Label | Description |',
      '| --- | --- | --- |',
      ...presets.map((p) => `| \`${p.id}\` | ${cell(p.label)} | ${cell(p.description)} |`),
    ].join('\n'),
  };
}

const MARKER = /<!-- gds:generated:([a-z-]+) -->\n[\s\S]*?\n?<!-- \/gds:generated -->/g;

export function renderDoc(text, tables) {
  const seen = new Set();
  const out = text.replace(MARKER, (whole, name) => {
    if (!(name in tables)) throw new Error(`Unknown marker gds:generated:${name}`);
    seen.add(name);
    return `<!-- gds:generated:${name} -->\n${tables[name]}\n<!-- /gds:generated -->`;
  });
  for (const name of Object.keys(tables)) if (!seen.has(name)) throw new Error(`${ARCHITECTURE_DOC} has no gds:generated:${name} marker`);
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes('--check');
  const path = resolve(root, ARCHITECTURE_DOC);
  const before = readFileSync(path, 'utf8');
  const tables = renderTables({ packages: readPackages(), presets: readPresets() });
  const after = renderDoc(before, tables);
  if (after !== before) {
    if (check) {
      console.error(`${ARCHITECTURE_DOC} is stale: run node scripts/generate-architecture-doc.mjs`);
      process.exit(1);
    }
    writeFileSync(path, after);
  }
  console.log(`${ARCHITECTURE_DOC} ${check ? 'is current' : 'written'}.`);
}
