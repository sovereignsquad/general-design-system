import { screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GdsProvider } from '@sovereignsquad/gds-theme';
import { renderWithGds } from '../../../test-utils/render';
import { EditorialHero } from './EditorialHero';
import { GdsConsentBanner } from './GdsConsentBanner';
import { GdsProductArt } from './GdsProductArt';
import { GdsGrid } from './LayoutPrimitives';
import { PageBand } from './PageBand';
import { gdsLineLength } from './poster-text';
import { ProductCard } from './ProductCard';
import { PublicShell } from './PublicShell';
import { PublicSiteFooter } from './PublicSiteFooter';
import { SectionTitle } from './Typography';

describe('ProductCard in a shop', () => {
  it('shows the eyebrow outside the heading and keeps the action and footer together at the end', () => {
    const { container } = renderWithGds(
      <ProductCard eyebrow="Pantry" title="Fig jam" primaryAction={<button type="button">Add</button>} footer={<span>In stock</span>} metadata={[{ label: 'Price', value: '€7' }]} />,
    );
    expect(screen.getByRole('heading').textContent).toBe('Fig jam');
    expect(screen.getByText('Pantry')).toBeTruthy();
    const footer = container.querySelector<HTMLElement>('[data-gds-card-footer]')!;
    expect(within(footer).getByRole('button', { name: 'Add' })).toBeTruthy();
    expect(within(footer).getByText('In stock')).toBeTruthy();
    expect(footer.parentElement!.lastElementChild).toBe(footer);
  });

  it('puts edge media in a section of the card, and media inside the padding by default', () => {
    const edge = renderWithGds(<ProductCard title="Fig jam" media={<img alt="Jar" src="/jar.png" />} mediaFit="edge" />).container;
    expect(edge.querySelector('.mantine-Card-section[data-gds-card-media="edge"] > img')).toBeTruthy();
    const inset = renderWithGds(<ProductCard title="Fig jam" media={<img alt="Jar" src="/jar.png" />} />).container;
    expect(inset.querySelector('[data-gds-card-media]')).toBeNull();
    expect(inset.querySelector('img')).toBeTruthy();
    expect(inset.querySelector('[data-gds-card-footer]')).toBeNull();
  });
});

describe('ProductCard status', () => {
  it('stands beside the title, with the description below both', () => {
    const { container } = renderWithGds(<ProductCard title="Fig jam" description="Three ingredients." status="New" icon="*" />);
    const header = container.querySelector('[data-gds-card-header]')!;
    const [row, description] = [...header.children];
    expect(within(row as HTMLElement).getByRole('heading')).toBeTruthy();
    expect(within(row as HTMLElement).getByText('New')).toBeTruthy();
    expect(description.textContent).toBe('Three ingredients.');
    expect(header.children).toHaveLength(2);
  });
});

describe('a grid in the poster hero', () => {
  it('carries the mark that gives it the width of the media side', () => {
    const { container } = renderWithGds(<EditorialHero layout="poster" title="Goods" media={<GdsGrid columns={2}><img alt="Jar" src="/jar.png" /></GdsGrid>} />);
    expect(container.querySelector('[data-gds-poster-media] > [data-gds-grid]')).toBeTruthy();
  });
});

describe('PageBand', () => {
  it('takes no colour: the ground is a value of the theme', () => {
    // @ts-expect-error a colour is not a tone
    renderWithGds(<PageBand title="The harvest box" tone="#e8d9c2" />);
    expect(screen.getByRole('region').getAttribute('style')).toBeNull();
  });

  it('is a section named by its title', () => {
    renderWithGds(<PageBand eyebrow="Gift" title="The harvest box" titleOrder={3} description="Six jars." action={<a href="/box">Order</a>}>More</PageBand>);
    const band = screen.getByRole('region', { name: 'The harvest box' });
    expect(band.getAttribute('data-gds-page-band')).toBe('brand-tint');
    expect(within(band).getByRole('heading', { level: 3 }).textContent).toBe('The harvest box');
    expect(within(band).getByRole('link', { name: 'Order' })).toBeTruthy();
    expect(within(band).getByText('Gift')).toBeTruthy();
  });

  it('takes its name from ariaLabel without a title, and renders on the server', () => {
    renderWithGds(<PageBand ariaLabel="Newsletter">Write to us</PageBand>);
    expect(screen.getByRole('region', { name: 'Newsletter' })).toBeTruthy();
    expect(renderToString(<GdsProvider><PageBand title="The harvest box" /></GdsProvider>)).toContain('data-gds-page-band="brand-tint"');
  });
});

describe('PublicSiteFooter tone', () => {
  it('marks the dark band only when asked', () => {
    const tone = (ui: React.ReactElement) => renderWithGds(ui).container.querySelector('[data-gds-site-footer]')!.getAttribute('data-gds-site-footer');
    expect(tone(<PublicSiteFooter>Plain</PublicSiteFooter>)).toBe('default');
    expect(tone(<PublicShell brand="Shop" footer={<PublicSiteFooter tone="inverse">Dark</PublicSiteFooter>}>Page</PublicShell>)).toBe('inverse');
    expect(document.querySelector('[data-gds-shell-footer] [data-gds-site-footer="inverse"]')).toBeTruthy();
  });
});

describe('poster badge, pack lines, consent buttons and titles', () => {
  it('draws the badge without its ring on request', () => {
    const badge = (outline?: boolean) => renderWithGds(
      <EditorialHero layout="poster" title="Goods" badge={{ value: 12, outline }} />,
    ).container.querySelector('[data-gds-poster-badge]')!.getAttribute('data-gds-poster-badge');
    expect(badge()).toBe('');
    expect(badge(false)).toBe('plain');
  });

  it('fits the lines of a label to the width of each shape', () => {
    const line = (shape: 'bottle' | 'tin', eyebrow: string) => renderWithGds(
      <GdsProductArt name="Olive oil" shape={shape} eyebrow={eyebrow} />,
    ).container.querySelector<HTMLElement>('[data-gds-product-line]')!.getAttribute('style')!;
    expect(line('bottle', 'Marmeladenhof')).toContain('58cqi');
    expect(line('tin', 'Marmeladenhof')).toContain('72cqi');
    expect(line('bottle', 'Marmeladenhof')).toContain('13 * var(--gds-type-overline-tracking-width)');
    expect(gdsLineLength(' Fig jam ')).toBe(7);
    expect(gdsLineLength('果酱')).toBe(4);
    expect(gdsLineLength('')).toBe(1);
  });

  it('gives each consent button the label of the other for its width, and its own name', () => {
    renderWithGds(<GdsConsentBanner description="We count visits." acceptLabel="Accept all" rejectLabel="No" onAccept={() => {}} onReject={() => {}} />);
    expect(screen.getByRole('button', { name: 'Accept all' }).getAttribute('data-gds-consent-peer')).toBe('No');
    expect(screen.getByRole('button', { name: 'No' }).getAttribute('data-gds-consent-peer')).toBe('Accept all');
  });

  it('lets a theme set the line height of a section title', () => {
    renderWithGds(<SectionTitle>Fresh</SectionTitle>);
    expect(screen.getByRole('heading').getAttribute('style')).toContain('--gds-heading-h2-title-line-height, 1.2');
  });
});
