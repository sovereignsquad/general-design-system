// Usage: node release-check.mjs <dir with @sovereignsquad/gds-theme and gds-core 7.3.0 installed> [baseUrl] > result.json
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const installDir = resolve(process.argv[2] ?? '.');
const base = (process.argv[3] ?? 'https://sovereignsquad.github.io/general-design-system').replace(/\/$/, '');
const version = '7.3.0';
const packages = ['gds', 'gds-theme', 'gds-core', 'gds-admin', 'gds-a11y', 'gds-compliance', 'gds-eslint-config'];
const failures = [];

const npm = Object.fromEntries(packages.map((name) => {
  const latest = execFileSync('npm', ['view', `@sovereignsquad/${name}`, 'dist-tags.latest'], { encoding: 'utf8' }).trim();
  if (latest !== version) failures.push(`@sovereignsquad/${name} latest is ${latest}`);
  return [name, latest];
}));

const requireFrom = createRequire(resolve(installDir, 'package.json'));
const load = (specifier) => import(pathToFileURL(requireFrom.resolve(specifier)).href);
const theme = await load('@sovereignsquad/gds-theme/server');
const core = await load('@sovereignsquad/gds-core');
const document = theme.getGdsThemePresetDocument('cobalt', { colorScheme: 'dark' });
const coreExports = ['GdsLogoFallback', 'buildGdsLogoFallbackSvg', 'buildGdsLogoFallbackDataUri', 'gdsLogoInitial', 'GDS_SPORT_IDENTITIES', 'resolveGdsSportIdentity', 'GdsSportBadge', 'GDS_BADGE_SHAPE_PATHS'];
const exports = {
  getGdsThemePresetDocument: typeof theme.getGdsThemePresetDocument,
  GDS_STATIC_FONT_LANE: theme.GDS_STATIC_FONT_LANE,
  cobaltDarkHtmlAttributes: document.htmlAttributes,
  cobaltDarkCssLength: document.css.length,
  ...Object.fromEntries(coreExports.map((name) => [name, typeof core[name]])),
  tenisz: core.resolveGdsSportIdentity('tenisz'),
};
if (document.htmlAttributes['data-gds-theme-preset'] !== 'cobalt') failures.push('getGdsThemePresetDocument returned no cobalt preset attribute');
for (const name of coreExports) if (exports[name] === 'undefined') failures.push(`gds-core does not export ${name}`);

const { chromium } = requireFrom('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`${base}/systems/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
const live = await page.evaluate(() => {
  const heading = [...document.querySelectorAll('h4')].find((element) => element.textContent.trim() === 'Logo fallback');
  let section = heading;
  for (let i = 0; i < 4 && section; i += 1) section = section.parentElement;
  const marks = section ? [...section.querySelectorAll('svg')].map((svg) => svg.textContent.trim()) : [];
  return { siteVersion: (document.body.innerText.match(/\b7\.\d+\.\d+\b/) ?? [])[0], logoFallbackMarks: marks };
});
await browser.close();
if (live.siteVersion !== version) failures.push(`site shows ${live.siteVersion}`);
if (live.logoFallbackMarks.length === 0) failures.push('no logo fallback marks on /systems/');

console.log(JSON.stringify({ checkedAt: new Date().toISOString(), base, npm, exports, live, failures }, null, 2));
process.exit(failures.length ? 1 : 0);
