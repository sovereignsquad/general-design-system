import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { runComplianceCheck } from './index.js';

const fixtures = [];
afterAll(() => fixtures.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function rules(source) {
  const dir = mkdtempSync(join(tmpdir(), 'gds-precision-'));
  fixtures.push(dir);
  writeFileSync(join(dir, 'gds-adoption.json'), JSON.stringify({ productArchetype: 'public' }));
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src/A.tsx'), source);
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

  it('reports native markup inside a string', () => {
    expect(rules(`export const html = '<button class="x">';`)).toEqual(['strict.raw-control']);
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
  const colored = ['strict.raw-color'];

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
    "export const a = <Box c=\"#123\" />;",
    "export const a = <Box sx={{ '&:hover': { color: 'red' } }} />;",
    "export const a = <Table styles={{ td: { backgroundColor: 'white' } }} />;",
    "const cardStyle = { color: 'red' };",
    "const s: CSSProperties = { color: 'red' };",
    'export const a = <font color="red" />;',
    "export const s = { borderTopColor: 'navy' };",
    "export const s = { border: '1px solid red' };",
    "export const s = { boxShadow: '0 0 4px #000' };",
    'export const a = <path fill="red" />;',
    "export const svg = '<svg><path fill=\"#000\" /></svg>';",
    "const cardStyle = { color: 'hsl(210 50% 40%)' };",
    "const cardStyle = { color: 'oklch(0.6 0.1 200)' };",
    "const cardStyle = { backgroundColor: active ? 'tomato' : 'var(--gds-bg-page)' };",
    "const cardStyle = { background: 'linear-gradient(white, var(--gds-bg-page))' };",
    "const text = `.x { color: rebeccapurple; }`; export const a = <style>{text}</style>;",
    "const ink = '#abc'; export const a = <path fill={ink} />;",
    "import { Bar } from 'recharts'; const palette = ['#3b82f6', '#10b981']; export const a = <Bar fill={palette[0]} />;",
    "canvas.getContext('2d').fillStyle = '#facade';",
  ])('reports %s', (source) => {
    expect(rules(source)).toEqual(expect.arrayContaining(colored));
  });

  it.each([
    "export const palette = ['#3b82f6', '#10b981'];",
    "export const word = '#facade';",
    "export const seed = { color: '#fff' };",
    "export const presets = [{ name: 'Ink', value: '#111111' }]; export const a = <ColorSwatchField value={value} colors={presets} />;",
    "export const post = { body: 'width: 12px and #abc in a sentence' };",
    "export const a = <path d=\"M12 4a8 8 0 1 0 0 16\" fill=\"currentColor\" />;",
  ])('leaves data alone in %s', (source) => {
    expect(rules(source)).toEqual([]);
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
