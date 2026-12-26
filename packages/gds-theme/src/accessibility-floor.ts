// The accessibility floor: minimums no theme may cross. The axes let a theme control shape,
// density, type, elevation, motion and reaction; this is the contract for which values are
// not available. No warning tier — a floor breach fails the build.
//
// Does not reimplement contrast. `createGdsThemeAccessibilityReport()` already scores colour
// pairs across every preset and scheme; the floor calls it and adopts its findings.

import { createGdsThemeAccessibilityReport, resolveGdsCssVariable } from './accessibility-report';
import { contrastRatio, deltaE76 } from './color-math';
import { displayContrastRatio } from './wcag';
import { evaluateGdsChartContrast, GDS_CHART_SERIES_COUNT } from './chart-tokens';
import {
  GDS_CONTROL_HEIGHT_EXCEPTIONS,
  GDS_CONTROL_SIZES,
  GDS_MIN_TARGET_PX,
} from './axes';
import { GDS_DARK_CARD_SEPARATION_MIN } from './semantic-token-source';
import { getGdsVibeThemeCssVariables, getGdsVibeThemes } from './vibe-themes';

/**
 * A floor breach is always a build failure.
 *
 * `report` is deliberately NOT a softer breach: it marks an axis the floor has begun *measuring*
 * but has never enforced, where turning the measurement into a gate would retroactively fail
 * presets that predate it. Its findings never fail a build, and a rule may only use it while that
 * remediation is genuinely outstanding — a `report` rule that could be enforced should be
 * enforced.
 */
export type GdsFloorSeverity = 'violation' | 'report';

/** Context a rule evaluates against: one preset in one scheme, with its resolved tokens. */
export interface GdsFloorContext {
  presetId: string;
  scheme: 'light' | 'dark';
  /** Every resolved `--gds-*` value for this preset and scheme. */
  tokens: Record<string, string>;
}

/** A single breach, phrased so the fix names the axis field to change. */
export interface GdsFloorViolation {
  ruleId: string;
  presetId: string;
  scheme: 'light' | 'dark';
  actual: string;
  required: string;
  wcag: string;
  fix: string;
  severity: GdsFloorSeverity;
}

/** A machine-checked minimum, tied to the axis that can breach it. */
export interface GdsFloorRule {
  id: string;
  axis: 'shape' | 'density' | 'type' | 'elevation' | 'motion' | 'reaction' | 'color' | 'cross-axis';
  wcag: string;
  rationale: string;
  evaluate(ctx: GdsFloorContext): GdsFloorViolation[];
}

/** CIE76 difference treated as just noticeable (Sharma, Digital Color Imaging Handbook: about 2.3). */
export const GDS_SURFACE_JND_DELTA_E = 2.3;

const px = (value: string | undefined): number | null => {
  const m = /^(-?\d*\.?\d+)px$/.exec(String(value ?? '').trim());
  return m ? parseFloat(m[1]) : null;
};

/** A measured ratio as printed in a finding, or `fallback` when the pair could not be measured. */
const shown = (ratio: number | null, required: number, fallback = 'unresolvable') =>
  (ratio === null ? fallback : displayContrastRatio(ratio, required));

const violation = (
  ctx: GdsFloorContext,
  rule: Pick<GdsFloorRule, 'id' | 'wcag'>,
  actual: string,
  required: string,
  fix: string,
): GdsFloorViolation => ({
  ruleId: rule.id, presetId: ctx.presetId, scheme: ctx.scheme, actual, required, wcag: rule.wcag, fix, severity: 'violation',
});

/** Same shape as {@link violation}, marked `report` so it measures without failing the build. */
const report = (
  ctx: GdsFloorContext,
  rule: Pick<GdsFloorRule, 'id' | 'wcag'>,
  actual: string,
  required: string,
  fix: string,
): GdsFloorViolation => ({
  ruleId: rule.id, presetId: ctx.presetId, scheme: ctx.scheme, actual, required, wcag: rule.wcag, fix, severity: 'report',
});

/**
 * The floor.
 *
 * Every rule is checkable from resolved tokens alone, so the gate runs over every preset in
 * both schemes without a browser. Rules needing real geometry belong to the runtime harness.
 */
