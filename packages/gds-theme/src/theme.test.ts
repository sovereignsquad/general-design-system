import { describe, expect, it } from 'vitest';
import { getGdsExactContrastRatio } from './contrast';
import { createPublicBrandTheme, gdsDarkPublicTheme, gdsEditorialPublicTheme, gdsFlatSurfaceTheme, gdsTheme } from './theme';
import { GDS_SPACE_ROLE_KEYS, GDS_SPACE_STEPS } from './axes';

describe('gdsTheme spacing keys (#1071, #1078)', () => {
  it('names every density step and every space role, each reading its own token', () => {
    const keys = [...GDS_SPACE_STEPS, ...GDS_SPACE_ROLE_KEYS];
    const aliases = GDS_SPACE_ROLE_KEYS.map((key) => key.replace('-', ''));
    expect(Object.keys(gdsTheme.spacing).sort()).toEqual([...keys, ...aliases].sort());
    for (const key of keys) expect(gdsTheme.spacing[key]).toBe(`var(--gds-space-${key})`);
  });

  it('resolves a role key passed to a Mantine style prop, which drops the first hyphen before lookup', () => {
    for (const key of GDS_SPACE_ROLE_KEYS) {
      expect((gdsTheme.spacing as Record<string, string>)[key.replace('-', '')]).toBe(`var(--gds-space-${key})`);
    }
  });
});

/** A value that grows to the touch-target floor on a touch screen. */
const onTouch = (value: string) => `max(${value}, var(--gds-touch-target-min, 0px))`;
const height = (step: string) => (step === 'xs' || step === 'sm' ? onTouch(`var(--gds-control-height-${step})`) : `var(--gds-control-height-${step})`);

describe('gdsTheme Input.vars (#1070)', () => {
  const CORNERS = { '--input-radius': 'var(--gds-radius-input)' };
  const wrapper = (size?: string) => gdsTheme.components.Input.vars(gdsTheme, { size }).wrapper;

  it('reads height and label size from the density axis for every named step, sm when unset', () => {
    expect(wrapper(undefined)).toEqual({
      ...CORNERS,
      '--input-height': height('sm'),
      '--input-fz': 'max(1rem, var(--gds-control-font-size-sm))',
    });
    for (const step of ['xs', 'sm', 'md', 'lg', 'xl']) {
      expect(wrapper(step)['--input-height']).toBe(height(step));
    }
  });

  it('never lets an input label render below 16px, so mobile browsers do not zoom on focus', () => {
    for (const step of ['xs', 'sm', 'md', 'lg', 'xl']) {
      expect(wrapper(step)['--input-fz']).toBe(`max(1rem, var(--gds-control-font-size-${step}))`);
    }
  });

  it('leaves literal sizes to Mantine', () => {
    expect(wrapper('40px')).toEqual(CORNERS);
  });
});

describe('gdsTheme control sizing vars (#1070)', () => {
  const vars = (component: string, size?: string) => gdsTheme.components[component].vars(gdsTheme, { size });

  it('routes Button height, padding and label size through the density axis', () => {
    expect(vars('Button', 'lg').root).toEqual({
      '--button-height': 'var(--gds-control-height-lg)',
      '--button-padding-x': 'var(--gds-control-padding-x-lg)',
      '--button-fz': 'var(--gds-control-font-size-lg)',
      '--gds-control-icon-size': 'var(--gds-control-icon-size-lg)',
      '--gds-control-gap': 'var(--gds-control-gap-lg)',
    });
  });

  it('keeps compact Button geometry but sizes its icons and gap from the base step', () => {
    expect(vars('Button', 'compact-md').root).toEqual({
      '--button-height': onTouch('var(--button-height-compact-md)'),
      '--gds-control-icon-size': 'var(--gds-control-icon-size-md)',
      '--gds-control-gap': 'var(--gds-control-gap-md)',
    });
  });

  it('gives ActionIcon input-* sizes the field height', () => {
    expect(vars('ActionIcon', 'input-md').root).toMatchObject({ '--ai-size': 'var(--gds-control-height-md)' });
  });

  it('scales controls without a shared height from Mantine\'s own per-size values', () => {
    expect(vars('ActionIcon').root).toMatchObject({ '--ai-size': onTouch('calc(var(--ai-size-md) * var(--gds-control-scale-md))') });
    expect(vars('Checkbox', 'lg').root).toEqual({ '--checkbox-size': 'calc(var(--checkbox-size-lg) * var(--gds-control-scale-lg))' });
    expect(Object.keys(vars('Switch').root)).toEqual(['--switch-height', '--switch-width', '--switch-thumb-size', '--switch-track-label-padding', '--switch-label-font-size']);
    expect(vars('Badge').root['--badge-height']).toBe('calc(var(--badge-height-md) * var(--gds-control-scale-md))');
    expect(vars('Chip', 'xs').root['--chip-fz']).toBe('var(--gds-control-font-size-xs)');
  });

  it('keeps dense and marked icon buttons at their size on a touch screen (#1283)', () => {
    for (const [component, name] of [['ActionIcon', 'ai'], ['CloseButton', 'cb']]) {
      const size = (props: object) => gdsTheme.components[component].vars(gdsTheme, props).root[`--${name}-size`];
      expect(size({ size: 'lg' })).toBe(onTouch(`calc(var(--${name}-size-lg) * var(--gds-control-scale-lg))`));
      expect(size({ size: 'sm' })).toBe(`calc(var(--${name}-size-sm) * var(--gds-control-scale-sm))`);
      expect(size({ 'data-gds-target-exception': 'dense-toolbar' })).toBe(`calc(var(--${name}-size-md) * var(--gds-control-scale-md))`);
    }
    expect(vars('PasswordInput').root['--psi-button-size']).toBe(onTouch('var(--psi-button-size-sm)'));
  });
});

