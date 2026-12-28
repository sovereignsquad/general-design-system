import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { GdsSidePanelLayout, type GdsSidePanelLayoutProps } from './GdsSidePanelLayout.client';
import { OverlayManagerProvider } from './OverlayManager.client';
import { gdsBreakpointByAlias } from './breakpoints';

const originalMatchMedia = window.matchMedia;

function setViewport(width: number) {
  window.matchMedia = ((query: string) => {
    const min = /\(min-width:\s*([\d.]+)em\)/.exec(query);
    return {
      matches: min ? width >= Number(min[1]) * 16 : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    };
  }) as unknown as typeof window.matchMedia;
}

function Harness(props: Partial<GdsSidePanelLayoutProps>) {
  const [opened, setOpened] = useState(true);
  return (
    <OverlayManagerProvider>
      <button type="button" id="opener" onClick={() => setOpened(true)}>
        Open details
      </button>
      <GdsSidePanelLayout
        id="details"
        title="Details"
        panel={<p>Panel body</p>}
        opened={opened}
        onClose={() => setOpened(false)}
        invokerId="opener"
        {...props}
      >
        <input aria-label="Filter" />
      </GdsSidePanelLayout>
    </OverlayManagerProvider>
  );
}

describe('GdsSidePanelLayout', () => {
  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  it('adds the xxl breakpoint at 1600px', () => {
    expect(gdsBreakpointByAlias.xxl).toBe('100em');
  });

  it('docks the panel as a labelled region from dockFrom up', () => {
    setViewport(1600);
    renderWithGds(<Harness />);
    const region = screen.getByRole('region', { name: 'Details' });
    expect(within(region).getByText('Panel body')).toBeInTheDocument();
    expect(region.style.width || region.getAttribute('style')).toBeTruthy();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('slides over below dockFrom', async () => {
    setViewport(1599);
    renderWithGds(<Harness />);
    const dialog = await screen.findByRole('dialog', {}, { timeout: 5000 });
    expect(within(dialog).getByText('Panel body')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Details' })).not.toBeInTheDocument();
  });

  it('honors a lower dockFrom', () => {
    setViewport(1200);
    renderWithGds(<Harness dockFrom="lg" />);
    expect(screen.getByRole('region', { name: 'Details' })).toBeInTheDocument();
  });

  it('closes the docked panel, returns focus to the invoker and keeps the content state', () => {
    setViewport(1920);
    renderWithGds(<Harness />);
    fireEvent.change(screen.getByLabelText('Filter'), { target: { value: 'kept' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('region', { name: 'Details' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open details' })).toHaveFocus();
    expect(screen.getByLabelText('Filter')).toHaveValue('kept');
    fireEvent.click(screen.getByRole('button', { name: 'Open details' }));
    expect(screen.getByRole('region', { name: 'Details' })).toBeInTheDocument();
  });
});
