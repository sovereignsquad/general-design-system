import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { expectNoAxeViolations } from '../../../test-utils/axe';
import { DocsPageShell } from './DocsPageShell';
import { GdsExampleScope, GdsTitle } from './GdsExampleScope.client';
import { GdsBackToTop, GdsPageContents } from './GdsPageNavigation.client';

function setScroll(y: number) {
  Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
  act(() => {
    window.dispatchEvent(new Event('scroll'));
  });
}

afterEach(() => {
  setScroll(0);
  vi.restoreAllMocks();
});

describe('GdsPageContents (#1051)', () => {
  it('lists the article h2s, skips example headings, and gives each heading an id', async () => {
    const { container } = renderWithGds(
      <DocsPageShell title="Install" pageNavigation>
        <GdsTitle order={2}>Before you start</GdsTitle>
        <GdsTitle order={2} id="configure">Configure Next.js</GdsTitle>
        <GdsExampleScope>
          <GdsTitle order={1}>Example page title</GdsTitle>
        </GdsExampleScope>
        <GdsTitle order={2}>Before you start</GdsTitle>
      </DocsPageShell>,
    );
    const [nav] = await screen.findAllByRole('navigation', { name: 'On this page' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Before you start', 'Configure Next.js', 'Before you start']);
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['#section-before-you-start', '#configure', '#section-before-you-start-2']);
    for (const link of links) {
      expect(container.querySelector(link.getAttribute('href')!)?.tagName).toBe('H2');
    }
  });

  it('lists the highest heading level below h1 when the article has no h2', async () => {
    renderWithGds(
      <DocsPageShell title="Install" pageNavigation>
        <GdsTitle order={3}>Install the packages</GdsTitle>
        <GdsTitle order={4}>Supported versions</GdsTitle>
        <GdsTitle order={3}>Add the provider</GdsTitle>
      </DocsPageShell>,
    );
    const [nav] = await screen.findAllByRole('navigation', { name: 'On this page' });
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Install the packages', 'Add the provider']);
  });

  it('renders nothing visible with fewer than two sections', async () => {
    renderWithGds(
      <DocsPageShell title="Short" pageNavigation>
        <GdsTitle order={2}>Only section</GdsTitle>
      </DocsPageShell>,
    );
    await waitFor(() => expect(screen.queryByRole('navigation', { name: 'On this page' })).toBeNull());
  });

  it('puts a collapsed disclosure in the article and an open list in the side rail', async () => {
    const { container } = renderWithGds(
      <DocsPageShell title="Install" pageNavigation>
        <GdsTitle order={2}>One</GdsTitle>
        <GdsTitle order={2}>Two</GdsTitle>
      </DocsPageShell>,
    );
    const navs = await screen.findAllByRole('navigation', { name: 'On this page' });
    expect(navs).toHaveLength(2);
    const inline = container.querySelector('article nav[data-gds-page-contents]');
    expect(inline?.querySelector('details')).not.toHaveAttribute('open');
    const rail = navs.find((nav) => !nav.closest('article'));
    expect(rail?.querySelector('details')).toBeNull();
    expect(within(rail!).getAllByRole('link').map((link) => link.textContent)).toEqual(['One', 'Two']);
  });

  it('drops a section from the list when its heading leaves the page', async () => {
    function Page({ showSecond }: { showSecond: boolean }) {
      return (
        <DocsPageShell title="Catalog" pageNavigation>
          <GdsTitle order={2}>One</GdsTitle>
          {showSecond ? <GdsTitle order={2}>Two</GdsTitle> : null}
          <GdsTitle order={2}>Three</GdsTitle>
        </DocsPageShell>
      );
    }
    const { rerender } = renderWithGds(<Page showSecond />);
    const [nav] = await screen.findAllByRole('navigation', { name: 'On this page' });
    expect(within(nav).getAllByRole('link')).toHaveLength(3);
    rerender(<Page showSecond={false} />);
    await waitFor(() => {
      const [current] = screen.getAllByRole('navigation', { name: 'On this page' });
      expect(within(current).getAllByRole('link').map((link) => link.textContent)).toEqual(['One', 'Three']);
    });
  });

  it('lists passed items as given, and passes axe collapsed and open', async () => {
    const items = [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }];
    const { container, unmount } = renderWithGds(<GdsPageContents label="Contents" items={items} />);
    const nav = screen.getByRole('navigation', { name: 'Contents' });
    expect(within(nav).getByRole('link', { name: 'Beta' })).toHaveAttribute('href', '#b');
    await expectNoAxeViolations(container);
    unmount();
    const open = renderWithGds(<GdsPageContents label="Contents" items={items} collapsible={false} />);
    await expectNoAxeViolations(open.container);
  });

  it('is not added without pageNavigation', () => {
    renderWithGds(
      <DocsPageShell title="Plain">
        <GdsTitle order={2}>One</GdsTitle>
        <GdsTitle order={2}>Two</GdsTitle>
      </DocsPageShell>,
    );
    expect(screen.queryByRole('navigation', { name: 'On this page' })).toBeNull();
  });
});

describe('GdsBackToTop (#1051)', () => {
  it('appears after the first screen, scrolls to the top and focuses the page title', () => {
    const scrollTo = vi.fn();
    vi.spyOn(window, 'scrollTo').mockImplementation(scrollTo);
    renderWithGds(
      <DocsPageShell title="Long page">
        <GdsBackToTop />
      </DocsPageShell>,
    );
    expect(screen.queryByRole('button', { name: 'Back to top' })).toBeNull();

    setScroll(window.innerHeight + 1);
    fireEvent.click(screen.getByRole('button', { name: 'Back to top' }));

    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
    const title = screen.getByRole('heading', { level: 1, name: 'Long page' });
    expect(title).toHaveFocus();
    expect(title).toHaveAttribute('tabindex', '-1');
  });

  it('hides again at the top of the page', () => {
    renderWithGds(<GdsBackToTop label="Top" />);
    setScroll(window.innerHeight + 1);
    expect(screen.getByRole('button', { name: 'Top' })).toBeInTheDocument();
    setScroll(0);
    expect(screen.queryByRole('button', { name: 'Top' })).toBeNull();
  });
});
