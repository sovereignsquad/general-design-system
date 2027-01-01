import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveGdsAxisTokens } from '../../packages/gds-theme/src/axes';
import { kanbanFitCss, kanbanFitThresholds, tokenPixels } from './kanban-fit-css.mjs';

const tokens = resolveGdsAxisTokens(undefined, 'theme', 'light');
const styles = readFileSync(resolve(import.meta.dirname, '../../packages/gds-theme/styles.css'), 'utf8');

describe('narrow board columns in styles.css (#1275)', () => {
  it('uses the widths worked out from the tokens, and no others', () => {
    expect(styles).toContain(kanbanFitCss(tokens));
    const queries = [...styles.matchAll(/@container gds-kanban-column \(max-width: ([\d.]+)rem\)/g)].map((match) => Number(match[1]));
    expect(queries).toEqual(Object.values(kanbanFitThresholds(tokens)));
  });

  it('follows a change of a token it is made of', () => {
    const before = kanbanFitThresholds(tokens);
    const wider = kanbanFitThresholds({ ...tokens, '--gds-layout-board-column-width-min': '12rem' });
    expect(wider.menu - before.menu).toBe(2);
    const larger = kanbanFitThresholds({ ...tokens, '--gds-control-height-md': '52px' });
    expect(larger.dragAndMenu - before.dragAndMenu).toBe(1);
    expect(larger.foldButton - before.foldButton).toBe(0.5);
  });

  it('reads lengths, references and scaled lengths, and refuses the rest', () => {
    const set = { '--a': '44px', '--b': 'var(--a)', '--c': 'calc(0.625rem * var(--mantine-scale))', '--d': '50%' };
    expect([tokenPixels(set, '--b'), tokenPixels(set, '--c')]).toEqual([44, 10]);
    expect(() => tokenPixels(set, '--d')).toThrow(/cannot read a length/);
    expect(() => tokenPixels(set, '--e')).toThrow(/cannot read a length/);
  });
});
