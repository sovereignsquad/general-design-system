import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderWithGds } from '../../../test-utils/render';
import { BottomTabBar } from './BottomTabBar';
import { GdsInlineLink } from './GdsInlineLink';
import { PublicNav } from './PublicNav';
import { ReferenceLinkGrid } from './ReferenceLinkGrid';

const themeCss = readFileSync(resolve(import.meta.dirname, '../../gds-theme/styles.css'), 'utf8');
const items = [{ id: 'a', label: 'Alpha', href: '/a' }, { id: 'b', label: 'Beta', href: '/b' }];

describe('link tone (#1098)', () => {
  it('the stylesheet gives Anchor the link role above the Text-root inherit rule, except text-tone links', () => {
    expect(themeCss).toContain(
      "html[data-gds-theme-preset] .mantine-Anchor-root.mantine-Text-root:not([data-gds-link-tone='text']):not([style*='color']):where(:not([data-gds-fixed-tone])) {\n  color: var(--gds-vibe-link) !important;",
    );
    const linkRule = themeCss.indexOf("html[data-gds-theme-preset] .mantine-Anchor-root.mantine-Text-root:not([data-gds-link-tone='text'])");
    const inheritRule = themeCss.indexOf("html[data-gds-theme-preset] .mantine-Text-root:where(:not([data-gds-fixed-tone])),\nhtml[data-gds-theme-preset] .mantine-Title-root:where(:not([data-gds-fixed-tone])),\nhtml[data-gds-theme-preset] .mantine-List-root");
    expect(inheritRule).toBeGreaterThan(-1);
    expect(linkRule).toBeGreaterThan(inheritRule);
  });

  it('GdsInlineLink is underlined at rest', () => {
    const { container } = renderWithGds(<GdsInlineLink href="/x">Read more</GdsInlineLink>);
    expect(container.querySelector('[data-gds-inline-link]')?.getAttribute('data-underline')).toBe('always');
  });

  it('navigation that reads as text is marked text-tone', () => {
    const nav = renderWithGds(<PublicNav items={items} activeId="a" />);
    const navLinks = nav.container.querySelectorAll('.mantine-Anchor-root');
    expect(navLinks.length).toBe(2);
    for (const link of navLinks) expect(link.getAttribute('data-gds-link-tone')).toBe('text');
    nav.unmount();

    const bar = renderWithGds(<BottomTabBar items={items} activeId="a" />);
    const barLinks = bar.container.querySelectorAll('.mantine-Anchor-root');
    expect(barLinks.length).toBe(2);
    for (const link of barLinks) expect(link.getAttribute('data-gds-link-tone')).toBe('text');
    bar.unmount();
  });

  it('a reference card title is text-tone and its "Open section" link takes the link role', () => {
    const { container } = renderWithGds(<ReferenceLinkGrid items={[{ id: 'a', title: 'Tokens', description: 'All tokens', href: '/tokens' }]} />);
    const links = [...container.querySelectorAll('.mantine-Anchor-root')];
    expect(links).toHaveLength(2);
    expect(links[0]!.getAttribute('data-gds-link-tone')).toBe('text');
    expect(links[1]!.hasAttribute('data-gds-link-tone')).toBe(false);
  });
});
