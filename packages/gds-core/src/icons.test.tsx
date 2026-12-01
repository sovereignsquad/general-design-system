import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { GdsCalendarIcon, GdsIcons } from './icons';

describe('GdsIcons.Calendar', () => {
  it('draws the date mark the `date` click motion animates (paths 5 and 6)', () => {
    expect(GdsIcons.Calendar).toBe(GdsCalendarIcon);
    const { container } = render(<GdsIcons.Calendar />);
    const paths = [...container.querySelectorAll('svg path')].map((path) => path.getAttribute('d'));
    expect(paths).toHaveLength(6);
    expect(paths.slice(4)).toEqual(['M11 15h1', 'M12 15v3']);
  });
});
