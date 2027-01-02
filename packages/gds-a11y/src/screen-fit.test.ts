import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GDS_SCREEN_FIT_SIZES, measureGdsScreenFit, runGdsScreenFitGate, type GdsPlaywrightLikePage } from './index';

const TOKENS: Record<string, number> = {
  'space-page-gutter': 16, 'layout-pane-min-height': 240, 'layout-card-min-width': 216,
  'layout-reading-max-width': 760, 'layout-form-max-width': 540,
};
let tokens = TOKENS;

/** An element with its box as left, top, right, bottom; `more` holds attributes and a full scroll height. */
const el = (tag: string, at: string, inner = '', more = '') => `<${tag} data-box="${at}" ${more}>${inner}</${tag}>`;
const measure = (html: string, options?: Parameters<typeof measureGdsScreenFit>[0]) => {
  document.body.innerHTML = html;
  return measureGdsScreenFit(options);
};
const faults = (html: string, options?: Parameters<typeof measureGdsScreenFit>[0]) => measure(html, options).issues.map(({ fault }) => fault);
const text = (at: string) => el('p', at, 'Text');

describe('measureGdsScreenFit', () => {
  beforeEach(() => {
    tokens = TOKENS;
    vi.stubGlobal('innerWidth', 1440);
    vi.stubGlobal('innerHeight', 900);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rect(this: Element) {
      const name = /var\(--gds-([^,)]+)/.exec((this as HTMLElement).style?.width ?? '')?.[1];
      const [left, top, right, bottom] = name ? [0, 0, tokens[name] ?? 0, 1] : (this.getAttribute('data-box') ?? '0,0,0,0').split(',').map(Number);
      return { left, top, right, bottom, width: right - left, height: bottom - top } as DOMRect;
    });
    for (const [property, attribute] of [['scrollHeight', 'data-full'], ['clientHeight', 'data-height']] as const) {
      vi.spyOn(Element.prototype, property, 'get').mockImplementation(function size(this: Element) { return Number(this.getAttribute(attribute) ?? 0); });
    }
  });
  afterEach(() => {
    Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('passes content that leaves one gutter at each side', () => {
    expect(measure(el('main', '0,0,1440,900', text('16,16,1424,800')))).toEqual({ parts: ['main'], short: [], issues: [] });
  });

  it('reports content that is narrower than its room', () => {
    const { issues } = measure(el('main', '0,0,1440,900', el('div', '420,16,1020,800', text('420,16,1020,800'))));
    expect(issues).toEqual([{ fault: 'narrow', selector: 'div', message: 'The content of main uses 600px of 1440px, with 420px unused at the left and 420px at the right.' }]);
  });

  it('reports one pixel more than a gutter and its rounding', () => {
    expect(faults(el('main', '0,0,1440,900', text('17,0,1423,800')))).toEqual([]);
    expect(faults(el('main', '0,0,1440,900', text('18,0,1423,800')))).toEqual(['narrow']);
  });

  it('reports a narrow block under a heading that uses the width', () => {
    expect(faults(el('main', '0,0,1440,900', text('16,0,1424,60') + el('div', '16,80,700,800', text('16,80,700,800'))))).toEqual(['narrow']);
  });

  it('looks into the blocks beside text that stands directly in the area', () => {
    const at = (left: number, top: number, right: number, bottom: number) => {
      Range.prototype.getBoundingClientRect = () => ({ left, top, right, bottom, width: right - left, height: bottom - top }) as DOMRect;
    };
    const page = (inner: string) => el('main', '0,0,1440,900', `Welcome${inner}`);
    at(16, 0, 90, 20);
    expect(faults(page(el('div', '420,20,1020,800', text('420,20,1020,800'))))).toEqual(['narrow']);
    expect(faults(page(el('div', '16,20,1424,800', text('16,20,1424,800'))))).toEqual([]);
    at(16, 0, 400, 800);
    expect(faults(page(el('div', '416,0,1424,800', text('416,0,1424,800'))))).toEqual([]);
  });

  it('reports a strip beside the navigation, and one at the end', () => {
    const nav = el('nav', '0,0,72,900', text('8,0,64,40'));
    expect(faults(nav + el('main', '72,0,1440,900', text('88,0,1424,800')))).toEqual([]);
    expect(measure(nav + el('main', '240,0,1440,900', text('256,0,1424,800'))).issues[0]).toMatchObject({ fault: 'strip', message: '168px beside main are unused, from 72px to 240px.' });
    expect(faults(nav + el('main', '72,0,1200,900', text('88,0,1184,800')))).toEqual(['strip']);
  });

  it('counts padding beyond one gutter as unused, as room kept for a navigation that is gone', () => {
    expect(faults(el('main', '0,0,1440,900', text('256,0,1424,800'), 'style="padding-left: 240px; padding-right: 16px"'))).toContain('strip');
  });

  it('counts content without a landmark as used', () => {
    expect(faults(el('div', '0,0,240,900', text('16,0,224,40')) + el('main', '240,0,1440,900', text('256,0,1424,800')))).toEqual([]);
  });

  it('reports a column that shows nothing', () => {
    expect(faults(el('aside', '0,0,240,900') + el('main', '240,0,1440,900', text('256,0,1424,800')))).toEqual(['empty-column']);
    expect(faults(el('main', '0,0,1440,900', el('div', '16,0,1424,800', el('div', '16,0,216,800') + text('216,0,1424,800'))))).toEqual(['empty-column']);
    expect(faults(el('section', '0,0,700,900', text('16,0,684,800'), 'data-gds-pane="content"') + el('section', '700,0,1440,900', '', 'data-gds-pane="info"'))).toEqual(['empty-column']);
  });

  it('reports an empty track between two columns', () => {
    expect(faults(el('main', '0,0,1440,900', el('div', '0,0,1440,800', text('16,0,400,800') + text('700,0,1424,800'))))).toEqual(['strip']);
  });

  it('allows reading text at a width token when the page declares it and centres it', () => {
    const page = (at: string, more = '') => el('main', '0,0,1440,900', el('div', at, text(at), more));
    const declared = 'data-gds-fit="reading"';
    expect(faults(page('340,0,1100,800'))).toEqual(['narrow']);
    expect(faults(page('340,0,1100,800', declared))).toEqual([]);
    expect(faults(page('340,0,1100,800', 'class="article"'), { reading: '.article' })).toEqual([]);
    expect(faults(page('420,0,1020,800', declared))).toEqual(['narrow']);
    expect(faults(page('16,0,776,800', declared))).toEqual(['off-centre']);
  });

  it('counts a lower side rail as used, and text beside it as centred with it', () => {
    const page = (rail: string, more = '') => el('main', '0,0,1440,900', el('div', '0,0,1440,800', el('article', '16,0,1136,800', text('16,0,1136,800'), more) + rail));
    expect(faults(page(''))).toEqual(['narrow']);
    expect(faults(page(text('1152,0,1424,200')))).toEqual([]);
    const reading = (rail: string) => el('main', '0,0,1440,900', el('div', '0,0,1440,800', el('article', '200,0,960,800', text('200,0,960,800'), 'data-gds-fit="reading"') + rail));
    expect(faults(reading(''))).toEqual(['off-centre']);
    expect(faults(reading(text('1000,0,1240,200')))).toEqual([]);
  });

  it('does not take a page for a reading page because of an article somewhere in it', () => {
    const inner = el('div', '340,0,1100,800', text('340,0,1100,600') + el('div', '340,600,1100,800', 'Text', 'data-gds-fit="reading"'));
    expect(faults(el('main', '0,0,1440,900', inner))).toEqual(['narrow']);
  });

  it('allows the padding of a card, up to the widest of a panel', () => {
    tokens = { ...TOKENS, 'space-panel-padding-xloose': 32 };
    const card = (inset: number, name = 'gds-paper') => el('main', '0,0,1440,900', el('div', '16,0,1424,800', el('p', `${16 + inset},0,${1424 - inset},800`, 'Text'), `class="${name}" style="padding: ${inset}px"`));
    expect(faults(card(32))).toEqual([]);
    expect(faults(card(32, 'wrapper'))).toEqual(['narrow']);
    expect(faults(card(90))).toEqual(['narrow']);
  });

  it('ends the room of a part at a navigation that lies over its padding', () => {
    const page = (left: number) => el('nav', '0,0,280,900', text('8,0,264,40')) + el('main', '0,0,1440,900', text(`${left},0,1424,800`), 'style="padding-left: 280px"');
    expect(faults(page(296))).toEqual([]);
    expect(faults(page(312))).toEqual(['narrow']);
  });

  it('allows a centred form beside another column, and reports one that stands alone', () => {
    const form = (left: number) => el('div', '0,0,1440,900', el('div', `${left},0,1440,900`, el('div', `${left},100,1440,800`, el('div', `${(left + 1440) / 2 - 270},100,${(left + 1440) / 2 + 270},800`, text('0,100,9,800')), 'data-gds-entry-body'), 'data-gds-entry-part="form"'));
    expect(faults(el('div', '0,0,720,900', text('16,100,704,800'), 'data-gds-entry-part="explanation"') + form(720))).toEqual([]);
    expect(faults(form(0))).toEqual(['lone-column']);
  });

  it('does not judge the width of little content, or of a message about an empty state', () => {
    expect(measure(el('main', '0,0,1440,900', el('div', '16,16,300,60', 'Nothing to do')))).toEqual({ parts: ['main'], short: ['main'], issues: [] });
    expect(faults(el('main', '0,0,1440,900', el('div', '0,0,1440,800', el('div', '500,100,900,500', text('500,100,900,500')), 'data-gds-state-block="empty"')))).toEqual([]);
  });

  it('reports empty height only while something has to scroll', () => {
    const list = (full: number) => el('main', '0,0,1440,900', el('div', '16,16,1424,400', text('16,16,1424,2000'), `style="overflow-y: auto" data-full="${full}" data-height="384"`));
    expect(faults(list(384))).toEqual([]);
    expect(measure(list(2000)).issues).toMatchObject([{ fault: 'height', message: '500px of height are unused in or beside main, from 400px to 900px, while div has to scroll.' }]);
  });

  it('leaves the safe areas out', () => {
    tokens = { ...TOKENS, 'safe-area-inset-left': 47, 'safe-area-inset-right': 47 };
    const main = el('main', '47,0,1393,900', text('63,0,1377,800'));
    expect(faults(main)).toEqual([]);
    tokens = TOKENS;
    expect(faults(main)).toContain('strip');
  });

  it('measures the innermost matches of an area, and fails without one or without the theme', () => {
    expect(measure(el('div', '0,0,1440,900', el('div', '0,0,720,900', text('16,0,704,800'), 'class="area" id="a"') + el('div', '720,0,1440,900', text('736,0,1424,800'), 'class="area" id="b"'), 'class="area"'), { area: '.area' })).toMatchObject({ parts: ['div#a', 'div#b'], issues: [] });
    expect(faults(text('0,0,1440,900'))).toEqual(['not-measured']);
    tokens = {};
    expect(faults(el('main', '0,0,1440,900', text('16,0,1424,800')))).toEqual(['not-measured']);
  });

  it('uses nothing outside itself, so it can be sent to a page as source text', () => {
    document.body.innerHTML = el('main', '0,0,1440,900', text('16,0,1424,800'));
    expect(new Function(`return (${measureGdsScreenFit})({})`)()).toMatchObject({ parts: ['main'], issues: [] });
  });
});

describe('runGdsScreenFitGate', () => {
  const pageWith = (issues: unknown[]) => {
    const calls: string[] = [];
    const page = {
      setViewportSize: async ({ width, height }: { width: number; height: number }) => void calls.push(`${width}x${height}`),
      goto: async (url: string) => void calls.push(url),
      evaluate: async () => ({ parts: ['main'], short: [], issues }),
    } as unknown as GdsPlaywrightLikePage;
    return { page, calls };
  };
  const issue = { fault: 'narrow', selector: 'div', message: 'Too narrow.' };

  it('measures every route on every size', async () => {
    const { page, calls } = pageWith([]);
    const gate = await runGdsScreenFitGate(page, { routes: ['/a', '/b'] });
    expect(gate.status).toBe('pass');
    expect(gate.results).toHaveLength(2 * GDS_SCREEN_FIT_SIZES.length);
    expect(calls.slice(0, 2)).toEqual(['390x844', '/a']);
  });

  it('turns what is unused into findings, which a dated suppression can cover', async () => {
    const { page } = pageWith([issue]);
    const config = { routes: ['/a'], sizes: GDS_SCREEN_FIT_SIZES.slice(0, 1) };
    const gate = await runGdsScreenFitGate(page, config);
    expect(gate).toMatchObject({ status: 'failure', findings: [{ id: 'gds-screen-fit-narrow', route: '/a', selector: 'div', message: 'phone upright (390x844): Too narrow.' }] });
    const suppression = { id: 'gds-screen-fit-narrow', reason: 'Until the new page ships.', owner: 'Team', expiresAt: '2999-01-01', replacementPath: 'GdsPaneLayout' };
    expect((await runGdsScreenFitGate(page, { ...config, suppressions: [suppression] })).status).toBe('suppressed');
    expect((await runGdsScreenFitGate(page, { ...config, suppressions: [{ ...suppression, expiresAt: '2020-01-01' }] })).status).toBe('failure');
  });

  it('does not pass without a route, and needs a page that can change its size', async () => {
    expect((await runGdsScreenFitGate(pageWith([]).page, { routes: [] })).status).toBe('failure');
    await expect(runGdsScreenFitGate({ evaluate: async () => undefined } as unknown as GdsPlaywrightLikePage, { routes: ['/a'] })).rejects.toThrow('setViewportSize');
  });
});
