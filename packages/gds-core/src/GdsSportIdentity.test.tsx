import { describe, expect, it } from 'vitest';
import { GDS_ACCENT_DARK_FILL_SEPARATION, getGdsVibeThemeCssVariables, getGdsVibeThemes } from '@sovereignsquad/gds-theme';
import { contrastRatio } from '../../gds-theme/src/color-math';
import { renderWithGds } from '../../../test-utils/render';
import { GdsSportBadge } from './GdsSportBadge';
import { GDS_SPORT_IDENTITIES, resolveGdsSportIdentity } from './GdsSportIdentity';
import type { GdsSportKey } from './GdsSportIdentity';

const KEYS = Object.keys(GDS_SPORT_IDENTITIES) as GdsSportKey[];

describe('GDS_SPORT_IDENTITIES (#1089)', () => {
  it('gives every sport its own glyph', () => {
    const owners = new Map<unknown, GdsSportKey>();
    for (const key of KEYS) {
      const icon = GDS_SPORT_IDENTITIES[key].icon;
      expect(icon, `${key} has an icon`).toBeTruthy();
      expect(owners.get(icon), `${key} shares its glyph with ${owners.get(icon)}`).toBeUndefined();
      owners.set(icon, key);
    }
  });

  it('shares a colour pair only between the generic and the collective row', () => {
    const byPair = new Map<string, GdsSportKey[]>();
    for (const key of KEYS) {
      const { accent, shade } = GDS_SPORT_IDENTITIES[key];
      byPair.set(`${accent}/${shade}`, [...(byPair.get(`${accent}/${shade}`) ?? []), key]);
    }
    const shared = [...byPair.values()].filter((keys) => keys.length > 1);
    expect(shared).toEqual([['Sport', 'Multi-Sport']]);
  });

  it('never uses slate, which reads as "no category"', () => {
    expect(KEYS.every((key) => GDS_SPORT_IDENTITIES[key].accent !== 'slate')).toBe(true);
  });

  it('stands off every page, card and surface in both schemes in every preset, with a legible glyph', () => {
    for (const { id } of getGdsVibeThemes()) {
      for (const scheme of ['light', 'dark'] as const) {
        const vars = getGdsVibeThemeCssVariables(id, scheme);
        const surfaces = (['--gds-bg-page', '--gds-bg-card', '--gds-bg-surface'] as const).map((name) => vars[name]).filter(Boolean);
        for (const key of KEYS) {
          const { accent, shade } = GDS_SPORT_IDENTITIES[key];
          const fill = vars[`--gds-accent-${accent}-${shade}`];
          const on = vars[`--gds-accent-${accent}-${shade}-on`];
          for (const bg of surfaces) {
            expect(contrastRatio(fill, bg, bg), `${id}/${scheme} ${key} ${fill} on ${bg}`).toBeGreaterThanOrEqual(GDS_ACCENT_DARK_FILL_SEPARATION);
          }
          expect(contrastRatio(on, fill, fill), `${id}/${scheme} ${key} glyph ${on} on ${fill}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('keeps an emoji for plain text on every row', () => {
    expect(KEYS.every((key) => GDS_SPORT_IDENTITIES[key].emoji.length > 0)).toBe(true);
  });
});

describe('resolveGdsSportIdentity (#1089)', () => {
  it('resolves every canonical name to itself, whatever the case or separator', () => {
    for (const key of KEYS) {
      expect(resolveGdsSportIdentity(key)).toMatchObject({ key, known: true });
      expect(resolveGdsSportIdentity(key.toUpperCase()).key).toBe(key);
      expect(resolveGdsSportIdentity(key.replace(/[ -]/g, '_')).key).toBe(key);
    }
  });

  it.each([
    ['Football', 'Soccer'],
    ['futsal', 'Soccer'],
    ['Labdarúgó NB I', 'Soccer'],
    ['EuroBasket 2027', 'Basketball'],
    ['3x3 Open', 'Basketball'],
    ['Kosárlabda', 'Basketball'],
    ['jégkorong', 'Ice Hockey'],
    ['IceHL', 'Ice Hockey'],
    ['Kézilabda Liga', 'Handball'],
    ['Röplabda', 'Volleyball'],
    ['Beach Volley', 'Volleyball'],
    ['Vízilabda', 'Water Polo'],
    ['waterpolo', 'Water Polo'],
    ['Synchronised swimming', 'Artistic Swimming'],
    ['Úszás', 'Swimming'],
    ['Aquatics', 'Swimming'],
    ['Judo', 'Martial Arts'],
    ['karate', 'Karate'],
    ['Padel', 'Padel'],
    ['Pádel Masters', 'Padel'],
    ['Padel tennis club', 'Padel'],
    ['Fallabda', 'Squash'],
    ['Pickleball', 'Tennis'],
    ['PDC Darts', 'Darts'],
    ['MotoGP', 'Motorcycle Racing'],
    ['Formula 1', 'Motorsport'],
    ['rally', 'Motorsport'],
    ['Summer Music Festival', 'Music'],
    ['multi-sport', 'Multi-Sport'],
    ['All Sports', 'Sport'],
  ])('reads %s as %s', (text, key) => {
    expect(resolveGdsSportIdentity(text)).toMatchObject({ key, known: true });
  });

  it('puts the narrower sport first: a sport word beats a festival word', () => {
    expect(resolveGdsSportIdentity('Youth Football Festival').key).toBe('Soccer');
    expect(resolveGdsSportIdentity('Water Polo').key).toBe('Water Polo');
  });

  it('returns the generic row and says so when it does not know', () => {
    for (const text of ['curling', 'American football', '', '   ', null, undefined]) {
      expect(resolveGdsSportIdentity(text)).toMatchObject({ key: 'Sport', known: false });
    }
  });
});

describe('GdsSportBadge (#1089)', () => {
  it('is an accent disc in the sport colour, named only when a label is given', () => {
    const { container } = renderWithGds(<GdsSportBadge sport="Basketball" label="Basketball" />);
    const badge = container.querySelector('[data-gds-icon-badge]') as HTMLElement;
    expect(badge.getAttribute('role')).toBe('img');
    expect(badge.getAttribute('aria-label')).toBe('Basketball');
    expect(badge.style.background).toContain('--gds-accent-forest-deeper');
    expect(badge.querySelector('svg')).not.toBeNull();

    const decorative = renderWithGds(<GdsSportBadge sport="Basketball" />);
    expect(decorative.container.querySelector('[data-gds-icon-badge]')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('shows the generic mark for a sport it does not know', () => {
    const { container } = renderWithGds(<GdsSportBadge sport="curling" />);
    expect((container.querySelector('[data-gds-icon-badge]') as HTMLElement).style.background).toContain('--gds-accent-forest-base');
  });
});
