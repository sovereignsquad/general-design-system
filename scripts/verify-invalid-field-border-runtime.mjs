// The border of an invalid field takes the danger role in every theme (#1318). Checked in Chrome.
//
// Renders every kind of field with react-dom/server from the built packages, once valid and once
// invalid, with Mantine's stylesheet, packages/gds-theme/styles.css and one preset's document. For
// no preset and for every registered preset, in light, dark and forced colours, inside and outside
// an owned-contrast surface, it reads the computed border and fails when:
//
// - an invalid field, at rest or in focus, does not have the colour of `--gds-state-danger`
//   (Highlight in forced colours);
// - a valid field has it at rest;
// - a field marked only with `aria-invalid`, as `FormField` marks one, does not have it;
// - outside forced colours, that colour is below 3:1 on the field, or on the page where the field has a fill of its own.
//
// Needs the packages built first (npm run build).
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import * as Mantine from '@mantine/core';
import { createCdpClient, evaluate, launchBrowser, waitForCondition } from './lib/browser-runtime.mjs';

const ROOT = process.cwd();
const gdsStyles = join(ROOT, 'packages/gds-theme/styles.css');
const mantineStyles = join(ROOT, 'node_modules/@mantine/core/styles.css');
const dist = (name, entry) => join(ROOT, `packages/${name}/dist/${entry}.mjs`);

for (const path of [gdsStyles, mantineStyles, dist('gds-theme', 'index'), dist('gds-core', 'client'), dist('gds-admin', 'client')]) {
  if (!existsSync(path)) {
    console.error(`${path} is missing; run npm run build first.`);
    process.exit(1);
  }
}

const { GdsProvider, getGdsThemePresetDocument, getGdsThemePresets } = await import(dist('gds-theme', 'index'));
const core = await import(dist('gds-core', 'client'));
const admin = await import(dist('gds-admin', 'client'));

const label = 'Field';
const data = ['One', 'Two'];
const noop = () => {};
const native = (tag, props) => (invalid) => h(tag, { 'aria-label': label, 'aria-invalid': invalid || undefined, ...props });
const mantine = (name, props = {}) => (invalid) => h(Mantine[name], { label, error: invalid, ...props });

const FIELDS = {
  TextInput: mantine('TextInput'),
  Textarea: mantine('Textarea'),
  PasswordInput: mantine('PasswordInput'),
  NumberInput: mantine('NumberInput'),
  JsonInput: mantine('JsonInput'),
  ColorInput: mantine('ColorInput'),
  FileInput: mantine('FileInput'),
  NativeSelect: mantine('NativeSelect', { data }),
  Select: mantine('Select', { data }),
  Autocomplete: mantine('Autocomplete', { data }),
  MultiSelect: mantine('MultiSelect', { data }),
  TagsInput: mantine('TagsInput'),
  PinInput: (invalid) => h(Mantine.PinInput, { error: invalid }),
  'TextInput filled': mantine('TextInput', { variant: 'filled' }),
  Checkbox: mantine('Checkbox'),
  'Checkbox checked': mantine('Checkbox', { defaultChecked: true }),
  Radio: mantine('Radio', { name: 'radio' }),
  Switch: mantine('Switch'),
  GdsOneTimeCodeInput: (invalid) => h(core.GdsOneTimeCodeInput, { error: invalid }),
  GdsDateInput: (invalid) => h(core.GdsDateInput, { label, value: '', onChange: noop, error: invalid || undefined }),
  UploadDropzone: (invalid) => h(core.UploadDropzone, { title: label, invalid }),
  AdminTextInput: (invalid) => h(admin.AdminTextInput, { label, value: '', onChange: noop, error: invalid ? 'Wrong' : undefined }),
  AdminTextarea: (invalid) => h(admin.AdminTextarea, { label, value: '', onChange: noop, error: invalid ? 'Wrong' : undefined }),
  AdminSelect: (invalid) => h(admin.AdminSelect, { label, value: null, data, onChange: noop, error: invalid ? 'Wrong' : undefined }),
  'native input': native('input'),
  'native input[type=number]': native('input', { type: 'number' }),
  'native select': native('select'),
  'native textarea': native('textarea'),
  'native checkbox': native('input', { type: 'checkbox' }),
  'native radio': native('input', { type: 'radio' }),
};

