import type { MantineThemeOverride } from '@mantine/core';
import { mergeGdsThemeOverrides } from './merge-theme-overrides';
import { getGdsLocaleIds, getGdsLocaleScripts, type GdsLocaleScript } from './locale-metadata';

/** Identifier of a built-in GDS font lane (a paired body/heading font stack). */
export type GdsFontLaneId =
  | 'inter'
  | 'manrope'
  | 'space-grotesk'
  | 'plus-jakarta'
  | 'nunito'
  | 'work-sans'
  | 'barlow'
  | 'dm-sans'
  | 'partner-discovery'
  | 'instrument-serif'
  | 'source-serif'
  | 'playfair-display'
  | 'dm-serif-display'
  | 'archivo'
  | 'jetbrains-mono'
  | 'cinzel'
  | 'oswald'
  | 'syne'
  | 'jost'
  | 'patrick-hand'
  | 'noto-sans-universal';

/** Where a lane's fonts come from: a native system stack or a Google-Fonts-compatible web font. */
export type GdsFontLaneSource = 'system' | 'google-fonts-compatible';
/**
 * How a lane's fonts are loaded. Every built-in lane is `'self-hosted'`: `styles.css` declares its
 * families and the app serves the files. `'non-blocking-stylesheet'` is no longer used.
 */
export type GdsFontLaneLoadStrategy = 'system-stack' | 'self-hosted' | 'non-blocking-stylesheet';

/** A resolved font lane: paired body/heading/mono stacks plus loading and coverage metadata. */
export interface GdsFontLane {
  id: GdsFontLaneId;
  /** Human-readable lane name (e.g. `'Plus Jakarta Sans'`). */
  label: string;
  /** CSS `font-family` stack for body copy. */
  body: string;
  /** CSS `font-family` stack for headings. */
  heading: string;
  /** CSS `font-family` stack for monospace text. */
  mono: string;
  /** Fallback family stack rendered until the web font loads. */
  fallbackStack: string;
  /** Locale ids this lane's fonts adequately cover. */
  localeCoverage: string[];
  /** System stack vs Google-Fonts-compatible web font. */
  source: GdsFontLaneSource;
  /** Always `'swap'` so text renders immediately in the fallback. */
  fontDisplay: 'swap';
  /** Loading strategy derived from `source`. */
  loadStrategy: GdsFontLaneLoadStrategy;
  /**
   * Google Fonts stylesheet of the lane. No GDS code loads it, and a page needs no link to it.
   *
   * @deprecated `styles.css` serves the lane's fonts from the app. Remove the link; loading this
   * URL sends the visitor's address to Google. Deprecated in 7.18.1. Removed in 9.0.0.
   */
  cssImportUrl?: string;
}

/**
 * Every font lane must render every language GDS supports; there is no partial lane.
 *
 * Every lane ends in `universalScriptFallback`, which names a Noto family for each script in
 * the catalog. A lane's own display face still leads the stack, so Latin text keeps its
 * character; the browser only reaches the Noto entries for glyphs the display face lacks.
 *
 * The script list comes from `getGdsLocaleScripts()`, so adding a locale in a new script
 * makes `SCRIPT_FONTS` incomplete and fails the build. `verify:font-lane-coverage` enforces
 * this against the same catalog.
 */
const SCRIPT_FONTS: Record<GdsLocaleScript, string> = {
  latin: 'Noto Sans',
  cyrillic: 'Noto Sans',
  hebrew: 'Noto Sans Hebrew',
  arabic: 'Noto Sans Arabic',
  // Han is drawn differently in Japanese and Simplified Chinese, so one family cannot serve
  // both. `--gds-font-family-cjk` puts the family of the page language first.
  han: 'Noto Sans SC',
  kana: 'Noto Sans JP',
  hangul: 'Noto Sans KR',
};

/** Distinct Noto families needed to cover every supported script, in catalog order. */
const universalFamilies = [...new Set(getGdsLocaleScripts().map((script) => {
  const family = SCRIPT_FONTS[script];
  if (!family) {
    throw new Error(`No font family declared for script "${script}" — a lane cannot cover every supported locale.`);
  }
  return family;
}))];

/** The families of `fonts/zh.css`, `fonts/ja.css` and `fonts/ko.css`, by locale. */
const CJK_FAMILIES = { zh: SCRIPT_FONTS.han, ja: SCRIPT_FONTS.kana, ko: SCRIPT_FONTS.hangul };
const cjkFamilies: string[] = Object.values(CJK_FAMILIES);
const quoted = (families: readonly string[]) => families.map((family) => `"${family}"`).join(', ');

