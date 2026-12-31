import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { runComplianceCheck } from './index.js';

const fixtures = [];
afterAll(() => fixtures.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function rules(source, productArchetype = 'public', file = 'src/A.tsx') {
  const dir = mkdtempSync(join(tmpdir(), 'gds-precision-'));
  fixtures.push(dir);
  writeFileSync(join(dir, 'gds-adoption.json'), JSON.stringify({ productArchetype, compliance: { strictMode: true } }));
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), source);
  return runComplianceCheck({ manifestPath: join(dir, 'gds-adoption.json') }).findings
    .map((finding) => finding.rule)
    .filter((rule) => !rule.startsWith('manifest.'));
}

const core = "from '@sovereignsquad/gds-core/client';";

describe('strict.raw-control and strict.raw-table (#779)', () => {
  it('ignores GDS components', () => {
    expect(rules(`import { Button, Select, Textarea, Table } ${core}\nexport const A = () => <><Button /><Select /><Textarea /><Table><Table.Thead /><Table.Th /></Table></>;`)).toEqual([]);
  });

  it('ignores capitalised type arguments', () => {
    expect(rules('const a = useState<Select>(); type B = Array<Input>;')).toEqual([]);
  });

  it.each(['<button />', '<input />', '<input type="file" hidden />', '<select />', '<textarea />', '<input type={kind} />', '<input data-type="hidden" />'])('reports %s', (element) => {
    expect(rules(`export const A = () => ${element};`)).toEqual(['strict.raw-control']);
  });

  it.each([
    `const html = '<button class="x">';`,
    'const row = `<table><tr><td>${value}</td></tr></table>`;',
    'const hint = "Put the <table> after the <select>";',
    'const pattern = /<table>/;',
    `const sample = "import { Button } from '@mantine/core'";`,
    'const sample = `<div style={{ width }}>`;',
    `export const A = () => <Text title="<input>">Don't</Text>;`,
  ])('ignores text in a string: %s', (source) => {
    expect(rules(source)).toEqual([]);
  });

  it.each([
    'export function buildTable(rows: Row[]) { return rows; }',
    'export function readTable<table>(source: table) { return source; }',
    'const rows = readTable<table>(source);',
  ])('ignores a function whose name ends in Table: %s', (source) => {
    expect(rules(source)).toEqual([]);
  });

  it.each([
    ['export const A = () => <p>Press<button>Go</button></p>;', 'strict.raw-control'],
    ['const A = `${render(<table />)}`;', 'strict.raw-table'],
    [`export const A = () => <p>Don't</p>;\nexport const B = () => <table />; // it's`, 'strict.raw-table'],
    [`export { Button } from '@mantine/core';`, 'strict.import.mantine-core'],
  ])('reports the element or import beside text: %s', (source, rule) => {
    expect(rules(source)).toEqual([rule]);
  });

  it('ignores a wrapper quoted in a string of an admin app', () => {
    expect(rules(`const sample = "const Button = () => null; import { Card } from './Card'";`, 'admin')).toEqual([]);
    expect(rules(`import { Card } from './Card';`, 'admin')).toEqual(['strict.admin.local-wrapper']);
  });

  it.each([
    '<input type="hidden" name="action" value={action} />',
    "<input value={a > b ? '1' : '2'} type={'hidden'} />",
  ])('exempts the hidden input %s', (element) => {
    expect(rules(`export const A = () => ${element};`)).toEqual([]);
  });

  it('reports table elements', () => {
    expect(rules('export const A = () => <table><th /><td /></table>;')).toEqual(['strict.raw-table']);
  });
});

describe('strict.browser-dialog in test files (#1326)', () => {
  const payload = "it('escapes', () => { expect(html).not.toContain('<script>alert(1)</script>'); });";

  it.each(['src/A.test.tsx', 'src/a.spec.ts', 'src/__tests__/a.ts'])('ignores a markup string in %s', (file) => {
    expect(rules(payload, 'public', file)).not.toContain('strict.browser-dialog');
  });

  it('still reports the same string in shipped code', () => {
    expect(rules(payload)).toContain('strict.browser-dialog');
    expect(rules(payload, 'public', 'src/latest.ts')).toContain('strict.browser-dialog');
  });

  it('still reports a call in a test file', () => {
    expect(rules("it('asks', () => { window.confirm('x'); });", 'public', 'src/A.test.tsx')).toContain('strict.browser-dialog');
  });
});

