import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { GdsMarkdown, GdsMention } from './GdsMarkdown';
import { parseGdsMarkdown } from './markdown.shared';

const root = () => document.querySelector('[data-gds-prose]')!;
const draw = (value: string, props = {}) => render(<GdsMarkdown value={value} {...props} />);
const hrefs = () => [...root().querySelectorAll('a')].map((a) => a.getAttribute('href'));

describe('GdsMarkdown (issue 1166)', () => {
  it('renders blocks and emphasis on the server', () => {
    const html = renderToString(<GdsMarkdown value={'## Title\n\nSome **bold**, *soft* and `code`.\n\n> quote\n\n```\n<b>x</b>\n```\n\n---'} />);
    expect(html).toContain('<h2>Title</h2>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<em>soft</em>');
    expect(html).toContain('<code>code</code>');
    expect(html).toContain('<blockquote><p>quote</p></blockquote>');
    expect(html).toContain('<pre><code>&lt;b&gt;x&lt;/b&gt;</code></pre>');
    expect(html).toContain('<hr/>');
  });

  it('nests lists, keeps the start number and names task boxes', () => {
    draw('3. three\n4. four\n   - nested\n\n- [x] done\n- [ ] open');
    expect(root().querySelector('ol')?.getAttribute('start')).toBe('3');
    expect(root().querySelector('ol li ul li')?.textContent).toBe('nested');
    const boxes = root().querySelectorAll('input');
    expect(boxes).toHaveLength(2);
    expect(boxes[0].checked).toBe(true);
    expect(boxes[0].closest('label')?.textContent?.trim()).toBe('done');
  });

  it.each([
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<a href="javascript:alert(1)">x</a>',
    '[x](javascript:alert(1))',
    '[x](JaVaScRiPt:alert(1))',
    '[x](java\tscript:alert(1))',
    '[x](data:text/html,<script>alert(1)</script>)',
    '[x](vbscript:msgbox)',
    '![x](javascript:alert(1))',
    '<javascript:alert(1)>',
  ])('lets nothing unsafe reach the DOM: %s', (value) => {
    draw(value);
    expect(root().querySelector('script, img, iframe, [onerror], [onclick]')).toBeNull();
    for (const href of hrefs()) expect(href).toMatch(/^(https?:|mailto:|tel:|[^:]*$)/);
  });

  it('shows raw HTML as text', () => {
    draw('<img src=x onerror=alert(1)>');
    expect(root().textContent).toBe('<img src=x onerror=alert(1)>');
  });

  it('links Markdown links, URLs and domains with a safe rel', () => {
    draw('[docs](/docs), https://example.com/a_(b). www.example.org, example.hu/path and [mail](mailto:a@b.com)');
    expect(hrefs()).toEqual(['/docs', 'https://example.com/a_(b)', 'https://www.example.org', 'https://example.hu/path', 'mailto:a@b.com']);
    for (const a of root().querySelectorAll('a')) expect(a.getAttribute('rel')).toContain('noopener');
  });

  it('leaves file names, emails and code alone', () => {
    draw('notes.md, me@example.com, e.g. this, v1.2.3 and `example.com`');
    expect(hrefs()).toEqual([]);
  });

  it('shortens a long address and keeps all of it in the name', () => {
    const url = `https://example.com/${'segment/'.repeat(10)}end`;
    draw(url);
    const link = root().querySelector('a')!;
    expect(link.textContent!.length).toBe(48);
    expect(link.textContent!.endsWith('…')).toBe(true);
    expect(link.getAttribute('aria-label')).toBe(url);
    expect(link.getAttribute('href')).toBe(url);
  });

  it('renders tokens as nodes, but not inside code or links', () => {
    draw('hi @ana, `@ana` [@ana](/a)', { tokens: [{ pattern: /@(\w+)/, render: (m: RegExpMatchArray) => <b data-mention={m[1]}>{m[0]}</b> }] });
    expect(root().querySelectorAll('[data-mention="ana"]')).toHaveLength(1);
  });

  it('breaks lines on request', () => {
    const { unmount } = draw('one\ntwo');
    expect(root().querySelector('br')).toBeNull();
    unmount();
    draw('one\ntwo', { lineBreaks: true });
    expect(root().querySelector('br')).toBeTruthy();
  });

  it('finishes quickly on unmatched and deeply nested input', () => {
    const started = Date.now();
    for (const value of ['*a'.repeat(5000), '['.repeat(5000), '>'.repeat(5000), '**_'.repeat(3000), `${'a.'.repeat(5000)}@`]) {
      renderToString(<GdsMarkdown value={value} />);
    }
    expect(Date.now() - started).toBeLessThan(10000);
  });
});

describe('parseGdsMarkdown fences', () => {
  it('closes a code block only on a bare fence', () => {
    const blocks = parseGdsMarkdown('```text\nbefore\n```not-a-closer\nafter\n```\n\nNext');
    expect(blocks[0]).toEqual({ type: 'code', value: 'before\n```not-a-closer\nafter' });
    expect(blocks).toHaveLength(2);
    expect(blocks[1]?.type).toBe('paragraph');
  });
});

describe('GdsMention (issue 1222)', () => {
  it('highlights a mention token and marks the own one', () => {
    draw('hi @ana and @me', { tokens: [{ pattern: /@(\w+)/, render: (match: RegExpMatchArray) => <GdsMention self={match[1] === 'me'}>{match[0]}</GdsMention> }] });
    expect([...root().querySelectorAll('mark')].map((mark) => [mark.textContent, mark.getAttribute('data-gds-mention')])).toEqual([['@ana', 'other'], ['@me', 'self']]);
  });
});
