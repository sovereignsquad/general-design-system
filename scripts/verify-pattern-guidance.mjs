// Pattern entries carry design guidance (apps/playground/src/pattern-guidance.ts): every key
// names a registry entry, and the number of entries without guidance is held to the recorded
// maximum in audit/pattern-guidance.json, which only goes down. Fewer missing than recorded
// fails too, so the record is lowered in the same change and the gain is kept.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseRegistryEntries } from './lib/pattern-registry-entries.mjs';

const root = process.cwd();
const ids = parseRegistryEntries(readFileSync(resolve(root, 'apps/playground/src/pattern-registry.ts'), 'utf8')).map((entry) => entry.id);
if (ids.length === 0) {
  console.error('Pattern guidance: no registry entries parsed — refusing to pass vacuously.');
  process.exit(1);
}
const guidanceSource = readFileSync(resolve(root, 'apps/playground/src/pattern-guidance.ts'), 'utf8');
const keys = [...guidanceSource.matchAll(/^ {2}'?([a-z0-9-]+)'?: \{$/gm)].map((m) => m[1]);
const record = JSON.parse(readFileSync(resolve(root, 'audit/pattern-guidance.json'), 'utf8'));

const problems = [];
for (const key of keys) if (!ids.includes(key)) problems.push(`pattern-guidance.ts has guidance for "${key}", which is not a registry entry.`);
const missing = ids.filter((id) => !keys.includes(id)).length;
if (missing > record.maxEntriesWithoutGuidance) {
  problems.push(`${missing} entries have no guidance; the recorded maximum is ${record.maxEntriesWithoutGuidance}. Add guidance for the new entry.`);
} else if (missing < record.maxEntriesWithoutGuidance) {
  problems.push(`${missing} entries have no guidance, fewer than the recorded ${record.maxEntriesWithoutGuidance}: lower maxEntriesWithoutGuidance in audit/pattern-guidance.json to ${missing}.`);
}

if (problems.length) {
  console.error(`Pattern guidance failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`Pattern guidance passed: ${keys.length} of ${ids.length} entries carry guidance (${missing} without, at the recorded maximum).`);