/** The npm font packages name a variable family `<family> Variable`, so both names are listed. */
const withPackageName = (family: string) => [family, `${family} Variable`];

const noto = quoted(universalFamilies.filter((family) => !cjkFamilies.includes(family)));
const cjk = quoted(cjkFamilies.flatMap(withPackageName));
/** Appended to every lane so no supported language can fall through to tofu. */
const universalScriptFallback = `${noto}, ${cjk}`;

const systemSans = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
// `<family> Fallback` is a device font sized like the family (fonts.css), shown while it loads.
const sansFallback = `Inter, "Inter Fallback", ${universalScriptFallback}, ${systemSans}`;
const serifFallback = `"Source Serif 4", "Source Serif 4 Fallback", ${universalScriptFallback}, Georgia, "Times New Roman", serif`;
// `monospace` precedes the Noto families: code keeps its columns until the font has loaded.
const systemMono = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
const monoFallback = `"JetBrains Mono", ${systemMono}, ${universalScriptFallback}`;
// Running text in the code font: every language in its Google font.
const monoText = `"JetBrains Mono", ${universalScriptFallback}, ${systemMono}`;

/** What follows a leading family, by the kind of face. */
export type GdsFontStackKind = 'sans' | 'serif' | 'mono';
const FALLBACKS: Record<GdsFontStackKind, string> = { sans: sansFallback, serif: serifFallback, mono: monoFallback };

/**
 * A stack for CSS: the Chinese, Japanese and Korean families come from `--gds-font-family-cjk`.
 * `styles.css` puts the family of the page language first there, because the three languages draw
 * the same characters differently.
 */
export function toGdsCssFontStack(stack: string): string {
  return stack.includes('--gds-font-family-cjk') ? stack : stack.replace(cjk, `var(--gds-font-family-cjk, ${cjk})`);
}

/** The value of `--gds-font-family-cjk` with the family of `locale` first. */
export function getGdsCjkFontFamilies(locale: keyof typeof CJK_FAMILIES): string {
  const first = CJK_FAMILIES[locale];
  return quoted([first, ...cjkFamilies.filter((family) => family !== first)].flatMap(withPackageName));
}

const GENERIC_FAMILY = /^(?:serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-[a-z-]+|math|emoji|fangsong|-apple-system)$/i;
const CSS_WIDE_KEYWORD = /^(?:inherit|initial|unset|revert|revert-layer)$/i;

