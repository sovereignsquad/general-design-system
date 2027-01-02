import { cloneElement, createElement, isValidElement } from 'react';
import type { ReactNode } from 'react';
import { GdsIcon, isGdsIconKey } from './icons';
import type { GdsIconKey, GdsIconSize } from './icons';
import { resolveGdsIconSizeProps } from './icon-sizes';
import { GDS_PICTOGRAM_BASE_STROKE, GDS_PICTOGRAM_GRID, gdsActivityPictograms, gdsNeutralPictograms, isGdsActivityPictogramKey, isGdsNeutralPictogramKey } from './pictograms.shared';
import type { GdsActivityPictogramKey, GdsNeutralPictogramKey, GdsPictogramDefinition } from './pictograms.shared';

/**
 * A mark named by a string: an icon of `GdsIcons` (`'Location'`) or a pictogram of a shipped
 * family (`'padel'`, `'reading'`). Badges, pins and generated pictures take either, so a
 * category kept as data can name its mark.
 */
export type GdsGlyphKey = GdsIconKey | GdsActivityPictogramKey | GdsNeutralPictogramKey;

/** Type guard for {@link GdsGlyphKey}; use it to validate a category table read from data. */
export function isGdsGlyphKey(value: string): value is GdsGlyphKey {
  return isGdsIconKey(value) || isGdsActivityPictogramKey(value) || isGdsNeutralPictogramKey(value);
}

function pictogramOf(key: string): GdsPictogramDefinition | undefined {
  if (isGdsActivityPictogramKey(key)) return gdsActivityPictograms.pictograms[key];
  return isGdsNeutralPictogramKey(key) ? gdsNeutralPictograms.pictograms[key] : undefined;
}

/**
 * Draws a {@link GdsGlyphKey} decoratively at `size`, in the current colour and the stroke of
 * `GdsIcon`. An icon element is returned with the same stroke; an unknown key draws the `Help`
 * icon, as `GdsIcon` does.
 */
export function renderGdsGlyph(icon: GdsGlyphKey | ReactNode, size: GdsIconSize | number | string = '100%'): ReactNode {
  if (typeof icon !== 'string') {
    return isValidElement<{ stroke?: number }>(icon) ? cloneElement(icon, { stroke: GDS_PICTOGRAM_BASE_STROKE }) : icon;
  }
  const pictogram = pictogramOf(icon);
  if (!pictogram) return createElement(GdsIcon, { icon: icon as GdsIconKey, size, decorative: true });
  const { size: length, ...named } = resolveGdsIconSizeProps(size);
  const filled = pictogram.fillMode === 'fill';
  return createElement(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: `0 0 ${GDS_PICTOGRAM_GRID} ${GDS_PICTOGRAM_GRID}`,
      width: length,
      height: length,
      fill: filled ? 'currentColor' : 'none',
      ...(filled ? {} : { stroke: 'currentColor', strokeWidth: GDS_PICTOGRAM_BASE_STROKE, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      'aria-hidden': true,
      'data-gds-pictogram': pictogram.key,
      ...named,
    },
    createElement('path', { d: pictogram.path }),
  );
}
