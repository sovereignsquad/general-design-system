import { describe, expect, it } from 'vitest';
import {
  auditGdsAccessibilityFloor, describeGdsAccessibilityFloor,
  gdsAccessibilityFloorRules, validateGdsAccessibilityFloor,
} from './accessibility-floor';
import { getGdsVibeThemeCssVariables, getGdsVibeThemes, resolveGdsVibeTheme } from './vibe-themes';

const base = getGdsVibeThemeCssVariables('default', 'light');
// The default light sidebar matches both page and card, so it always carries the
// surface-separation report; surface-hierarchy.test.ts covers that rule.
const probe = (over: Record<string, string>) =>
  validateGdsAccessibilityFloor({ presetId: 'probe', scheme: 'light', tokens: { ...base, ...over } })
    .filter((finding) => finding.ruleId !== 'surface-separation');

describe('accessibility floor (issue 559)', () => {
  it('has no advisory tier — every breach is a violation', () => {
    // A warning tier would make the floor advisory, and an advisory floor is not a floor.
    const found = probe({ '--gds-focus-ring-width': '1px' });
    expect(found).toHaveLength(1);
    expect(found[0].severity).toBe('violation');
  });

  it.each([
    ['focus-ring-min-width', { '--gds-focus-ring-width': '1px' }],
    ['focus-ring-is-not-removed', { '--gds-focus-ring-style': 'none' }],
    ['focus-ring-is-not-removed', { '--gds-focus-ring-color': 'transparent' }],
    ['control-height-min-target', { '--gds-control-height-md': '30px' }],
    ['body-line-height-min', { '--gds-line-height-md': '1.2' }],
    ['motion-duration-bounded', { '--gds-motion-duration-slow': '5000ms' }],
    ['reduced-motion-not-overridden', { '--gds-motion-policy': 'never-reduce' }],
    ['disabled-control-still-distinguishable', { '--gds-control-disabledText': '#cccccc', '--gds-control-disabledBg': '#cccccc' }],
    ['outline-accent-text-contrast', { '--gds-brand-accent-action': '#ffee00' }],
    ['primary-cta-text-contrast', { '--gds-vibe-primary': '#888888', '--gds-action-fill-fg': '#999999' }],
    ['action-fill-separation', { '--gds-vibe-primary': '#fafafa', '--gds-vibe-canvas': '#ffffff' }],
    ['action-gradient-text-contrast', { '--gds-vibe-action-gradient': 'linear-gradient(135deg, #7c3cff, #ffee00)', '--gds-vibe-action-gradient-fg': '#ffffff' }],
  ])('rule %s fires on its own breach', (ruleId, tokens) => {
    expect(probe(tokens).map((v) => v.ruleId)).toContain(ruleId);
  });

  it('outline-accent-text-contrast fails the build (#977)', () => {
    const found = probe({ '--gds-brand-accent-action': '#ffee00' });
    const finding = found.find((v) => v.ruleId === 'outline-accent-text-contrast');
    expect(finding).toBeTruthy();
    expect(finding!.severity).toBe('violation');
  });

  it('outline-accent-text-contrast stays silent on the real default/light pairing (issue 700)', () => {
    expect(probe({}).map((v) => v.ruleId)).not.toContain('outline-accent-text-contrast');
  });

  it('every rule names the axis field to change, not just the failure', () => {
    // A violation a reader cannot act on is a nuisance rather than a gate.
    for (const v of probe({ '--gds-focus-ring-width': '1px', '--gds-line-height-md': '1.2' })) {
      expect(v.fix).toMatch(/axes\.|semantic token source/);
      expect(v.wcag).toMatch(/^\d\.\d/);
    }
  });

  it('every rule carries a WCAG reference and a rationale', () => {
    for (const rule of gdsAccessibilityFloorRules) {
      expect(rule.wcag).toMatch(/^\d\.\d/);
      expect(rule.rationale.length).toBeGreaterThan(30);
    }
  });

  it('clears every shipped preset in both schemes', () => {
    const { violations, presetsChecked } = auditGdsAccessibilityFloor();
    expect(violations).toEqual([]);
    expect(presetsChecked).toBe(getGdsVibeThemes().length * 2);
  });

  it('describes itself from the rules, so the docs cannot drift', () => {
    const described = describeGdsAccessibilityFloor();
    for (const rule of gdsAccessibilityFloorRules) expect(described).toContain(rule.id);
  });
});

describe('accessibility floor at a threshold boundary', () => {
  it('reports a pair that only rounds up to 4.5:1, printing a value below the threshold', () => {
    const violations = validateGdsAccessibilityFloor({
      presetId: 'fixture',
      scheme: 'light',
      tokens: {
        ...getGdsVibeThemeCssVariables('default', 'light'),
        '--gds-brand-accent-action': '#0078d7',
        '--gds-bg-page': '#ffffff',
      },
    });
    expect(violations.find((v) => v.ruleId === 'outline-accent-text-contrast')?.actual).toBe('#0078d7 on #ffffff = 4.49:1');
  });
});

describe('preset-supplied foreground on the primary fill (#770)', () => {
  it('emits it for its scheme only and measures it', () => {
    const vibe = resolveGdsVibeTheme('default');
    const { '--gds-vibe-primary': fill, '--gds-action-fill-fg': derived } = getGdsVibeThemeCssVariables('default', 'light');
    vibe.actionFillFg = { light: fill };
    try {
      const tokens = getGdsVibeThemeCssVariables('default', 'light');
      expect(tokens['--gds-action-fill-fg']).toBe(fill);
      expect(getGdsVibeThemeCssVariables('default', 'dark')['--gds-action-fill-fg']).not.toBe(fill);
      expect(probe(tokens).map((finding) => finding.ruleId)).toContain('primary-cta-text-contrast');
    } finally {
      delete vibe.actionFillFg;
    }
    expect(getGdsVibeThemeCssVariables('default', 'light')['--gds-action-fill-fg']).toBe(derived);
  });
});

describe('badge.validation pair (#964)', () => {
  const rules = (tokens: Record<string, string>) =>
    validateGdsAccessibilityFloor({ presetId: 'default', scheme: 'light', tokens })
      .map((violation) => violation.ruleId);

  it('fails an unreadable validation foreground and a missing one', () => {
    const tokens = getGdsVibeThemeCssVariables('default', 'light');
    const fill = tokens['--gds-badge-validation'];
    expect(rules({ ...tokens, '--gds-badge-validation-fg': fill })).toContain('badge-tone-pairs-legible');
    const { '--gds-badge-validation-fg': _fg, ...without } = tokens;
    expect(rules(without)).toContain('badge-tone-pairs-legible');
  });
});
