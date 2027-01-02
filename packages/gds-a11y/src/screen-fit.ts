import type { GdsA11yFinding, GdsA11yStatus, GdsA11ySuppression, GdsPlaywrightLikePage } from './index';

/** What a screen leaves unused. See A11Y_CI_PACKAGE.md, "Screen fit". */
export type GdsScreenFitFault =
  /** An empty strip at a side of the screen or between two parts. */
  | 'strip'
  /** The content of a part is narrower than the part. */
  | 'narrow'
  /** Content held at a readable width is not in the middle of its room. */
  | 'off-centre'
  /** Content held at a readable width leaves room for another column. */
  | 'lone-column'
  /** A column that shows nothing. */
  | 'empty-column'
  /** Empty height while something on the page has to scroll. */
  | 'height'
  /** No area to measure, or no GDS theme. */
  | 'not-measured';

/** What {@link measureGdsScreenFit} looks at. */
export interface GdsScreenFitOptions {
  /**
   * Selector of the area to measure, or of each of its columns. The innermost matches count.
   * Defaults to the panes and entry parts of GDS, or else the `main` landmark.
   */
  area?: string;
  /**
   * Selector of reading text that is held at a readable width, such as an article. An element with
   * `data-gds-fit="reading"` counts without it.
   */
  reading?: string;
}

/** An unused part of the screen. */
export interface GdsScreenFitIssue {
  fault: GdsScreenFitFault;
  selector: string;
  message: string;
}

/** What {@link measureGdsScreenFit} returns. */
export interface GdsScreenFitMeasurement {
  /** The parts of the area that were measured. */
  parts: string[];
  /** Parts with too little content to judge its width. */
  short: string[];
  issues: GdsScreenFitIssue[];
}

/** A screen to measure a page on, in CSS pixels. */
export interface GdsScreenFitSize {
  name: string;
  width: number;
  height: number;
}

/** A phone, a tablet and a desktop, the first two in both orientations. */
export const GDS_SCREEN_FIT_SIZES: readonly GdsScreenFitSize[] = [
  { name: 'phone upright', width: 390, height: 844 },
  { name: 'phone sideways', width: 844, height: 390 },
  { name: 'small phone sideways', width: 667, height: 375 },
  { name: 'tablet upright', width: 820, height: 1180 },
  { name: 'tablet sideways', width: 1180, height: 820 },
  { name: 'desktop', width: 1440, height: 900 },
];

/**
 * Finds the parts of the current screen that a page leaves unused. It runs in the page and uses
 * nothing outside itself, so any browser driver can send it there as source text. Every allowance is a
 * theme token, read from the page. It reads the page as it is: wait for the content first.
 *
 * The rules are in A11Y_CI_PACKAGE.md, "Screen fit".
 */
