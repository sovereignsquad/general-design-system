import {
  createReactComponent,
  IconBallBasketball,
  IconBallFootball,
  IconBallTennis,
  IconBallVolleyball,
  IconHandStop,
  IconHelmet,
  IconKarate,
  IconMotorbike,
  IconMusic,
  IconPlayBasketball,
  IconPlayHandball,
  IconPool,
  IconRipple,
  IconSteeringWheel,
  IconSwimming,
  IconTarget,
  IconTrophy,
} from '@tabler/icons-react';
import type { TablerIcon } from '@tabler/icons-react';
import type { GdsBadgeAccentName, GdsBadgeAccentShade } from './GdsBadge.shared';
import { gdsActivityPictograms } from './pictograms.shared';
import type { GdsActivityPictogramKey } from './pictograms.shared';

/**
 * What a sport looks like (issue 1089): one accent, one shade, one glyph per sport, so a map pin, a list row
 * and a report header all show the same mark for the same sport.
 *
 * The table is small on purpose: the sports the consumer apps show, not every activity. Where a sport also
 * exists in ClassScout's activity table it carries the SAME accent, shade and glyph, so the two read alike;
 * the others take the least-used accent and shade pair there. Each sport has its own glyph (a test fails if two
 * collide), and a sport with no literal Tabler glyph says so below. To add a sport: add a row, a glyph nobody
 * else owns, and aliases. The icon is a Tabler component (a pictogram is wrapped as one), so a map pin can draw it (`GdsMapPinBadge` accepts an
 * externally-sourced icon); `emoji` is only for plain-text contexts (CSV, a title attribute, an email subject).
 */

/** One row of {@link GDS_SPORT_IDENTITIES}. */
export interface GdsSportIdentityEntry {
  accent: GdsBadgeAccentName;
  shade: GdsBadgeAccentShade;
  /** Outline icon component taking Tabler's `size` and `stroke`. */
  icon: TablerIcon;
  /** For plain text only; never the primary mark. */
  emoji: string;
}

const row = (accent: GdsBadgeAccentName, shade: GdsBadgeAccentShade, icon: TablerIcon, emoji: string): GdsSportIdentityEntry => ({
  accent,
  shade,
  icon,
  emoji,
});

/** A pictogram as an icon component, for a sport Tabler has no glyph for. */
const pictogramIcon = (key: GdsActivityPictogramKey, name: string): TablerIcon =>
  createReactComponent('outline', key, name, [['path', { d: gdsActivityPictograms.pictograms[key].path, key }]]);

/**
 * Canonical sports. `Sport` is the generic default and `Multi-Sport` the collective; both take ClassScout's
 * forest/base, the one colour pair two rows share here, as they do there.
 */
export const GDS_SPORT_IDENTITIES = {
  Sport: row('forest', 'base', IconTrophy, '🏆'),
  'Multi-Sport': row('forest', 'base', IconPlayBasketball, '🏅'),
  Soccer: row('forest', 'deep', IconBallFootball, '⚽'),
  Basketball: row('forest', 'deeper', IconBallBasketball, '🏀'),
  Tennis: row('forest', 'deepest', IconBallTennis, '🎾'),
  Padel: row('teal', 'base', pictogramIcon('padel', 'Padel'), '🎾'),
  Squash: row('indigo', 'deep', pictogramIcon('squash', 'Squash'), '🎾'),
  Volleyball: row('grape', 'deepest', IconBallVolleyball, '🏐'),
  Handball: row('plum', 'base', IconPlayHandball, '🤾'),
  // The caged helmet: mandatory hockey equipment; Tabler has no stick or puck.
  'Ice Hockey': row('plum', 'deep', IconHelmet, '🏒'),
  Swimming: row('ocean', 'base', IconSwimming, '🏊'),
  'Water Polo': row('bronze', 'deep', IconPool, '🤽'),
  // Tabler has no glyph for the sport. Ripples are the water surface the routine is performed on: a stand-in, labelled as one.
  'Artistic Swimming': row('ocean', 'deepest', IconRipple, '🏊‍♀️'),
  Karate: row('plum', 'deeper', IconKarate, '🥋'),
  // An open guard hand belongs to no single discipline: the collective mark.
  'Martial Arts': row('ocean', 'deeper', IconHandStop, '🥋'),
  // Concentric rings: a dartboard.
  Darts: row('terracotta', 'deeper', IconTarget, '🎯'),
  // The steering wheel: the one object every four-wheeled racing class shares.
  Motorsport: row('indigo', 'deepest', IconSteeringWheel, '🏎️'),
  'Motorcycle Racing': row('teal', 'deepest', IconMotorbike, '🏍️'),
  Music: row('magenta', 'deep', IconMusic, '🎵'),
} as const satisfies Record<string, GdsSportIdentityEntry>;

