import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { GDS_DEFAULT_FOCUS_RING, resolveGdsReactionTokens } from './axes';
import { createGdsThemeAccessibilityReport, resolveGdsCssVariable } from './accessibility-report';
import { validateGdsAccessibilityFloor } from './accessibility-floor';
import { contrastRatio } from './color-math';
import { getGdsVibeThemeCssVariables, getGdsVibeThemes } from './vibe-themes';

const stylesCss = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '..', 'styles.css'), 'utf8');
const schemes = ['light', 'dark'] as const;

describe('canonical focus role (#769)', () => {
  it('defaults the ring colour role to vibe-focus and keeps the 2px floor', () => {
    expect(GDS_DEFAULT_FOCUS_RING.colorRole).toBe('vibe-focus');
    expect(resolveGdsReactionTokens()['--gds-focus-ring-color']).toBe('var(--gds-vibe-focus)');
    expect(() => resolveGdsReactionTokens({ focusRing: { width: '1px' } })).toThrow(/at least 2px/);
  });

  it('resolves --gds-focus-ring-color to the --gds-vibe-focus colour on every preset and scheme', () => {
    for (const { id } of getGdsVibeThemes()) {
      for (const scheme of schemes) {
        const vars = getGdsVibeThemeCssVariables(id, scheme);
        expect(resolveGdsCssVariable(vars, '--gds-focus-ring-color'), `${id} ${scheme}`).toBe(vars['--gds-vibe-focus']);
      }
    }
  });

  it('keeps the accent --gds-focus-ring role at 3:1 on the page and the card, so a theme can select it', () => {
    for (const { id } of getGdsVibeThemes()) {
      for (const scheme of schemes) {
        const vars = getGdsVibeThemeCssVariables(id, scheme);
        for (const surface of ['--gds-bg-page', '--gds-bg-card']) {
          const ratio = contrastRatio(vars['--gds-focus-ring'], vars[surface], vars['--gds-bg-page']);
          expect(ratio, `${id} ${scheme} on ${surface}`).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });

  it('scores the canonical role and the accent role on page and card in the contrast report', () => {
    const report = createGdsThemeAccessibilityReport();
    const presets = getGdsVibeThemes().length;
    for (const role of ['focus ring on page', 'focus ring on card', 'semantic focus ring on page', 'semantic focus ring on card']) {
      const checks = report.checks.filter((check) => check.role === role);
      expect(checks, role).toHaveLength(presets * 2);
      for (const check of checks) expect(check.ratio, `${role} ${check.themeId} ${check.mode}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('fails the floor when the ring colour resolves to transparent through var(), or to a role that does not exist', () => {
    const base = getGdsVibeThemeCssVariables('default', 'light');
    const removed = (over: Record<string, string>) => validateGdsAccessibilityFloor({ presetId: 'probe', scheme: 'light', tokens: { ...base, ...over } })
      .filter((finding) => finding.ruleId === 'focus-ring-is-not-removed');
    expect(removed({})).toEqual([]);
    expect(removed({ '--gds-focus-ring-color': 'var(--gds-probe-clear)', '--gds-probe-clear': 'transparent' })).toHaveLength(1);
    expect(removed({ '--gds-focus-ring-color': 'var(--gds-missing-role)' })).toHaveLength(1);
  });

  it('paints every focus outline and focus border in styles.css from the reaction-axis tokens', () => {
    const rules = [...stylesCss.matchAll(/([^{}]*:focus(?:-visible)?[^{}]*)\{([^{}]*)\}/g)].map((match) => ({ selector: match[1].trim(), body: match[2] }));
    const focusPaint = rules.filter((rule) => /outline\s*:|border-color\s*:/.test(rule.body) && !/forced-colors/.test(rule.selector));
    expect(focusPaint.length).toBeGreaterThan(2);
    for (const rule of focusPaint) {
      for (const declaration of rule.body.split(';').filter((d) => /^\s*(outline|outline-offset|border-color)\s*:/.test(d))) {
        expect(declaration, rule.selector).not.toMatch(/#[0-9a-f]{3,8}\b|mantine-primary-color|gds-vibe-focus|\b\d+px\b/i);
      }
    }
    expect(stylesCss).toContain('outline: var(--gds-focus-ring-width) var(--gds-focus-ring-style) var(--gds-focus-ring-color) !important;');
  });

  it('keeps the input focus border above every !important preset resting input border of a valid field', () => {
    const specificity = (selector: string) => {
      const plain = selector.replace(/:where\([^)]*\)/g, '').replace(/::?placeholder/g, '');
      return [(plain.match(/\[[^\]]*\]|\.[\w-]+|:(?!:)[\w-]+/g) ?? []).length, (plain.match(/(^|[\s>+~])[a-z]+/g) ?? []).length];
    };
    const rules = [...stylesCss.matchAll(/([^{}]*)\{([^{}]*)\}/g)].map((match) => ({ selectors: match[1].replace(/\/\*[\s\S]*?\*\//g, '').split(',').map((s) => s.trim()).filter(Boolean), body: match[2] }));
    const focusRule = rules.find((rule) => rule.selectors.some((s) => /\.mantine-Input-input:focus/.test(s)));
    expect(focusRule?.body).toContain('border-color: var(--gds-focus-ring-color) !important;');
    const focusSpec = specificity(focusRule!.selectors.find((s) => /\.mantine-Input-input:focus/.test(s))!);
    // An invalid field keeps its error border in focus.
    const resting = rules.filter((rule) => /border-color:[^;]*!important/.test(rule.body) && !rule.selectors.some((s) => s.includes('aria-invalid')))
      .flatMap((rule) => rule.selectors)
      .filter((s) => /\.mantine-(Input|NativeSelect|Textarea)-input/.test(s) && !/:focus|::placeholder/.test(s));
    expect(resting.length).toBeGreaterThan(0);
    for (const selector of resting) {
      const spec = specificity(selector);
      expect(focusSpec[0] > spec[0] || (focusSpec[0] === spec[0] && focusSpec[1] > spec[1]), selector).toBe(true);
    }
  });
});
