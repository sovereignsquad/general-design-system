import {
  GDS_DEFAULT_DENSITY_AXIS,
  GDS_DEFAULT_ELEVATION_AXIS,
  GDS_DEFAULT_LAYOUT_AXIS,
  GDS_DEFAULT_SHAPE_AXIS,
  GDS_DEFAULT_TYPOGRAPHY_AXIS,
  type GdsLayoutStructure,
  type GdsThemeAxes,
} from '../axes';

/** A named starting geometry a preset declares before its own deviations. */
export type GdsGeometryArchetypeId =
  | 'compact-operations'
  | 'comfortable-product'
  | 'spacious-editorial'
  | 'rounded-playful'
  | 'structured-enterprise';

type AxisKey = 'shape' | 'density' | 'layout' | 'type' | 'elevation' | 'motion' | 'surface';

/** Every axis an archetype sets: shape, density with control sizes and space roles, layout, type scale, elevation, motion and surface. */
export type GdsGeometryArchetype = Required<Pick<GdsThemeAxes, AxisKey>>;

const structure = (overrides: Partial<GdsLayoutStructure>): GdsLayoutStructure => ({
  ...(GDS_DEFAULT_LAYOUT_AXIS.structure as GdsLayoutStructure),
  ...overrides,
});

/**
 * The geometry archetypes. Type lanes stay on the default lane so a preset's own faces apply;
 * every other axis is complete.
 */
