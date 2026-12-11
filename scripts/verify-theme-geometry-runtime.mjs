// A theme's declared geometry is what renders. Checked in a browser against the built playground.
//
// For every theme preset, /foundations renders GdsThemeGeometryReference, which measures real
// components (radius, spacing steps and space roles, the size of every control at every size step, text sizes, h1–h4 size, line height and weight, font families, text treatments, strokes and disclosure framing) against the tokens the
// active theme declares. This gate reads those rows and adds the shell: header height against
// --gds-layout-header-height (or -header-height-tall for a tall header), sidebar width against
// --gds-layout-sidebar-width (or -rail-width for an icon rail), and the preset's layout structure
// (navigation placement and sidebar style, header alignment, content width) against where the
// navigation, brand and content column actually render.
//
// Every preset is also measured in the dark scheme (`<preset>:dark`, rows and shell). Phone scopes
// (`<preset>:phone`, 390px wide) check the phone navigation: a `bottom-bar` preset renders its
// navigation in a bar on the bottom edge at --gds-layout-bottom-bar-height with a safe-area inset
// and no menu toggle; any other preset keeps the toggle. RTL scopes (`<preset>:rtl`) load the
// Arabic locale and check that the navigation column sits on the mirrored side.
//
// The theme card wall on /themes is checked last: every card's radius and title typeface must
// equal what its own preset declares when that preset runs the whole page (measured in the
// preset's light scope), not what the page's preset declares.
//
// The `canary` scope loads the default preset with every checked token overridden to an
// off-scale value, so a component that ignores a token fails even when no preset changes it.
// The `density-compact` and `density-spacious` scopes load the default preset under the
// `structured` and `soft` style profiles, so every row is also checked at the other densities.
//
// Each preset must also declare geometry that differs from the default preset somewhere
// (`identity`).
//
// Failures are compared with scripts/theme-geometry.baseline.mjs: an unlisted failure fails the
// gate, and a listed failure that no longer occurs fails it until its entry is removed.
// The result is written to audit/theme-geometry-runtime.json.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import {
  createCdpClient, evaluate, launchBrowser, startPreviewServer, wait,
} from './lib/browser-runtime.mjs';
import { THEME_GEOMETRY_KNOWN_FAILURES } from './theme-geometry.baseline.mjs';

const { getGdsThemePresets, getGdsFontLanes, getGdsThemeLayoutStructure } = await import('../packages/gds-theme/dist/index.mjs');

const baseUrl = (process.env.GDS_A11Y_BASE_URL ?? 'http://127.0.0.1:4173/general-design-system').replace(/\/$/, '');
const ownsPreviewServer = !process.env.GDS_A11Y_BASE_URL;
const STORAGE_KEY = 'gds-reference-theme-selection';
const TOLERANCE_PX = 0.5;

const presets = getGdsThemePresets().map((preset) => preset.id);
if (presets.length === 0) {
  console.error('No theme presets found — refusing to pass vacuously.');
  process.exit(1);
}