export function measureGdsScreenFit({ area, reading }: GdsScreenFitOptions = {}): GdsScreenFitMeasurement {
  interface Box { left: number; right: number; top: number; bottom: number }
  const TEXT_WIDTHS = ['reading-max-width', 'lede-max-width', 'form-max-width', 'container-width-xs', 'container-width-sm', 'container-width-md', 'container-width-lg', 'container-width-xl'];
  const CONTENT = 'img,svg,canvas,video,iframe,object,input,select,textarea,button,progress,meter';
  const REPEATED = 'ul,ol,dl,table,[role="list"],[role="log"],[role="feed"],[role="grid"],[role="listbox"],[role="tree"],[role="table"]';
  const issues: GdsScreenFitIssue[] = [];
  const result: GdsScreenFitMeasurement = { parts: [], short: [], issues };

  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;box-sizing:content-box;padding:0;border:0;min-width:0;max-width:none';
  document.body.append(probe);
  const token = (name: string) => {
    probe.style.width = `var(--gds-${name}, 0px)`;
    return probe.getBoundingClientRect().width;
  };
  const gutter = token('space-page-gutter');
  const surfacePadding = Math.max(gutter, token('space-panel-padding-xloose'));
  const columnGap = Math.max(gutter, token('space-inline-gap-xloose'));
  const leastHeight = token('layout-pane-min-height');
  const leastColumn = token('layout-card-min-width');
  const textWidths = TEXT_WIDTHS.map((name) => token(`layout-${name}`)).filter((width) => width > 0);
  const inset = (side: string) => token(`safe-area-inset-${side}`);
  const root = document.documentElement;
  const screen: Box = {
    left: inset('left'), top: inset('top'),
    right: (root.clientWidth || innerWidth) - inset('right'), bottom: innerHeight - inset('bottom'),
  };
  probe.remove();

  const describe = (element: Element) => {
    const data = [...element.attributes].find(({ name }) => /^data-gds-(pane|entry-part)$/.test(name));
    if (data) return `[${data.name}="${data.value}"]`;
    const mark = element.id ? `#${element.id}` : [...element.classList].slice(0, 2).map((name) => `.${name}`).join('');
    return `${element.tagName.toLowerCase()}${mark}`;
  };
  const report = (fault: GdsScreenFitFault, element: Element | null, message: string) => issues.push({ fault, selector: element ? describe(element) : area ?? 'main', message });
  if (!gutter || !leastHeight || !leastColumn) {
    report('not-measured', root, 'The theme tokens that hold the allowances are missing: load @sovereignsquad/gds-theme/styles.css.');
    return result;
  }

  const px = (value: number) => `${Math.round(value)}px`;
  // Half a pixel of rounding at each end.
  const exceeds = (gap: number, allowed = gutter) => gap > allowed + 1;
  const box = (element: Element): Box | null => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    if (right - left <= 1 || bottom - top <= 1) return null;
    const style = getComputedStyle(element);
    return style.display === 'none' || style.visibility === 'hidden' ? null : { left, right, top, bottom };
  };
  const clip = (a: Box, b: Box): Box | null => {
    const both = { left: Math.max(a.left, b.left), right: Math.min(a.right, b.right), top: Math.max(a.top, b.top), bottom: Math.min(a.bottom, b.bottom) };
    return both.right - both.left > 1 && both.bottom - both.top > 1 ? both : null;
  };
  /** The box of an element without its borders, its scrollbar and any padding beyond one gutter. */
  const inside = (element: Element): Box | null => {
    const outer = box(element);
    if (!outer) return null;
    const style = getComputedStyle(element);
    const excess = (side: 'Left' | 'Right' | 'Top' | 'Bottom') => Math.max(0, (parseFloat(style[`padding${side}`]) || 0) - gutter);
    const left = outer.left + (element.clientLeft || 0);
    return {
      left: left + excess('Left'), right: left + (element.clientWidth || outer.right - outer.left) - excess('Right'),
      top: outer.top + excess('Top'), bottom: outer.bottom - excess('Bottom'),
    };
  };
  const ownText = (element: Element) => [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim());
  /** The boxes of the text that stands directly in an element. */
  const texts = (element: Element): Box[] => [...element.childNodes].filter((node) => node.nodeType === 3 && node.textContent?.trim()).map((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return range.getBoundingClientRect();
  });
  const shows = (element: Element) => element.matches(CONTENT) || ownText(element);
  const contents = (element: Element) => [element, ...element.querySelectorAll('*')].filter((node) => shows(node) && box(node));
  const scrolls = (element: Element) => element.scrollHeight > element.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(element).overflowY) && !element.matches('textarea');
  /** The lengths of a line that no box covers. */
  const gaps = (from: number, to: number, covers: Array<[number, number]>) => {
    const open: Array<[number, number]> = [];
    let edge = from;
    for (const [start, end] of [...covers].sort((a, b) => a[0] - b[0])) {
      if (start > edge) open.push([edge, Math.min(start, to)]);
      edge = Math.max(edge, end);
    }
    if (to > edge) open.push([edge, to]);
    return open.filter(([start, end]) => end > start);
  };

  const onScreen = (selector: string) => [...document.querySelectorAll(selector)].filter((element) => {
    const at = box(element);
    return at && clip(at, screen);
  });
  const matches = onScreen(area ?? '[data-gds-pane],[data-gds-entry-part]');
  const found = matches.length || area ? matches : onScreen('main,[role="main"]');
  const parts = found.filter((element) => !found.some((other) => other !== element && element.contains(other)));
  if (!parts.length) {
    report('not-measured', null, 'Nothing on screen matches the area to measure.');
    return result;
  }
  const bars = [...document.querySelectorAll('header,nav,aside,footer,[role="banner"],[role="navigation"],[role="complementary"],[role="contentinfo"]')]
    .filter((bar) => box(bar) && !parts.some((part) => part.contains(bar) || bar.contains(part)) && !bar.parentElement?.closest('header,nav,aside,footer,main'));
  const inParts = (element: Element) => parts.some((part) => part.contains(element));
  // Everything that takes a place on the screen: the parts, the bars, and content outside both.
  const places = [
    ...parts.map((element) => ({ element, place: inside(element) })),
    ...bars.map((element) => ({ element, place: box(element) })),
    ...contents(document.body).filter((element) => !inParts(element) && !bars.some((bar) => bar.contains(element))).map((element) => ({ element, place: box(element) })),
  ].flatMap(({ element, place }) => {
    const seen = place && clip(place, screen);
    return seen ? [{ element, place: seen }] : [];
  });

  const held = `[data-gds-fit="reading"]${reading ? `,${reading}` : ''}`;
  const column = '[data-gds-entry-body]';

  /** Judges the width of `taken` in `room`; `width` is that of its main block. Returns whether to look further inside. */
  const fills = (part: Element, element: Element, taken: Box, room: Box, width: number) => {
    const before = taken.left - room.left;
    const after = room.right - taken.right;
    if (!exceeds(before) && !exceeds(after)) return true;
    // Reading text somewhere in a page does not make the page a reading page.
    const isReading = Boolean(element.closest(held)) || [...element.querySelectorAll(held)].some((text) => (box(text)?.bottom ?? 0) - (box(text)?.top ?? 0) > (taken.bottom - taken.top) / 2);
    const isColumn = Boolean(element.closest(column));
    const spare = `${px(width)} of ${px(room.right - room.left)}, with ${px(before)} unused at the left and ${px(after)} at the right`;
    if (!isReading && !isColumn) {
      report('narrow', element, `The content of ${describe(part)} uses ${spare}.`);
    } else if (!textWidths.some((allowed) => Math.abs(allowed - width) <= 1)) {
      report('narrow', element, `The text or form in ${describe(part)} uses ${spare}. It is held at a width that is no width token of the theme.`);
    } else if (exceeds(Math.abs(before - after))) {
      report('off-centre', element, `The text or form in ${describe(part)} is off centre: it uses ${spare}.`);
    } else if (!isReading && !parts.some((other) => other !== part && Math.min(box(other)!.bottom, room.bottom) - Math.max(box(other)!.top, room.top) > gutter) && before + after >= leastColumn) {
      report('lone-column', element, `The form in ${describe(part)} stands alone where a second column fits: it uses ${spare}.`);
    }
    return false;
  };
  const children = (element: Element): Element[] => [...element.children].flatMap((child) => (getComputedStyle(child).display === 'contents' ? children(child) : box(child) ? [child] : []));
  /** Follows the block that takes most of the height, as far as it is a wrapper. */
  const judge = (part: Element, element: Element, room: Box) => {
    if (element.matches(CONTENT) || element.matches(REPEATED) || element.matches('[data-gds-state-block]')) return;
    const nested = children(element).filter((child) => !/^inline/.test(getComputedStyle(child).display)).map((child) => ({ child, at: box(child)! }));
    if (!nested.length) return;
    // Text beside the blocks takes room too, but has nothing to look into.
    const blocks: Array<{ child: Element | null; at: Box }> = [...nested, ...texts(element).map((at) => ({ child: null, at }))];
    const top = Math.min(...blocks.map(({ at }) => at.top));
    const bottom = Math.max(...blocks.map(({ at }) => at.bottom));
    if (bottom - top < leastHeight - 1) return;
    const tall = blocks.filter(({ at }) => at.bottom - at.top > (bottom - top) / 2);
    const overlap = (a: Box, b: Box, from: 'left' | 'top', to: 'right' | 'bottom') => Math.min(a[to], b[to]) - Math.max(a[from], b[from]) > 1;
    // A lower column beside the main one, such as a side rail, takes its part of the width.
    const row = tall.length ? blocks.filter((block) => tall.includes(block) || tall.every(({ at }) => overlap(at, block.at, 'top', 'bottom') && !overlap(at, block.at, 'left', 'right'))) : blocks;
    const taken = { left: Math.min(...row.map(({ at }) => at.left)), right: Math.max(...row.map(({ at }) => at.right)), top, bottom };
    if (!fills(part, ((tall.length === 1 || row.length === 1) && (tall[0] ?? row[0]).child) || element, taken, room, tall.length === 1 ? tall[0].at.right - tall[0].at.left : taken.right - taken.left) || !tall.length) return;
    for (const [start, end] of gaps(taken.left, taken.right, row.map(({ at }) => [at.left, at.right]))) {
      if (exceeds(end - start, columnGap)) report('strip', element, `${px(end - start)} are unused between two columns of ${describe(part)}.`);
    }
    for (const { child, at } of tall) {
      if (!child) continue;
      if (row.length > 1) {
        if (!contents(child).length) {
          if (exceeds(at.right - at.left)) report('empty-column', child, `A column of ${px(at.right - at.left)} in ${describe(part)} shows nothing; ${px(taken.right - taken.left - (at.right - at.left))} are left for the rest.`);
          continue;
        }
        const own = inside(child);
        if (own) judge(part, child, own);
        continue;
      }
      // A single block keeps the edges of its room, so the padding of nested wrappers adds up.
      const [start, width, outer] = [child.clientLeft || 0, child.clientWidth, (child as HTMLElement).offsetWidth];
      const edges = width ? { left: start, right: outer - width - start } : { left: 0, right: 0 };
      const style = getComputedStyle(child);
      // A card or a panel has edges of its own, and its padding lies inside them.
      if (child.clientLeft || child.matches('.gds-paper,.gds-card')) {
        edges.left += Math.min(parseFloat(style.paddingLeft) || 0, surfacePadding);
        edges.right += Math.min(parseFloat(style.paddingRight) || 0, surfacePadding);
      }
      // A box that hides the scrollbar of the browser draws its own, and keeps up to a gutter free for it at the end side.
      if (/auto|scroll/.test(style.overflowY) && style.getPropertyValue('scrollbar-width') === 'none') edges[style.direction === 'rtl' ? 'left' : 'right'] += Math.min(parseFloat(style.paddingInlineEnd) || 0, gutter);
      judge(part, child, { ...room, left: room.left + edges.left, right: room.right - edges.right });
    }
  };

  for (const element of bars) {
    const at = clip(box(element)!, screen);
    if (at && at.right - at.left > gutter && at.bottom - at.top >= leastHeight - 1 && !contents(element).length) report('empty-column', element, `${describe(element)} takes ${px(at.right - at.left)} of the width and shows nothing.`);
  }
  for (const part of parts) {
    const whole = inside(part);
    const at = whole && clip(whole, screen);
    result.parts.push(describe(part));
    if (!whole || !at) continue;
    // A navigation over the padding of the part ends its room.
    for (const bar of bars) {
      const place = box(bar)!;
      if (Math.min(place.bottom, at.bottom) - Math.max(place.top, at.top) <= gutter) continue;
      if (place.left <= whole.left && place.right <= whole.left + gutter) whole.left = Math.max(whole.left, place.right);
      if (place.right >= whole.right && place.left >= whole.right - gutter) whole.right = Math.min(whole.right, place.left);
    }

    // Across: what stands beside the part, up to both sides of the screen.
    const beside = places.filter(({ place }) => Math.min(place.bottom, at.bottom) - Math.max(place.top, at.top) > gutter);
    for (const [start, end] of gaps(screen.left, screen.right, beside.map(({ place }) => [place.left, place.right]))) {
      if (!exceeds(end - start)) continue;
      const message = `${px(end - start)} beside ${describe(part)} are unused, from ${px(start)} to ${px(end)}.`;
      if (!issues.some((issue) => issue.fault === 'strip' && issue.message.endsWith(message.slice(message.indexOf(', from'))))) report('strip', part, message);
    }

    const shown = contents(part);
    if (!shown.length) {
      report('empty-column', part, `${describe(part)} takes ${px(at.right - at.left)} of the width and shows nothing.`);
      continue;
    }

    // Down: empty height counts only while something has to scroll for want of it. A page that scrolls as a whole uses it all.
    const scrollers = root.scrollHeight > innerHeight + 1 ? [] : [part, ...part.querySelectorAll('*')].filter((node) => box(node) && scrolls(node));
    if (scrollers.length) {
      const inScroller = (node: Element) => scrollers.some((scroller) => scroller !== node && scroller.contains(node));
      const filled = [...scrollers, ...shown.filter((node) => !inScroller(node))].map((node) => (node === part ? at : clip(box(node)!, at))).filter((place): place is Box => Boolean(place));
      const above = places.filter(({ element, place }) => element !== part && Math.min(place.right, at.right) - Math.max(place.left, at.left) > gutter);
      const covers: Array<[number, number]> = [...above.map(({ place }): [number, number] => [place.top, place.bottom]), ...filled.map((place): [number, number] => [place.top, place.bottom])];
      const outer = gaps(screen.top, screen.bottom, covers).filter(([start, end]) => start <= screen.top || end >= screen.bottom || [...above].some(({ place }) => Math.abs(place.top - end) <= 1 || Math.abs(place.bottom - start) <= 1));
      for (const [start, end] of outer) {
        if (exceeds(end - start)) report('height', part, `${px(end - start)} of height are unused in or beside ${describe(part)}, from ${px(start)} to ${px(end)}, while ${describe(scrollers[0])} has to scroll.`);
      }
    }

    const content = shown.map((node) => box(node)!);
    if (Math.max(...content.map((place) => place.bottom)) - Math.min(...content.map((place) => place.top)) < leastHeight - 1) result.short.push(describe(part));
    else judge(part, part, whole);
  }
  return result;
}

