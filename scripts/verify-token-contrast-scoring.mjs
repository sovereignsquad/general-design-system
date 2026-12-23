import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createGdsTokenGraph, getGdsExactContrastRatio } from '../packages/gds-theme/dist/index.mjs';
import { rootRoleValues, scoreThemeLane } from './lib/theme-lane-contrast.mjs';
import { themeLanes } from './lib/theme-lanes.mjs';

// Real per-token-pair WCAG contrast scoring (issue 456).
//
// The existing verify:theme-accessibility report scores a small set of coarse
// role pairs. This gate computes actual WCAG 2.x contrast ratios for the
// *readable-text* pairs that every theme must satisfy — body and meta text over
// the card and page surfaces they actually paint on — resolved from the token
// graph (createGdsTokenGraph()), the same source that paints the vibe/brand
// lanes and backs the DTCG export.
//
// Scope and honesty notes:
// - Translucent surface/text values are composited over the mode's canvas so the
//   scored color is the one a user actually sees.
// - Pairs that MUST meet 4.5:1 are hard-gated: body text (text-*) on card and
//   page, and meta text (muted-*) on both card AND page. These are the readable-
//   text pairs. (meta-on-page was promoted from advisory to hard-gated in #460
//   once every expressive light lane cleared 4.5:1.)
// - Subtle decorative *card borders* are intentionally NOT gated at 3:1: WCAG
//   1.4.11 exempts a boundary that is not the sole means of identifying a
//   component (GDS cards are identified by content/elevation, and the border is
//   a redundant same-family separator). Their ratios are printed as INFO so
//   nothing is hidden.
// - Meta text on the page canvas (muted over canvas) is now hard-gated (#460):
//   the eight expressive light lanes that previously sat at 4.26-4.48 (dark-public,
//   editorial, sunset, ruby, skyline, coral, orchid, royal) had their `mutedLight`
//   nudged darker so every meta-on-page pair clears 4.5:1. The ADVISORY tier is
//   retained in the machinery for any future marginal pair, but is currently empty.
// - For the runtime-CSS base presets (default/dark-public/flat-surface/editorial,
//   painted via Mantine light-dark()/color-mix()), the token-graph values are a
//   close proxy; their as-painted contrast is additionally covered by the
//   forced-colors runtime gate.
// - Theme lanes (GdsProvider `theme` without the preset runtime) are scored below: primary and
//   secondary text on each surface the lane paints, in both schemes.

function parseColor(value) {
  if (typeof value !== 'string') return null;
  const v = value.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
  }
  const rgba = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)\s*(?:[,/]\s*([\d.]+))?\s*\)$/i.exec(v);
  if (rgba) {
    return { r: +rgba[1], g: +rgba[2], b: +rgba[3], a: rgba[4] === undefined ? 1 : +rgba[4] };
  }
  return null;
}

function composite(fg, bg) {
  const a = fg.a;
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
    a: 1,
  };
}

const graph = createGdsTokenGraph();
const byTheme = new Map();
for (const node of graph.nodes) {
  if (!byTheme.has(node.themeId)) byTheme.set(node.themeId, {});
  byTheme.get(node.themeId)[node.role] = node.value;
}

function eff(roles, role, mode) {
  const raw = roles[role];
  const color = parseColor(raw);
  if (!color) return null;
  if (color.a >= 1) return color;
  const canvas = parseColor(roles[mode === 'light' ? 'canvas-light' : 'canvas-dark']) ?? { r: 255, g: 255, b: 255, a: 1 };
  return composite(color, canvas);
}

function rgb({ r, g, b }) {
  return `rgb(${r}, ${g}, ${b})`;
}

// [fgRole, bgRole, minRatio, label, tier]
const HARD = 'hard';
const ADVISORY = 'advisory';
const INFO = 'info';
const pairSpecs = [
  ['text', 'surface', 4.5, 'body text on card', HARD],
  ['text', 'canvas', 4.5, 'body text on page', HARD],
  ['muted', 'surface', 4.5, 'meta text on card', HARD],
  ['muted', 'canvas', 4.5, 'meta text on page', HARD],
  ['border', 'surface', 3.0, 'card border (decorative, non-gated)', INFO],
];

const hardFailures = [];
const advisories = [];
let hardScored = 0;

for (const [themeId, roles] of byTheme) {
  for (const mode of ['light', 'dark']) {
    for (const [fgRole, bgBase, min, label, tier] of pairSpecs) {
      const fg = eff(roles, `${fgRole}-${mode}`, mode);
      const bg = eff(roles, bgBase === 'canvas' ? `canvas-${mode}` : `${bgBase}-${mode}`, mode);
      if (!fg || !bg) continue;
      const ratio = getGdsExactContrastRatio(rgb(fg), rgb(bg));
      if (tier === HARD) {
        hardScored += 1;
        if (ratio < min) hardFailures.push({ themeId, mode, label, ratio: +ratio.toFixed(4), min });
      } else if (tier === ADVISORY && ratio < min) {
        advisories.push({ themeId, mode, label, ratio: +ratio.toFixed(4), min });
      }
    }
  }
}

const theme = createRequire(import.meta.url)('@sovereignsquad/gds-theme/server');
const rootValues = rootRoleValues(readFileSync(new URL('../packages/gds-theme/styles.css', import.meta.url), 'utf8'));
const laneRows = themeLanes(theme).flatMap((lane) => scoreThemeLane(lane, rootValues, getGdsExactContrastRatio));
if (!laneRows.length) {
  console.error('Token contrast scoring failed — no theme lane pair was scored.');
  process.exit(1);
}
for (const row of laneRows) {
  if (row.ratio < 4.5) {
    hardFailures.push({ themeId: row.lane, mode: row.scheme, label: `${row.role} on ${row.surface} (${row.foreground} on ${row.background})`, ratio: +row.ratio.toFixed(4), min: 4.5 });
  }
}

if (advisories.length) {
  console.warn(`Contrast scoring advisories (${advisories.length}) — secondary meta-on-page pairs below 4.5:1 (tracked, not release-blocking):`);
  for (const a of advisories) console.warn(`  - ${a.themeId}/${a.mode} ${a.label}: ${a.ratio}:1 (target ${a.min}:1)`);
}

if (hardFailures.length) {
  console.error('Token contrast scoring failed — readable-text pairs below WCAG AA 4.5:1:');
  for (const f of hardFailures) console.error(`  - ${f.themeId}/${f.mode} ${f.label}: ${f.ratio}:1 (need ${f.min}:1)`);
  process.exit(1);
}

console.log(
  `Token contrast scoring passed: ${hardScored} readable-text fg/bg pairs across ${byTheme.size} themes meet WCAG AA 4.5:1; ${laneRows.length} text-role pairs across ${themeLanes(theme).length} theme lanes do too` +
    (advisories.length ? ` (${advisories.length} secondary meta-on-page advisories reported above)` : '') +
    '.',
);
