// Records the released and deployed state: npm dist-tags for every published package, the
// release tag's commit, and the Browser support section of the deployed install page.
// Usage: node handover/evidence/2026-12-20-7.4.1-state-check/state-check.mjs [outFile]
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';

// CommonJS resolution so NODE_PATH can point at a playwright install outside the repo.
const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(import.meta.dirname, '../../..');
const out = process.argv[2] ?? resolve(import.meta.dirname, 'result.json');
const version = readFileSync(resolve(root, 'VERSION'), 'utf8').trim();
const packages = readdirSync(resolve(root, 'packages'))
  .map((dir) => JSON.parse(readFileSync(resolve(root, 'packages', dir, 'package.json'), 'utf8')))
  .filter((manifest) => !manifest.private)
  .map((manifest) => manifest.name);

const npm = Object.fromEntries(packages.map((name) => [
  name,
  JSON.parse(execFileSync('npm', ['view', name, 'dist-tags', '--json'], { encoding: 'utf8' })).latest,
]));
const tag = `gds-v${version}`;
const tagCommit = execFileSync('git', ['rev-list', '-n', '1', tag], { cwd: root, encoding: 'utf8' }).trim();

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`https://sovereignsquad.github.io/general-design-system/install?cb=${Date.now()}`, { waitUntil: 'networkidle' });
const section = page.locator('#browser-support');
await section.waitFor({ timeout: 60000 });
const browserSupport = await section.innerText();
await browser.close();

const result = {
  checkedAt: new Date().toISOString(),
  version,
  tag,
  tagCommit,
  npmLatest: npm,
  allLatestMatchVersion: Object.values(npm).every((latest) => latest === version),
  browserSupport,
};
writeFileSync(out, `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify({ ...result, browserSupport: `${browserSupport.length} chars` }, null, 2));
