// The Google fonts gds-theme ships, and the npm package each one's files are copied from.
//   variable - one file holds every weight
//   weights  - one file per weight, for a family without a variable version
//   subsets  - keeps only these parts; the other parts of the family repeat glyphs of a family
//              that comes earlier in every stack
//   metrics  - the device font whose size is adjusted to stand in while the family loads

export const BUNDLED_FONTS = [
  { family: 'Inter', variable: 'inter', metrics: 'Arial' },
  { family: 'Manrope', variable: 'manrope', metrics: 'Arial' },
  { family: 'Space Grotesk', variable: 'space-grotesk', metrics: 'Arial' },
  { family: 'Plus Jakarta Sans', variable: 'plus-jakarta-sans', metrics: 'Arial' },
  { family: 'Nunito', variable: 'nunito', metrics: 'Arial' },
  { family: 'Work Sans', variable: 'work-sans', metrics: 'Arial' },
  { family: 'Barlow', static: 'barlow', weights: [400, 500, 600, 700, 800], metrics: 'Arial' },
  { family: 'DM Sans', variable: 'dm-sans', metrics: 'Arial' },
  { family: 'Jost', variable: 'jost', metrics: 'Arial' },
  { family: 'Archivo', variable: 'archivo', metrics: 'Arial' },
  { family: 'Oswald', variable: 'oswald', metrics: 'Arial' },
  { family: 'Syne', variable: 'syne', metrics: 'Arial' },
  { family: 'Patrick Hand', static: 'patrick-hand', weights: [400], metrics: 'Arial' },
  { family: 'Instrument Serif', static: 'instrument-serif', weights: [400], metrics: 'Times New Roman' },
  { family: 'Source Serif 4', variable: 'source-serif-4', metrics: 'Times New Roman' },
  { family: 'Playfair Display', variable: 'playfair-display', metrics: 'Times New Roman' },
  { family: 'DM Serif Display', static: 'dm-serif-display', weights: [400], styles: ['normal', 'italic'], metrics: 'Times New Roman' },
  { family: 'Cinzel', variable: 'cinzel', metrics: 'Times New Roman' },
  { family: 'JetBrains Mono', variable: 'jetbrains-mono' },
  { family: 'Noto Sans', variable: 'noto-sans', metrics: 'Arial' },
  { family: 'Noto Sans Hebrew', variable: 'noto-sans-hebrew', subsets: ['hebrew'] },
  { family: 'Noto Sans Arabic', variable: 'noto-sans-arabic', subsets: ['arabic', 'math', 'symbols'] },
];

/** The families too large for `fonts.css`: one stylesheet per language in `fonts/`, files in a dependency. */
export const LANGUAGE_FONTS = [
  { language: 'zh', family: 'Noto Sans SC', package: '@fontsource-variable/noto-sans-sc' },
  { language: 'ja', family: 'Noto Sans JP', package: '@fontsource-variable/noto-sans-jp' },
  { language: 'ko', family: 'Noto Sans KR', package: '@fontsource-variable/noto-sans-kr' },
];

export const packageOf = (font) => (font.variable ? `@fontsource-variable/${font.variable}` : `@fontsource/${font.static}`);

/** Every `@font-face` of a stylesheet, as its descriptors. */
export function readFontFaces(css) {
  return [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => Object.fromEntries(
    body.split(/;(?![^(]*\))/).map((line) => line.trim()).filter(Boolean).map((line) => {
      const colon = line.indexOf(':');
      return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
    }),
  ));
}

/** `U+` ranges as pairs of code points. */
export function parseUnicodeRange(range) {
  return range.split(',').map((part) => {
    const [from, to = from] = part.trim().replace(/^U\+/i, '').split('-');
    return [parseInt(from.replace(/\?/g, '0'), 16), parseInt(to.replace(/\?/g, 'F'), 16)];
  });
}

/** Text of each script GDS supports, for the coverage checks. */
export const SCRIPT_SAMPLES = {
  latin: 'Hamburg őűáéíóöüçñß',
  cyrillic: 'Привет Ёжик',
  hebrew: 'שלום עולם',
  arabic: 'مرحبا بالعالم',
  han: '你好世界设计系统',
  kana: 'こんにちはカタカナ直',
  hangul: '안녕하세요',
};

/** Whether `faces` declare every character of `text`. */
export function coversText(faces, text) {
  const ranges = faces.filter((face) => face.src.includes('url(')).flatMap((face) => parseUnicodeRange(face['unicode-range'] ?? 'U+0-10FFFF'));
  return [...text].every((character) => character === ' ' || ranges.some(([from, to]) => character.codePointAt(0) >= from && character.codePointAt(0) <= to));
}
