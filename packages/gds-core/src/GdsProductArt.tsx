import type { CSSProperties } from 'react';
import { gdsSeededRandom } from './generated-art-engine';
import { gdsLineLength, gdsLongestWord } from './poster-text';

/** Pack a product is drawn as. */
export type GdsProductArtShape = 'box' | 'jar' | 'tin' | 'pouch' | 'bottle' | 'bar';

/** Theme colour of a drawn pack. `inverse` is the theme's dark band, `surface` its card. */
export type GdsProductArtTone = 'brand' | 'inverse' | 'accent' | 'surface';

/** What one drawn pack shows. */
export interface GdsProductArtPack {
  /** Product name, printed on the label. */
  name: string;
  /** Defaults to `box`, `jar`, `tin` or `pouch`, picked from the name and always the same for the same name. */
  shape?: GdsProductArtShape;
  /** Defaults to one picked from the name. */
  tone?: GdsProductArtTone;
  /** Short line above the name, such as the brand or the category. It shrinks to fit the pack on one line. */
  eyebrow?: string;
  /** Short line below the name, such as the weight. It shrinks to fit the pack on one line. */
  detail?: string;
}

/** Props for {@link GdsProductArt}. */
export interface GdsProductArtProps extends GdsProductArtPack {
  /** Centres the pack on a quiet 4:3 ground, ready for a card's media slot. */
  framed?: boolean;
  /** Accessible name; defaults to the product name. */
  label?: string;
  /** Hides the picture from assistive technology. Use it where the name is written beside it. */
  decorative?: boolean;
  className?: string;
}

/** Props for {@link GdsProductArtGroup}. */
export interface GdsProductArtGroupProps {
  /** Packs, start to end; the first four are drawn. */
  products: GdsProductArtPack[];
  /** Accessible name; defaults to the product names. */
  label?: string;
  /** Hides the drawing from assistive technology, for names that are written beside it. */
  decorative?: boolean;
  className?: string;
}

const NAME_SHAPES: GdsProductArtShape[] = ['box', 'jar', 'tin', 'pouch'];
const TONES: GdsProductArtTone[] = ['brand', 'inverse', 'accent', 'surface'];

/** Drawings share a width of 100 units; each has its own height. */
const HEIGHT: Record<GdsProductArtShape, number> = { box: 122, jar: 122, tin: 84, pouch: 138, bottle: 168, bar: 60 };

/** Room for a line of text between the edges of each drawing, in the same units. */
const LINE_WIDTH: Record<GdsProductArtShape, number> = { box: 68, jar: 62, tin: 72, pouch: 72, bottle: 58, bar: 66 };

/** Width of an average letter, in em: a capital as the overline sets it, and plain text. */
const CAPITAL_WIDTH = 0.76;
const LETTER_WIDTH = 0.62;

const DRAWING = {
  box: (
    <>
      <path data-part="shade" d="M84 20 97 9v98l-13 11Z" />
      <path data-part="light" d="M4 20 17 9h80L84 20Z" />
      <path data-part="body" d="M4 20h80v98H4Z" />
    </>
  ),
  jar: (
    <>
      <path data-part="body" d="M10 26h80v76q0 16-16 16H26q-16 0-16-16Z" />
      <path data-part="light" d="M14 31h4v70q0 5 2 9-6-2-6-10Z" />
      <rect data-part="lid" x="5" y="5" width="90" height="19" rx="3" />
    </>
  ),
  tin: (
    <>
      <path data-part="body" d="M4 15v55q0 11 46 11t46-11V15Z" />
      <path data-part="shade" d="M88 15h8v55q0 4-8 7Z" />
      <ellipse data-part="lid" cx="50" cy="14" rx="46" ry="10" />
      <ellipse data-part="rim" cx="50" cy="13" rx="38" ry="6.5" />
    </>
  ),
  pouch: (
    <>
      <path data-part="body" d="M7 17h86l-3 60 5 57H5l5-57Z" />
      <path data-part="shade" d="M5 134q45-17 90 0Z" />
      <path data-part="lid" d="M6 4h88v13H6Z" />
      <path data-part="rim" d="M12 10.5h76" />
    </>
  ),
  bottle: (
    <>
      <path data-part="body" d="M41 18h18v24q0 9 12 16 17 10 17 26v68q0 12-12 12H24q-12 0-12-12V84q0-16 17-26 12-7 12-16Z" />
      <path data-part="light" d="M17 86q0-8 5-14v78q0 4 1 7-6-2-6-9Z" />
      <rect data-part="lid" x="37" y="3" width="26" height="17" rx="3" />
      <path data-part="rim" d="M37 14.5h26" />
    </>
  ),
  bar: (
    <>
      <path data-part="lid" d="M13 5H4l-2 5 2 5-2 5 2 5-2 5 2 5-2 5 2 5-2 5 2 5h9ZM87 5h9l2 5-2 5 2 5-2 5 2 5-2 5 2 5-2 5 2 5-2 5h-9Z" />
      <path data-part="body" d="M12 5h76v50H12Z" />
      <path data-part="light" d="M13 6h74v4H13Z" />
      <path data-part="shade" d="M13 50h74v4H13Z" />
    </>
  ),
} satisfies Record<GdsProductArtShape, unknown>;