/** The families of a `font-family` value; a comma inside quotes or parentheses does not separate. */
function splitFontStack(stack: string): string[] {
  return (stack.match(/(?:"[^"]*"|'[^']*'|\((?:[^()]|\([^()]*\))*\)|[^,"'()])+/g) ?? []).map((part) => part.trim()).filter(Boolean);
}

/** A plain family name with the other names its files can have: the npm package's, or the sized stand-in. */
function nameFamily(entry: string): string {
  if (/[(]/.test(entry) || GENERIC_FAMILY.test(entry)) return entry;
  const family = entry.replace(/^(["'])(.*)\1$/, '$2');
  const name = /^[A-Za-z][\w-]*$/.test(family) ? family : `"${family}"`;
  if (family === 'JetBrains Mono' || / (?:Variable|Fallback)$/.test(family)) return name;
  return `${name}, "${family} ${sizedFamilies.has(family) ? 'Fallback' : 'Variable'}"`;
}

/**
 * The font stack for a family by name: the family leads, then the GDS fallback, which covers every
 * supported language. Any Google font works. A family GDS does not bundle needs its files in the
 * app: install `@fontsource-variable/<family>` (or `@fontsource/<family>`) and import it once, or
 * use `next/font`, which also serves the files from the app.
 *
 * `font` is one family (`'Lora'`), a list, or `var(--font-brand)`. A generic keyword after the first
 * family is dropped, since the fallback ends in one. A stack that already holds the GDS fallback, a
 * `--gds-font-family-*` variable and a CSS-wide keyword come back unchanged.
 */
export function createGdsFontStack(font: string, kind: GdsFontStackKind = 'sans'): string {
  const value = font.trim();
  if (value === '') throw new Error('createGdsFontStack: the font family is empty.');
  if (/^var\(\s*--gds-font-family-/.test(value) || value.includes(noto) || CSS_WIDE_KEYWORD.test(value)) return toGdsCssFontStack(value);
  const [first, ...rest] = splitFontStack(value);
  const lead = nameFamily(first);
  const others = rest.filter((entry) => !GENERIC_FAMILY.test(entry));
  if (others.length === 0 && FALLBACKS[kind].startsWith(`${lead}, `)) return toGdsCssFontStack(FALLBACKS[kind]);
  return toGdsCssFontStack([lead, ...others, FALLBACKS[kind]].join(', '));
}

/** The families a theme sets itself, as the `--gds-font-family-*` variables that text outside Mantine reads. */
export function getThemeFontCssVariables(theme: Pick<MantineThemeOverride, 'fontFamily' | 'fontFamilyMonospace' | 'headings'>): Record<string, string> {
  return Object.fromEntries([
    ['--gds-font-family-body', theme.fontFamily],
    ['--gds-font-family-display', theme.headings?.fontFamily],
    ['--gds-font-family-mono', theme.fontFamilyMonospace],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]) && !/^var\(\s*--gds-font-family-/.test(entry[1]!)));
}

// Every lane covers every locale, so both sets resolve to the full catalog. Kept as named
// bindings so the lane table reads by intent; derived rather than written so they cannot
// drift from the catalog.
const broadLatinLocales = getGdsLocaleIds();
const broadUiLocales = getGdsLocaleIds();

/** The Noto families of the deprecated `cssImportUrl`. */
const universalFamilyParams = universalFamilies
  .map((family) => `family=${family.replace(/ /g, '+')}:wght@400;500;600;700`)
  .join('&');

function googleFontUrl(family: string) {
  return `https://fonts.googleapis.com/css2?family=${family}:wght@400;500;600;700;800&${universalFamilyParams}&display=swap`;
}

function lane(input: Omit<GdsFontLane, 'fontDisplay' | 'loadStrategy' | 'mono'> & { mono?: string }): GdsFontLane {
  return {
    mono: monoFallback,
    fontDisplay: 'swap',
    loadStrategy: input.source === 'system' ? 'system-stack' : 'self-hosted',
    ...input,
  };
}

const notoStack = `${universalScriptFallback.replace('"Noto Sans",', '"Noto Sans", "Noto Sans Fallback",')}, ${systemSans}`;

const lanes: readonly GdsFontLane[] = [
  lane({ id: 'inter', label: 'Inter', body: sansFallback, heading: sansFallback, fallbackStack: sansFallback, localeCoverage: broadUiLocales, source: 'google-fonts-compatible', cssImportUrl: googleFontUrl('Inter') }),
  lane({ id: 'manrope', label: 'Manrope', body: `Manrope, "Manrope Fallback", ${sansFallback}`, heading: `Manrope, "Manrope Fallback", ${sansFallback}`, fallbackStack: sansFallback, localeCoverage: broadUiLocales, source: 'google-fonts-compatible', cssImportUrl: googleFontUrl('Manrope') }),
  lane({ id: 'space-grotesk', label: 'Space Grotesk', body: `"Space Grotesk", "Space Grotesk Fallback", ${sansFallback}`, heading: `"Space Grotesk", "Space Grotesk Fallback", ${sansFallback}`, fallbackStack: sansFallback, localeCoverage: broadLatinLocales, source: 'google-fonts-compatible', cssImportUrl: googleFontUrl('Space+Grotesk') }),
  lane({ id: 'plus-jakarta', label: 'Plus Jakarta Sans', body: `"Plus Jakarta Sans", "Plus Jakarta Sans Fallback", ${sansFallback}`, heading: `"Plus Jakarta Sans", "Plus Jakarta Sans Fallback", ${sansFallback}`, fallbackStack: sansFallback, localeCoverage: broadLatinLocales, source: 'google-fonts-compatible', cssImportUrl: googleFontUrl('Plus+Jakarta+Sans') }),
  lane({ id: 'nunito', label: 'Nunito', body: `Nunito, "Nunito Fallback", ${sansFallback}`, heading: `Nunito, "Nunito Fallback", ${sansFallback}`, fallbackStack: sansFallback, localeCoverage: broadUiLocales, source: 'google-fonts-compatible', cssImportUrl: googleFontUrl('Nunito') }),
  lane({ id: 'work-sans', label: 'Work Sans', body: `"Work Sans", "Work Sans Fallback", ${sansFallback}`, heading: `"Work Sans", "Work Sans Fallback", ${sansFallback}`, fallbackStack: sansFallback, localeCoverage: broadUiLocales, source: 'google-fonts-compatible', cssImportUrl: googleFontUrl('Work+Sans') }),
  lane({ id: 'barlow', label: 'Barlow', body: `Barlow, "Barlow Fallback", ${sansFallback}`, heading: `Barlow, "Barlow Fallback", ${sansFallback}`, fallbackStack: sansFallback, localeCoverage: broadLatinLocales, source: 'google-fonts-compatible', cssImportUrl: googleFontUrl('Barlow') }),
  lane({ id: 'dm-sans', label: 'DM Sans', body: `"DM Sans", "DM Sans Fallback", ${sansFallback}`, heading: `"DM Sans", "DM Sans Fallback", ${sansFallback}`, fallbackStack: sansFallback, localeCoverage: broadLatinLocales, source: 'google-fonts-compatible', cssImportUrl: googleFontUrl('DM+Sans') }),
  lane({ id: 'partner-discovery', label: 'Partner Discovery', body: sansFallback, heading: `Jost, "Jost Fallback", ${sansFallback}`, fallbackStack: sansFallback, localeCoverage: broadLatinLocales, source: 'google-fonts-compatible', cssImportUrl: 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Jost:wght@300;400;500;600;700&display=swap' }),
  lane({ id: 'instrument-serif', label: 'Instrument Serif', body: sansFallback, heading: `"Instrument Serif", "Instrument Serif Fallback", ${serifFallback}`, fallbackStack: serifFallback, localeCoverage: broadLatinLocales, source: 'google-fonts-compatible', cssImportUrl: googleFontUrl('Instrument+Serif') }),
  lane({ id: 'source-serif', label: 'Source Serif', body: serifFallback, heading: serifFallback, fallbackStack: serifFallback, localeCoverage: broadUiLocales, source: 'google-fonts-compatible', cssImportUrl: googleFontUrl('Source+Serif+4') }),
  // Harbor v2 re-base: display Playfair Display, body Inter.
  lane({ id: 'playfair-display', label: 'Playfair Display', body: sansFallback, heading: `"Playfair Display", "Playfair Display Fallback", ${serifFallback}`, fallbackStack: serifFallback, localeCoverage: broadLatinLocales, source: 'google-fonts-compatible', cssImportUrl: googleFontUrl('Playfair+Display') }),
  // Linen v3 display face. DM Serif Display ships only a regular weight (roman + italic) —
  // no bold/medium/semibold axis — so it cannot use googleFontUrl()'s wght@400;500;600;700;800
  // request (an unsupported axis silently degrades to regular in every weight). The literal URL
  // below requests the family's actual ital axis instead, still appending universalFamilyParams
  // so every supported locale's fallback face loads alongside it.
  lane({ id: 'dm-serif-display', label: 'DM Serif Display', body: sansFallback, heading: `"DM Serif Display", "DM Serif Display Fallback", ${serifFallback}`, fallbackStack: serifFallback, localeCoverage: broadLatinLocales, source: 'google-fonts-compatible', cssImportUrl: `https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&${universalFamilyParams}&display=swap` }),
  lane({ id: 'archivo', label: 'Archivo', body: `Archivo, "Archivo Fallback", ${sansFallback}`, heading: `Archivo, "Archivo Fallback", ${sansFallback}`, fallbackStack: sansFallback, localeCoverage: broadLatinLocales, source: 'google-fonts-compatible', cssImportUrl: googleFontUrl('Archivo') }),
  lane({ id: 'jetbrains-mono', label: 'JetBrains Mono', body: monoText, heading: monoText, mono: monoFallback, fallbackStack: monoFallback, localeCoverage: broadLatinLocales, source: 'google-fonts-compatible', cssImportUrl: googleFontUrl('JetBrains+Mono') }),
  lane({ id: 'cinzel', label: 'Cinzel', body: sansFallback, heading: `Cinzel, "Cinzel Fallback", ${serifFallback}`, fallbackStack: serifFallback, localeCoverage: broadLatinLocales, source: 'google-fonts-compatible', cssImportUrl: googleFontUrl('Cinzel') }),
  // Oswald stops at weight 700.
  lane({ id: 'oswald', label: 'Oswald', body: sansFallback, heading: `Oswald, "Oswald Fallback", ${sansFallback}`, fallbackStack: sansFallback, localeCoverage: broadLatinLocales, source: 'google-fonts-compatible', cssImportUrl: `https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600;700&${universalFamilyParams}&display=swap` }),
  lane({ id: 'syne', label: 'Syne', body: sansFallback, heading: `Syne, "Syne Fallback", ${sansFallback}`, fallbackStack: sansFallback, localeCoverage: broadLatinLocales, source: 'google-fonts-compatible', cssImportUrl: googleFontUrl('Syne') }),
  lane({ id: 'jost', label: 'Jost', body: sansFallback, heading: `Jost, "Jost Fallback", ${sansFallback}`, fallbackStack: sansFallback, localeCoverage: broadLatinLocales, source: 'google-fonts-compatible', cssImportUrl: googleFontUrl('Jost') }),
  // Patrick Hand ships one weight, 400.
  lane({ id: 'patrick-hand', label: 'Patrick Hand', body: `"Patrick Hand", "Patrick Hand Fallback", ${sansFallback}`, heading: `"Patrick Hand", "Patrick Hand Fallback", ${sansFallback}`, fallbackStack: sansFallback, localeCoverage: broadLatinLocales, source: 'google-fonts-compatible', cssImportUrl: `https://fonts.googleapis.com/css2?family=Patrick+Hand&${universalFamilyParams}&display=swap` }),
  // A lane that leads with the universal families themselves, for products whose primary
  // audience reads a non-Latin script and want that face to set the tone rather than sit in
  // the fallback position. Every other lane also covers these languages; this one puts them
  // first.
  lane({
    id: 'noto-sans-universal',
    label: 'Noto Sans Universal',
    body: notoStack,
    heading: notoStack,
    fallbackStack: systemSans,
    localeCoverage: getGdsLocaleIds(),
    source: 'google-fonts-compatible',
    cssImportUrl: `https://fonts.googleapis.com/css2?${universalFamilyParams}&display=swap`,
  }),
] as const;

/** The bundled families that have a sized stand-in in `fonts.css`. */
const sizedFamilies = new Set([...lanes.flatMap(({ body, heading }) => [body, heading])]
  .flatMap((stack) => [...stack.matchAll(/"([^"]+) Fallback"/g)].map((match) => match[1])));

/** Returns a copy of all built-in font lanes. */
export function getGdsFontLanes() {
  return [...lanes];
}

/** Type guard: `true` when `id` is a known `GdsFontLaneId`. */
export function isGdsFontLaneId(id: unknown): id is GdsFontLaneId {
  return typeof id === 'string' && lanes.some((lane) => lane.id === id);
}

/** The default lane: a product that sets no font uses it. `styles.css` serves the fonts of every lane. */
export const GDS_STATIC_FONT_LANE: GdsFontLaneId = 'inter';

/** Resolves a lane by id, falling back to the first lane (`inter`) for unknown/nullish ids. */
export function resolveGdsFontLane(id: GdsFontLaneId | string | null | undefined): GdsFontLane {
  return lanes.find((lane) => lane.id === id) ?? lanes[0];
}

/**
 * The Google Fonts stylesheet URLs of all lanes.
 *
 * @deprecated See `GdsFontLane.cssImportUrl`: `styles.css` serves these fonts from the app.
 * Deprecated in 7.18.1. Removed in 9.0.0.
 */
export function getGdsFontLaneStylesheetUrls() {
  return [...new Set(lanes.flatMap((lane) => lane.cssImportUrl ? [lane.cssImportUrl] : []))];
}

/** Merges a lane's body/heading/mono fonts and lane metadata into a Mantine theme override. */
export function applyGdsFontLane(theme: MantineThemeOverride, laneId: GdsFontLaneId | string | null | undefined): MantineThemeOverride {
  const lane = resolveGdsFontLane(laneId);
  return mergeGdsThemeOverrides(theme, {
    fontFamily: toGdsCssFontStack(lane.body),
    fontFamilyMonospace: toGdsCssFontStack(lane.mono),
    headings: {
      fontFamily: toGdsCssFontStack(lane.heading),
    },
    other: {
      ...theme.other,
      gdsFontLane: lane.id,
      gdsFontFallbackStack: lane.fallbackStack,
      gdsFontLoadStrategy: lane.loadStrategy,
      gdsFontDisplay: lane.fontDisplay,
    },
  });
}
