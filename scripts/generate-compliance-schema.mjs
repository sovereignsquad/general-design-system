// Copies the adoption manifest schema into the gds-compliance package; `--check` fails on drift.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const SOURCE = resolve(ROOT, 'schemas/gds-adoption.schema.json');
export const TARGET = resolve(ROOT, 'packages/gds-compliance/gds-adoption.schema.json');

export function hasDrifted(source, target) {
  return !existsSync(target) || readFileSync(target, 'utf8') !== readFileSync(source, 'utf8');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv.includes('--check')) {
    writeFileSync(TARGET, readFileSync(SOURCE));
  } else if (hasDrifted(SOURCE, TARGET)) {
    console.error('packages/gds-compliance/gds-adoption.schema.json is out of date. Run node scripts/generate-compliance-schema.mjs.');
    process.exit(1);
  }
}