const firstFamily = (stack) => stack.split(',')[0].trim().replace(/^['"]|['"]$/g, '').toLowerCase();
// A lane whose body and heading families both differ from the default lane's, so neither font check passes by coincidence.
const defaultLane = getGdsFontLanes().find((lane) => lane.id === 'inter');
const canaryLane = getGdsFontLanes().find((lane) => firstFamily(lane.body) !== firstFamily(defaultLane.body) && firstFamily(lane.heading) !== firstFamily(defaultLane.heading));
const CANARY_TOKENS = {
  '--gds-radius-xs': '3px', '--gds-radius-sm': '5px', '--gds-radius-md': '7px', '--gds-radius-lg': '11px', '--gds-radius-xl': '13px',
  '--gds-radius-button': '6px', '--gds-radius-input': '9px', '--gds-radius-card': '19px',
  '--gds-space-3xs': '3px', '--gds-space-2xs': '5px', '--gds-space-xs': '7px', '--gds-space-sm': '9px', '--gds-space-md': '15px', '--gds-space-lg': '21px', '--gds-space-xl': '27px', '--gds-space-2xl': '41px', '--gds-space-3xl': '57px',
  // Space roles get values off every step, so a component reading a step instead of its role fails.
  '--gds-space-card-padding': '17px', '--gds-space-panel-padding': '19px', '--gds-space-pill-padding': '11px',
  '--gds-space-section-gap': '23px', '--gds-space-stack-gap': '13px', '--gds-space-inline-gap': '29px', '--gds-space-grid-gap': '31px',
  '--gds-space-form-row-gap': '25px', '--gds-space-list-item-padding': '14px', '--gds-space-page-gutter': '33px', '--gds-space-text-gap': '8px',
  '--gds-control-height-xs': '34px', '--gds-control-height-sm': '40px', '--gds-control-height-md': '48px', '--gds-control-height-lg': '56px', '--gds-control-height-xl': '64px',
  '--gds-control-padding-x-xs': '13px', '--gds-control-padding-x-sm': '17px', '--gds-control-padding-x-md': '21px', '--gds-control-padding-x-lg': '25px', '--gds-control-padding-x-xl': '31px',
  '--gds-control-font-size-xs': '12px', '--gds-control-font-size-sm': '14px', '--gds-control-font-size-md': '18px', '--gds-control-font-size-lg': '20px', '--gds-control-font-size-xl': '24px',
  '--gds-control-icon-size-xs': '13px', '--gds-control-icon-size-sm': '15px', '--gds-control-icon-size-md': '17px', '--gds-control-icon-size-lg': '19px', '--gds-control-icon-size-xl': '21px',
  '--gds-control-gap-xs': '5px', '--gds-control-gap-sm': '7px', '--gds-control-gap-md': '9px', '--gds-control-gap-lg': '11px', '--gds-control-gap-xl': '13px',
  '--gds-control-scale-xs': '1.2', '--gds-control-scale-sm': '1.2', '--gds-control-scale-md': '1.2', '--gds-control-scale-lg': '1.2', '--gds-control-scale-xl': '1.2',
  '--gds-font-size-xs': '11px', '--gds-font-size-sm': '13px', '--gds-font-size-md': '17px', '--gds-font-size-lg': '19px', '--gds-font-size-xl': '23px',
  '--gds-font-family-body': canaryLane.body, '--gds-font-family-display': canaryLane.heading,
  '--gds-heading-h1-size': '37px', '--gds-heading-h2-size': '29px', '--gds-heading-h3-size': '23px', '--gds-heading-h4-size': '19px',
  '--gds-heading-h1-line-height': '1.07', '--gds-heading-h2-line-height': '1.13', '--gds-heading-h3-line-height': '1.27', '--gds-heading-h4-line-height': '1.33',
  '--gds-heading-h1-weight': '300', '--gds-heading-h2-weight': '400', '--gds-heading-h3-weight': '500', '--gds-heading-h4-weight': '200',
  '--gds-type-heading-transform': 'lowercase', '--gds-type-button-transform': 'capitalize', '--gds-type-button-weight': '300',
  '--gds-type-label-transform': 'uppercase', '--gds-type-label-weight': '800', '--gds-type-overline-transform': 'lowercase',
  '--gds-stroke-width': '3px', '--gds-stroke-style': 'dotted', '--gds-stroke-width-control': '3px', '--gds-stroke-style-control': 'dashed',
  '--gds-stroke-width-divider': '4px', '--gds-stroke-style-divider': 'dotted', '--gds-disclosure-rule-width': '3px', '--gds-disclosure-radius': '13px',
  '--gds-primary-action-border-width': '4px',
  '--gds-layout-header-height': '81px', '--gds-layout-sidebar-width': '301px',
  '--gds-layout-header-height-tall': '87px', '--gds-layout-rail-width': '67px', '--gds-layout-bottom-bar-height': '59px',
};
const canaryCss = `:root, :root[data-gds-theme-preset] { ${Object.entries(CANARY_TOKENS).map(([name, value]) => `${name}: ${value} !important;`).join(' ')} }`;

const selectionScript = (preset, styleProfile, colorScheme = 'light', locale = null) => `try { localStorage.setItem(${JSON.stringify(STORAGE_KEY)}, ${JSON.stringify(JSON.stringify({ preset, colorScheme, ...(styleProfile ? { styleProfile } : {}) }))});${locale ? ` localStorage.setItem('gds-reference-locale', ${JSON.stringify(locale)});` : ` localStorage.removeItem('gds-reference-locale');`} } catch {}`;
// The default preset under a compact and a spacious density, through the style profiles that set them.
const DENSITY_SCOPES = [
  { scope: 'density-compact', styleProfile: 'structured' },
  { scope: 'density-spacious', styleProfile: 'soft' },
];
const canaryScript = `(() => {
  const add = () => { const style = document.createElement('style'); style.setAttribute('data-gds-geometry-canary', ''); style.textContent = ${JSON.stringify(canaryCss)}; (document.head ?? document.documentElement).appendChild(style); };
  if (document.head) add(); else document.addEventListener('DOMContentLoaded', add, { once: true });
})()`;

const MEASURE = `(() => {
  const root = document.querySelector('[data-gds-theme-geometry-reference]');
  if (!root || root.dataset.measured !== 'true') return null;
  const rows = [...root.querySelectorAll('[data-gds-geometry-row]')].map((row) => ({
    id: row.dataset.gdsGeometryRow, declared: row.dataset.declared ?? null, rendered: row.dataset.rendered ?? null, match: row.dataset.match === 'true',
  }));
  const rootStyle = getComputedStyle(document.documentElement);
  const resolve = (name, property, host = document.body) => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;' + property + ':var(' + name + ')';
    host.appendChild(probe);
    const box = probe.getBoundingClientRect();
    probe.remove();
    return property === 'height' ? box.height : box.width;
  };
  const header = document.querySelector('header');
  const visible = (element) => { if (!element) return false; const box = element.getBoundingClientRect(); const style = getComputedStyle(element); return box.width > 0 && box.height > 0 && style.display !== 'none' && style.visibility !== 'hidden'; };
  const topNav = document.querySelector('[data-gds-top-navigation]');
  const topBox = topNav ? topNav.getBoundingClientRect() : null;
  const bottomBar = document.querySelector('[data-gds-bottom-bar]');
  const bottomBox = bottomBar ? bottomBar.getBoundingClientRect() : null;
  const nav = document.querySelector('nav');
  const shellRoot = document.querySelector('[data-gds-navigation]');
  const region = document.querySelector('.mantine-AppShell-navbar, .mantine-AppShell-aside');
  const main = document.querySelector('.mantine-AppShell-main');
  const regionBox = region ? region.getBoundingClientRect() : null;
  const mainBox = main ? main.getBoundingClientRect() : null;
  const docsHeader = document.querySelector('[data-gds-docs-shell-header]');
  const brandRow = document.querySelector('[data-gds-docs-shell-brand-row]');
  const content = document.querySelector('[data-gds-docs-shell-content]');
  const headerBox = docsHeader ? docsHeader.getBoundingClientRect() : null;
  const brandBox = brandRow ? brandRow.getBoundingClientRect() : null;
  const contentWidths = {};
  // Mantine declares --container-size-* on the container element, not on :root.
  for (const size of ['sm', 'md', 'xl']) contentWidths[size] = content ? resolve('--container-size-' + size, 'width', content) : null;
  const structure = {
    navigation: shellRoot ? shellRoot.getAttribute('data-gds-navigation') : null,
    navVisible: Boolean(regionBox && regionBox.width > 0 && regionBox.right > 0 && regionBox.left < window.innerWidth),
    navSide: regionBox && mainBox ? (regionBox.left + regionBox.width / 2 < mainBox.left + mainBox.width / 2 ? 'left' : 'right') : null,
    dir: document.documentElement.getAttribute('dir') || 'ltr',
    topNav: topBox ? { visible: visible(topNav), top: topBox.top, headerBottom: header ? header.getBoundingClientRect().bottom : null, horizontal: topNav.getAttribute('data-gds-nav-orientation') === 'horizontal' } : null,
    bottomBar: bottomBox ? { visible: visible(bottomBar), bottom: bottomBox.bottom, height: bottomBox.height, viewport: window.innerHeight, insetStyle: (bottomBar.getAttribute('style') || '').includes('safe-area-inset-bottom'), hasNav: Boolean(bottomBar.querySelector('a[href], button')) } : null,
    menuToggle: [...(header ? header.querySelectorAll('.mantine-Burger-root') : [])].some(visible),
    headerAlign: docsHeader ? docsHeader.getAttribute('data-gds-header-align') : null,
    brandOffset: headerBox && brandBox ? Math.abs((brandBox.left + brandBox.width / 2) - (headerBox.left + headerBox.width / 2)) : null,
    contentWidth: content ? content.getBoundingClientRect().width : null,
    contentAvailable: content && content.parentElement ? content.parentElement.getBoundingClientRect().width - parseFloat(getComputedStyle(content.parentElement).paddingLeft) - parseFloat(getComputedStyle(content.parentElement).paddingRight) : null,
    contentWidths,
  };
  return {
    structure,
    preset: document.documentElement.getAttribute('data-gds-theme-preset'),
    rows,
    tokens: {
      header: resolve('--gds-layout-header-height', 'height'),
      headerTall: resolve('--gds-layout-header-height-tall', 'height'),
      sidebar: resolve('--gds-layout-sidebar-width', 'width'),
      rail: resolve('--gds-layout-rail-width', 'width'),
      bottomBar: resolve('--gds-layout-bottom-bar-height', 'height'),
    },
    rendered: {
      header: header ? header.getBoundingClientRect().height : null,
      sidebar: regionBox ? regionBox.width : nav ? nav.getBoundingClientRect().width : null,
    },
    canary: Boolean(document.querySelector('[data-gds-geometry-canary]')),
    fingerprint: {
      radiusCard: resolve('--gds-radius-card', 'width'),
      display: rootStyle.getPropertyValue('--gds-font-family-display').split(',')[0].trim().replace(/^['"]|['"]$/g, '').toLowerCase(),
    },
    declaredSignature: rows.map((row) => row.declared).join('|') + '|' + ['header-height', 'header-height-tall', 'sidebar-width', 'rail-width', 'grid-columns'].map((name) => rootStyle.getPropertyValue('--gds-layout-' + name).trim()).join('|'),
  };
})()`;

async function measureScope(client, { preset, canary, styleProfile, colorScheme, locale, phone }) {
  const scripts = [selectionScript(preset, styleProfile, colorScheme, locale), ...(canary ? [canaryScript] : [])];
  if (phone) await client.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const ids = [];
  for (const source of scripts) {
    const { identifier } = await client.send('Page.addScriptToEvaluateOnNewDocument', { source });
    ids.push(identifier);
  }
  await client.send('Page.navigate', { url: `${baseUrl}/foundations` });
  let result = null;
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline && !result) {
    await wait(250);
    try {
      result = await evaluate(client, MEASURE);
    } catch {
      result = null;
    }
  }
  if (result) {
    await evaluate(client, 'document.fonts.ready.then(() => new Promise((resolve) => setTimeout(resolve, 300)))');
    result = await evaluate(client, MEASURE);
  }
  for (const identifier of ids) await client.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  if (phone) await client.send('Emulation.clearDeviceMetricsOverride');
  return result;
}

const CARD_WALL = `(() => {
  const wall = document.querySelector('[data-gds-theme-card-wall]');
  if (!wall) return null;
  const more = wall.parentElement ? [...wall.parentElement.querySelectorAll('button[aria-expanded="false"]')].find((button) => !wall.contains(button)) : null;
  if (more) { more.click(); return { expanding: true }; }
  const firstFamily = (stack) => stack.split(',')[0].trim().replace(/^['"]|['"]$/g, '').toLowerCase();
  return {
    role: wall.getAttribute('role'),
    page: document.documentElement.getAttribute('data-gds-theme-preset'),
    cards: [...wall.querySelectorAll('[data-gds-theme-card]')].map((card) => {
      const title = card.querySelector('h3');
      const radio = card.querySelector('[role="radio"]');
      return {
        id: card.getAttribute('data-gds-theme-card'),
        radius: parseFloat(getComputedStyle(card).borderTopLeftRadius),
        display: title ? firstFamily(getComputedStyle(title).fontFamily) : null,
        checked: radio ? radio.getAttribute('aria-checked') : null,
      };
    }),
  };
})()`;

async function checkCardWall(client, fingerprints) {
  const { identifier } = await client.send('Page.addScriptToEvaluateOnNewDocument', { source: selectionScript('default') });
  await client.send('Page.navigate', { url: `${baseUrl}/themes` });
  let result = null;
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline && !(result && result.cards)) {
    await wait(250);
    try {
      result = await evaluate(client, CARD_WALL);
    } catch {
      result = null;
    }
  }
  await client.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  if (!result || !result.cards) {
    problems.push('card wall: the theme card wall did not render on /themes.');
    return;
  }
  await evaluate(client, 'document.fonts.ready.then(() => new Promise((resolve) => setTimeout(resolve, 300)))');
  result = await evaluate(client, CARD_WALL);
  if (result.role !== 'radiogroup') problems.push(`card wall: role is "${result.role}", expected radiogroup.`);
  if (result.cards.length !== presets.length) problems.push(`card wall: ${result.cards.length} cards for ${presets.length} presets.`);
  const checked = result.cards.filter((card) => card.checked === 'true').map((card) => card.id);
  if (checked.length !== 1 || checked[0] !== result.page) problems.push(`card wall: checked ${checked.join(', ') || 'nothing'}, the page runs ${result.page}.`);
  for (const card of result.cards) {
    const own = fingerprints[card.id];
    if (!own) {
      problems.push(`card wall: no light-scope measurement for ${card.id}.`);
      continue;
    }
    if (Math.abs(card.radius - own.radiusCard) > TOLERANCE_PX || card.display !== own.display) {
      addFailure(`card:${card.id}`, 'cardWall.ownTokens', `rendered radius ${card.radius}px and ${card.display}, its preset declares ${own.radiusCard}px and ${own.display}`);
    }
  }
  report['card-wall'] = [...(failures.get('cardWall.ownTokens') ?? new Map()).keys()];
}