export const gdsAccessibilityFloorRules: readonly GdsFloorRule[] = [
  {
    id: 'focus-ring-min-width',
    axis: 'reaction',
    wcag: '2.4.11 Focus Appearance (AA)',
    rationale: 'Below 2px a focus ring is not reliably visible, and a keyboard user has no other indication of where they are.',
    evaluate(ctx) {
      const width = px(ctx.tokens['--gds-focus-ring-width']);
      if (width === null || width >= 2) return [];
      return [violation(ctx, this, `${width}px`, '>= 2px', 'Raise `axes.reaction.focusRing.width` to at least 2px.')];
    },
  },
  {
    id: 'focus-ring-is-not-removed',
    axis: 'reaction',
    wcag: '2.4.7 Focus Visible (AA)',
    rationale: 'A theme must not be able to erase focus indication by setting the ring to none or transparent, directly or through a var() reference, or by pointing it at a role that does not exist. `--gds-focus-ring-color`, with `--gds-focus-ring-width`, `-offset` and `-style`, is the canonical focus role that every GDS focus indicator renders; its colour is held to 3:1 on the page and on the card by the contrast report.',
    evaluate(ctx) {
      const style = String(ctx.tokens['--gds-focus-ring-style'] ?? '').trim();
      const declared = String(ctx.tokens['--gds-focus-ring-color'] ?? '').trim();
      const colour = declared ? resolveGdsCssVariable(ctx.tokens, '--gds-focus-ring-color') : undefined;
      const out: GdsFloorViolation[] = [];
      if (style === 'none' || style === 'hidden') {
        out.push(violation(ctx, this, style, 'solid | dashed | double', 'Set `axes.reaction.focusRing.style` to a visible style.'));
      }
      if (declared && colour === undefined) {
        out.push(violation(ctx, this, `${declared} (unresolved)`, 'a colour role that exists', 'Point `axes.reaction.focusRing.colorRole` at a semantic role the theme emits.'));
      } else if (colour !== undefined && /transparent/i.test(colour)) {
        out.push(violation(ctx, this, colour, 'a visible colour role', 'Point `axes.reaction.focusRing.colorRole` at a visible semantic role.'));
      }
      return out;
    },
  },
  {
    id: 'control-height-min-target',
    axis: 'density',
    wcag: '2.5.5 Target Size (AAA) / 2.5.8 Target Size Minimum (AA)',
    rationale: 'A primary control smaller than 44px is unpleasant to hit on a phone and fails the stricter target-size guidance GDS holds itself to.',
    evaluate(ctx) {
      const out: GdsFloorViolation[] = [];
      for (const size of GDS_CONTROL_SIZES) {
        if (GDS_CONTROL_HEIGHT_EXCEPTIONS[size]) continue;   // recorded exception
        const height = px(ctx.tokens[`--gds-control-height-${size}`]);
        if (height === null || height >= GDS_MIN_TARGET_PX) continue;
        out.push(violation(ctx, this, `${size} = ${height}px`, `>= ${GDS_MIN_TARGET_PX}px`,
          `Raise \`axes.density.controlHeights.${size}\`, or record an exception if this size is genuinely not a primary target.`));
      }
      return out;
    },
  },
  {
    id: 'body-line-height-min',
    axis: 'type',
    wcag: '1.4.12 Text Spacing (AA)',
    rationale: 'Body text below 1.5 line-height is materially harder to read for users with dyslexia or low vision.',
    evaluate(ctx) {
      const lh = Number(ctx.tokens['--gds-line-height-md']);
      if (!Number.isFinite(lh) || lh >= 1.5) return [];
      return [violation(ctx, this, String(lh), '>= 1.5', 'Raise `axes.type.lineHeights.md` to at least 1.5.')];
    },
  },
  {
    id: 'motion-duration-bounded',
    axis: 'motion',
    wcag: '2.2.2 Pause, Stop, Hide (A)',
    rationale: 'A transition longer than two seconds is an animation the user cannot skip.',
    evaluate(ctx) {
      const out: GdsFloorViolation[] = [];
      for (const [name, value] of Object.entries(ctx.tokens)) {
        if (!name.startsWith('--gds-motion-duration-')) continue;
        const ms = /^(\d*\.?\d+)ms$/.exec(String(value).trim());
        if (!ms || parseFloat(ms[1]) <= 2000) continue;
        out.push(violation(ctx, this, `${name} = ${value}`, '<= 2000ms',
          `Lower \`axes.motion.durations.${name.replace('--gds-motion-duration-', '')}\`.`));
      }
      return out;
    },
  },
  {
    id: 'reduced-motion-not-overridden',
    axis: 'motion',
    wcag: '2.3.3 Animation from Interactions (AAA)',
    rationale: 'A theme may make motion calmer than the user asked for; it may never make it louder.',
    evaluate(ctx) {
      const policy = String(ctx.tokens['--gds-motion-policy'] ?? 'system').trim();
      if (['system', 'reduce', 'no-motion'].includes(policy)) return [];
      return [violation(ctx, this, policy, 'system | reduce | no-motion',
        'Remove the policy override; there is no value that ignores a reduced-motion preference.')];
    },
  },
  {
    id: 'badge-tone-pairs-legible',
    axis: 'color',
    wcag: '1.4.3 Contrast (Minimum) (AA)',
    rationale: 'A status badge is often the only signal that something needs attention, so an illegible one is a functional failure rather than a cosmetic one.',
    evaluate(ctx) {
      const out: GdsFloorViolation[] = [];
      for (const lane of ['soft', 'solid'] as const) {
        for (const tone of ['success', 'warning', 'danger', 'info', 'neutral'] as const) {
          const bg = ctx.tokens[`--gds-badge-${lane}-${tone}`];
          const fg = ctx.tokens[`--gds-badge-${lane}-${tone}-fg`];
          if (!bg || !fg) {
            out.push(violation(ctx, this, `${lane}-${tone} missing`, 'both halves emitted',
              'Emit the pair from emitBadgeToneCssVariables; a half-emitted pair renders an unverifiable badge.'));
            continue;
          }
          const ratio = contrastRatio(fg, bg, bg);
          if (ratio === null || ratio < 4.5) {
            out.push(violation(ctx, this, `${lane}-${tone} = ${shown(ratio, 4.5)}:1`, '>= 4.5:1',
              'The foreground is derived against the background; if this fails, the derivation or the state colour changed.'));
          }
        }
      }
      const validation = ctx.tokens['--gds-badge-validation'];
      if (validation) {
        const fg = ctx.tokens['--gds-badge-validation-fg'];
        const ratio = fg ? contrastRatio(fg, validation, validation) : null;
        if (ratio === null || ratio < 4.5) {
          out.push(violation(ctx, this, fg ? `validation = ${shown(ratio, 4.5)}:1` : 'validation foreground missing', '>= 4.5:1',
            'Set `--gds-badge-validation-fg` against `--gds-badge-validation`, or derive both with emitBadgeToneCssVariables.'));
        }
      }
      return out;
    },
  },
  {
    id: 'state-role-surface-contrast',
    axis: 'color',
    wcag: '1.4.11 Non-text Contrast (AA)',
    rationale: 'State colours paint meters, chart series, dots and borders, and state text reads as body copy, so both have to be seen on the page and the card.',
    evaluate(ctx) {
      const out: GdsFloorViolation[] = [];
      for (const role of ['success', 'warning', 'danger', 'info'] as const) {
        for (const [token, surfaces, minimum] of [
          [`--gds-state-${role}`, ['--gds-bg-page', '--gds-bg-card'], 3],
          [`--gds-state-${role}-text`, ['--gds-bg-card'], 4.5],
        ] as const) {
          const colour = ctx.tokens[token];
          if (!colour) continue;
          for (const surface of surfaces) {
            const background = ctx.tokens[surface];
            if (!background) continue;
            const ratio = contrastRatio(colour, background, background);
            if (ratio === null || ratio < minimum) {
              out.push(violation(ctx, this, `${token} ${colour} on ${surface} ${background} = ${shown(ratio, minimum)}:1`, `>= ${minimum}:1`,
                'Supply a darker (light scheme) or lighter (dark scheme) state colour.'));
            }
          }
        }
      }
      return out;
    },
  },
  {
    id: 'brand-fill-not-text-colour',
    axis: 'color',
    wcag: '1.4.11 Non-text Contrast (AA)',
    rationale: 'A primary control or info badge filled with the body text colour reads as text, not as a control.',
    evaluate(ctx) {
      const text = ctx.tokens['--gds-text-body'];
      if (!text) return [];
      const out: GdsFloorViolation[] = [];
      for (const role of ['--gds-brand-primary', '--gds-state-info']) {
        if (ctx.tokens[role] === text) {
          out.push(violation(ctx, this, `${role} = ${text} (the body text colour)`, 'a value other than the body text colour',
            'Derive it with deriveGdsReadableGrey, or run the lane through applyGdsGreyWhenText.'));
        }
      }
      return out;
    },
  },
  {
    id: 'surface-hierarchy-legible',
    axis: 'color',
    wcag: '1.4.3 Contrast (Minimum) (AA); 1.4.11 Non-text Contrast (AA)',
    rationale: 'Text on the sidebar and on raised panels is still text, and a strong border exists to be seen.',
    evaluate(ctx) {
      const out: GdsFloorViolation[] = [];
      for (const surface of ['--gds-bg-sidebar', '--gds-bg-raised']) {
        const fill = ctx.tokens[surface];
        if (!fill) {
          out.push(violation(ctx, this, `${surface} missing`, 'emitted', 'Emit it from emitSurfaceHierarchyCssVariables.'));
          continue;
        }
        for (const text of ['--gds-text-body', '--gds-text-meta']) {
          const ratio = contrastRatio(ctx.tokens[text] ?? '', fill, fill);
          if (ratio === null || ratio < 4.5) {
            out.push(violation(ctx, this, `${text} on ${surface} = ${shown(ratio, 4.5)}:1`, '>= 4.5:1',
              'The surface is derived from the shell, page and card; if text fails on it, one of those changed.'));
          }
        }
      }
      const card = ctx.tokens['--gds-bg-card'];
      const strong = ctx.tokens['--gds-border-strong'];
      const ratio = strong && card ? contrastRatio(strong, card, card) : null;
      if (ratio === null || ratio < 3) {
        out.push(violation(ctx, this, `--gds-border-strong on --gds-bg-card = ${shown(ratio, 3, 'missing')}:1`, '>= 3:1',
          'emitSurfaceHierarchyCssVariables pushes the strong border to 3:1 against the card.'));
      }
      return out;
    },
  },
  {
    id: 'nav-states-legible',
    axis: 'color',
    wcag: '1.4.3 Contrast (Minimum) (AA); 1.4.11 Non-text Contrast (AA)',
    rationale: 'The active navigation item is where the user is; its label must be readable and its indicator visible against the sidebar.',
    evaluate(ctx) {
      const out: GdsFloorViolation[] = [];
      const sidebar = ctx.tokens['--gds-bg-sidebar'];
      const activeBg = ctx.tokens['--gds-nav-active-bg'];
      const pairs: Array<[string, string | undefined, string | undefined, number]> = [
        ['active label', ctx.tokens['--gds-nav-active-fg'], activeBg, 4.5],
        ['hover label', ctx.tokens['--gds-text-body'], ctx.tokens['--gds-nav-hover-bg'], 4.5],
        ['inactive label', ctx.tokens['--gds-text-body'], sidebar, 4.5],
        ['indicator on sidebar', ctx.tokens['--gds-nav-active-indicator'], sidebar, 3],
        ['indicator on active background', ctx.tokens['--gds-nav-active-indicator'], activeBg, 3],
      ];
      for (const [label, fg, bg, min] of pairs) {
        const ratio = fg && bg ? contrastRatio(fg, bg, bg) : null;
        if (ratio === null || ratio < min) {
          out.push(violation(ctx, this, `${label} = ${shown(ratio, min, 'missing')}:1`, `>= ${min}:1`,
            'Nav states are derived in emitSurfaceHierarchyCssVariables (semantic token source) from the sidebar, body text and brand accent; if one fails, one of those changed.'));
        }
      }
      return out;
    },
  },
  {
    id: 'message-bubbles-legible',
    axis: 'color',
    wcag: '1.4.3 Contrast (Minimum) (AA)',
    rationale: 'A message bubble is the content of a conversation; its text must be readable for both sides.',
    evaluate(ctx) {
      const out: GdsFloorViolation[] = [];
      for (const side of ['self', 'other']) {
        const bg = ctx.tokens[`--gds-message-${side}-bg`];
        const fg = ctx.tokens[`--gds-message-${side}-fg`];
        const ratio = bg && fg ? contrastRatio(fg, bg, bg) : null;
        if (ratio === null || ratio < 4.5) {
          out.push(violation(ctx, this, `${side} bubble = ${shown(ratio, 4.5, 'missing')}:1`, '>= 4.5:1',
            'Message roles are derived in emitSurfaceHierarchyCssVariables (semantic token source) from the brand accent, card and raised surface.'));
        }
      }
      return out;
    },
  },
  {
    id: 'surface-separation',
    axis: 'color',
    wcag: '1.4.11 Non-text Contrast (AA), informative: a surface is not a UI component',
    rationale: `A sidebar whose fill matches both the page and the card (CIE76 below ${GDS_SURFACE_JND_DELTA_E}, a just-noticeable difference) is told apart only by its border. Reported, not enforced: in light schemes a darker sidebar would take muted text below 4.5:1, so most presets keep a two-level fill and rely on borders and elevation.`,
    evaluate(ctx) {
      const page = ctx.tokens['--gds-bg-page'];
      const sidebar = ctx.tokens['--gds-bg-sidebar'];
      const card = ctx.tokens['--gds-bg-card'];
      if (!page || !sidebar || !card) return [];
      const toPage = deltaE76(page, sidebar) ?? 0;
      const toCard = deltaE76(sidebar, card) ?? 0;
      if (toPage >= GDS_SURFACE_JND_DELTA_E || toCard >= GDS_SURFACE_JND_DELTA_E) return [];
      return [report(ctx, this, `sidebar ${sidebar}: dE ${toPage.toFixed(1)} from page, ${toCard.toFixed(1)} from card`, `>= ${GDS_SURFACE_JND_DELTA_E} from at least one`,
        'The sidebar is separated by its border only. Tint the preset\'s shell or canvas in the semantic token source (vibe-themes.ts) if a filled separation is wanted.')];
    },
  },
  {
    id: 'dark-card-separation',
    axis: 'color',
    wcag: '1.4.11 Non-text Contrast (AA)',
    rationale: `In a dark scheme a card must stand off the page: its fill at least ${GDS_DARK_CARD_SEPARATION_MIN.fill}:1 from the canvas, or its border at least ${GDS_DARK_CARD_SEPARATION_MIN.border}:1 against it. Below both, cards and page read as one washed-out surface.`,
    evaluate(ctx) {
      if (ctx.scheme !== 'dark') return [];
      const canvas = ctx.tokens['--gds-bg-canvas'];
      const card = ctx.tokens['--gds-bg-card'];
      if (!canvas || !card) {
        return [violation(ctx, this, `--gds-bg-canvas ${canvas ?? 'missing'}, --gds-bg-card ${card ?? 'missing'}`, 'both emitted', 'Emit both from the semantic token source.')];
      }
      const fill = contrastRatio(card, canvas, canvas) ?? 1;
      const borderToken = ctx.tokens['--gds-border-card'];
      const border = borderToken ? contrastRatio(borderToken, canvas, card) ?? 1 : 1;
      if (fill >= GDS_DARK_CARD_SEPARATION_MIN.fill || border >= GDS_DARK_CARD_SEPARATION_MIN.border) return [];
      return [violation(ctx, this, `card ${card} on canvas ${canvas}: fill ${displayContrastRatio(fill, GDS_DARK_CARD_SEPARATION_MIN.fill)}:1, border ${displayContrastRatio(border, GDS_DARK_CARD_SEPARATION_MIN.border)}:1`,
        `fill >= ${GDS_DARK_CARD_SEPARATION_MIN.fill}:1 or border >= ${GDS_DARK_CARD_SEPARATION_MIN.border}:1`,
        'Lift the preset\'s dark card surface (surfaceDark, or bg.card in the semantic token source) toward white until the fill step is met.')];
    },
  },
  {
    id: 'chart-roles-legible',
    axis: 'color',
    wcag: '1.4.11 Non-text Contrast (AA); 1.4.3 Contrast (Minimum) (AA)',
    rationale: 'A chart series that fades into the card cannot be read or told apart, and axis labels are text.',
    evaluate(ctx) {
      const out: GdsFloorViolation[] = [];
      for (const result of evaluateGdsChartContrast(ctx.tokens)) {
        if (!result.value) {
          out.push(violation(ctx, this, `${result.role} missing`, 'emitted',
            'Emit the chart roles from emitChartCssVariables.'));
        } else if (!result.passes) {
          out.push(violation(ctx, this, `${result.role} = ${result.ratio}:1 on ${result.surface}`, `>= ${result.required}:1`,
            'The series is pushed to contrast against --gds-bg-card in emitChartCssVariables; if this fails, the card or the seed colour changed.'));
        }
      }
      const series = Array.from({ length: GDS_CHART_SERIES_COUNT }, (_, i) => ctx.tokens[`--gds-chart-series-${i + 1}`]);
      if (series.every(Boolean) && new Set(series).size !== series.length) {
        out.push(violation(ctx, this, series.join(', '), 'eight distinct series colours',
          'Two series resolve to the same colour; adjust the candidate order in chart-tokens.ts.'));
      }
      return out;
    },
  },
  {
    id: 'primary-cta-text-contrast',
    axis: 'color',
    wcag: '1.4.3 Contrast (Minimum) (AA)',
    rationale: 'The filled primary button is used for a page\'s main action: it paints `--gds-action-fill-fg` on `--gds-vibe-primary`, and its label is normal-weight text.',
    evaluate(ctx) {
      const fill = ctx.tokens['--gds-vibe-primary'];
      const fg = ctx.tokens['--gds-action-fill-fg'];
      if (!fill) return [];
      const ratio = contrastRatio(fg ?? '', fill, fill);
      if (ratio !== null && ratio >= 4.5) return [];
      return [violation(ctx, this, `${fg ?? 'missing'} on ${fill} = ${shown(ratio, 4.5)}:1`, '>= 4.5:1',
        'Emit `--gds-action-fill-fg` from readableForeground over the emitted primary.')];
    },
  },
  {
    id: 'action-fill-separation',
    axis: 'color',
    wcag: '1.4.11 Non-text Contrast (AA)',
    rationale: 'A filled button or accent mark that matches the page or card it sits on cannot be told apart from it.',
    evaluate(ctx) {
      const out: GdsFloorViolation[] = [];
      for (const role of ['--gds-vibe-primary', '--gds-vibe-accent']) {
        for (const surface of ['--gds-vibe-canvas', '--gds-bg-card']) {
          const fill = ctx.tokens[role];
          const bg = ctx.tokens[surface];
          if (!fill || !bg) continue;
          const ratio = contrastRatio(fill, bg, bg);
          if (ratio === null || ratio < 3) {
            out.push(violation(ctx, this, `${role} ${fill} on ${surface} ${bg} = ${shown(ratio, 3)}:1`, '>= 3:1',
              'getGdsVibeThemeCssVariables separates the primary and accent from canvas and card; a failure means a surface it does not know about.'));
          }
        }
      }
      return out;
    },
  },
  {
    id: 'action-gradient-text-contrast',
    axis: 'color',
    wcag: '1.4.3 Contrast (Minimum) (AA)',
    rationale: 'A gradient button fill carries a normal-weight label across its whole width, so every stop must clear 4.5:1.',
    evaluate(ctx) {
      const gradient = ctx.tokens['--gds-vibe-action-gradient'];
      const fg = ctx.tokens['--gds-vibe-action-gradient-fg'];
      if (!gradient) return [];
      const stops = gradient.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi) ?? [];
      const out: GdsFloorViolation[] = [];
      if (stops.length === 0) out.push(violation(ctx, this, gradient, 'parseable colour stops', 'Declare stops as hex or rgb() values.'));
      for (const stop of stops) {
        const ratio = contrastRatio(fg ?? '', stop, stop);
        if (ratio === null || ratio < 4.5) {
          out.push(violation(ctx, this, `${fg ?? 'missing'} on ${stop} = ${shown(ratio, 4.5)}:1`, '>= 4.5:1',
            'Darken (light label) or lighten (dark label) that stop in the preset\'s actionGradient.'))
        }
      }
      return out;
    },
  },
  {
    id: 'ai-accent-text-contrast',
    axis: 'color',
    wcag: '1.4.3 Contrast (Minimum) (AA)',
    rationale:
      'The reserved ai.accent role is a non-text, sub-brand identity colour — the Linen handoff\'s Scout orange, #ff6b35 — never a general text or action fill. White on it measures 2.84:1, clearing neither AA text threshold. This rule measures and prints that number every run so it stays derived, never retyped as prose, without treating a non-text lane as a text-contrast failure it never claimed to pass.',
    evaluate(ctx) {
      const fill = ctx.tokens['--gds-ai-accent'];
      if (!fill) return [];
      const ratio = contrastRatio('#ffffff', fill, fill);
      if (ratio === null || ratio >= 4.5) return [];
      return [report(ctx, this, `white on ${fill} = ${displayContrastRatio(ratio, 4.5)}:1`, '>= 4.5:1',
        'Reserved non-text sub-brand lane; gradient-filled controls carry >=14px/600 text per the lane rule (THEME_GOVERNANCE.md), not this fill alone.')];
    },
  },
  {
    id: 'outline-accent-text-contrast',
    axis: 'color',
    wcag: '1.4.3 Contrast (Minimum) (AA)',
    rationale: 'SemanticButton\'s `outline-accent` intent renders `--gds-brand-accent-action` as its label and stroke on the page.',
    evaluate(ctx) {
      const fill = ctx.tokens['--gds-brand-accent-action'];
      const page = ctx.tokens['--gds-bg-page'];
      if (!fill || !page) return [];
      const ratio = contrastRatio(fill, page, page);
      if (ratio === null || ratio >= 4.5) return [];
      return [violation(ctx, this, `${fill} on ${page} = ${displayContrastRatio(ratio, 4.5)}:1`, '>= 4.5:1',
        'Derive `--gds-brand-accent-action` against this scheme\'s own canvas and card.')];
    },
  },
  {
    id: 'disabled-control-still-distinguishable',
    axis: 'color',
    wcag: '1.4.1 Use of Color (A)',
    rationale: 'A disabled control whose text and background are the same value is invisible rather than merely muted.',
    evaluate(ctx) {
      const fg = ctx.tokens['--gds-control-disabledText'];
      const bg = ctx.tokens['--gds-control-disabledBg'];
      if (!fg || !bg || fg !== bg) return [];
      return [violation(ctx, this, `${fg} on ${bg}`, 'foreground != background',
        'Give `control.disabledText` and `control.disabledBg` different values in the semantic token source.')];
    },
  },
];

