import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { GdsProvider } from '@sovereignsquad/gds-theme';
import { renderWithGds } from '../../../test-utils/render';
import { PublicShell, type PublicShellProps } from './PublicShell';

const render = (props: Partial<PublicShellProps> = {}) => {
  renderWithGds(<PublicShell brand="Brand" footer="Footer" {...props}><p>Content</p></PublicShell>);
  const main = screen.getByRole('main');
  return { main, container: main.querySelector<HTMLElement>(':scope > .mantine-Container-root')!, root: main.closest<HTMLElement>('.mantine-AppShell-root')! };
};

describe('PublicShell header height', () => {
  it('holds the default header to the floor and leaves the fixed variants alone', () => {
    expect(render({ contentFill: 'container', contentVerticalAlign: 'center' }).root.style.getPropertyValue('--app-shell-header-offset'))
      .toContain('max(var(--gds-layout-header-height-tall, 72px), var(--gds-layout-header-min-height, 3.25rem))');
  });

  it('does not add the floor to the compact header', () => {
    expect(render({ contentFill: 'container', contentVerticalAlign: 'center', headerVariant: 'compact' }).root.style.getPropertyValue('--app-shell-header-offset'))
      .not.toContain('--gds-layout-header-min-height');
  });
});

describe('PublicShell contentVerticalAlign', () => {
  it('leaves the default layout untouched', () => {
    const { main, container, root } = render({ contentFill: 'container' });
    expect(main).not.toHaveAttribute('data-gds-content-align');
    expect([main.style.display, main.style.minHeight, container.style.justifyContent, root.style.minHeight]).toEqual(['', '', '', '']);
  });

  it('fills the viewport and centres the content, the footer after it', () => {
    const { main, container } = render({ contentVerticalAlign: 'center' });
    expect(main).toHaveAttribute('data-gds-content-align', 'center');
    expect(main.style.minHeight).toBe('var(--gds-viewport-height, 100dvh)');
    expect(container.style.justifyContent).toBe('center');
    expect(container.style.flex).toBe('1 0 auto');
    expect(container.style.width).toBe('100%');
    expect(main.lastElementChild).toHaveTextContent('Footer');
  });

  it('fills its parent instead of the window when contentFill is container', () => {
    const { main, root } = render({ contentVerticalAlign: 'center', contentFill: 'container' });
    expect(root.style.minHeight).toBe('100%');
    expect(root.style.getPropertyValue('--app-shell-padding')).toBe('0px');
    expect(root.style.getPropertyValue('--app-shell-footer-offset')).toBe('0px');
    expect(root.style.getPropertyValue('--app-shell-header-offset')).toContain('--gds-layout-header-height-tall');
    expect(main.style.flex).toBe('1 0 auto');
    expect(main.style.minHeight).toMatch(/^0(px)?$/);
  });

  it.each([['Footer', 'footer'], [undefined, 'content']])('clears the tab bar below sm with footer %s', (footer, last) => {
    const { main } = render({
      contentVerticalAlign: 'center',
      footer,
      mobileNavigationMode: 'bottom-tab',
      navItems: [{ id: 'home', label: 'Home', href: '/' }],
    });
    const block = last === 'footer' ? main.lastElementChild! : main.querySelector(':scope > .mantine-Container-root')!;
    const rules = [...document.querySelectorAll('style')].map((style) => style.textContent).join('');
    const own = [...block.classList].find((name) => name.startsWith('__m__'))!;
    const css = rules.slice(rules.indexOf(`.${own}{`));
    expect(css).toMatch(/--gds-layout-content-bottom-padding[\s\S]*@media/);
  });

  it('takes its viewport height from the token in the shell and the preset rule', () => {
    const css = readFileSync(resolve(__dirname, '../../gds-theme/styles.css'), 'utf8');
    expect(css).toContain('min-height: var(--gds-viewport-height, 100vh);');
    expect(css).toMatch(/@supports \(height: 100dvh\) \{\s*:root \{\s*--gds-viewport-height: 100dvh;/);
    const source = readFileSync(resolve(__dirname, 'PublicShell.tsx'), 'utf8');
    expect(source.replaceAll('var(--gds-viewport-height, 100dvh)', '')).not.toMatch(/\d(dvh|vh)\b/);
  });

  it.each(['viewport', 'container'] as const)('hydrates the %s server markup without a mismatch', async (contentFill) => {
    const tree = (
      <GdsProvider>
        <PublicShell brand="Brand" footer="Footer" contentVerticalAlign="center" contentFill={contentFill} navItems={[{ id: 'home', label: 'Home', href: '/' }]}>
          <p>Content</p>
        </PublicShell>
      </GdsProvider>
    );
    const host = document.body.appendChild(document.createElement('div'));
    host.innerHTML = renderToString(tree);
    const errors: unknown[] = [];
    const consoleError = vi.spyOn(console, 'error').mockImplementation((...args) => { errors.push(args); });
    const root = await act(async () => hydrateRoot(host, tree, { onRecoverableError: (error) => errors.push(error) }));
    expect(errors).toEqual([]);
    expect(host.querySelector('[data-gds-content-align="center"]')).not.toBeNull();
    act(() => root.unmount());
    consoleError.mockRestore();
    host.remove();
  });
});
