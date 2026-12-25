import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { PublicShell, type PublicShellProps } from './PublicShell';

const render = (props: Partial<PublicShellProps> = {}) => {
  renderWithGds(<PublicShell brand="Brand" footer="Footer" {...props}><p>Content</p></PublicShell>);
  const main = screen.getByRole('main');
  return { main, container: main.firstElementChild as HTMLElement, root: main.closest<HTMLElement>('.mantine-AppShell-root')! };
};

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
    expect(main.style.flex).toBe('1 0 auto');
    expect(main.style.minHeight).toBe('0px');
  });

  it('keeps the bottom tab clearance inside the centred region', () => {
    const { container } = render({
      contentVerticalAlign: 'center',
      mobileNavigationMode: 'bottom-tab',
      navItems: [{ id: 'home', label: 'Home', href: '/' }],
    });
    expect(container.style.justifyContent).toBe('center');
    expect(container.style.paddingBottom).toContain('--gds-layout-content-bottom-padding');
  });

  it('takes the viewport height from one token, in preset lanes too', () => {
    const css = readFileSync(resolve(__dirname, '../../gds-theme/styles.css'), 'utf8');
    expect(css).toContain('--gds-viewport-height: 100dvh;');
    expect(css).toContain('min-height: var(--gds-viewport-height, 100vh);');
  });
});
