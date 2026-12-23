import { describe, expect, it } from 'vitest';
import { findProblems, renderList, renderReadme } from './generate-command-list.mjs';

const scripts = { build: 'x', lint: 'x', 'verify:release': 'npm run build && npm run lint' };
const descriptions = { build: 'builds', lint: 'lints {packages-word}' };

describe('README command list (#1104)', () => {
  it('renders one line per described script between the markers', () => {
    const list = renderList(descriptions, { 'packages-word': 'seven' });
    const readme = renderReadme('a\n<!-- gds:commands:start -->\nold\n<!-- gds:commands:end -->\nb\n', list);
    expect(readme).toBe('a\n<!-- gds:commands:start -->\n- `npm run build` — builds\n- `npm run lint` — lints <!-- gds:count:packages-word -->seven<!-- /gds:count -->\n<!-- gds:commands:end -->\nb\n');
  });

  it('accepts a complete list', () => {
    expect(findProblems({ readme: 'Run `npm run build`.', scripts, descriptions })).toEqual([]);
  });

  it('reports unknown names and release scripts without a description', () => {
    const problems = findProblems({ readme: 'Run `npm run gone`.', scripts, descriptions: { build: 'builds', old: 'x' } });
    expect(problems).toHaveLength(3);
  });
});
