import {
  GDS_DEFAULT_DENSITY_AXIS,
  GDS_DEFAULT_ELEVATION_AXIS,
  GDS_DEFAULT_LAYOUT_AXIS,
  GDS_DEFAULT_SHAPE_AXIS,
  GDS_DEFAULT_TYPOGRAPHY_AXIS,
  type GdsDensityAxis,
  type GdsElevationAxis,
  type GdsLayoutAxis,
  type GdsLayoutStructure,
  type GdsShapeAxis,
  type GdsTextRole,
  type GdsTextTreatment,
  type GdsThemeAxes,
  type GdsTypographyAxis,
} from '../axes';
import type { GdsFontLaneId } from '../font-lanes';

type Treatments = Partial<Record<GdsTextRole, Partial<GdsTextTreatment>>>;

type TypeScale = Pick<GdsTypographyAxis, 'headings' | 'lineHeights'> & { base?: string; ratio?: number };

function typography(display: GdsFontLaneId, body: GdsFontLaneId, treatments: Treatments, scale: TypeScale = {}, mono: GdsFontLaneId = body): GdsTypographyAxis {
  const { base, ratio, headings, lineHeights } = scale;
  return {
    ...GDS_DEFAULT_TYPOGRAPHY_AXIS,
    lanes: { display, body, mono },
    scale: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.scale, ...(base ? { base } : {}), ...(ratio ? { ratio } : {}) },
    lineHeights: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.lineHeights, ...lineHeights },
    headings,
    treatments,
  };
}

function layout(structure: Partial<GdsLayoutStructure>): GdsLayoutAxis {
  return { ...GDS_DEFAULT_LAYOUT_AXIS, structure: { ...GDS_DEFAULT_LAYOUT_AXIS.structure, ...structure } };
}

function shape(scale: Partial<GdsShapeAxis['scale']>, roles: GdsShapeAxis['roles'], defaultStep: GdsShapeAxis['defaultStep'] = 'md'): GdsShapeAxis {
  return { scale: { ...GDS_DEFAULT_SHAPE_AXIS.scale, ...scale }, roles, defaultStep };
}

function density(spaceRoles: GdsDensityAxis['spaceRoles']): GdsDensityAxis {
  return { ...GDS_DEFAULT_DENSITY_AXIS, spaceRoles };
}

const FLAT_ELEVATION: GdsElevationAxis = {
  ...GDS_DEFAULT_ELEVATION_AXIS,
  roles: { ...GDS_DEFAULT_ELEVATION_AXIS.roles, card: 0, panel: 0 },
};

const SHARP_SCALE = { xs: '0', sm: '0', md: '0', lg: '0', xl: '0' };

/** Rounded, airy and friendly: one soft face, pill actions, banded card headers. */
export const MEADOW_IDENTITY: GdsThemeAxes = {
  shape: shape({ sm: '0.5rem', md: '0.875rem', lg: '1.375rem', xl: '2rem' }, { card: 'lg', panel: 'lg', button: 'pill', input: 'md', chip: 'pill', badge: 'pill' }),
  density: density({ 'card-padding': { default: 'lg' }, 'grid-gap': { default: 'lg' } }),
  layout: layout({ navigation: 'sidebar', headerAlign: 'start', contentWidth: 'standard', phoneNavigation: 'bottom-bar' }),
  type: typography('nunito', 'nunito', {
    heading: { weight: 'bold' },
    overline: { tracking: '0.12em' },
  }, {
    ratio: 1.2,
    headings: { h1: { size: '2.75rem', lineHeight: 1.2 }, h2: { size: '2rem', lineHeight: 1.25 }, h3: { size: '1.375rem', lineHeight: 1.35 } },
    lineHeights: { md: 1.65 },
  }),
  surface: { cardHeader: 'band', disclosure: 'pill', primaryAction: 'pill' },
};