const SURFACES = { page: {}, 'owned contrast': { 'data-gds-owned-contrast': '' } };

function renderDocument(preset, scheme) {
  const document = preset ? getGdsThemePresetDocument(preset, { colorScheme: scheme }) : null;
  const probes = Object.entries(SURFACES).flatMap(([surface, attributes]) => Object.entries(FIELDS).map(([field, render]) =>
    h('div', { key: `${surface} ${field}`, 'data-probe': field, 'data-surface': surface, ...attributes },
      ['valid', 'invalid', 'aria'].map((state) => h('div', { key: state, 'data-state': state }, render(state === 'invalid'))))));
  return `<!doctype html>${renderToString(
    h('html', { lang: 'en', ...(document?.htmlAttributes ?? { 'data-mantine-color-scheme': scheme }) },
      h('head', null,
        h('link', { rel: 'stylesheet', href: `file://${mantineStyles}` }),
        h('link', { rel: 'stylesheet', href: `file://${gdsStyles}` }),
        h('style', { dangerouslySetInnerHTML: { __html: `${document?.css ?? ''}\n*, *::before, *::after { transition: none !important; }` } })),
      h('body', null, h(GdsProvider, { ...(document ? { theme: document.theme } : {}), defaultColorScheme: scheme }, probes))),
  )}`;
}

const MEASURE = (forced) => `(() => {
  const context = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  const flatten = (...colors) => {
    for (const color of colors) { context.fillStyle = color; context.fillRect(0, 0, 1, 1); }
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };
  const luminance = (rgb) => rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  const resolve = (host, value) => {
    const span = host.appendChild(document.createElement('span'));
    span.style.cssText = 'forced-color-adjust: none; color: ' + value;
    const color = getComputedStyle(span).color;
    span.remove();
    return color;
  };
  const control = (host) => host.querySelector('.mantine-Switch-track') ?? host.querySelector('.mantine-Input-input') ?? host.querySelector('[data-gds-upload-dropzone]') ?? host.querySelector('input:not([type="hidden"]), select, textarea');
  const edge = (element) => {
    const style = getComputedStyle(element);
    // A native box and a switch are marked with an outline.
    const outlined = element.matches('.mantine-Switch-track, input:is([type="checkbox"], [type="radio"]):not([class*="mantine-"])');
    return outlined
      ? { width: style.outlineStyle === 'none' ? 0 : parseFloat(style.outlineWidth), color: style.outlineColor, outlined }
      : { width: parseFloat(style.borderTopWidth), color: style.borderTopColor };
  };
  const problems = [];
  let measured = 0;
  for (const probe of document.querySelectorAll('[data-probe]')) {
    const name = probe.dataset.probe + ' on ' + probe.dataset.surface;
    const [valid, invalid, aria] = ['valid', 'invalid', 'aria'].map((state) => probe.querySelector('[data-state="' + state + '"]'));
    const expected = resolve(probe, ${forced ? "'Highlight'" : "'var(--gds-state-danger)'"});
    const labelable = 'input:not([type="hidden"]), select, textarea, button';
    [control(aria), ...aria.querySelectorAll(labelable)].find((node) => node.matches(labelable)).setAttribute('aria-invalid', 'true');
    // The dropzone sets its border from its own state, not from the attribute.
    const states = { invalid, ...(probe.dataset.probe === 'UploadDropzone' ? {} : { 'aria-invalid': aria }) };
    const rest = edge(control(valid));
    if (rest.width > 0 && rest.color === expected) problems.push(name + ': a valid field has the error colour');
    for (const [state, host] of Object.entries(states)) {
      const element = control(host);
      const seen = edge(element);
      measured += 1;
      if (!(seen.width > 0) || seen.color !== expected) problems.push(name + ', ' + state + ': border ' + seen.width + 'px ' + seen.color + ', expected ' + expected);
      if (!${forced}) {
        const themed = document.documentElement.hasAttribute('data-gds-theme-preset');
        const page = themed ? resolve(probe, 'var(--gds-vibe-canvas)') : getComputedStyle(document.body).backgroundColor;
        // A checked box, dot or switch is filled, and without a preset the browser fills a native
        // field: their border is seen against the page.
        const onPage = element.matches('[type="checkbox"], [type="radio"], .mantine-Switch-track') || (!themed && !element.matches('[class*="mantine-"]'));
        const ratio = contrast(flatten('#fff', page, expected), flatten('#fff', page, onPage ? 'transparent' : getComputedStyle(element).backgroundColor));
        if (ratio < 3) problems.push(name + ', ' + state + ': the error colour is ' + ratio.toFixed(2) + ':1 on its background');
      }
      const focusable = [element, ...element.querySelectorAll('input')].find((node) => node.matches('input, select, textarea, button'));
      if (focusable && !focusable.hidden && !seen.outlined) {
        focusable.focus({ preventScroll: true });
        const focused = edge(element);
        if (document.activeElement !== focusable) problems.push(name + ', ' + state + ': cannot take the focus');
        else if (focused.color !== expected) problems.push(name + ', ' + state + ' in focus: border ' + focused.color + ', expected ' + expected);
        focusable.blur();
      }
    }
  }
  return { problems, measured, forced: matchMedia('(forced-colors: active)').matches };
})()`;

const READY = `document.readyState === 'complete' && getComputedStyle(document.documentElement).getPropertyValue('--gds-radius-pill').trim() !== '' && document.querySelectorAll('[data-probe]').length === ${Object.keys(FIELDS).length * Object.keys(SURFACES).length}`;

const workDir = mkdtempSync(join(tmpdir(), 'gds-invalid-field-'));
const session = await launchBrowser({ tmpPrefix: 'gds-invalid-field-', portBase: 11200, portRange: 200, windowSize: '1280,900', verificationLabel: 'invalid field border', unrefBrowser: true });
const failures = [];
const themes = [null, ...getGdsThemePresets().map(({ id }) => id)];
let total = 0;

try {
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  for (const preset of themes) {
    for (const scheme of ['light', 'dark']) {
      const file = join(workDir, `${preset ?? 'none'}-${scheme}.html`);
      writeFileSync(file, renderDocument(preset, scheme));
      for (const forced of [false, true]) {
        const name = `${preset ?? 'no preset'} ${scheme}${forced ? ' forced colours' : ''}`;
        await client.send('Emulation.setEmulatedMedia', { media: '', features: [{ name: 'prefers-color-scheme', value: scheme }, { name: 'forced-colors', value: forced ? 'active' : 'none' }] });
        await client.send('Page.navigate', { url: `file://${file}` });
        if (!(await waitForCondition(client, READY, { timeout: 15000 }))) {
          failures.push(`${name}: the page never finished loading.`);
          continue;
        }
        const result = await evaluate(client, MEASURE(forced));
        total += result.measured;
        if (result.forced !== forced) failures.push(`${name}: forced colours are ${result.forced ? 'on' : 'off'}.`);
        failures.push(...result.problems.slice(0, 8).map((problem) => `${name}: ${problem}`));
        if (result.problems.length > 8) failures.push(`${name}: ${result.problems.length - 8} more.`);
      }
    }
  }
  await client.close();
} finally {
  await session.close();
  rmSync(workDir, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error(`Invalid field border verification failed:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`Invalid field border verification passed: ${total} invalid fields of ${Object.keys(FIELDS).length} kinds across ${themes.length} themes in light, dark and forced colours take the error colour.`);
process.exit(0);
