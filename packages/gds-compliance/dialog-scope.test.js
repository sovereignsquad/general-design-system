import { describe, expect, it } from 'vitest';
import { findAccentBackgrounds } from './accent-background.js';
import { hasBrowserDialog } from './browser-dialogs.js';

describe('dialog calls after a ternary or case operator (#779)', () => {
  it.each([
    "const r = enabled ? !confirm('x') : false;",
    "const r = enabled ? await confirm('x') : false;",
    "const r = enabled ? ok && confirm('x') : false;",
    "const r = enabled ? void alert('x') : null;",
    "const r = a ?? (b ? typeof prompt('x') : 0);",
    "switch (k) { case !confirm('x'): break; }",
    "const r = ready ? run(confirm) : () => confirm('g');",
    "switch (k) { case match(confirm): { confirm('g'); } }",
  ])('reports %s', (source) => {
    expect(hasBrowserDialog(source)).toBe(true);
  });

  it.each([
    'class A { private async confirm(value: string): Promise<void> {} }',
    'class A { @bound() confirm(): void {} }',
    'interface Api {\n  title?: string\n  confirm(): void\n}',
    'const api = { async confirm() {}, alert(message: string): void {} };',
  ])('allows the definition in %s', (source) => {
    expect(hasBrowserDialog(source)).toBe(false);
  });
});

describe('bindings end with the construct that declares them (#779)', () => {
  it.each([
    "for (const confirm of callbacks) { confirm(); } confirm('global');",
    "for (const confirm of callbacks) confirm();\nconfirm('global');",
    "for (let confirm = 0; confirm < 1; confirm++) {} confirm('global');",
    "for (const { confirm } of callbacks) { confirm(); } confirm('global');",
    "for (const confirm of callbacks) if (a) { confirm(); } else { confirm(); } confirm('global');",
    "async function f() { for await (const confirm of callbacks) { confirm(); } confirm('global'); }",
    "async function f() { for await (const item of load(confirm)) { confirm('global'); } }",
    "const run = function confirm() {}; confirm('global');",
  ])('reports %s', (source) => {
    expect(hasBrowserDialog(source)).toBe(true);
  });

  it.each([
    'for (const confirm of callbacks) { confirm(); }',
    'for (const confirm of callbacks) if (a) confirm(); else confirm();',
    'for (var confirm of callbacks) {} confirm();',
    'const run = function confirm(n) { return n && confirm(n - 1); };',
  ])('allows %s', (source) => {
    expect(hasBrowserDialog(source)).toBe(false);
  });
});

describe('quotes that are escaped, or are not string delimiters (#779)', () => {
  const sources = [
    "const label = 'It\\'s fine'; alert('danger');",
    'const label = "say \\"hi"; alert("danger");',
    "let label; label = 'It\\'s'; alert('danger');",
    "const a = <p>Don't</p>; alert('danger'); const b = 'z';",
    "const a = <p>{name}'s</p>; alert('danger'); const b = 'z';",
    'const a = <Crumbs separator="\\" />; alert(\'danger\');',
    'const a = <Crumbs separator="\\" label="x" />; alert("danger");',
  ];

  it.each(sources)('reports the call in %s', (source) => {
    expect(hasBrowserDialog(source)).toBe(true);
  });

  it.each(sources)('finds a later accent background in %s', (source) => {
    const found = findAccentBackgrounds(`${source} const s = { bg: 'var(--gds-brand-accent)' };`, ['--gds-brand-accent']);
    expect(found).toHaveLength(1);
  });

  it('reads strings that follow a keyword without a space', () => {
    expect(hasBrowserDialog('function f(){return"confirm("}')).toBe(false);
  });

  it('finishes on a const assertion', () => {
    expect(hasBrowserDialog("const a = [{ level: 'x' as const }]; const { prompt } = useService(); prompt({});")).toBe(false);
    expect(hasBrowserDialog("const a = [{ level: 'x' as const }]; prompt('name');")).toBe(true);
  });

  it('reads a JSX attribute that spans lines', () => {
    expect(hasBrowserDialog('const a = <p title="one\ntwo" />; alert(1);')).toBe(true);
  });
});

describe('function expressions and loop bodies (#779)', () => {
  it.each([
    'const fn = function confirm(): {ok:boolean} { confirm(); return {ok:true}; };',
    'const fn = function confirm<T>(value: T): { value: T } { return confirm(value); };',
    'const fn = async function confirm(a = {}): Promise<{ok:boolean}> { return confirm(a); };',
    'const C = class confirm extends Base<{ a: string }> { run() { confirm(); } };',
    'for (const confirm of callbacks) do { confirm(); } while (ready);',
    'for (const confirm of callbacks) do confirm(); while (ready);',
    'for (const confirm of callbacks) outer: { confirm(); }',
    'for (const confirm of callbacks) outer: for (;;) { confirm(); break outer; }',
    'for (const confirm of callbacks) if (a) do { confirm(); } while (b); else confirm();',
    'function* f() { for (const confirm of callbacks) yield confirm(); }',
    'for (const confirm of callbacks) ++count, confirm();',
  ])('allows %s', (source) => {
    expect(hasBrowserDialog(source)).toBe(false);
  });

  it.each([
    "const fn = function confirm(): {ok:boolean} { return {ok:true}; }; confirm('g');",
    "for (const confirm of callbacks) do { confirm(); } while (ready); confirm('g');",
    "for (const confirm of callbacks) do confirm(); while (ready)\nconfirm('g');",
    "for (const confirm of callbacks) outer: { confirm(); } confirm('g');",
    "for (const confirm of callbacks) do { confirm(); } while (confirm('g')); confirm('g');",
  ])('reports %s', (source) => {
    expect(hasBrowserDialog(source)).toBe(true);
  });
});