/** Loud and square: uppercase grotesk headings, heavy strokes, a red top stripe, drawer navigation. */
export const RUBY_IDENTITY: GdsThemeAxes = {
  shape: shape(SHARP_SCALE, { badge: 'none', chip: 'none', avatar: 'pill' }),
  layout: layout({ navigation: 'drawer', headerAlign: 'start', contentWidth: 'wide' }),
  type: typography('space-grotesk', 'dm-sans', {
    heading: { transform: 'uppercase', tracking: '0.01em', weight: 'bold' },
    button: { transform: 'uppercase', tracking: '0.08em', weight: 'bold' },
    label: { transform: 'uppercase', tracking: '0.06em', weight: 'semibold' },
    overline: { tracking: '0.16em' },
  }, {
    ratio: 1.25,
    headings: { h1: { size: '3rem', lineHeight: 1.05 }, h2: { size: '2rem', lineHeight: 1.1 }, h3: { size: '1.375rem', lineHeight: 1.2 } },
  }),
  surface: {
    strokeWidth: '2px', controlStrokeWidth: '2px', dividerStrokeWidth: '2px', accentStripe: 'block-start', accentStripeWidth: '6px', disclosure: 'boxed', primaryAction: 'block',
  },
};

/** Technical and dense: monospace headings, hairline dashed traces, navigation on the far side. */
export const MINT_IDENTITY: GdsThemeAxes = {
  shape: shape({ xs: '0.125rem', sm: '0.125rem', md: '0.1875rem', lg: '0.25rem', xl: '0.375rem' }, { button: 'sm', input: 'sm', card: 'md' }),
  density: density({ 'card-padding': { default: 'sm' }, 'stack-gap': { default: 'sm' }, 'grid-gap': { default: 'sm' } }),
  layout: layout({ navigation: 'sidebar-end', sidebarStyle: 'rail', headerAlign: 'start', contentWidth: 'full' }),
  type: typography('jetbrains-mono', 'dm-sans', {
    heading: { weight: 'semibold', tracking: '-0.01em' },
    label: { transform: 'uppercase', tracking: '0.06em' },
    button: { tracking: '0.02em' },
    overline: { tracking: '0.1em', weight: 'medium' },
  }, {
    base: '0.9375rem',
    headings: { h1: { size: '2rem', lineHeight: 1.2 }, h2: { size: '1.5rem', lineHeight: 1.25 }, h3: { size: '1.125rem', lineHeight: 1.3 } },
    lineHeights: { md: 1.5 },
  }, 'jetbrains-mono'),
  elevation: FLAT_ELEVATION,
  surface: {
    strokeStyle: 'dashed', dividerStrokeStyle: 'dashed', accentStripe: 'inline-start', accentStripeWidth: '3px', cardHeader: 'rule', primaryAction: 'outline',
  },
};

/** Classical and restrained: inscribed capitals, a centred brand, a narrow column, gold hairlines. */
export const GILDED_IDENTITY: GdsThemeAxes = {
  shape: shape({ xs: '0.0625rem', sm: '0.125rem', md: '0.125rem', lg: '0.25rem', xl: '0.5rem' }, { button: 'sm', card: 'sm' }),
  density: density({ 'card-padding': { default: 'xl' }, 'section-gap': { default: '2xl' } }),
  layout: layout({ navigation: 'sidebar', headerAlign: 'center', headerStyle: 'tall', contentWidth: 'narrow' }),
  type: typography('cinzel', 'manrope', {
    heading: { transform: 'uppercase', tracking: '0.08em', weight: 'semibold' },
    button: { transform: 'uppercase', tracking: '0.14em', weight: 'semibold' },
    overline: { tracking: '0.24em', weight: 'medium' },
  }, {
    ratio: 1.333,
    headings: { h1: { size: '2.25rem', lineHeight: 1.3 }, h2: { size: '1.625rem', lineHeight: 1.35 }, h3: { size: '1.25rem', lineHeight: 1.4 } },
    lineHeights: { md: 1.7 },
  }),
  elevation: FLAT_ELEVATION,
  surface: { accentStripe: 'block-start', accentStripeWidth: '2px', cardHeader: 'rule', primaryAction: 'outline' },
};

