import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { createGdsConfig } from './index.js';

const RULE = 'gds/no-raw-numeric-design-values';

function lint(code: string, options: Record<string, unknown> = { numericDesignValues: true }, filename = 'src/View.tsx') {
  return new Linter().verify(
    code,
    [
      { files: ['**/*.{ts,tsx}'], languageOptions: { parser: tseslint.parser as never, parserOptions: { ecmaFeatures: { jsx: true } } } },
      ...(createGdsConfig(options) as never[]),
    ],
    { filename },
  );
}

const messages = (code: string) => lint(code).filter((message) => message.ruleId === RULE).map((message) => message.message);

describe(RULE, () => {
  it.each([
    'const a = <Stack gap={4} />;',
    "const a = <Text fw={650} />;",
    'const a = <Text lh={1.2} />;',
    'const a = <Box mih={44} />;',
    'const a = <Box pos="absolute" top={-2} />;',
    'const a = <Box style={{ zIndex: 6 }} />;',
    "const a = <Box w=\"240px\" />;",
    "const a = <Box fz=\"14\" />;",
    "const a = <Box h=\"calc(100dvh - 4rem)\" />;",
    'const a = <Box p={{ base: 4, sm: "md" }} />;',
    "const a = <Box p={open ? 'md' : 16} />;",
    'const a = <Box maw={rem(640)} />;',
    'const a = <GdsIcon size={16} />;',
    'const a = <Box style={{ padding: 16 }} />;',
    "const a = <Box style={{ margin: '0 0 12px' }} />;",
    "const a = <Box styles={{ root: { fontWeight: 600 } }} />;",
    "const a = <Box styles={() => ({ root: { '--row-height': '44px' } })} />;",
    'const cardStyle = { borderRadius: 8 };',
    'const s: CSSProperties = { width: 320 };',
    'const s = { lineHeight: 1.5 } as React.CSSProperties;',
    'const a = <Box style={{ padding: `8px ${x}` }} />;',
    'const a = <Box p={{ base: 16 } as const} />;',
    'const a = <Box p={{ base: 16 } satisfies Responsive} />;',
    'const a = <Box p={{ base: 16 }!} />;',
    "const a = <Box p={open ? { base: 16 } : 'md'} />;",
    'const a = <Box p={open && { base: 16 }} />;',
    'const a = <Box p={custom ?? ({ base: 16 } as const)} />;',
    'const a = <Box p={{ ...{ base: 16 } }} />;',
    'const a = <Box p={+16} />;',
    'const a = <Box mt={-rem(16)} />;',
    'const a = <Box mt={rem(-16)} />;',
    "const a = <Box p={rem('16px')} />;",
    'const a = <Box p={`${16}px`} />;',
    'const a = <Box style={{ WebkitBorderRadius: 8 }} />;',
    "const a = <Box style={{ MozPaddingStart: '8px' }} />;",
    "const a = <Box style={{ ['padding']: 8 }} />;",
    "const a = <Box style={{ width: '100SVMIN' }} />;",
  ])('reports %s', (code) => {
    expect(messages(code)).toHaveLength(1);
  });

  it.each([
    'const a = <Stack gap="md" p={0} />;',
    "const a = <Box w=\"100%\" h=\"auto\" mih={0} />;",
    "const a = <Box style={{ lineHeight: 1, flex: 1, opacity: 0.5, order: 2 }} />;",
    "const a = <Box style={{ padding: 'var(--gds-space-md, 16px)' }} />;",
    "const a = <Box style={{ width: 'calc(var(--gds-control-height-md) * 2)' }} />;",
    "const a = <Box style={{ gridTemplateColumns: 'repeat(3, 1fr)' }} />;",
    'const a = <Box style={{ gridRow: 2, gridColumnStart: 1, gridArea: 3 }} />;',
    "const a = <Box fw=\"var(--gds-weight-bold)\" radius=\"md\" />;",
    'const a = <rect width={24} height={24} rx={2} />;',
    'const a = <img width={320} height={180} />;',
    'const a = <Image width={320} height={180} />;',
    'const image = { width: 1200, height: 630 };',
    'const a = <Chart data={[{ top: 4, size: 12 }]} />;',
    'const a = <Box style={{ width: size * 2 }} />;',
    'const a = <Box p={`${n}px`} />;',
    'const a = <Box p={open ? { base: space } : undefined} />;',
    "const a = <Box p={count > 16 && 'md'} />;",
    'const a = <Box style={{ [key]: 8 }} />;',
  ])('allows %s', (code) => {
    expect(messages(code)).toEqual([]);
  });

  it('reports numeric grid track sizes, which are pixel lengths', () => {
    expect(lint('const a = <Box style={{ gridAutoRows: 200, gridTemplateColumns: 320 }} />;')).toHaveLength(2);
  });

  it('names the token and the prop value to use', () => {
    expect(messages('const a = <Stack gap={16} />;')).toEqual([
      'Raw value 16px in gap. Use var(--gds-space-md). As a prop: gap="md".',
    ]);
    expect(messages('const a = <Text fw={650} />;')[0]).toContain('nearest is var(--gds-weight-semibold) (600)');
    expect(messages('const a = <Box style={{ maxWidth: 540 }} />;')[0]).toContain('var(--gds-layout-form-max-width)');
    expect(messages('const a = <Box style={{ width: 333 }} />;')[0]).toContain('No GDS size token equals it');
    expect(messages('const a = <Box style={{ zIndex: 6 }} />;')[0]).toContain('gdsZIndexToken');
  });

  it('keeps the sign of a negative value', () => {
    expect(messages('const a = <Stack mt={-16} />;')).toEqual([
      'Raw value -16px in mt. Use calc(-1 * var(--gds-space-md)). As a prop: mt="-md".',
    ]);
  });

  it('is off unless numericDesignValues is set', () => {
    expect(lint('const a = <Stack gap={4} />;', {})).toEqual([]);
  });

  it('does not repeat what no-raw-design-values reports', () => {
    expect(lint("const css = 'padding: 16px';").map((message) => message.ruleId)).toEqual(['gds/no-raw-design-values']);
  });

  it('exempts theme and token folders and the listed theme files', () => {
    const code = "const cardStyle = { padding: 16, color: '#112233' };";
    expect(lint(code, { numericDesignValues: true }, 'src/theme/brand.ts')).toEqual([]);
    expect(lint(code, { numericDesignValues: true, themePaths: ['src/brand.ts'] }, 'src/brand.ts')).toEqual([]);
    expect(lint(code, { numericDesignValues: true, themePaths: ['src/brand.ts'] }, 'src/other.ts')).toHaveLength(2);
    expect(() => createGdsConfig({ themePaths: [] })).toThrow(/themePaths/);
  });

  it('passes on the reference apps', () => {
    const sources = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      if (['node_modules', 'dist', '.next'].includes(entry.name)) return [];
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return sources(path);
      return /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts') ? [path] : [];
    });
    const files = ['apps/reference-vite', 'apps/reference-next'].flatMap((app) => sources(resolve(process.cwd(), app)));
    expect(files.length).toBeGreaterThan(3);
    for (const file of files) {
      const filename = file.slice(process.cwd().length + 1);
      expect(lint(readFileSync(file, 'utf8'), { numericDesignValues: true }, filename), filename).toEqual([]);
    }
  });
});
