import { MantineProvider } from '@mantine/core';
import { createPublicBrandTheme, gdsTheme } from '@sovereignsquad/gds-theme';
import { act, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as client from './client';
import { FilterChipGroup } from './ChoiceChip';
import { EditorialHero } from './EditorialHero';
import { FeatureBand } from './FeatureBand';
import { ProductCard } from './ProductCard';
import { PublicSiteFooter } from './PublicSiteFooter';

const themed = (node: ReactElement, theme = gdsTheme) => <MantineProvider theme={theme}>{node}</MantineProvider>;
const show = (node: ReactElement) => render(themed(node)).container;

afterEach(() => vi.restoreAllMocks());

describe('public surfaces in an app with its own brand (#1324)', () => {
  it('names no fixed colour in the hero actions and the feature marks', () => {
    const { container } = render(themed(
      <>
        <EditorialHero title="Title" actions={[{ label: 'Open', href: '/x' }, { label: 'Press' }, { label: 'Quiet', variant: 'subtle' }]} />
        <FeatureBand items={[{ id: 'a', title: 'A', icon: '*' }]} />
        <FeatureBand variant="process" items={[{ id: 'b', title: 'B' }]} />
      </>,
      createPublicBrandTheme({ overrides: { primaryColor: 'teal' } }),
    ));
    expect([...container.querySelectorAll('[style]')].filter((node) => node.getAttribute('style')!.includes('violet'))).toEqual([]);
    expect(container.querySelectorAll('[data-gds-primary-tint]')).toHaveLength(2);
    // A preset reads `data-variant` and the button's own background to tell a primary from a destructive action.
    expect(screen.getByRole('link', { name: 'Open' }).getAttribute('style')).not.toContain('--button-bg');
    expect(screen.getByRole('button', { name: 'Quiet' })).toHaveAttribute('data-variant', 'subtle');
  });

  it('keeps an inactive hero action from being used', () => {
    const onClick = vi.fn();
    show(<EditorialHero title="Title" actions={[{ label: 'Open', href: '/x', disabled: true, onClick }, { label: 'Wait', href: '/y', loading: true }, { label: 'Press', loading: true, onClick }]} />);
    for (const name of ['Open', 'Wait']) {
      const link = screen.getByRole('link', { name });
      expect(link).not.toHaveAttribute('href');
      expect(link).toHaveAttribute('aria-disabled', 'true');
      link.click();
    }
    expect(screen.getByRole('button', { name: 'Press' })).toBeDisabled();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('labels the selected filter chip in the ink of its tint', () => {
    show(<FilterChipGroup ariaLabel="Filter" value="a" onChange={() => {}} options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} />);
    const style = screen.getByRole('radio', { name: 'A' }).getAttribute('style')!;
    expect(style).toMatch(/(?:^|;)\s*color: var\(--gds-brand-accent-tint-fg/);
    expect(style).toMatch(/border: 1px solid var\(--gds-brand-accent-action/);
  });

  it('gives the status of a product card its own width', () => {
    const container = show(<ProductCard title="A long product name" status="Active" secondaryActions={[{ label: 'Edit' }]} />);
    const status = container.querySelector<HTMLElement>('.mantine-Badge-root')!.parentElement!;
    expect(status.style.flex).toBe('0 0 auto');
    expect(status.style.maxWidth).toBe('100%');
  });

  it('hydrates a footer with block content', async () => {
    const node = themed(<PublicSiteFooter meta={<div>Meta</div>}><ul><li>Contact</li></ul></PublicSiteFooter>);
    const problems: unknown[] = [];
    vi.spyOn(console, 'error').mockImplementation((...args) => { problems.push(args); });
    const host = document.body.appendChild(document.createElement('div'));
    host.innerHTML = renderToString(node);
    expect(host.querySelector('p')).toBeNull();
    const root = await act(async () => hydrateRoot(host, node, { onRecoverableError: (error) => problems.push(error) }));
    expect(problems).toEqual([]);
    await act(async () => root.unmount());
    host.remove();
  });

  it('exports the generated images from the client entry', () => {
    expect(client).toHaveProperty('GdsGeneratedThumbnail');
    expect(client).toHaveProperty('GdsGeneratedHero');
  });
});
