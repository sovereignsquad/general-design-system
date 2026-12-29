// The baseline of accepted stylesheet findings: a count per file, property, value and kind.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const BASELINE_VERSION = 1;
const keyOf = (entry) => JSON.stringify([entry.file, entry.property, entry.value, entry.kind]);

/** `null` when the file is absent; throws when it is not a baseline. */
export function readCssBaseline(path) {
  if (!existsSync(path)) return null;
  const baseline = JSON.parse(readFileSync(path, 'utf8'));
  if (baseline?.version !== BASELINE_VERSION || !Array.isArray(baseline.entries)
    || !baseline.entries.every((entry) => Number.isInteger(entry?.count) && entry.count > 0)) {
    throw new Error('Unrecognised baseline format.');
  }
  return baseline.entries;
}

/**
 * Splits `findings` (each with a `file`) against the baseline: `fresh` findings it does not
 * cover, and `stale` entries whose count is higher than what is left in the source.
 */
export function compareWithBaseline(findings, entries) {
  const remaining = new Map(entries.map((entry) => [keyOf(entry), { ...entry }]));
  const fresh = findings.filter((finding) => {
    const entry = remaining.get(keyOf(finding));
    if (!entry?.count) return true;
    entry.count -= 1;
    return false;
  });
  return { fresh, stale: [...remaining.values()].filter((entry) => entry.count > 0) };
}

/**
 * Writes the baseline. Without `previous` it records every finding; with it, only findings
 * `previous` already covers are kept, so the file never grows.
 */
export function writeCssBaseline(path, findings, previous) {
  const fresh = new Set(previous ? compareWithBaseline(findings, previous).fresh : []);
  const kept = findings.filter((finding) => !fresh.has(finding));
  const counts = new Map();
  for (const { file, property, value, kind } of kept) {
    const entry = { file, property, value, kind };
    const key = keyOf(entry);
    counts.set(key, { ...entry, count: (counts.get(key)?.count ?? 0) + 1 });
  }
  const entries = [...counts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, entry]) => entry);
  writeFileSync(path, `${JSON.stringify({ version: BASELINE_VERSION, entries }, null, 2)}\n`);
  return { recorded: kept.length, refused: findings.length - kept.length };
}