const server = await startPreviewServer({ ownsPreviewServer, baseUrl, verificationLabel: 'theme-geometry' });
const session = await launchBrowser({
  tmpPrefix: 'gds-theme-geometry-',
  portBase: 9560,
  portRange: 100,
  windowSize: '1440,900',
  verificationLabel: 'theme-geometry',
  unrefBrowser: true,
});

const problems = [];
const failures = new Map();
const report = {};
const addFailure = (scope, check, detail) => {
  if (!failures.has(check)) failures.set(check, new Map());
  failures.get(check).set(scope, detail);
};

try {
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  const structures = Object.fromEntries(presets.map((preset) => [preset, getGdsThemeLayoutStructure(preset)]));
  // The first preset that declares a navigation value, so the canary also renders the tall header and the rail.
  const presetWith = (test) => presets.find((preset) => test(structures[preset]));
  const canaryStructures = [
    ['canary-tall', presetWith((structure) => structure.headerStyle === 'tall')],
    ['canary-rail', presetWith((structure) => structure.sidebarStyle === 'rail' && structure.navigation !== 'drawer' && structure.navigation !== 'top')],
  ];
  // RTL: one preset per side the column can render on.
  const rtlPresets = [...new Set(['default', presetWith((structure) => structure.navigation === 'sidebar-end' && structure.sidebarStyle === 'full')].filter(Boolean))];
  const scopes = [
    ...presets.map((preset) => ({ scope: preset, preset, canary: false })),
    ...presets.map((preset) => ({ scope: `${preset}:dark`, preset, canary: false, colorScheme: 'dark', kind: 'scheme' })),
    ...presets.map((preset) => ({ scope: `${preset}:phone`, preset, canary: false, phone: true, kind: 'phone' })),
    ...rtlPresets.map((preset) => ({ scope: `${preset}:rtl`, preset, canary: false, locale: 'ar', kind: 'rtl' })),
    ...DENSITY_SCOPES.map(({ scope, styleProfile }) => ({ scope, preset: 'default', canary: false, styleProfile })),
    { scope: 'canary', preset: 'default', canary: true },
    ...canaryStructures.filter(([, preset]) => preset).map(([scope, preset]) => ({ scope, preset, canary: true })),
  ];
  for (const [scope, preset] of canaryStructures) if (!preset) problems.push(`${scope}: no preset declares the structure this canary needs.`);
  if (!presets.some((preset) => structures[preset].phoneNavigation === 'bottom-bar')) problems.push('phone: no preset declares a bottom bar, so the bottom bar is unchecked.');
  const signatures = {};
  const fingerprints = {};
  for (const { scope, preset, canary, styleProfile, colorScheme, locale, phone, kind } of scopes) {
    const result = await measureScope(client, { preset, canary, styleProfile, colorScheme, locale, phone });
    if (!result) {
      problems.push(`${scope}: GdsThemeGeometryReference did not finish measuring on /foundations.`);
      continue;
    }
    if (result.preset !== preset) problems.push(`${scope}: the page applied preset "${result.preset}", expected "${preset}".`);
    if (canary && !result.canary) problems.push(`${scope}: the token override stylesheet was not applied.`);
    const declared = structures[preset] ?? getGdsThemeLayoutStructure(preset);
    const rendered = result.structure;
    const checkStructure = (check, ok, detail) => { if (!ok) addFailure(scope, `layout.structure.${check}`, detail); };
    if (kind === 'phone') {
      if (declared.phoneNavigation === 'bottom-bar') {
        const bar = rendered.bottomBar;
        checkStructure('phoneNavigation', Boolean(bar && bar.visible && bar.hasNav && bar.insetStyle && Math.abs(bar.bottom - bar.viewport) <= 1
          && Math.abs(bar.height - result.tokens.bottomBar) <= TOLERANCE_PX && !rendered.menuToggle),
        `declared bottom-bar, rendered ${bar ? `bar ${bar.height}px (token ${result.tokens.bottomBar}px) ending ${bar.viewport - bar.bottom}px above the bottom edge, nav ${bar.hasNav}, safe-area inset ${bar.insetStyle}` : 'no bottom bar'}, menu toggle ${rendered.menuToggle}`);
      } else {
        checkStructure('phoneNavigation', !rendered.bottomBar && rendered.menuToggle,
          `declared ${declared.phoneNavigation}, rendered ${rendered.bottomBar ? 'a bottom bar' : 'no bottom bar'}, menu toggle ${rendered.menuToggle}`);
      }
    } else {
      if (result.rows.length === 0) problems.push(`${scope}: no geometry rows rendered.`);
      if (kind !== 'rtl') {
        for (const row of result.rows) {
          if (row.declared === null) problems.push(`${scope}: ${row.id} was not measured.`);
          else if (!row.match) addFailure(scope, row.id, `declared ${row.declared}, rendered ${row.rendered}`);
        }
      }
      const atTop = declared.navigation === 'top';
      const shell = {
        header: { declared: declared.headerStyle === 'tall' ? result.tokens.headerTall : result.tokens.header, rendered: result.rendered.header },
        ...(atTop ? {} : { sidebar: { declared: declared.sidebarStyle === 'rail' ? result.tokens.rail : result.tokens.sidebar, rendered: result.rendered.sidebar } }),
      };
      result.shell = shell;
      for (const [name, { declared: size, rendered: box }] of Object.entries(shell)) {
        if (box === null) problems.push(`${scope}: shell ${name} not found.`);
        else if (Math.abs(size - box) > TOLERANCE_PX) addFailure(scope, `layout.${name}`, `declared ${size}px, rendered ${box}px`);
      }
      const rtl = rendered.dir === 'rtl';
      if (kind === 'rtl' && !rtl) problems.push(`${scope}: the Arabic locale did not set dir="rtl".`);
      const expectedSide = (declared.navigation === 'sidebar-end') !== rtl ? 'right' : 'left';
      const collapsed = declared.navigation === 'drawer' || declared.sidebarStyle === 'hidden';
      checkStructure('navigation', rendered.navigation === declared.navigation && (atTop
        ? Boolean(rendered.topNav && rendered.topNav.visible && rendered.topNav.horizontal && rendered.topNav.top >= (rendered.topNav.headerBottom ?? 0) - 1) && !rendered.navVisible
        : collapsed ? !rendered.navVisible : rendered.navVisible && rendered.navSide === expectedSide),
      `declared ${declared.navigation} (${declared.sidebarStyle}, ${rtl ? 'rtl' : 'ltr'}), rendered ${rendered.navigation} (column visible ${rendered.navVisible}, side ${rendered.navSide}, top band ${rendered.topNav ? rendered.topNav.visible : 'none'})`);
      checkStructure('headerAlign', rendered.headerAlign === declared.headerAlign && (declared.headerAlign !== 'center' || (rendered.brandOffset ?? Infinity) <= 2),
        `declared ${declared.headerAlign}, rendered ${rendered.headerAlign} (brand ${rendered.brandOffset}px off centre)`);
      const expectedWidth = declared.contentWidth === 'full' || declared.contentWidth === 'auto'
        ? rendered.contentAvailable
        : Math.min(rendered.contentAvailable ?? Infinity, rendered.contentWidths[{ narrow: 'sm', standard: 'md', wide: 'xl' }[declared.contentWidth]]);
      checkStructure('contentWidth', rendered.contentWidth !== null && Math.abs(rendered.contentWidth - expectedWidth) <= 1,
        `declared ${declared.contentWidth} (${expectedWidth}px), rendered ${rendered.contentWidth}px`);
      if (!canary && !kind) signatures[scope] = result.declaredSignature + '|' + JSON.stringify(declared);
      if (!canary && !kind && !styleProfile) fingerprints[preset] = result.fingerprint;
    }
    report[scope] = (kind === 'phone' || kind === 'rtl' ? [] : result.rows.filter((row) => !row.match).map((row) => row.id))
      .concat(Object.entries(result.shell ?? {}).filter(([, v]) => v.rendered !== null && Math.abs(v.declared - v.rendered) > TOLERANCE_PX).map(([name]) => `layout.${name}`))
      .concat([...failures].filter(([check, scopes]) => check.startsWith('layout.structure.') && scopes.has(scope)).map(([check]) => check));
  }
  for (const { scope } of DENSITY_SCOPES) {
    if (signatures[scope] !== undefined && signatures[scope] === signatures.default) problems.push(`${scope}: the style profile left every declared size at the default density.`);
  }
  for (const preset of presets) {
    if (preset !== 'default' && signatures[preset] !== undefined && signatures[preset] === signatures.default) {
      addFailure(preset, 'identity', 'declares the same geometry as the default preset');
      report[preset].push('identity');
    }
  }
  await checkCardWall(client, fingerprints);
  await client.close();
} finally {
  await session.close();
  if (server) await server.kill();
}