const pick = <T,>(options: T[], random: () => number) => options[Math.floor(random() * options.length)];

/**
 * A line of the label. It shrinks until the text fits between the edges of the pack, to 60% at most; a
 * longer text takes a second row, still small enough for its longest word. `em` is the size of the label.
 */
function PackLine({ shape, overline = false, children }: { shape: GdsProductArtShape; overline?: boolean; children: string }) {
  const width = `${LINE_WIDTH[shape]}cqi`;
  const fit = (letters: number) => (overline
    ? `(${width} - ${letters} * var(--gds-type-overline-tracking-width)) / ${(letters * CAPITAL_WIDTH).toFixed(2)}`
    : `${width} / ${(letters * LETTER_WIDTH).toFixed(2)}`);
  const fontSize = `min(1em, max(0.6em, ${fit(gdsLineLength(children))}), ${fit(gdsLongestWord(children))})`;
  return <span data-gds-product-line="" dir="auto" style={{ maxWidth: width, fontSize }}>{children}</span>;
}

function Pack({ name, shape, tone, eyebrow, detail }: GdsProductArtPack) {
  const random = gdsSeededRandom(name);
  const defaults = { shape: pick(NAME_SHAPES, random), tone: pick(TONES, random) };
  const drawn = shape ?? defaults.shape;
  return (
    <span
      data-gds-product-pack={drawn}
      data-tone={tone ?? defaults.tone}
      style={{ '--gds-pack-ratio': `100 / ${HEIGHT[drawn]}`, '--gds-poster-word': gdsLongestWord(name) } as CSSProperties}
    >
      <svg viewBox={`0 0 100 ${HEIGHT[drawn]}`} aria-hidden="true" focusable="false">{DRAWING[drawn]}</svg>
      <span data-gds-product-label="">
        {eyebrow ? <PackLine shape={drawn} overline>{eyebrow}</PackLine> : null}
        <span data-gds-product-name="" dir="auto">{name}</span>
        {detail ? <PackLine shape={drawn}>{detail}</PackLine> : null}
      </span>
    </span>
  );
}

const semantics = (label: string, decorative: boolean) => (decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label });

/**
 * A drawn product pack for a product without a photo: a box, jar, tin, pouch, bottle or bar in the theme's
 * colours with the product's name on the label. It scales with the width it is given.
 *
 * @example
 * <GdsProductArt name="Fig jam" shape="jar" tone="brand" detail="220 g" framed />
 */
export function GdsProductArt({ framed = false, label, decorative = false, className, ...pack }: GdsProductArtProps) {
  return (
    <span data-gds-product-art={framed ? 'framed' : 'plain'} className={className} {...semantics(label ?? pack.name, decorative)}>
      <Pack {...pack} />
    </span>
  );
}

/** One to four drawn packs side by side, each a little tilted, such as for the media side of a hero. */
export function GdsProductArtGroup({ products, label, decorative = false, className }: GdsProductArtGroupProps) {
  const packs = products.slice(0, 4);
  const names = packs.map((pack) => pack.name).join(', ');
  return (
    <span data-gds-product-art="group" data-count={packs.length} className={className} {...semantics(label ?? names, decorative)}>
      {packs.map((pack, index) => <Pack key={`${pack.name}-${index}`} {...pack} />)}
    </span>
  );
}
