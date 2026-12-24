import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { TokensPage } from './info-pages';
import {
  CardsPage,
  FoodMenuPage,
  LayoutsPage,
  LiveProofsPage,
  PlaybackPage,
  VocabularyPage,
} from './showcase-pages';

// jsdom resolves labels by walking the document once per labelable element, so label and role
// queries for the Theme Lab controls are scoped to their section.
function themeLab() {
  const section = screen.getByText('Theme Lab').closest<HTMLElement>('[data-gds-section-panel]');
  if (!section) throw new Error('Theme Lab section not found');
  return within(section);
}

describe('playground theme explorer and live proofs hub', () => {
  it('lets visitors switch theme presets and compare a second shipped lane', () => {
    renderWithGds(<TokensPage />);

    const lab = themeLab();
    const presetSelect = lab.getByLabelText('Preset');
    const schemeSelect = lab.getByLabelText('Preview color scheme');

    fireEvent.change(presetSelect, { target: { value: 'brand' } });
    fireEvent.change(schemeSelect, { target: { value: 'dark' } });

    expect((presetSelect as HTMLSelectElement).value).toBe('brand');
    expect(screen.getAllByText('createPublicBrandTheme(...)').length).toBeGreaterThan(0);
    expect(screen.getAllByText((_, node) => node?.textContent?.includes('Color scheme: dark') ?? false).length).toBeGreaterThan(0);

    fireEvent.click(lab.getByLabelText('Compare against a second shipped preset'));
    fireEvent.change(lab.getByLabelText('Comparison preset'), { target: { value: 'flat-surface' } });

    expect(screen.getByText('Comparison Preview Surface')).toBeTruthy();
    expect((lab.getByLabelText('Comparison preset') as HTMLSelectElement).value).toBe('flat-surface');

    fireEvent.click(lab.getByRole('button', { name: 'Reset theme lab' }));

    expect((lab.getByLabelText('Preset') as HTMLSelectElement).value).toBe('default');
  });

  it('keeps brand controls disabled unless brand lane is selected', () => {
    renderWithGds(<TokensPage />);

    const lab = themeLab();
    const presetSelect = lab.getByLabelText('Preset');
    const primaryColorSelect = lab.getByLabelText('Brand primary color');
    const flatSurfacesCheckbox = lab.getByLabelText('Use flat surfaces');
    const editorialCheckbox = lab.getByLabelText('Use editorial serif headings');

    expect((primaryColorSelect as HTMLSelectElement).disabled).toBe(true);
    expect((flatSurfacesCheckbox as HTMLInputElement).disabled).toBe(true);
    expect((editorialCheckbox as HTMLInputElement).disabled).toBe(true);

    fireEvent.change(presetSelect, { target: { value: 'brand' } });

    expect((primaryColorSelect as HTMLSelectElement).disabled).toBe(false);
    expect((flatSurfacesCheckbox as HTMLInputElement).disabled).toBe(false);
    expect((editorialCheckbox as HTMLInputElement).disabled).toBe(false);

    fireEvent.change(presetSelect, { target: { value: 'default' } });

    expect((primaryColorSelect as HTMLSelectElement).disabled).toBe(true);
    expect((flatSurfacesCheckbox as HTMLInputElement).disabled).toBe(true);
    expect((editorialCheckbox as HTMLInputElement).disabled).toBe(true);
  });

  it('shows each shipped lane without generic guidance filler', () => {
    renderWithGds(<TokensPage />);

    expect(screen.getAllByText('Theme preset').length).toBeGreaterThanOrEqual(12);
    expect(screen.getByText('Current theme preset contract')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Preview this vibe' }).length).toBeGreaterThanOrEqual(12);
    // Lane cards carry no generic "best for" or "avoid for" filler.
    expect(screen.queryByText(/Avoid creating a local non-canonical theme authority/i)).toBeNull();
    expect(screen.queryByText(/General product adoption with/i)).toBeNull();
    expect(screen.getAllByText('Unsupported lane boundary').length).toBeGreaterThan(0);
    expect(screen.getByText(/Do not create local branding-layer helpers/i)).toBeTruthy();
  });

  it('keeps every shipped lane in the requested preview color scheme', () => {
    renderWithGds(<TokensPage />);

    const lab = themeLab();
    fireEvent.change(lab.getByLabelText('Preset'), { target: { value: 'dark-public' } });
    fireEvent.change(lab.getByLabelText('Preview color scheme'), { target: { value: 'light' } });

    expect(screen.getAllByText((_, node) => node?.textContent?.includes('Color scheme: light') ?? false).length).toBeGreaterThan(0);
    expect(screen.queryByText(/always previews in dark mode/i)).toBeNull();

    fireEvent.change(lab.getByLabelText('Preset'), { target: { value: 'neon-night' } });

    expect(screen.getAllByText((_, node) => node?.textContent?.includes('Color scheme: light') ?? false).length).toBeGreaterThan(0);
    expect(screen.queryByText(/dark-forward preset always renders in dark mode/i)).toBeNull();

    fireEvent.change(lab.getByLabelText('Preset'), { target: { value: 'cosmic' } });

    expect(screen.getAllByText((_, node) => node?.textContent?.includes('Color scheme: light') ?? false).length).toBeGreaterThan(0);
    expect((lab.getByLabelText('Preset') as HTMLSelectElement).value).toBe('cosmic');
  });

  it('frames the live proofs section as the official runtime showcase', () => {
    renderWithGds(<LiveProofsPage />);

    expect(screen.getByText('Live Proofs')).toBeTruthy();
    expect(screen.getByText(/public runtime showcase/i)).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'Open section' }).length).toBeGreaterThan(0);
    expect(screen.getByText('Discovery & Cards')).toBeTruthy();
    expect(screen.getByText('Actions & Auth')).toBeTruthy();
    expect(screen.getByText('Food & Menus')).toBeTruthy();
    expect(screen.getByText('Playback & Capture')).toBeTruthy();
  });

  it('renders all dedicated demo families with GDS-owned contracts', () => {
    renderWithGds(<CardsPage />);
    expect(screen.getByText('Discovery & Cards')).toBeTruthy();
    expect(screen.getByText('Governed sharing')).toBeTruthy();

    renderWithGds(<LayoutsPage />);
    expect(screen.getByText('Shells & Layouts')).toBeTruthy();
    expect(screen.getByText('Discovery shell')).toBeTruthy();

    renderWithGds(<VocabularyPage />);
    expect(screen.getByText('Actions & Auth')).toBeTruthy();
    expect(screen.getByText('Canonical social auth')).toBeTruthy();

    renderWithGds(<FoodMenuPage />);
    expect(screen.getByText('Food & Menu')).toBeTruthy();
    expect(screen.getByText('Food cards')).toBeTruthy();

    renderWithGds(<PlaybackPage />);
    expect(screen.getByText('Playback & Capture')).toBeTruthy();
    expect(screen.getByText('Capture/review stage')).toBeTruthy();
  });

  it('keeps live shell demos inside bounded preview surfaces', () => {
    const { container } = renderWithGds(<LayoutsPage />);

    expect(container.querySelectorAll('[data-gds-bounded-preview-surface]').length).toBeGreaterThan(0);
  });

  it('offers a layout template cookbook with editable JSON and diagnostics', () => {
    renderWithGds(<LayoutsPage />);

    expect(screen.getByText('Block-based layout schema')).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Template preset' })).toBeTruthy();
    expect(screen.getByLabelText('Layout schema JSON')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Apply schema' })).toBeTruthy();
    expect(screen.getByText(/Diagnostic result:/i)).toBeTruthy();

    fireEvent.change(screen.getByRole('combobox', { name: 'Template preset' }), {
      target: { value: 'diagnostic-invalid' },
    });

    expect(screen.getByText(/Validation Failure Example/i)).toBeTruthy();
    expect(screen.getAllByText(/Unsupported layout block type "ghost"/i).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText('Layout schema JSON'), {
      target: { value: '{ "version": "1", "blocks": [ { "id": "broken", "type": "hero", "props": { "title": "Edited", "description": "inline edit" } } ] }' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Apply schema' }));

    expect(screen.getByText('Edited')).toBeTruthy();
    expect(screen.getByText(/No issues|Diagnostic result: no issues/i)).toBeTruthy();
  });
});
