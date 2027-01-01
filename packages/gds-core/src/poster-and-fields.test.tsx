import { useState } from 'react';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { createBrandTheme, createPublicBrandTheme, GdsProvider, GdsVibeThemeScope, resolveGdsThemePreset, useGdsLayoutStructure } from '@sovereignsquad/gds-theme';
import { renderWithGds } from '../../../test-utils/render';
import { BoundedPreviewSurface } from './BoundedPreviewSurface';
import { DiscoveryShell } from './DiscoveryShell';
import { EditorialHero } from './EditorialHero';
import { FeatureBand } from './FeatureBand';
import { GdsColorField, type GdsColorFieldProps } from './GdsColorField';
import { GdsConsentBanner } from './GdsConsentBanner';
import { GdsPictureChoiceGroup } from './GdsPictureChoiceGroup';
import { GdsProductArt, GdsProductArtGroup } from './GdsProductArt';
import { normalizeGdsHexColor } from './hex-color';
import { GdsIcon, gdsIconRegistry } from './icons';
import { gdsLongestWord } from './poster-text';
import { PublicShell } from './PublicShell';

describe('EditorialHero poster', () => {
  it('shows the headline, links and badge, with one primary action', () => {
    const { container } = renderWithGds(
      <EditorialHero
        layout="poster"
        eyebrow="Pantry"
        title="Goods worth waiting for"
        actions={[{ label: 'Shop', href: '/shop' }, { label: 'Makers', href: '/makers', variant: 'primary' }, { label: 'Sold out', href: '/x', disabled: true }]}
        media={<GdsProductArt name="Fig jam" />}
        badge={{ value: 12, label: 'Products' }}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Goods worth waiting for' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Shop' })).toHaveAttribute('data-gds-poster-action', 'primary');
    expect(screen.getByRole('link', { name: 'Makers' })).toHaveAttribute('data-gds-poster-action', 'secondary');
    expect(screen.getByRole('link', { name: 'Sold out' })).not.toHaveAttribute('href');
    expect(container.querySelector('[data-gds-poster-badge]')).toHaveTextContent('12 Products');
    expect(container.querySelector('[data-gds-poster]')).toHaveAttribute('data-gds-poster', 'inverse');
  });

  it('drops the media side when there is nothing for it, and says it is busy while loading', () => {
    const { container, rerender } = renderWithGds(<EditorialHero layout="poster" title="Text only" tone="brand" />);
    expect(container.querySelector('[data-gds-poster-side]')).toBeNull();
    rerender(<EditorialHero layout="poster" title="Text only" loading />);
    expect(container.querySelector('[data-gds-poster]')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('keeps the card layout as the default and can fill its media column', () => {
    const { container, rerender } = renderWithGds(<EditorialHero title="Card" media={<img src="a.png" alt="" />} />);
    expect(container.querySelector('[data-gds-poster]')).toBeNull();
    expect(container.querySelector('[data-gds-hero-media-fill]')).toBeNull();
    rerender(<EditorialHero title="Card" media={<img src="a.png" alt="" />} mediaFit="fill" />);
    expect(container.querySelector('[data-gds-hero-media-fill] img')).toBeInTheDocument();
  });

  it('renders on the server in a brand theme', () => {
    const { mantineTheme } = createBrandTheme({ roles: { primary: '#ea0010', accent: '#ffbf26', page: '#f8f7f4', text: '#0b0b0a' } });
    const html = renderToString(<GdsProvider theme={mantineTheme}><EditorialHero layout="poster" title="Server" media={<GdsProductArtGroup products={[{ name: 'Tea' }]} />} /></GdsProvider>);
    expect(html).toContain('data-gds-product-pack');
  });

  it('sizes a headline by its longest word', () => {
    expect(gdsLongestWord('Pantry goods')).toBe(6);
    expect(gdsLongestWord('')).toBe(1);
    expect(gdsLongestWord('待つ価値のある食品')).toBe(6);
    expect(gdsLongestWord('기다릴만한 식품')).toBe(10);
  });

  it('takes the full width of a public shell through its hero slot', () => {
    renderWithGds(<PublicShell brand="Shop" hero={<EditorialHero layout="poster" title="Hero" />}><p>Page</p></PublicShell>);
    const heading = screen.getByRole('heading', { name: 'Hero' });
    expect(screen.getByRole('main')).toContainElement(heading);
    expect(heading.closest('.mantine-Container-root')).toBeNull();
  });
});

describe('FeatureBand facts', () => {
  it('is a definition list, with as many columns as items up to four', () => {
    const items = ['Range', 'Delivery', 'Contact'].map((title) => ({ id: title, title, description: `${title} value` }));
    const { container, rerender } = renderWithGds(<FeatureBand variant="facts" items={items} />);
    expect(screen.getAllByRole('term').map((node) => node.textContent)).toEqual(['Range', 'Delivery', 'Contact']);
    expect(screen.getAllByRole('definition')).toHaveLength(3);
    expect(container.querySelector('[data-gds-facts="inverse"]')).toHaveAttribute('data-columns', '3');
    rerender(<FeatureBand variant="facts" tone="brand" columns={2} items={items} />);
    expect(container.querySelector('[data-gds-facts="brand"]')).toHaveAttribute('data-columns', '2');
  });
});

describe('FeatureBand name', () => {
  it('takes an accessible name in every variant and keeps its default', () => {
    const items = [{ id: 'a', title: 'Range', description: '12 products' }];
    renderWithGds(<><FeatureBand variant="facts" ariaLabel="Shop facts" items={items} /><FeatureBand ariaLabel="Why us" items={items} /><FeatureBand items={items} /></>);
    for (const name of ['Shop facts', 'Why us', 'Supporting features']) expect(screen.getByRole('region', { name })).toBeInTheDocument();
  });
});

describe('GdsProductArt', () => {
  it('draws a bottle and a bar on request and never picks one from a name', () => {
    const { container } = renderWithGds(<><GdsProductArt name="Olive oil" shape="bottle" /><GdsProductArt name="Dark chocolate" shape="bar" /></>);
    const packs = [...container.querySelectorAll('[data-gds-product-pack]')];
    expect(packs.map((pack) => pack.getAttribute('data-gds-product-pack'))).toEqual(['bottle', 'bar']);
    expect(packs.every((pack) => pack.querySelector('svg [data-part="body"]'))).toBe(true);
    const picked = Array.from({ length: 60 }, (_, index) => renderWithGds(<GdsProductArt name={`Product ${index}`} />).container.querySelector('[data-gds-product-pack]')!.getAttribute('data-gds-product-pack'));
    expect(new Set(picked)).toEqual(new Set(['box', 'jar', 'tin', 'pouch']));
  });

  it('is one named picture, or hidden beside its name', () => {
    const { rerender } = renderWithGds(<GdsProductArt name="Fig jam" shape="jar" detail="220 g" />);
    expect(screen.getByRole('img', { name: 'Fig jam' })).toBeInTheDocument();
    rerender(<GdsProductArt name="Fig jam" decorative />);
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('draws the same pack for the same name', () => {
    const pack = (container: HTMLElement) => container.querySelector('[data-gds-product-pack]')!.outerHTML;
    expect(pack(renderWithGds(<GdsProductArt name="Tea" />).container)).toBe(pack(renderWithGds(<GdsProductArt name="Tea" />).container));
  });

  it('names a group by its products and draws at most four', () => {
    const { container } = renderWithGds(<GdsProductArtGroup products={['A', 'B', 'C', 'D', 'E'].map((name) => ({ name }))} />);
    expect(screen.getByRole('img', { name: 'A, B, C, D' })).toBeInTheDocument();
    expect(container.querySelectorAll('[data-gds-product-pack]')).toHaveLength(4);
  });
});

const OPTIONS = [
  { value: 'box', label: 'Box', description: '80 g', media: <GdsProductArt name="Box" /> },
  { value: 'jar', label: 'Jar', media: <GdsProductArt name="Jar" /> },
  { value: 'tin', label: 'Tin', media: <GdsProductArt name="Tin" />, disabled: true },
];

describe('GdsPictureChoiceGroup', () => {
  it('is a radio group that names each tile and keeps the picture silent', async () => {
    const onChange = vi.fn();
    renderWithGds(<GdsPictureChoiceGroup label="Pack" description="Shown first" options={OPTIONS} value="box" onChange={onChange} required error="Choose one" />);
    const group = screen.getByRole('radiogroup', { name: /Pack/ });
    expect(group).toHaveAccessibleDescription('Shown first Choose one');
    expect(group).toHaveAttribute('aria-required', 'true');
    expect(within(group).getByRole('radio', { name: 'Box' })).toBeChecked();
    expect(within(group).getByRole('radio', { name: 'Box' })).toHaveAccessibleDescription('80 g');
    expect(within(group).queryByRole('img')).toBeNull();
    expect(within(group).getByRole('radio', { name: 'Tin' })).toBeDisabled();
    expect(within(group).getByRole('radio', { name: 'Box' })).toBeRequired();
    await userEvent.click(screen.getByText('Jar', { selector: '[id]' }));
    expect(onChange).toHaveBeenCalledWith('jar');
  });

  it('toggles checkboxes and reports values in option order', async () => {
    const onChange = vi.fn();
    renderWithGds(<GdsPictureChoiceGroup multiple label="Gift" options={OPTIONS} value={['jar']} onChange={onChange} />);
    expect(screen.getByRole('group', { name: 'Gift' })).toBeInTheDocument();
    screen.getByRole('checkbox', { name: 'Box' }).focus();
    await userEvent.keyboard(' ');
    expect(onChange).toHaveBeenLastCalledWith(['box', 'jar']);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Jar' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });
});

function Field({ initial = '#112233', onChange, ...props }: Partial<GdsColorFieldProps> & { initial?: string | null }) {
  const [value, setValue] = useState<string | null>(initial);
  return <GdsColorField label="Label colour" {...props} value={value} onChange={(next) => { setValue(next); onChange?.(next); }} />;
}

describe('GdsColorField', () => {
  it('reads a hex code with 3 or 6 digits, with or without #', () => {
    expect(['3f8', '#3F8', ' 33FF88 '].map(normalizeGdsHexColor)).toEqual(['#33ff88', '#33ff88', '#33ff88']);
    expect(['', '#12', '#12345', 'red', '#ggg'].map(normalizeGdsHexColor)).toEqual([null, null, null, null, null]);
  });

  it('reports a full code while typing and a short one when the field is left', async () => {
    const onChange = vi.fn();
    renderWithGds(<Field onChange={onChange} />);
    const input = screen.getByRole('textbox', { name: 'Label colour' });
    await userEvent.clear(input);
    await userEvent.type(input, '#AABBCC');
    expect(onChange).toHaveBeenLastCalledWith('#aabbcc');
    await userEvent.clear(input);
    await userEvent.type(input, 'f00');
    expect(onChange).toHaveBeenCalledTimes(1);
    await userEvent.tab();
    expect(onChange).toHaveBeenLastCalledWith('#ff0000');
    expect(input).toHaveValue('#ff0000');
  });

  it('explains a wrong code after the field is left and keeps the last colour', async () => {
    const onChange = vi.fn();
    const { container } = renderWithGds(<Field onChange={onChange} name="colour" />);
    const input = screen.getByRole('textbox', { name: 'Label colour' });
    await userEvent.clear(input);
    await userEvent.type(input, '#12x');
    expect(input).not.toHaveAttribute('aria-invalid', 'true');
    await userEvent.tab();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent(/Enter # and 6 characters/);
    expect(input).toHaveAccessibleDescription(/Enter # and 6 characters/);
    expect(onChange).not.toHaveBeenCalled();
    expect(container.querySelector('input[name="colour"]')).toHaveValue('#112233');
  });

  it('empties only a clearable field', async () => {
    const onChange = vi.fn();
    const { unmount } = renderWithGds(<Field clearable onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Label colour: clear the colour' }));
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(screen.getByRole('textbox')).toHaveFocus();
    expect(screen.queryByRole('button')).toBeNull();
    unmount();
    renderWithGds(<Field onChange={onChange} />);
    await userEvent.clear(screen.getByRole('textbox'));
    await userEvent.tab();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('names the colour picker and offers the theme colours', async () => {
    const onChange = vi.fn();
    const { mantineTheme } = createBrandTheme({ roles: { primary: '#ea0010', accent: '#ffbf26', page: '#f8f7f4', text: '#0b0b0a' } });
    renderWithGds(<GdsProvider theme={mantineTheme}><Field onChange={onChange} /></GdsProvider>);
    expect(screen.getByLabelText('Label colour: choose from the colour picker')).toHaveAttribute('type', 'color');
    await userEvent.click(screen.getByRole('radio', { name: 'Brand colour' }));
    expect(onChange).toHaveBeenLastCalledWith('#ea0010');
    await userEvent.click(screen.getByRole('radio', { name: 'Accent colour' }));
    expect(screen.getByRole('textbox')).toHaveValue('#ffbf26');
  });
});

describe('GdsColorField swatches', () => {
  it.each([
    ['a preset with a replaced content width', resolveGdsThemePreset('high-contrast', { structure: { contentWidth: 'narrow' } })],
    ['a public brand theme with a canvas colour', createPublicBrandTheme({ canvas: '#f8f7f4' })],
  ])('render in %s', (_name, theme) => {
    const html = renderToString(<GdsProvider theme={theme}><GdsColorField label="Colour" value={null} onChange={() => {}} /></GdsProvider>);
    expect(html).toContain('Colour');
  });
});

describe('GdsConsentBanner', () => {
  it('has two buttons of one look and only reports the answer', async () => {
    const onAccept = vi.fn();
    const onReject = vi.fn();
    renderWithGds(<GdsConsentBanner description="We count visits." details="For 30 days." onAccept={onAccept} onReject={onReject} />);
    const region = screen.getByRole('region', { name: 'Your privacy' });
    const [reject, accept] = within(region).getAllByRole('button').filter((node) => node.tagName === 'BUTTON');
    expect(reject.className).toBe(accept.className);
    expect(reject.getAttribute('style')).toBe(accept.getAttribute('style'));
    expect(document.body).toHaveFocus();
    await userEvent.click(reject);
    await userEvent.click(accept);
    expect([onReject.mock.calls.length, onAccept.mock.calls.length]).toEqual([1, 1]);
    expect(region).toBeInTheDocument();
  });
});

describe('icons and page structure', () => {
  it('has branch and database icons', () => {
    renderWithGds(<><GdsIcon name="Branch" label="Branch" /><GdsIcon name="database" label="Database" /></>);
    expect(document.querySelector('.tabler-icon-git-branch')).toBeTruthy();
    expect(document.querySelector('.tabler-icon-database')).toBeTruthy();
    expect([gdsIconRegistry.Branch.category, gdsIconRegistry.Database.category]).toEqual(['system', 'system']);
  });

  it('replaces parts of a scoped preset’s structure', () => {
    const Probe = () => <output>{useGdsLayoutStructure().navigation}</output>;
    renderWithGds(<GdsVibeThemeScope presetId="high-contrast" structure={{ navigation: 'drawer' }}><Probe /></GdsVibeThemeScope>);
    expect(screen.getByRole('status')).toHaveTextContent('drawer');
  });

  it('gives a scope the replaced content width', () => {
    const { container } = renderWithGds(<GdsVibeThemeScope presetId="high-contrast" structure={{ contentWidth: 'narrow' }}>x</GdsVibeThemeScope>);
    expect((container.querySelector('[data-gds-vibe-theme-scope]') as HTMLElement).style.getPropertyValue('--gds-layout-content-width')).toBe('var(--container-size-sm)');
  });
});

describe('a shell inside a preview', () => {
  it('keeps its size variables off the page around it', () => {
    const { container } = renderWithGds(
      <BoundedPreviewSurface>
        <DiscoveryShell navigation="sidebar-end" header="Header" sidebar="Navigation">Content</DiscoveryShell>
      </BoundedPreviewSurface>,
    );
    const scope = container.querySelector('[data-gds-shell-scope]')!;
    const sizes = [...container.querySelectorAll('style')].map((style) => style.innerHTML).filter((css) => css.includes('--app-shell-aside-width'));
    expect(sizes).toHaveLength(1);
    expect(sizes[0]).toContain(`#${scope.id}`);
    expect(sizes[0]).not.toContain(':root');
  });
});