/** Evaluates every floor rule against one preset/scheme. */
export function validateGdsAccessibilityFloor(ctx: GdsFloorContext): GdsFloorViolation[] {
  return gdsAccessibilityFloorRules.flatMap((rule) => rule.evaluate(ctx));
}

/**
 * Evaluates the floor across every preset and scheme, and folds in the colour-contrast
 * findings from the existing accessibility report rather than re-deriving them.
 */
export function auditGdsAccessibilityFloor(): {
  presetsChecked: number;
  rulesEvaluated: number;
  violations: GdsFloorViolation[];
  /** Findings from `report`-severity rules: measured, never build-failing. */
  reports: GdsFloorViolation[];
} {
  const presets = getGdsVibeThemes();
  if (!presets.length) throw new Error('No presets found — the accessibility floor cannot pass vacuously.');
  if (!gdsAccessibilityFloorRules.length) throw new Error('Empty floor rule set — refusing to pass.');

  const violations: GdsFloorViolation[] = [];
  for (const { id } of presets) {
    for (const scheme of ['light', 'dark'] as const) {
      violations.push(...validateGdsAccessibilityFloor({ presetId: id, scheme, tokens: getGdsVibeThemeCssVariables(id, scheme) }));
    }
  }

  // Contrast is not recomputed here; the report already scores every colour pair across
  // every preset and scheme.
  for (const finding of createGdsThemeAccessibilityReport().findings) {
    if (finding.severity !== 'blocking') continue;
    violations.push({
      ruleId: 'color-contrast-floor',
      presetId: finding.themeId,
      scheme: finding.mode,
      actual: `${finding.ratio}:1 (${finding.foreground} on ${finding.background})`,
      required: `>= ${finding.minimumRatio}:1`,
      wcag: '1.4.3 Contrast (Minimum) (AA)',
      fix: `Adjust the ${finding.role} pair in the semantic token source.`,
      severity: 'violation',
    });
  }

  return {
    presetsChecked: presets.length * 2,
    rulesEvaluated: gdsAccessibilityFloorRules.length,
    violations: violations.filter((v) => v.severity !== 'report'),
    reports: violations.filter((v) => v.severity === 'report'),
  };
}

/** Human-readable spec of the floor, used to keep the docs in step with the rules. */
export function describeGdsAccessibilityFloor(): string {
  return gdsAccessibilityFloorRules
    .map((r) => `- **${r.id}** (${r.axis} axis, ${r.wcag}) — ${r.rationale}`)
    .join('\n');
}