describe('strict.browser-dialog is binding-aware (#779)', () => {
  it.each([
    'async function f() { const { confirm } = useGdsConfirm(); await confirm({ title }); }',
    'useGdsConfirm().confirm({});',
    'const api = useGdsConfirm(); api.confirm({ title });',
    'const confirm = async (ref) => ref; confirm(1);',
    'export function A() { const confirm = () => 1; return <b onClick={() => confirm()} />; }',
    'function confirm() {} confirm();',
    'function f(confirm) { confirm(); }',
    'const f = (alert) => alert(1);',
    'const f = async ({ confirm }: Props) => { await confirm(); };',
    'items.map(prompt => prompt(1));',
    'const [state, prompt] = usePrompt(); prompt();',
    "import { confirm } from './dialogs'; confirm();",
    'interface Api { confirm(request: Request): Promise<boolean>; }',
    'class A { confirm(value) { return value; } }',
    "confirmDestructive(); confirmAction('x');",
    "const label = 'Call window.confirm() here';",
    "const hint = <Text>AI prompt (optional)</Text>;",
    "// confirm('x')\nconst a = 1;",
  ])('allows %s', (source) => {
    expect(rules(source)).toEqual([]);
  });

  it.each([
    "window.confirm('a');",
    "window?.alert('a');",
    "globalThis.alert('a');",
    "self.prompt('a');",
    "alert('a');",
    "confirm('a');",
    "window.prompt('name?');",
    "prompt('x');",
    "if (confirm('x')) { run(); }",
    'const ok = confirm(`Delete ${name}?`);',
    'const s = `${confirm("x")}`;',
    "export const html = `<button-group onclick=\"return confirm('sure?')\">`;",
  ])('reports %s', (source) => {
    expect(rules(source)).toContain('strict.browser-dialog');
  });

  it('reports a global call outside the scope that shadows the name', () => {
    expect(rules("function f() { const confirm = () => 1; confirm(); }\nfunction g() { confirm('x'); }")).toEqual(['strict.browser-dialog']);
  });
});

describe('colour literals (#779)', () => {
  const colored = ['forbidden-color', 'strict.raw-color'];

  it.each([
    "export const tags = ['#b2b', '#feed'];",
    "export const post = { hashtags: ['#gcc', '#market-entry'] };",
    "export const note = 'Color: red means urgent';",
    "export const label = { title: 'red', status: 'Green' };",
    "export const s = { color: 'transparent', fill: 'currentColor', stroke: 'inherit' };",
    "export const s = { color: 'var(--gds-text, hsl(0 0% 0%))' };",
    "export const s = { color: 'hsl(var(--primary))' };",
    'export const a = <Badge color="red" />;',
    'export const a = <Text c="dimmed" bg="white">red</Text>;',
    "export const statuses = { allowed: { label: 'Allowed', color: 'teal' }, blocked: { color: 'red' } };",
    "export function InfoCard({ color = 'blue' }) { return null; }",
    "let color; color = 'red';",
    "export const manifest = { backgroundColor: 'white' };",
    "export const s = { color: t('red'), bg: palette['blue'], c: tone === 'red' ? a : b };",
    "export const s = { background: 'url(/img/red.png)' };",
    "const url = '/admin#add-provider';",
  ])('allows %s', (source) => {
    expect(rules(source)).toEqual([]);
  });

  it.each([
    "export const palette = ['#3b82f6', '#10b981'];",
    "export const word = '#facade';",
    "export const s = { color: '#fff' };",
    "export const a = <Box c=\"#123\" />;",
    "export const s = { color: 'hsl(210 50% 40%)' };",
    "export const s = 'hsla(210, 50%, 40%, 0.5)';",
    "export const s = { color: 'oklch(0.6 0.1 200)' };",
    "export const s = { color: 'rebeccapurple' };",
    "export const a = <Box sx={{ '&:hover': { color: 'red' } }} />;",
    "export const a = <Table styles={{ td: { backgroundColor: 'white' } }} />;",
    "const cardStyle = { color: 'red' };",
    "const s: CSSProperties = { color: 'red' };",
    'export const a = <font color="red" />;',
    "export const s = { fill: 'navy' };",
    "export const s = { backgroundColor: active ? 'tomato' : 'var(--gds-bg-page)' };",
    "export const s = { borderTopColor: 'navy' };",
    "export const s = { border: '1px solid red' };",
    "export const s = { boxShadow: '0 0 4px #000' };",
    "export const s = { background: 'linear-gradient(white, var(--gds-bg-page))' };",
    "export const css = `.x { color: rebeccapurple; }`;",
    "export const css = 'color: #abc';",
    'export const a = <path fill="red" />;',
    "export const svg = '<svg><path fill=\"#000\" /></svg>';",
    "const primaryColor = '#abc';",
  ])('reports %s', (source) => {
    expect(rules(source)).toEqual(colored);
  });

  it('reports a theme colour name in an inline style', () => {
    expect(rules("export const a = <div style={{ color: 'red' }} />;")).toEqual(expect.arrayContaining(colored));
  });
});

describe('standalone-html-unresolved-var (#779)', () => {
  const page = (head, value = 'var(--mantine-color-blue-filled)') => `export const html = \`<!doctype html><html><head>${head}</head><body style="background: ${value}"></body></html>\`;`;

  it('warns for Mantine and GDS variables in a document that loads no stylesheet', () => {
    expect(rules(page(''))).toEqual(['standalone-html-unresolved-var']);
    expect(rules(page('', 'var(--gds-bg-page)'))).toEqual(['standalone-html-unresolved-var']);
    expect(rules("export const html = '<html><body style=\"color: var(--mantine-color-text)\"></body></html>';")).toEqual(['standalone-html-unresolved-var']);
  });

  it.each([
    page('<link rel="stylesheet" href="/gds.css">'),
    page('<link rel="stylesheet" href="file://${gdsStyles}">'),
    page('<style>${stylesheet}</style>'),
    page('<style>:root { --gds-bg-page: Canvas; }</style>', 'var(--gds-bg-page)'),
    page('', 'var(--gds-bg-page, Canvas)'),
    'export const a = <div style={x} data-v="var(--mantine-color-text)" />;',
  ])('stays quiet for %s', (source) => {
    expect(rules(source)).not.toContain('standalone-html-unresolved-var');
  });
});