/** Canonical sport names, a closed union. */
export type GdsSportKey = keyof typeof GDS_SPORT_IDENTITIES;

/** What {@link resolveGdsSportIdentity} returns: the row, its key, and whether the text was recognised. */
export interface GdsResolvedSportIdentity extends GdsSportIdentityEntry {
  key: GdsSportKey;
  /** `false` when nothing matched and the generic `Sport` row was returned. */
  known: boolean;
}

/**
 * Free-text rules, tried in order (first match wins), on text folded to lower case, without accents, with `_`
 * and `-` read as spaces. Order matters: a narrower sport must come before the broader one that contains its word
 * (water polo before water, artistic swimming before swimming, motorcycle before motor).
 */
const ALIASES: ReadonlyArray<readonly [GdsSportKey, RegExp]> = [
  ['Multi-Sport', /multi ?sports?|multi ?activity/],
  ['Water Polo', /water ?polo|vizilabda/],
  ['Artistic Swimming', /artistic swim|synchroni[sz]ed swim|synchro swim|muveszi uszas|szinkronuszas/],
  ['Swimming', /swim|aquatic|uszas|uszo/],
  ['Ice Hockey', /hockey|icehl|jegkorong/],
  ['Handball', /handball|kezilabda/],
  ['Basketball', /basket|3x3|kosar/],
  ['Volleyball', /volley|roplabda/],
  ['Soccer', /soccer|football|futsal|labdarug/],
  ['Karate', /karate/],
  ['Martial Arts', /martial|judo|taekwondo|kickbox|jiu ?jitsu|dzsudo/],
  ['Padel', /\bpadel/],
  ['Squash', /squash|fallabda/],
  ['Tennis', /tennis|pickleball|tenisz/],
  ['Darts', /\bdarts?\b|nyilhuzas/],
  ['Motorcycle Racing', /moto ?gp|motorcycle|motorbike|motocross|superbike|\bmoto\b/],
  ['Motorsport', /motor ?sport|formula|\bf1\b|rally|\bauto\b|\bmotor\b|karting/],
  ['Music', /music|concert|festival|zene|koncert/],
];

/** Lower case, accents removed (Hungarian `é`, `ö`, `ő`, `ú`...), `_` and `-` read as spaces. */
function foldSportText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const KEY_BY_FOLDED_NAME = new Map<string, GdsSportKey>(
  (Object.keys(GDS_SPORT_IDENTITIES) as GdsSportKey[]).map((key) => [foldSportText(key), key]),
);

/**
 * The identity for a sport name or any text that mentions one (a competition title, a hashtag). Never throws and
 * never returns null: unrecognised text gives the generic `Sport` row with `known: false`, so a caller that must
 * not show a guess (a sport filter) can test `known`.
 *
 * English and Hungarian words are recognised; `football` means soccer, and `american football` is not in the
 * table (it resolves to the default). `all` and `all sports` give `Sport`.
 *
 * @example
 * ```ts
 * resolveGdsSportIdentity('NB I. kosárlabda').key; // 'Basketball'
 * resolveGdsSportIdentity('curling').known; // false
 * ```
 */
export function resolveGdsSportIdentity(sport?: string | null): GdsResolvedSportIdentity {
  const folded = foldSportText(String(sport ?? ''));
  const exact = KEY_BY_FOLDED_NAME.get(folded);
  const generic = (known: boolean): GdsResolvedSportIdentity => ({ key: 'Sport', ...GDS_SPORT_IDENTITIES.Sport, known });
  if (exact) return { key: exact, ...GDS_SPORT_IDENTITIES[exact], known: true };
  if (!folded) return generic(false);
  if (folded === 'all' || folded === 'all sports') return generic(true);
  if (/american football|gridiron/.test(folded)) return generic(false);
  for (const [key, pattern] of ALIASES) {
    if (pattern.test(folded)) return { key, ...GDS_SPORT_IDENTITIES[key], known: true };
  }
  return generic(false);
}
