import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { getGdsThemeFontLanes, getGdsThemeLayoutStructure, getGdsVibeThemes, resolveGdsFontLane } from '@sovereignsquad/gds-theme';
import { renderWithGds } from '../../../test-utils/render';
import { GdsThemeCardWall } from './GdsThemeCardWall.client';

describe('GdsThemeCardWall', () => {
  it('renders every preset by default, each inside its own theme scope', () => {
    const { container } = renderWithGds(<GdsThemeCardWall label="Themes" value="default" onChange={() => {}} />);
    const ids = getGdsVibeThemes().map((vibe) => vibe.id);
    const cards = [...container.querySelectorAll('[data-gds-theme-card]')];
    expect(cards.map((card) => card.getAttribute('data-gds-theme-card'))).toEqual(ids);
    for (const card of cards) {
      const scope = card.closest('[data-gds-vibe-theme-scope]');
      expect(scope?.getAttribute('data-gds-vibe-theme-scope')).toBe(card.getAttribute('data-gds-theme-card'));
    }
  });

  it('shows each preset’s own lanes and layout structure', () => {
    const { container } = renderWithGds(<GdsThemeCardWall label="Themes" value="mint" onChange={() => {}} presets={['mint']} />);
    const card = container.querySelector('[data-gds-theme-card="mint"]') as HTMLElement;
    const lanes = getGdsThemeFontLanes('mint');
    const structure = getGdsThemeLayoutStructure('mint');
    expect(card.textContent).toContain(resolveGdsFontLane(lanes.display).label);
    expect(card.textContent).toContain(resolveGdsFontLane(lanes.body).label);
    expect(card.textContent).toContain(structure.navigation);
    expect(card.querySelector('[data-gds-card-header]')).not.toBeNull();
  });

  it('is a radio group: the selected card is checked and the only tab stop, and a click reports a new choice', () => {
    const onChange = vi.fn();
    renderWithGds(<GdsThemeCardWall label="Themes" value="ruby" onChange={onChange} presets={['ruby', 'monochrome']} copy={{ monochrome: { label: 'Monochrome', description: 'Black and white.' } }} />);
    expect(screen.getByRole('radiogroup', { name: 'Themes' })).toBeTruthy();
    const selected = screen.getByRole('radio', { checked: true });
    expect(selected.getAttribute('aria-label')).toContain('Ruby spark');
    expect(selected.textContent).toBe('Selected');
    expect(selected.getAttribute('tabindex')).toBe('0');
    const other = screen.getByRole('radio', { name: /Monochrome/ });
    expect(other.getAttribute('aria-checked')).toBe('false');
    expect(other.getAttribute('tabindex')).toBe('-1');
    fireEvent.click(other);
    expect(onChange).toHaveBeenCalledWith('monochrome');
    expect(screen.getByText('Black and white.')).toBeTruthy();
  });

  it('moves focus and selection with the arrow keys, Home and End, wrapping at the ends', () => {
    const onChange = vi.fn();
    renderWithGds(<GdsThemeCardWall label="Themes" value="ruby" onChange={onChange} presets={['ruby', 'monochrome', 'mint']} />);
    const radio = (id: string) => document.querySelector(`[data-gds-theme-card-radio="${id}"]`) as HTMLElement;
    radio('ruby').focus();
    fireEvent.keyDown(radio('ruby'), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('monochrome');
    expect(document.activeElement).toBe(radio('monochrome'));
    fireEvent.keyDown(radio('ruby'), { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith('mint');
    fireEvent.keyDown(radio('ruby'), { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith('mint');
    fireEvent.keyDown(radio('mint'), { key: 'Home' });
    expect(onChange).toHaveBeenLastCalledWith('ruby');
    const calls = onChange.mock.calls.length;
    fireEvent.keyDown(radio('ruby'), { key: 'a' });
    expect(onChange.mock.calls.length).toBe(calls);
  });

  it('loads the stylesheet of every lane its cards use, once', () => {
    for (const link of document.head.querySelectorAll('link[id^="gds-theme-card-wall-font-"]')) link.remove();
    renderWithGds(<GdsThemeCardWall label="Themes" value="default" onChange={() => {}} presets={['wireframe', 'monochrome']} />);
    renderWithGds(<GdsThemeCardWall label="Themes" value="default" onChange={() => {}} presets={['wireframe']} />);
    const links = [...document.head.querySelectorAll('link[id^="gds-theme-card-wall-font-"]')] as HTMLLinkElement[];
    expect(links.map((link) => link.id).sort()).toEqual(['gds-theme-card-wall-font-archivo', 'gds-theme-card-wall-font-patrick-hand']);
    expect(links.find((link) => link.id.endsWith('patrick-hand'))?.href).toBe(resolveGdsFontLane('patrick-hand').cssImportUrl);
  });
  it('shows the first cards and the selected one until every theme is requested', () => {
    const presets = ['meadow', 'ruby', 'mint', 'gilded', 'linen'] as const;
    const { container } = renderWithGds(
      <GdsThemeCardWall label="Themes" value="linen" onChange={() => {}} presets={presets} collapsedCount={2} />,
    );
    const shown = () => [...container.querySelectorAll('[data-gds-theme-card]')].map((card) => card.getAttribute('data-gds-theme-card'));
    expect(shown()).toEqual(['meadow', 'ruby', 'linen']);
    const toggle = screen.getByRole('button', { name: 'Show all 5 themes' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(shown()).toEqual([...presets]);
    expect(screen.getByRole('button', { name: 'Show fewer themes' }).getAttribute('aria-expanded')).toBe('true');
  });

  it('renders no toggle when every preset fits', () => {
    renderWithGds(<GdsThemeCardWall label="Themes" value="mint" onChange={() => {}} presets={['mint', 'ruby']} collapsedCount={2} />);
    expect(screen.queryByRole('button', { name: /Show all/ })).toBeNull();
  });
});