export const GDS_GEOMETRY_ARCHETYPES: Readonly<Record<GdsGeometryArchetypeId, GdsGeometryArchetype>> = {
  /** Dense data work: small radii, tight roles, short controls, an icon rail, flat cards, quick motion. */
  'compact-operations': {
    shape: {
      ...GDS_DEFAULT_SHAPE_AXIS,
      scale: { ...GDS_DEFAULT_SHAPE_AXIS.scale, xs: '0.125rem', sm: '0.1875rem', md: '0.25rem', lg: '0.375rem', xl: '0.5rem' },
      roles: { button: 'sm', input: 'sm', card: 'md', badge: 'sm', chip: 'sm' },
    },
    density: {
      ...GDS_DEFAULT_DENSITY_AXIS,
      controlHeights: { xs: '28px', sm: '32px', md: '44px', lg: '48px', xl: '56px' },
      spaceRoles: {
        'card-padding': { default: 'sm' },
        'panel-padding': { default: 'sm' },
        'stack-gap': { default: 'sm' },
        'grid-gap': { default: 'sm' },
        'section-gap': { default: 'lg' },
        'list-item-padding': { default: 'xs' },
      },
    },
    layout: {
      ...GDS_DEFAULT_LAYOUT_AXIS,
      structure: structure({ sidebarStyle: 'rail', headerStyle: 'compact', contentWidth: 'full' }),
    },
    type: {
      ...GDS_DEFAULT_TYPOGRAPHY_AXIS,
      scale: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.scale, base: '0.9375rem' },
      lineHeights: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.lineHeights, md: 1.5 },
      headings: {
        h1: { size: '2rem', lineHeight: 1.2, weight: 700 },
        h2: { size: '1.5rem', lineHeight: 1.25, weight: 700 },
        h3: { size: '1.125rem', lineHeight: 1.3, weight: 600 },
      },
    },
    elevation: { ...GDS_DEFAULT_ELEVATION_AXIS, roles: { ...GDS_DEFAULT_ELEVATION_AXIS.roles, card: 0, panel: 0 } },
    motion: { durations: { fast: 90, base: 140, slow: 200 } },
    surface: { cardHeader: 'rule', disclosure: 'rule' },
  },
  /** General product UI: medium radii, roomier cards, a wide column, a light card shadow. */
  'comfortable-product': {
    shape: {
      ...GDS_DEFAULT_SHAPE_AXIS,
      scale: { ...GDS_DEFAULT_SHAPE_AXIS.scale, md: '0.625rem', lg: '1rem', xl: '1.5rem' },
      roles: { card: 'lg', panel: 'lg', modal: 'lg', button: 'md', input: 'md' },
    },
    density: {
      ...GDS_DEFAULT_DENSITY_AXIS,
      spaceRoles: { 'card-padding': { default: 'lg' }, 'grid-gap': { default: 'lg' } },
    },
    layout: { ...GDS_DEFAULT_LAYOUT_AXIS, structure: structure({ contentWidth: 'wide' }) },
    type: {
      ...GDS_DEFAULT_TYPOGRAPHY_AXIS,
      scale: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.scale, ratio: 1.2 },
      lineHeights: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.lineHeights, md: 1.6 },
      headings: {
        h1: { size: '2.375rem', lineHeight: 1.2, weight: 700 },
        h2: { size: '1.75rem', lineHeight: 1.25, weight: 700 },
        h3: { size: '1.3125rem', lineHeight: 1.3, weight: 600 },
      },
    },
    elevation: { ...GDS_DEFAULT_ELEVATION_AXIS, roles: { ...GDS_DEFAULT_ELEVATION_AXIS.roles, card: 1 } },
    motion: {},
    surface: { cardHeader: 'plain', disclosure: 'separated' },
  },
  /** Long-form reading: generous section gaps, a tall centred masthead, a standard column, large headings, calm motion. */
  'spacious-editorial': {
    shape: {
      ...GDS_DEFAULT_SHAPE_AXIS,
      scale: { ...GDS_DEFAULT_SHAPE_AXIS.scale, xs: '0.0625rem', sm: '0.125rem', md: '0.25rem', lg: '0.375rem', xl: '0.75rem' },
      roles: { button: 'sm', card: 'sm', input: 'sm' },
    },
    density: {
      ...GDS_DEFAULT_DENSITY_AXIS,
      spaceRoles: {
        'card-padding': { default: 'xl' },
        'section-gap': { default: '2xl' },
        'stack-gap': { default: 'lg' },
        'page-gutter': { default: 'xl' },
      },
    },
    layout: {
      ...GDS_DEFAULT_LAYOUT_AXIS,
      structure: structure({ navigation: 'drawer', headerAlign: 'center', headerStyle: 'tall', contentWidth: 'standard' }),
    },
    type: {
      ...GDS_DEFAULT_TYPOGRAPHY_AXIS,
      scale: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.scale, base: '1.0625rem', ratio: 1.333 },
      lineHeights: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.lineHeights, md: 1.75 },
      headings: {
        h1: { size: '3rem', lineHeight: 1.1, weight: 700 },
        h2: { size: '2.125rem', lineHeight: 1.15, weight: 700 },
        h3: { size: '1.5rem', lineHeight: 1.25, weight: 600 },
      },
    },
    elevation: { ...GDS_DEFAULT_ELEVATION_AXIS, roles: { ...GDS_DEFAULT_ELEVATION_AXIS.roles, card: 0, panel: 0 } },
    motion: { durations: { base: 260, slow: 360 } },
    surface: { cardHeader: 'rule', disclosure: 'rule' },
  },
  /** Friendly and touch-first: large radii, pill actions, a phone bottom bar, lifted cards, springy entrances. */
  'rounded-playful': {
    shape: {
      ...GDS_DEFAULT_SHAPE_AXIS,
      scale: { ...GDS_DEFAULT_SHAPE_AXIS.scale, sm: '0.5rem', md: '1rem', lg: '1.5rem', xl: '2rem' },
      roles: { card: 'lg', panel: 'lg', modal: 'xl', button: 'pill', chip: 'pill', badge: 'pill', input: 'md' },
    },
    density: {
      ...GDS_DEFAULT_DENSITY_AXIS,
      controlHeights: { ...GDS_DEFAULT_DENSITY_AXIS.controlHeights, sm: '40px', md: '48px' },
      spaceRoles: { 'card-padding': { default: 'lg' }, 'grid-gap': { default: 'lg' }, 'stack-gap': { default: 'lg' } },
    },
    layout: {
      ...GDS_DEFAULT_LAYOUT_AXIS,
      structure: structure({ phoneNavigation: 'bottom-bar', contentWidth: 'standard' }),
    },
    type: {
      ...GDS_DEFAULT_TYPOGRAPHY_AXIS,
      scale: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.scale, ratio: 1.25 },
      lineHeights: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.lineHeights, md: 1.6 },
      headings: {
        h1: { size: '2.75rem', lineHeight: 1.15, weight: 800 },
        h2: { size: '2rem', lineHeight: 1.2, weight: 800 },
        h3: { size: '1.375rem', lineHeight: 1.3, weight: 700 },
      },
    },
    elevation: { ...GDS_DEFAULT_ELEVATION_AXIS, roles: { ...GDS_DEFAULT_ELEVATION_AXIS.roles, card: 2 } },
    motion: { easings: { entrance: 'cubic-bezier(0.34, 1.56, 0.64, 1)', emphasis: 'cubic-bezier(0.34, 1.56, 0.64, 1)' } },
    surface: { strokeWidth: '0px', cardHeader: 'band', disclosure: 'pill', primaryAction: 'pill' },
  },
  /** Line-of-business: square-ish corners, a top navigation bar, a compact header, firm strokes, banded headers. */
  'structured-enterprise': {
    shape: {
      ...GDS_DEFAULT_SHAPE_AXIS,
      scale: { ...GDS_DEFAULT_SHAPE_AXIS.scale, xs: '0.0625rem', sm: '0.125rem', md: '0.1875rem', lg: '0.25rem', xl: '0.375rem' },
      roles: { button: 'sm', input: 'sm', card: 'sm', badge: 'xs', chip: 'xs' },
    },
    density: {
      ...GDS_DEFAULT_DENSITY_AXIS,
      spaceRoles: { 'card-padding': { default: 'md' }, 'section-gap': { default: 'lg' }, 'form-row-gap': { default: 'sm' } },
    },
    layout: {
      ...GDS_DEFAULT_LAYOUT_AXIS,
      structure: structure({ navigation: 'top', headerStyle: 'compact', contentWidth: 'wide' }),
    },
    type: {
      ...GDS_DEFAULT_TYPOGRAPHY_AXIS,
      scale: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.scale, ratio: 1.2 },
      lineHeights: { ...GDS_DEFAULT_TYPOGRAPHY_AXIS.lineHeights, md: 1.5 },
      headings: {
        h1: { size: '2.25rem', lineHeight: 1.2, weight: 600 },
        h2: { size: '1.625rem', lineHeight: 1.25, weight: 600 },
        h3: { size: '1.25rem', lineHeight: 1.3, weight: 600 },
      },
      treatments: { label: { weight: 'semibold' } },
    },
    elevation: { ...GDS_DEFAULT_ELEVATION_AXIS, roles: { ...GDS_DEFAULT_ELEVATION_AXIS.roles, card: 0 } },
    motion: { durations: { base: 160 } },
    surface: { controlStrokeWidth: '1px', cardHeader: 'band', disclosure: 'boxed', primaryAction: 'filled' },
  },
};

