import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToString } from 'react-dom/server';
import { render } from '@testing-library/react';
import { resetGdsDevWarnings } from '@sovereignsquad/gds-theme';
import { GdsProse, type GdsProseProps } from './GdsProse';

describe('GdsProse (issue 819)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('renders on the server with no provider', () => {
    const html = renderToString(<GdsProse trustedHtml="<p>x</p>" />);
    expect(html).toContain('class="gds-prose"');
    expect(html).toContain('<p>x</p>');
  });

  it('renders children with language, direction, size and element', () => {
    render(<GdsProse component="article" lang="he" dir="rtl" size="lg" aria-label="Lesson"><p>text</p></GdsProse>);
    const root = document.querySelector('[data-gds-prose]')!;
    expect(root.tagName).toBe('ARTICLE');
    expect(root.getAttribute('lang')).toBe('he');
    expect(root.getAttribute('dir')).toBe('rtl');
    expect(root.getAttribute('data-size')).toBe('lg');
    expect(root.querySelector('p')?.textContent).toBe('text');
  });

  it('renders children and warns when both inputs are passed', () => {
    resetGdsDevWarnings();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // @ts-expect-error children and trustedHtml are mutually exclusive
    const both: GdsProseProps = { children: <p>kept</p>, trustedHtml: '<p>dropped</p>' };
    render(<GdsProse {...both} />);
    expect(document.body.textContent).toBe('kept');
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('GdsProse compact and tinted (issue 1222)', () => {
  it('marks the small size and inherited colour, which the stylesheet styles', () => {
    render(<GdsProse size="sm" inheritColor><p>Text</p></GdsProse>);
    const root = document.querySelector('[data-gds-prose]')!;
    expect(root.getAttribute('data-size')).toBe('sm');
    expect(root.getAttribute('data-inherit-color')).toBe('true');
    const css = readFileSync(resolve(process.cwd(), 'packages/gds-theme/styles.css'), 'utf8');
    expect(css).toContain(".gds-prose[data-size='sm']");
    expect(css).toContain('.gds-prose[data-inherit-color]');
  });
});
