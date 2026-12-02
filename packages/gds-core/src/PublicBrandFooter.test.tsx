import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { PublicBrandFooter } from './PublicBrandFooter';

describe('PublicBrandFooter links', () => {
  it('renders the link row as a list of links, each at least the md control height', () => {
    renderWithGds(
      <PublicBrandFooter
        brandTitle="Site"
        links={[{ id: 'gh', label: 'GitHub', href: 'https://github.com/x' }, { id: 'mail', label: 'help@example.com', href: 'mailto:help@example.com' }]}
      />,
    );
    const list = screen.getByRole('list');
    expect(list.querySelectorAll('li')).toHaveLength(2);
    const link = screen.getByRole('link', { name: 'GitHub' });
    expect(link).toHaveAttribute('href', 'https://github.com/x');
    expect(link.getAttribute('style')).toContain('min-height: var(--gds-control-height-md)');
  });

  it('renders no link row without links', () => {
    renderWithGds(<PublicBrandFooter brandTitle="Site" />);
    expect(screen.queryByRole('list')).toBeNull();
  });
});
