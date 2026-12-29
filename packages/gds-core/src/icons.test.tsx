import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { GdsCalendarIcon, GdsIcon, GdsIcons } from './icons';

describe('GdsIcons.Calendar', () => {
  it('draws the date mark the `date` click motion animates (paths 5 and 6)', () => {
    expect(GdsIcons.Calendar).toBe(GdsCalendarIcon);
    const { container } = render(<GdsIcons.Calendar />);
    const paths = [...container.querySelectorAll('svg path')].map((path) => path.getAttribute('d'));
    expect(paths).toHaveLength(6);
    expect(paths.slice(4)).toEqual(['M11 15h1', 'M12 15v3']);
  });
});

describe('GdsIcon sizes', () => {
  const svg = (size: Parameters<typeof GdsIcon>[0]['size']) =>
    render(<GdsIcon icon="Star" size={size} />).container.querySelector('svg') as SVGElement;

  it('marks a named size for its token and keeps the length as a fallback', () => {
    const xl = svg('xl');
    expect(xl.getAttribute('data-gds-icon-size')).toBe('xl');
    expect(xl.getAttribute('width')).toBe('1.5rem');
    expect(svg('2xl').getAttribute('width')).toBe('1.75rem');
    expect(svg('3xl').getAttribute('data-gds-icon-size')).toBe('3xl');
    expect(svg('3xl').getAttribute('width')).toBe('3.5rem');
    const action = svg('action');
    expect(action.getAttribute('data-gds-icon-size')).toBe('action');
    expect(action.getAttribute('width')).toBe('1.25rem');
    expect(svg('md').getAttribute('width')).toBe('1.125rem');
  });

  it('keeps its size beside text, unless it is sized as a percentage', () => {
    const rule = /:where\((svg\[data-gds-icon\][^{]*)\) \{\s*flex-shrink: 0;/.exec(readFileSync('packages/gds-theme/styles.css', 'utf8'))?.[1] ?? '';
    expect(rule).not.toBe('');
    for (const size of ['md', 20, '2rem'] as const) expect(svg(size).matches(rule), String(size)).toBe(true);
    expect(svg('100%').matches(rule)).toBe(false);
  });

  it('marks no token for a number or a length', () => {
    expect(svg(20).hasAttribute('data-gds-icon-size')).toBe(false);
    expect(svg(20).getAttribute('width')).toBe('20px');
    expect(svg('2rem').hasAttribute('data-gds-icon-size')).toBe(false);
  });
});