/** Input of {@link runGdsScreenFitGate}. */
export interface GdsScreenFitConfig extends GdsScreenFitOptions {
  /** The pages to measure, each passed to `page.goto`. */
  routes: readonly string[];
  /** Screens to measure each page on. Defaults to {@link GDS_SCREEN_FIT_SIZES}. */
  sizes?: readonly GdsScreenFitSize[];
  /** Waits until a page shows its content. Defaults to the `networkidle` state, if it comes. */
  ready?: (page: GdsPlaywrightLikePage) => Promise<unknown>;
  timeoutMs?: number;
  /** Dated exceptions. The `id` of a finding is `gds-screen-fit-` and its fault. */
  suppressions?: GdsA11ySuppression[];
}

/** What one page leaves unused on one screen. */
export interface GdsScreenFitResult extends GdsScreenFitMeasurement {
  route: string;
  size: GdsScreenFitSize;
}

/** What {@link runGdsScreenFitGate} returns. */
export interface GdsScreenFitGate {
  status: GdsA11yStatus;
  results: GdsScreenFitResult[];
  findings: GdsA11yFinding[];
}

/** Turns measurements into findings, before suppressions. */
export function toGdsScreenFitFindings(results: readonly GdsScreenFitResult[]): GdsA11yFinding[] {
  return results.flatMap(({ route, size, issues }) => issues.map(({ fault, selector, message }): GdsA11yFinding => ({
    id: `gds-screen-fit-${fault}`,
    route,
    selector,
    severity: 'serious',
    status: 'failure',
    message: `${size.name} (${size.width}x${size.height}): ${message}`,
    suggestedGdsReplacement: 'Use DiscoveryShell navigation="adaptive" with GdsPaneLayout, or GdsEntryLayout, and give spare width to another column.',
  })));
}