/** Editorial: display serif headlines, a centred masthead, a reading column, quiet rules. */
export const LINEN_IDENTITY: GdsThemeAxes = {
  // 16px surfaces, 20px buttons, 24px overlays, pill chips and badges.
  shape: shape({ md: '1rem', lg: '1.25rem', xl: '1.5rem' }, {
    card: 'md', panel: 'md', surface: 'md', button: 'lg', modal: 'xl', drawer: 'xl', chip: 'pill', badge: 'pill',
  }),
  layout: layout({ navigation: 'drawer', headerAlign: 'center', headerStyle: 'tall', contentWidth: 'standard' }),
  // DM Serif Display ships one weight, so headings are set at regular.
  type: typography('dm-serif-display', 'plus-jakarta', {
    heading: { weight: 'regular' },
    overline: { tracking: '0.14em', weight: 'semibold' },
  }, {
    base: '1.0625rem',
    ratio: 1.25,
    headings: { h1: { size: '3.25rem', lineHeight: 1.1 }, h2: { size: '2.25rem', lineHeight: 1.15 }, h3: { size: '1.5rem', lineHeight: 1.25 } },
    lineHeights: { md: 1.75 },
  }),
  surface: { cardHeader: 'plain', disclosure: 'rule', primaryAction: 'filled' },
};

/** Nautical and trustworthy: serif headings, a side stripe, banded card headers, boxed disclosures. */
export const HARBOR_IDENTITY: Omit<GdsThemeAxes, 'shape' | 'density'> = {
  layout: layout({ navigation: 'sidebar', headerAlign: 'start', contentWidth: 'wide', gridColumns: 16 }),
  type: typography('playfair-display', 'inter', {
    heading: { weight: 'bold' },
    button: { weight: 'bold' },
    overline: { tracking: '0.12em' },
  }, {
    headings: { h1: { size: '2.5rem', lineHeight: 1.2 }, h2: { size: '1.875rem', lineHeight: 1.25 }, h3: { size: '1.375rem', lineHeight: 1.3 } },
  }),
  surface: { controlStrokeWidth: '2px', accentStripe: 'inline-start', accentStripeWidth: '4px', cardHeader: 'band', disclosure: 'boxed', primaryAction: 'filled' },
};

/** Energetic: condensed uppercase display type, pill actions, borderless lifted cards, a thick top stripe. */
export const SUNSET_IDENTITY: GdsThemeAxes = {
  shape: shape({ md: '0.75rem', lg: '1.25rem' }, { button: 'pill', chip: 'pill', badge: 'pill', card: 'lg' }),
  layout: layout({ navigation: 'sidebar-end', headerAlign: 'center', contentWidth: 'wide', phoneNavigation: 'bottom-bar' }),
  type: typography('oswald', 'work-sans', {
    heading: { transform: 'uppercase', tracking: '0.01em', weight: 'semibold' },
    button: { transform: 'uppercase', tracking: '0.06em', weight: 'bold' },
    overline: { tracking: '0.2em' },
  }, {
    ratio: 1.25,
    headings: { h1: { size: '3.5rem', lineHeight: 1.05 }, h2: { size: '2.25rem', lineHeight: 1.1 }, h3: { size: '1.5rem', lineHeight: 1.15 } },
  }),
  elevation: { ...GDS_DEFAULT_ELEVATION_AXIS, roles: { ...GDS_DEFAULT_ELEVATION_AXIS.roles, card: 2 } },
  surface: { strokeWidth: '0px', accentStripe: 'block-start', accentStripeWidth: '8px', cardHeader: 'band', disclosure: 'pill', primaryAction: 'pill' },
};

/** Expansive: wide geometric display type, very round surfaces, drawer navigation, full-width content. */
export const COSMIC_IDENTITY: GdsThemeAxes = {
  shape: shape({ md: '1rem', lg: '1.75rem', xl: '2.5rem' }, { card: 'xl', panel: 'lg', button: 'lg', input: 'md', modal: 'xl' }),
  density: density({ 'card-padding': { default: 'xl' }, 'grid-gap': { default: 'xl' } }),
  layout: layout({ navigation: 'drawer', headerAlign: 'center', contentWidth: 'full' }),
  type: typography('syne', 'plus-jakarta', {
    heading: { weight: 'bold', tracking: '-0.01em' },
    button: { weight: 'bold' },
    overline: { tracking: '0.3em' },
  }, {
    ratio: 1.2,
    headings: { h1: { size: '3rem', lineHeight: 1.1 }, h2: { size: '2.125rem', lineHeight: 1.15 }, h3: { size: '1.5rem', lineHeight: 1.25 } },
    lineHeights: { md: 1.6 },
  }),
  elevation: { ...GDS_DEFAULT_ELEVATION_AXIS, roles: { ...GDS_DEFAULT_ELEVATION_AXIS.roles, card: 3 } },
  surface: { cardHeader: 'band', disclosure: 'separated', primaryAction: 'filled' },
};