describe('gdsTheme overlay elevation scale (#395)', () => {
  it('gives Popover (and everything built on it — Menu, HoverCard, Select/Combobox dropdowns) an explicit documented shadow tier', () => {
    expect(gdsTheme.components.Popover.defaultProps).toEqual({ shadow: 'md' });
  });

  it('does not touch shadows.sm, which Card already depends on for its own established default', () => {
    expect(gdsTheme.components.Card.defaultProps).toMatchObject({ shadow: 'sm' });
  });

  it('publishes explicit md/lg overlay shadow values rather than leaving them at silent Mantine defaults', () => {
    expect(gdsTheme.shadows.md).toBe('0 8px 24px rgba(15, 23, 42, 0.08)');
    expect(gdsTheme.shadows.lg).toBe('0 16px 40px rgba(15, 23, 42, 0.12)');
  });
});

describe('gdsTheme NavLink touch-target floor (#629)', () => {
  it('resolves NavLink row height from the governed control-height token, not a restated number', () => {
    expect(gdsTheme.components.NavLink.styles.root.minHeight).toBe('var(--gds-control-height-md)');
  });

  it('keeps the floor on every shipped lane, since a lane that dropped it would reintroduce the defect site-wide', () => {
    for (const lane of [gdsDarkPublicTheme, gdsFlatSurfaceTheme, gdsEditorialPublicTheme]) {
      expect(lane.components.NavLink.styles.root.minHeight).toBe('var(--gds-control-height-md)');
    }
  });
});

describe('gdsTheme Burger touch-target floor (#1037)', () => {
  it('sizes the menu toggle from the governed control-height token on every shipped lane', () => {
    for (const lane of [gdsTheme, gdsDarkPublicTheme, gdsFlatSurfaceTheme, gdsEditorialPublicTheme]) {
      const root = (lane.components.Burger.styles as { root: Record<string, string> }).root;
      expect(root.minWidth).toBe('var(--gds-control-height-md)');
      expect(root.minHeight).toBe('var(--gds-control-height-md)');
    }
  });
});

describe('Badge type tokens (#952)', () => {
  it('reads opt-in weight and case tokens with Mantine\'s own Badge values as fallbacks', () => {
    const root = (gdsTheme.components.Badge.styles as { root: Record<string, string> }).root;
    expect(root.fontWeight).toBe('var(--gds-badge-font-weight, var(--gds-weight-bold))');
    expect(root.textTransform).toBe('var(--gds-badge-text-transform, uppercase)');
  });
});

describe('createPublicBrandTheme canvas (#768)', () => {
  const variables = (theme: { other?: Record<string, unknown> }) => theme.other?.gdsCssVariables as Record<string, string>;

  it('derives text roles that reach 4.5:1 on the supplied page colour, in both schemes', () => {
    const vars = variables(createPublicBrandTheme({ canvas: '#f7f5ef' }));
    // The default meta role is below 4.5:1 on this canvas.
    expect(getGdsExactContrastRatio('#64748b', '#f7f5ef')).toBeLessThan(4.5);
    expect(vars['--gds-bg-page']).toBe('#f7f5ef');
    for (const role of ['--gds-text-body', '--gds-text-primary', '--gds-text-meta', '--gds-text-secondary']) {
      expect(getGdsExactContrastRatio(vars[role], vars['--gds-bg-page'])).toBeGreaterThanOrEqual(4.5);
      expect(getGdsExactContrastRatio(vars[`${role}-dark`], vars['--gds-bg-page-dark'])).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('accepts a dark page colour for the dark scheme and keeps other theme variables', () => {
    const vars = variables(createPublicBrandTheme({
      canvas: { dark: '#3a3a3a' },
      overrides: { other: { gdsCssVariables: { '--gds-price': '#111111' } } },
    }));
    expect(vars['--gds-price']).toBe('#111111');
    expect(getGdsExactContrastRatio(vars['--gds-text-secondary-dark'], '#3a3a3a')).toBeGreaterThanOrEqual(4.5);
  });

  it('rejects a canvas of the wrong polarity or form', () => {
    expect(() => createPublicBrandTheme({ canvas: '#101010' })).toThrow(/canvas\.light/);
    expect(() => createPublicBrandTheme({ canvas: { dark: '#ffffff' } })).toThrow(/canvas\.dark/);
    expect(() => createPublicBrandTheme({ canvas: 'var(--page)' })).toThrow(/canvas\.light/);
  });
});
