import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { auditGdsAccessibilityFloor, validateGdsAccessibilityFloor } from './accessibility-floor';
import { GdsStateHueError, type GdsStateHues } from './semantic-token-source';
import { getGdsContrastRatio } from './contrast';
import { deriveVibeSemanticCssVariables, getGdsVibeThemeCssVariables, getGdsVibeThemes } from './vibe-themes';

const vibe = getGdsVibeThemes().find((entry) => entry.id === 'forest')!;
const derive = (states?: GdsStateHues) => deriveVibeSemanticCssVariables({ ...vibe, states });
const ROLES = ['success', 'warning', 'danger', 'info'] as const;

describe('supplied state colours (#824)', () => {
  it('emits supplied values verbatim and derives badge pairs from them', () => {
    const states = Object.fromEntries(ROLES.map((role) => [role, {
      light: { base: '#0a5c36', text: '#064327' },
      dark: { base: '#8fe0b5' },
    }])) as GdsStateHues;
    const vars = derive(states);
    for (const role of ROLES) {
      expect(vars[`--gds-state-${role}`]).toBe('#0a5c36');
      expect(vars[`--gds-state-${role}-dark`]).toBe('#8fe0b5');
      expect(vars[`--gds-badge-solid-${role}`]).toBe('#0a5c36');
      expect(vars[`--gds-state-${role}-text`]).toBe('#064327');
      expect(getGdsContrastRatio(vars[`--gds-state-${role}-text-dark`], vars['--gds-bg-card-dark'])).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('leaves everything that is not supplied as it was', () => {
    const base = derive();
    expect(derive({})).toEqual(base);
    const vars = derive({ danger: { light: { base: '#8b0000' } } });
    expect(vars['--gds-state-danger-dark']).toBe(base['--gds-state-danger-dark']);
    expect(vars['--gds-state-success']).toBe(base['--gds-state-success']);
  });

  it.each([
    ['var(--brand-red)', { danger: { light: { base: 'var(--brand-red)' } } }],
    ['not-a-colour', { danger: { light: { base: '#8b0000', text: 'not-a-colour' } } }],
    ['#000000', { danger: { sepia: { base: '#000000' } } }],
    ['#000000', { alarm: { light: { base: '#000000' } } }],
  ])('rejects %s', (value, states) => {
    expect(() => derive(states as unknown as GdsStateHues)).toThrow(GdsStateHueError);
    expect(() => derive(states as unknown as GdsStateHues)).toThrow(value);
  });

  it('keeps every shipped state role visible on page and card, and state text readable', () => {
    expect(auditGdsAccessibilityFloor().violations.filter((finding) => finding.ruleId === 'state-role-surface-contrast')).toEqual([]);
    for (const { id } of getGdsVibeThemes()) {
      for (const scheme of ['light', 'dark'] as const) {
        const vars = getGdsVibeThemeCssVariables(id, scheme);
        for (const role of ROLES) {
          expect(getGdsContrastRatio(vars[`--gds-state-${role}`], vars['--gds-bg-page']), `${id} ${scheme} ${role}`).toBeGreaterThanOrEqual(3);
          expect(getGdsContrastRatio(vars[`--gds-state-${role}-text`], vars['--gds-bg-card']), `${id} ${scheme} ${role} text`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('paints no text in a raw state role', () => {
    const root = resolve(__dirname, '../../gds-core/src');
    const offenders = readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.tsx') && !file.includes('.test.'))
      .filter((file) => /\bc=(\{?['"`]var\(--gds-state-(success|warning|danger|info)[,)]|\{ROLE_(SUCCESS|WARNING|DANGER)\})/.test(readFileSync(resolve(root, file), 'utf8')));
    expect(offenders).toEqual([]);
  });
});

describe('state-role-surface-contrast (#824)', () => {
  const tokens = getGdsVibeThemeCssVariables('default', 'light');
  const findings = (warning: string) => validateGdsAccessibilityFloor({
    presetId: 'fixture', scheme: 'light', tokens: { ...tokens, '--gds-state-warning': warning, '--gds-bg-page': '#ffffff', '--gds-bg-card': '#ffffff' },
  }).filter((finding) => finding.ruleId === 'state-role-surface-contrast');

  it('reports each surface a supplied colour fails on', () => {
    expect(findings('#f59e0b')).toHaveLength(2);
    expect(findings('#b45309')).toEqual([]);
  });
});
