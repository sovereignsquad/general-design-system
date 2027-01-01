import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { useState } from 'react';
import { GdsProvider } from '@sovereignsquad/gds-theme';
import { renderWithGds } from '../../../test-utils/render';
import { GdsPaneButton, GdsPaneLayout, useGdsPanes, type GdsPaneLayoutProps, type GdsPaneName } from './GdsPaneLayout.client';

function Visible() {
  const { listVisible, infoVisible, view } = useGdsPanes();
  return <output>{`${view} list:${listVisible} info:${infoVisible}`}</output>;
}

function Chat(props: Partial<GdsPaneLayoutProps>) {
  return (
    <GdsPaneLayout
      label="Conversation"
      list={{ label: 'Conversations', content: <GdsPaneButton to="content">Open Ann</GdsPaneButton> }}
      info={{ label: 'Details', content: 'About Ann' }}
      {...props}
    >
      <GdsPaneButton to="list">Conversations</GdsPaneButton>
      <GdsPaneButton to="info">Details</GdsPaneButton>
      <Visible />
    </GdsPaneLayout>
  );
}

// jsdom evaluates no container query, so the tests state which panes a class shows.
const sheet = document.createElement('style');
const ONE = ['list', 'content', 'info'].map((name) => `[data-view="${name}"] > [data-gds-pane]:not([data-gds-pane="${name}"]) { visibility: hidden }`).join('\n');
const TWO = '[data-gds-panes-row]:not([data-view="info"]) > [data-gds-pane="info"], [data-view="info"] > [data-gds-pane="content"] { visibility: hidden }';

beforeEach(() => { sheet.textContent = ONE; document.head.append(sheet); });
afterEach(() => sheet.remove());

const hidden = { hidden: true };

describe('GdsPaneLayout', () => {
  it('names each pane as a focusable region, in reading order', () => {
    renderWithGds(<Chat />);
    const panes = screen.getAllByRole('region', hidden);
    expect(panes.map((pane) => pane.getAttribute('aria-label'))).toEqual(['Conversations', 'Conversation', 'Details']);
    expect(panes.every((pane) => pane.getAttribute('tabindex') === '0')).toBe(true);
  });

  it('opens on the list, and on the content without one', () => {
    const { container, rerender } = renderWithGds(<Chat />);
    const view = () => container.querySelector('[data-gds-panes-row]')?.getAttribute('data-view');
    expect(view()).toBe('list');
    rerender(<Chat list={undefined} />);
    expect(view()).toBe('content');
    expect(container.querySelector('[data-gds-pane="list"]')).toBeNull();
  });

  it('shows the content when the requested pane is not there', () => {
    const { container } = renderWithGds(<Chat view="info" info={undefined} />);
    expect(container.querySelector('[data-gds-panes-row]')?.getAttribute('data-view')).toBe('content');
  });

  it('moves the focus into the pane that replaces the one it was in', () => {
    renderWithGds(<Chat />);
    const open = screen.getByRole('button', { name: 'Open Ann' });
    open.focus();
    fireEvent.click(open);
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Conversation' }));
    const back = screen.getByRole('button', { name: 'Conversations' });
    back.focus();
    fireEvent.click(back);
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Conversations' }));
  });

  it('leaves the focus where it is while the list stays on screen', () => {
    sheet.textContent = TWO;
    renderWithGds(<Chat />);
    const open = screen.getByRole('button', { name: 'Open Ann' });
    open.focus();
    fireEvent.click(open);
    expect(document.activeElement).toBe(open);
  });

  it('leaves the focus alone when it is outside the panes', () => {
    function Page() {
      const [view, setView] = useState<GdsPaneName>('list');
      return <><button type="button" onClick={() => setView('content')}>Outside</button><Chat view={view} /></>;
    }
    renderWithGds(<Page />);
    const outside = screen.getByRole('button', { name: 'Outside' });
    outside.focus();
    fireEvent.click(outside);
    expect(document.activeElement).toBe(outside);
  });

  it('reports which panes are on screen', () => {
    renderWithGds(<Chat view="content" />);
    expect(screen.getByText('content list:false info:false')).toBeTruthy();
  });

  it('reports the list beside the content', () => {
    sheet.textContent = TWO;
    renderWithGds(<Chat view="content" />);
    expect(screen.getByText('content list:true info:false')).toBeTruthy();
  });

  it('asks a controlled owner to change the view', () => {
    const onViewChange = vi.fn();
    const { container } = renderWithGds(<Chat view="content" onViewChange={onViewChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(onViewChange).toHaveBeenCalledWith('info');
    expect(container.querySelector('[data-gds-panes-row]')?.getAttribute('data-view')).toBe('content');
  });

  it('draws the arrow only on the way back', () => {
    renderWithGds(<Chat view="content" />);
    expect(screen.getByRole('button', { name: 'Conversations' }).querySelector('[data-gds-pane-back]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Details' }).querySelector('[data-gds-pane-back]')).toBeNull();
  });

  it('opens a page of sections on its content, and keeps the list visible before it is measured', () => {
    sheet.textContent = '';
    const { container } = renderWithGds(<Chat variant="sections" />);
    const row = container.querySelector('[data-gds-panes-row]');
    expect(row?.getAttribute('data-view')).toBe('content');
    expect(row?.hasAttribute('data-sections')).toBe(true);
    expect(renderToString(<GdsProvider><Chat variant="sections" /></GdsProvider>).replaceAll('<!-- -->', '')).toContain('content list:true info:false');
  });

  it('marks no sections without a list or by default', () => {
    const { container, rerender } = renderWithGds(<Chat variant="sections" list={undefined} />);
    expect(container.querySelector('[data-sections]')).toBeNull();
    rerender(<Chat />);
    expect(container.querySelector('[data-sections]')).toBeNull();
  });

  it('scrolls the content back to its top when it shows something else', () => {
    const { rerender } = renderWithGds(<Chat view="content" contentKey="a" />);
    const content = screen.getByRole('region', { name: 'Conversation' });
    content.scrollTop = 120;
    rerender(<Chat view="content" contentKey="a" />);
    expect(content.scrollTop).toBe(120);
    rerender(<Chat view="content" contentKey="b" />);
    expect(content.scrollTop).toBe(0);
  });

  it('hydrates its server markup without a mismatch', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    sheet.textContent = '';
    const page = <GdsProvider><Chat view="content" /></GdsProvider>;
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(page);
    let root: Root | undefined;
    act(() => { root = hydrateRoot(container, page); });
    expect(container.querySelector('output')?.textContent).toBe('content list:true info:true');
    expect(errors).not.toHaveBeenCalled();
    act(() => root?.unmount());
    container.remove();
    errors.mockRestore();
  });

  it('needs the layout around its button', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderWithGds(<GdsPaneButton to="list">Back</GdsPaneButton>)).toThrow(/GdsPaneLayout around/);
    errors.mockRestore();
  });
});