// An entry's `scopes` may be keyed by @mantine/core major version where the versions render differently.
const mantineMajor = String(JSON.parse(readFileSync('node_modules/@mantine/core/package.json', 'utf8')).version.split('.')[0]);
const baseline = THEME_GEOMETRY_KNOWN_FAILURES.map((entry) => {
  if (entry.scopes === '*' || Array.isArray(entry.scopes)) return entry;
  const scopes = entry.scopes[mantineMajor];
  if (!scopes) throw new Error(`theme-geometry.baseline.mjs: ${entry.check} has no scopes for Mantine ${mantineMajor}.`);
  return { ...entry, scopes };
}).filter((entry) => entry.scopes === '*' || entry.scopes.length > 0);
const known = new Map(baseline.map((entry) => [entry.check, entry]));
for (const [check, scopes] of failures) {
  const entry = known.get(check);
  for (const [scope, detail] of scopes) {
    if (!entry || (entry.scopes !== '*' && !entry.scopes.includes(scope))) problems.push(`${scope}: ${check} ${detail}.`);
  }
}
for (const entry of baseline) {
  const scopes = failures.get(entry.check);
  if (!scopes) problems.push(`baseline: ${entry.check} (#${entry.issue}) no longer fails; remove its entry.`);
  else if (entry.scopes !== '*') {
    for (const scope of entry.scopes) if (!scopes.has(scope)) problems.push(`baseline: ${entry.check} no longer fails in ${scope} (#${entry.issue}); remove it from the entry.`);
  }
}

mkdirSync('audit', { recursive: true });
const sorted = Object.fromEntries(Object.keys(report).sort().map((scope) => [scope, [...report[scope]].sort()]));
writeFileSync('audit/theme-geometry-runtime.json', `${JSON.stringify({ tolerancePx: TOLERANCE_PX, failing: sorted }, null, 2)}\n`);

const total = [...failures.values()].reduce((sum, scopes) => sum + scopes.size, 0);
if (problems.length > 0) {
  console.error(`Theme geometry runtime verification failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`Theme geometry runtime verification passed: ${presets.length} presets in light, dark and at phone width, ${Object.keys(report).filter((scope) => scope.endsWith(':rtl')).length} RTL scopes, ${DENSITY_SCOPES.length} density scopes and ${Object.keys(report).filter((scope) => scope.startsWith('canary')).length} canary scopes; ${total} known failures across ${failures.size} checks, all listed in scripts/theme-geometry.baseline.mjs.`);
process.exit(0);
