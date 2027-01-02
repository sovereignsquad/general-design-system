import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { IconTrophy } from '@tabler/icons-react';
import { renderWithGds } from '../../../test-utils/render';
import { GdsBadge } from './GdsBadge';
import { GdsGeneratedThumbnail } from './GdsGeneratedThumbnail';
import { GdsIconBadge } from './GdsIconBadge';
import { GdsMapPinBadge } from './GdsMapPinBadge';
import { buildGdsThumbnailSvg } from './generated-art-svg';
import { isGdsGlyphKey, renderGdsGlyph } from './glyph';
import { getGdsIconKeys, isGdsIconKey } from './icons';
import { gdsActivityPictograms, getGdsActivityPictogramKeys, getGdsNeutralPictogramKeys } from './pictograms.shared';

const PADEL = gdsActivityPictograms.pictograms.padel.path;

describe('glyph keys', () => {
  it('names an icon or a pictogram, and no key means both', () => {
    expect(isGdsGlyphKey('Trophy')).toBe(true);
    expect(isGdsGlyphKey('padel')).toBe(true);
    expect(isGdsGlyphKey('reading')).toBe(true);
    expect(isGdsGlyphKey('constructor')).toBe(false);
    expect(isGdsGlyphKey('curling')).toBe(false);
    const icons = new Set(getGdsIconKeys().map((key) => key.toLowerCase()));
    expect([...getGdsActivityPictogramKeys(), ...getGdsNeutralPictogramKeys()].filter((key) => icons.has(key) || isGdsIconKey(key))).toEqual([]);
  });

  it('draws a pictogram at the stroke of an icon, in the current colour', () => {
    const racket = renderToStaticMarkup(<>{renderGdsGlyph('padel')}</>);
    const trophy = renderToStaticMarkup(<>{renderGdsGlyph('Trophy')}</>);
    expect(racket).toContain('stroke-width="1.75"');
    expect(trophy).toContain('stroke-width="1.75"');
    expect(racket).toContain('stroke="currentColor"');
    expect(renderToStaticMarkup(<>{renderGdsGlyph('lacrosse')}</>)).toContain('fill="currentColor"');
  });

  it('keeps icon elements, and draws Help for a key nobody has', () => {
    expect(renderToStaticMarkup(<>{renderGdsGlyph(<IconTrophy stroke={3} />)}</>)).toContain('stroke-width="1.75"');
    expect(renderToStaticMarkup(<>{renderGdsGlyph('curling')}</>)).toContain('data-gds-icon="Help"');
  });
});

describe('a pictogram key reaches every surface', () => {
  const categories = [{ key: 'padel', label: 'Padel', icon: 'padel' }, { key: 'squash', label: 'Squash', icon: 'squash' }];

  it.each([
    ['GdsMapPinBadge', <GdsMapPinBadge key="a" accent="teal" icon="padel" label="Padel club" filled />],
    ['GdsBadge', <GdsBadge key="b" accent="teal" icon="padel" label="Padel" />],
    ['GdsBadge in a shape', <GdsBadge key="c" accent="teal" shape="pin" icon="padel" label="Padel" />],
    ['GdsIconBadge', <GdsIconBadge key="d" accent="teal" icon="padel" />],
    ['GdsGeneratedThumbnail', <GdsGeneratedThumbnail key="e" seed="x" categories={categories} />],
  ])('%s', (_name, ui) => {
    const { container } = renderWithGds(ui);
    expect([...container.querySelectorAll('path')].some((path) => path.getAttribute('d') === PADEL)).toBe(true);
  });

  it('buildGdsThumbnailSvg', () => {
    const svg = buildGdsThumbnailSvg({ seed: 'x', categories, themePresetId: 'default', label: 'Padel club' });
    expect(svg.split(PADEL)).toHaveLength(3);
  });
});