/** Every geometry archetype id. */
export const GDS_GEOMETRY_ARCHETYPE_IDS = Object.keys(GDS_GEOMETRY_ARCHETYPES) as GdsGeometryArchetypeId[];

/**
 * Deviations a preset declares over its archetype. Each archetype axis takes a partial value whose
 * nested maps (`shape.roles`, `density.spaceRoles`, `type.treatments`, `elevation.roles`,
 * `layout.structure`) merge key by key; `accent`, `reaction` and `designRuleProfile` pass through.
 */
export interface GdsGeometryDeviations extends Omit<GdsThemeAxes, AxisKey> {
  shape?: Partial<NonNullable<GdsThemeAxes['shape']>>;
  density?: Partial<NonNullable<GdsThemeAxes['density']>>;
  layout?: Partial<Omit<NonNullable<GdsThemeAxes['layout']>, 'structure'>> & { structure?: Partial<GdsLayoutStructure> };
  type?: Partial<NonNullable<GdsThemeAxes['type']>>;
  elevation?: Partial<NonNullable<GdsThemeAxes['elevation']>>;
  motion?: GdsThemeAxes['motion'];
  surface?: GdsThemeAxes['surface'];
}

const AXIS_DEFAULTS = {
  shape: GDS_DEFAULT_SHAPE_AXIS,
  density: GDS_DEFAULT_DENSITY_AXIS,
  layout: GDS_DEFAULT_LAYOUT_AXIS,
  type: GDS_DEFAULT_TYPOGRAPHY_AXIS,
  elevation: GDS_DEFAULT_ELEVATION_AXIS,
};

/**
 * Merges deviations over a complete or partial set of axes, one level deep: `shape.roles`,
 * `density.spaceRoles`, `type.treatments`, `elevation.roles`, `layout.structure`, `motion` and
 * `surface` merge key by key. An axis the base lacks starts from its default.
 */
export function mergeGdsThemeAxes(base: GdsThemeAxes, deviations: GdsGeometryDeviations = {}): GdsThemeAxes {
  const { layout, shape, density, type, elevation, motion, surface, ...rest } = deviations;
  const from = <K extends keyof typeof AXIS_DEFAULTS>(key: K): NonNullable<GdsThemeAxes[K]> => (base[key] ?? AXIS_DEFAULTS[key]) as NonNullable<GdsThemeAxes[K]>;
  const merged: GdsThemeAxes = { ...base, ...rest };
  if (shape) merged.shape = { ...from('shape'), ...shape, roles: { ...from('shape').roles, ...shape.roles } };
  if (density) merged.density = { ...from('density'), ...density, spaceRoles: { ...from('density').spaceRoles, ...density.spaceRoles } };
  if (layout) {
    merged.layout = {
      ...from('layout'),
      ...layout,
      structure: { ...(from('layout').structure ?? GDS_DEFAULT_LAYOUT_AXIS.structure) as GdsLayoutStructure, ...layout.structure },
    };
  }
  if (type) merged.type = { ...from('type'), ...type, treatments: { ...from('type').treatments, ...type.treatments } };
  if (elevation) merged.elevation = { ...from('elevation'), ...elevation, roles: { ...from('elevation').roles, ...elevation.roles } };
  if (motion) merged.motion = { ...base.motion, ...motion };
  if (surface) merged.surface = { ...base.surface, ...surface };
  return merged;
}

/**
 * A preset's axes: an archetype with the preset's own deviations, merged as
 * {@link mergeGdsThemeAxes} does; axes the archetype does not set, such as `accent` or
 * `reaction`, pass through.
 */
export function gdsArchetypeAxes(id: GdsGeometryArchetypeId, deviations: GdsGeometryDeviations = {}): GdsThemeAxes {
  return mergeGdsThemeAxes(GDS_GEOMETRY_ARCHETYPES[id], deviations);
}
