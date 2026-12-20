// Writes the counts the documentation states (components, theme presets, tokens, packages)
// from their sources, between `<!-- gds:count:<name> -->` and `<!-- /gds:count -->` markers.
// `--check` fails when a marked count is stale, or when a governed document states one of these
// counts outside a marker.
//
// Sources: GDS_PUBLIC_COMPONENT_COUNT (apps/playground/src/generated-component-census.ts),
// themeCount, tokenCount and the semantic/atmosphere/global counts (tokens/gds.tokens.json), and the published packages under packages/.

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const check = process.argv.includes('--check');

export const GOVERNED_DOCS = [
  'README.md',
  'llms.txt',
  'CLIENT_UPGRADE_PROMPT.md',
  'RELEASE_PUBLISH.md',
  'VERIFIED_CONSUMER_INSTALL_PROOF.md',
  'handover/README.md',
  'handover/HANDOVER.md',
  'docs/AI_AGENT_GUIDE.md',
  'docs/BADGE_SYSTEM.md',
  'docs/DESIGN_RULE_PROFILES.md',
  'docs/DESIGN_TOKENS_DTCG.md',
  'docs/GENERATED_IMAGERY.md',
];

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

export function readCounts(base = root) {
  const census = readFileSync(resolve(base, 'apps/playground/src/generated-component-census.ts'), 'utf8');
  const components = census.match(/GDS_PUBLIC_COMPONENT_COUNT = (\d+);/)?.[1];
  if (!components) throw new Error('GDS_PUBLIC_COMPONENT_COUNT not found in generated-component-census.ts');
  const meta = JSON.parse(readFileSync(resolve(base, 'tokens/gds.tokens.json'), 'utf8')).$extensions['com.sovereignsquad.gds'];
  const packages = readdirSync(resolve(base, 'packages')).filter((dir) => {
    const manifest = resolve(base, 'packages', dir, 'package.json');
    return existsSync(manifest) && !JSON.parse(readFileSync(manifest, 'utf8')).private;
  }).length;
  return {
    components: Number(components),
    presets: meta.themeCount,
    tokens: meta.tokenCount,
    'semantic-tokens': meta.semanticTokenCount,
    'atmosphere-tokens': meta.atmosphereTokenCount,
    'global-tokens': meta.globalTokenCount,
    packages,
    'packages-word': NUMBER_WORDS[packages] ?? String(packages),
  };
}

const MARKER = /<!-- gds:count:([a-z-]+) -->([^<]*)<!-- \/gds:count -->/g;

// A count stated outside a marker. Each pattern captures the number or number word.
const UNMARKED = [
  { name: 'components', pattern: /\b(\d{2,4}) (?:public |UI )?components\b/g },
  { name: 'presets', pattern: /\b(\d{1,3}) (?:theme |built-in )?presets\b/g },
  { name: 'tokens', pattern: /\b(\d{2,6}) tokens\b/g },
  { name: 'packages', pattern: /\b(?:all|the) (one|two|three|four|five|six|seven|eight|nine|ten|\d+) (?:(?:public|published|GDS) )*packages\b/g },
];

export function renderDoc(text, counts) {
  return text.replace(MARKER, (whole, name) => {
    if (!(name in counts)) throw new Error(`Unknown count marker gds:count:${name}`);
    return `<!-- gds:count:${name} -->${counts[name]}<!-- /gds:count -->`;
  });
}

export function findUnmarked(text) {
  const stripped = text.replace(MARKER, '');
  const found = [];
  for (const { name, pattern } of UNMARKED) {
    for (const match of stripped.matchAll(pattern)) found.push({ name, text: match[0] });
  }
  return found;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const counts = readCounts();
  const failures = [];
  let written = 0;
  for (const doc of GOVERNED_DOCS) {
    const path = resolve(root, doc);
    const before = readFileSync(path, 'utf8');
    const after = renderDoc(before, counts);
    for (const hit of findUnmarked(after)) failures.push(`${doc}: "${hit.text}" states a ${hit.name} count outside a gds:count marker`);
    if (after !== before) {
      if (check) failures.push(`${doc}: a marked count is stale (run node scripts/generate-doc-counts.mjs)`);
      else { writeFileSync(path, after); written += 1; }
    }
  }
  if (failures.length) {
    console.error('Documentation counts drift from their sources:');
    for (const failure of failures) console.error(`- ${failure}`);
    process.exit(1);
  }
  console.log(`Documentation counts ${check ? 'are current' : `written (${written} files)`}: ${counts.components} components, ${counts.presets} presets, ${counts.tokens} tokens, ${counts.packages} packages, across ${GOVERNED_DOCS.length} governed documents.`);
}
