import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { runComplianceCheck } from './index.js';

const fixtures = [];
afterAll(() => fixtures.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

/** `file rule` of each finding outside the manifest. */
function findings(files, productArchetype = 'public') {
  const dir = mkdtempSync(join(tmpdir(), 'gds-theme-sources-'));
  fixtures.push(dir);
  const all = { 'gds-adoption.json': JSON.stringify({ productArchetype, compliance: { strictMode: true } }), ...files };
  for (const [path, source] of Object.entries(all)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), source);
  }
  return runComplianceCheck({ manifestPath: join(dir, 'gds-adoption.json') }).findings
    .filter(({ rule }) => /color|local-wrapper/.test(rule))
    .map(({ rule, file }) => `${file.replace(`${dir}/`, '')} ${rule}`);
}

const theme = `import { createBrandTheme } from '@sovereignsquad/gds-theme';
import { paper } from './palette';
export const theme = createBrandTheme({ roles: { page: paper.page, surface: paper.card } });`;
const palette = "export const paper = { page: '#eee9dc', card: '#fff', border: '#ddd' };";
const reported = ['src/palette.ts forbidden-color', 'src/palette.ts strict.raw-color'];

describe('palette modules of a theme', () => {
  it('leaves out a palette that a theme module puts into the factory', () => {
    expect(findings({ 'src/brand.ts': theme, 'src/palette.ts': palette })).toEqual([]);
  });

  it('follows a palette through another one and a path alias', () => {
    expect(findings({
      'src/brand.ts': theme.replace('./palette', '@/colours/palette'),
      'src/colours/palette.ts': "export { paper } from './paper';",
      'src/colours/paper.ts': palette,
      'src/palette.test.ts': "import { paper } from './colours/paper';",
    })).toEqual([]);
  });

  it.each([
    ['no theme module imports it', { 'src/brand.ts': theme.replace("import { paper } from './palette';", 'const paper = {};') }],
    ['a component imports it too', { 'src/brand.ts': theme, 'src/Page.tsx': "import { paper } from './palette';\nexport const Page = () => <p title={paper.border} />;" }],
    ['a palette in between is used by a component', { 'src/brand.ts': theme, 'src/more.ts': "export { paper } from './palette';", 'src/Page.tsx': "import { paper } from './more';\nexport const Page = () => <p title={paper.border} />;" }],
    ['the factory is not one of GDS', { 'src/brand.ts': theme.replace('@sovereignsquad/gds-theme', './own') }],
    ['the module with the factory renders', { 'src/brand.tsx': `${theme}\nexport const App = () => <p title={paper.border} />;` }],
    ['the theme module takes only its type', { 'src/brand.ts': theme.replace('import {', 'import type {').replace('import { paper }', 'import type { paper }') }],
  ])('reports a palette when %s', (_, files) => {
    expect(findings({ 'src/palette.ts': palette, ...files })).toEqual(expect.arrayContaining(reported));
  });

  it('reports a module that holds more than data', () => {
    expect(findings({ 'src/brand.ts': theme, 'src/palette.ts': `${palette}\nexport const css = () => paper.border;` })).toEqual(reported);
  });
});

describe('card content of a board', () => {
  const gds = "import { KanbanBoard, Text } from '@sovereignsquad/gds';";
  const board = 'export const Board = ({ columns }) => <KanbanBoard columns={columns} renderItem={(item) => <Card item={item} />} />;';
  const card = 'function Card({ item }) { return <Text>{item.title}</Text>; }';
  const wrapper = ['src/Board.jsx strict.admin.local-wrapper'];

  it.each([card, 'const Card = ({ item }) => <Text>{item.title}</Text>;'])('allows %s', (definition) => {
    expect(findings({ 'src/Board.jsx': `${gds}\n${definition}\n${board}` }, 'admin')).toEqual([]);
  });

  it.each([
    ['takes children', `${gds}\nfunction Card({ children }) { return <div>{children}</div>; }\n${board}`],
    ['passes on every prop', `${gds}\nfunction Card({ item, ...rest }) { return <div {...rest} />; }\n${board}`],
    ['is exported', `${gds}\nexport ${card}\n${board}`],
    ['is exported by name', `${gds}\n${card}\n${board}\nexport { Card };`],
    ['is rendered elsewhere', `${gds}\n${card}\n${board}\nexport const Page = () => <Card item={{}} />;`],
    ['belongs to another board', `import { KanbanBoard } from './board';\n${card}\n${board}`],
  ])('reports a card that %s', (_, source) => {
    expect(findings({ 'src/Board.jsx': source }, 'admin')).toEqual(wrapper);
  });
});