/** Black and white only: square corners, heavy strokes, uppercase labels, no shadows. */
export const MONOCHROME_IDENTITY: GdsThemeAxes = {
  shape: shape(SHARP_SCALE, { avatar: 'pill' }),
  layout: layout({ navigation: 'top', headerAlign: 'start', headerStyle: 'compact', contentWidth: 'standard' }),
  type: typography('archivo', 'archivo', {
    heading: { weight: 'bold', tracking: '-0.02em' },
    label: { transform: 'uppercase', tracking: '0.08em', weight: 'bold' },
    button: { transform: 'uppercase', tracking: '0.1em', weight: 'bold' },
    overline: { tracking: '0.18em' },
  }, {
    headings: { h1: { size: '2.75rem', lineHeight: 1.1 }, h2: { size: '1.875rem', lineHeight: 1.15 }, h3: { size: '1.25rem', lineHeight: 1.3 } },
  }),
  elevation: FLAT_ELEVATION,
  surface: { strokeWidth: '2px', controlStrokeWidth: '2px', dividerStrokeWidth: '2px', cardHeader: 'rule', disclosure: 'boxed', primaryAction: 'outline' },
};

/** A low-fidelity prototype: handwritten type, hand-drawn grey strokes with uneven corners, flat boxes, no decoration. */
export const WIREFRAME_IDENTITY: GdsThemeAxes = {
  shape: shape({ xs: '0.125rem', sm: '0.25rem', md: '0.375rem', lg: '0.5rem', xl: '0.75rem' }, { button: 'sm', input: 'sm', card: 'md' }),
  layout: layout({ navigation: 'sidebar', sidebarStyle: 'hidden', headerAlign: 'start', contentWidth: 'standard' }),
  // Patrick Hand ships one weight; every role is set at regular so nothing is synthesised bold.
  type: typography('patrick-hand', 'patrick-hand', {
    heading: { weight: 'regular' },
    label: { weight: 'regular' },
    button: { weight: 'regular' },
    overline: { weight: 'regular', tracking: '0.06em' },
  }, {
    headings: { h1: { size: '2.25rem', lineHeight: 1.3 }, h2: { size: '1.75rem', lineHeight: 1.3 }, h3: { size: '1.375rem', lineHeight: 1.35 } },
    lineHeights: { md: 1.6 },
  }),
  elevation: FLAT_ELEVATION,
  surface: {
    strokeWidth: '2px', controlStrokeWidth: '2px', strokeStyle: 'solid', dividerStrokeWidth: '2px', dividerStrokeStyle: 'dashed',
    cardHeader: 'rule', disclosure: 'boxed', sketch: true, primaryAction: 'outline',
  },
};

/** Utilitarian and trust-first: one sans face, 12px controls, 16px bordered cards on a soft shadow. */
export const COBALT_IDENTITY: GdsThemeAxes = {
  shape: shape({ md: '0.75rem', lg: '1rem', xl: '1.5rem' }, {
    button: 'md', input: 'md', chip: 'md', card: 'lg', panel: 'lg', surface: 'lg', modal: 'lg',
  }),
  layout: layout({ headerAlign: 'start', contentWidth: 'standard' }),
  type: typography('inter', 'inter', {
    heading: { weight: 'bold' },
  }, {}, 'jetbrains-mono'),
  elevation: {
    ...GDS_DEFAULT_ELEVATION_AXIS,
    steps: {
      ...GDS_DEFAULT_ELEVATION_AXIS.steps,
      1: { kind: 'shadow', value: '0 1px 3px rgba(0, 0, 0, 0.1), 0 1px 2px rgba(0, 0, 0, 0.06)' },
      2: { kind: 'shadow', value: '0 4px 12px rgba(37, 99, 235, 0.12)' },
      3: { kind: 'shadow', value: '0 10px 24px rgba(15, 23, 42, 0.12)' },
      4: { kind: 'shadow', value: '0 24px 48px rgba(15, 23, 42, 0.18)' },
    },
    roles: { ...GDS_DEFAULT_ELEVATION_AXIS.roles, card: 1, panel: 1, modal: 4 },
  },
  surface: { cardHeader: 'plain', primaryAction: 'filled' },
};
