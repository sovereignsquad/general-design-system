import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Accordion } from '@mantine/core';
import { renderWithGds } from '../../../test-utils/render';
import { expectNoAxeViolations } from '../../../test-utils/axe';
import { AuthShell } from './AuthShell';
import { DiscoveryShell } from './DiscoveryShell';
import { GdsDivider } from './GdsDivider';
import { GdsGeneratedAvatar } from './GdsGeneratedAvatar';
import { GdsList, GdsListItem } from './GdsList';
import { GdsMarkdown } from './GdsMarkdown';
import { GdsPageFrame } from './GdsPageFrame';
import { KanbanBoard, KanbanItemTitle } from './KanbanBoard.client';
import { GdsBox, GdsInline, GdsStack, resolveGdsLayoutStyle } from './LayoutPrimitives';
import { GdsMediaFrame } from './SafeStyles';
import { SemanticButton } from './SemanticButton';
import { BodyText, InlineText } from './Typography';

const styles = readFileSync(resolve(__dirname, '../../gds-theme/styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/** The declarations of the rules written for exactly this selector. */
const rule = (selector: string) => [...styles.matchAll(/([^{}]+)\{([^}]*)\}/g)]
  .filter((match) => match[1].trim() === selector).map((match) => match[2]).join('');

describe('preserveLineBreaks (#1332)', () => {
  it('marks the text only when asked, and accessibility mode leaves it alone', () => {
    renderWithGds(<><BodyText preserveLineBreaks>{'a\nb'}</BodyText><InlineText preserveLineBreaks>typed</InlineText><BodyText>plain</BodyText></>);
    expect(document.querySelector('p[data-gds-preserve-lines]')).toHaveTextContent('a b');
    expect(screen.getByText('typed')).toHaveAttribute('data-gds-preserve-lines');
    expect(screen.getByText('plain')).not.toHaveAttribute('data-gds-preserve-lines');
    expect(rule('[data-gds-preserve-lines]')).toContain('white-space: pre-wrap');
    expect(rule("html[data-gds-accessibility-mode='on'] main p:not([data-gds-preserve-lines])")).toContain('white-space: normal !important');
  });
});

describe('GdsPageFrame (#1332)', () => {
  it('is the main landmark on the page background, as tall as the viewport and clear of every inset', async () => {
    const { container } = renderWithGds(<GdsPageFrame>Loading</GdsPageFrame>);
    const frame = screen.getByRole('main');
    expect(frame.style.background).toBe('var(--gds-bg-page)');
    expect(frame.style.minHeight).toBe('var(--gds-viewport-height, 100dvh)');
    for (const side of ['top', 'right', 'bottom', 'left']) expect(frame.style.getPropertyValue(`padding-${side}`)).toBe(`var(--gds-safe-area-inset-${side}, 0px)`);
    await expectNoAxeViolations(container);
  });

  it('leaves the landmark to a shell in it', () => {
    renderWithGds(<GdsPageFrame component="div"><AuthShell title="Sign in">Form</AuthShell></GdsPageFrame>);
    expect(screen.getAllByRole('main')).toHaveLength(1);
  });
});

describe('GdsMediaFrame aspectRatio="natural" (#1332)', () => {
  it('rounds the media without a ratio or a background', () => {
    const { container } = renderWithGds(<GdsMediaFrame aspectRatio="natural"><img src="/a.png" alt="A" /></GdsMediaFrame>);
    const frame = container.querySelector<HTMLElement>('[data-gds-media-natural]')!;
    expect(frame.style.borderRadius).toBe('var(--gds-radius-card)');
    expect(frame.style.aspectRatio).toBe('');
    expect(frame.style.backgroundColor).toBe('');
    expect(rule('[data-gds-media-natural] :is(img, video)')).toMatch(/max-width: 100%;\s*height: auto/);
  });

  it('keeps the ratio and background of the default', () => {
    const { container } = renderWithGds(<GdsMediaFrame><img src="/a.png" alt="A" /></GdsMediaFrame>);
    const frame = container.querySelector<HTMLElement>('[data-gds-safe-style]')!;
    expect(frame.style.aspectRatio).toBe('4 / 3');
    expect(frame.style.borderRadius).toBe('var(--gds-radius-image)');
  });
});

describe('GdsDivider orientation (#1332)', () => {
  it('says which way it runs', () => {
    renderWithGds(<><GdsDivider /><GdsDivider orientation="vertical" /></>);
    expect(screen.getAllByRole('separator').map((node) => node.getAttribute('aria-orientation'))).toEqual(['horizontal', 'vertical']);
    expect(screen.getAllByRole('separator')[1]).toHaveAttribute('data-orientation', 'vertical');
  });
});

describe('row items and small steps of the layout parts (#1332)', () => {
  it('grows from a basis and leaves other items alone', () => {
    renderWithGds(
      <GdsInline>
        <GdsStack grow basis="wrap" data-testid="wrap" />
        <GdsBox grow data-testid="grow" />
        <GdsBox data-testid="none" />
      </GdsInline>,
    );
    expect(screen.getByTestId('wrap').style.flex).toBe('1 1 var(--gds-layout-wrap-basis)');
    expect(screen.getByTestId('wrap').style.minWidth).toBe('0');
    expect(screen.getByTestId('grow').style.flex).toBe('1 1 0%');
    expect(resolveGdsLayoutStyle({ basis: 'aside' }).flex).toBe('0 1 min(18rem, 100%)');
    expect(screen.getByTestId('none').style.flex).toBe('');
  });

  it('takes the 2xs and 3xs steps', () => {
    renderWithGds(<GdsStack gap="2xs" padding="3xs" data-testid="stack" />);
    expect(screen.getByTestId('stack').style.gap).toBe('var(--gds-space-2xs)');
    expect(screen.getByTestId('stack').style.padding).toBe('var(--gds-space-3xs)');
  });
});

describe('KanbanBoard onOpenItem (#1332)', () => {
  const columns = [{ id: 'todo', title: 'To do', items: [{ id: 'a', title: 'Write the brief' }, { id: 'b', title: <>See <a href="#doc">the document</a></>, ariaLabel: 'See the document' }] }];

  it('opens a card from its title by pointer and keyboard, with links beside the button', async () => {
    const onOpenItem = vi.fn();
    const { container } = renderWithGds(<KanbanBoard columns={columns} onOpenItem={onOpenItem} openItemId="b" />);
    await userEvent.click(screen.getByRole('button', { name: 'Write the brief' }));
    const second = screen.getByRole('button', { name: 'See the document' });
    second.focus();
    await userEvent.keyboard('{Enter}');
    expect(onOpenItem.mock.calls).toEqual([['a', 'todo'], ['b', 'todo']]);
    expect(second).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Write the brief' })).toHaveAttribute('aria-expanded', 'false');

    const link = screen.getByRole('link', { name: 'the document' });
    expect(link.closest('button')).toBeNull();
    fireEvent.click(link);
    expect(onOpenItem).toHaveBeenCalledTimes(2);
    expect(rule('[data-gds-kanban-item-title] a')).toContain('z-index: 1');
    await expectNoAxeViolations(container);
  });

  it('gives the title of a custom card the same button', async () => {
    const onOpenItem = vi.fn();
    renderWithGds(<KanbanBoard columns={columns} onOpenItem={onOpenItem} renderItem={(item) => <><KanbanItemTitle id={`open-${item.id}`}>Card {item.id}</KanbanItemTitle><p>Meta</p></>} />);
    const button = screen.getByRole('button', { name: 'Card a' });
    expect(button).toHaveAttribute('id', 'open-a');
    expect(button).not.toHaveAttribute('aria-expanded');
    await userEvent.click(button);
    expect(onOpenItem).toHaveBeenCalledWith('a', 'todo');
  });

  it('announces a dialog when the title opens one', () => {
    renderWithGds(<KanbanBoard columns={columns} onOpenItem={vi.fn()} renderItem={(item) => <KanbanItemTitle opensDialog={item.id === 'a'}>Card {item.id}</KanbanItemTitle>} />);
    expect(screen.getByRole('button', { name: 'Card a' })).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.getByRole('button', { name: 'See the document' })).not.toHaveAttribute('aria-haspopup');
  });

  it('adds nothing without onOpenItem', () => {
    const { container } = renderWithGds(<KanbanBoard columns={columns} renderItem={(item) => <KanbanItemTitle>{item.title}</KanbanItemTitle>} />);
    expect(within(container).queryByRole('button', { name: 'Write the brief' })).toBeNull();
    expect(container.querySelector('[data-gds-kanban-item-title]')).toBeNull();
  });
});

describe('GdsGeneratedAvatar picture options (#1332)', () => {
  it('zooms around a position', () => {
    const { container } = renderWithGds(<GdsGeneratedAvatar name="Ada Lovelace" src="/ada.svg" imageZoom={1.5} imagePosition="50% 40%" />);
    const image = container.querySelector('img')!;
    expect(image.style.objectPosition).toBe('50% 40%');
    expect(image.style.transform).toBe('scale(1.5)');
    expect(image.style.transformOrigin).toBe('50% 40%');
  });

  it('shows the picture alone with shape="none", and the avatar when it fails', () => {
    renderWithGds(<GdsGeneratedAvatar name="Ada Lovelace" src="/ada.svg" shape="none" />);
    const avatar = screen.getByRole('img', { name: 'Ada Lovelace' });
    expect(avatar.style.borderRadius).toBe('var(--gds-radius-none)');
    expect(avatar.querySelector('svg')).toBeNull();
    fireEvent.error(avatar.querySelector('img')!);
    expect(avatar.style.borderRadius).toBe('var(--gds-radius-avatar)');
    expect(avatar.querySelector('svg')).toHaveTextContent('AL');
  });
});

describe('hooks on parts that GDS passes through (#1332)', () => {
  it('takes the side padding out of a flush accordion', () => {
    expect(rule('[data-gds-accordion-flush] :is(.gds-accordion-control, .gds-accordion-content)')).toContain('padding-inline: 0');
    const { container } = renderWithGds(<Accordion data-gds-accordion-flush defaultValue="a"><Accordion.Item value="a"><Accordion.Control>Tasks</Accordion.Control><Accordion.Panel>Two</Accordion.Panel></Accordion.Item></Accordion>);
    expect(container.querySelector('[data-gds-accordion-flush] .gds-accordion-control')).toHaveTextContent('Tasks');
    expect(container.querySelector('[data-gds-accordion-flush] .gds-accordion-content')).toHaveTextContent('Two');
  });

  it('aligns a wrapped label to the start', () => {
    renderWithGds(<SemanticButton action="save" wrap="start" data-testid="start" />);
    expect(screen.getByTestId('start')).toHaveAttribute('data-gds-button-wrap', 'start');
    expect(rule("[data-gds-button-wrap='start'] .mantine-Button-label")).toContain('text-align: start');
  });
});

describe('GdsList (#1332)', () => {
  it('is a bulleted or numbered list, nested ones included', async () => {
    const { container } = renderWithGds(
      <GdsList ordered start={3} aria-label="Steps">
        <GdsListItem>Pack<GdsList><GdsListItem>Labels</GdsListItem></GdsList></GdsListItem>
        <GdsListItem>Send</GdsListItem>
      </GdsList>,
    );
    const list = screen.getByRole('list', { name: 'Steps' });
    expect(list.tagName).toBe('OL');
    expect(list).toHaveAttribute('start', '3');
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    expect(container.querySelector('ul')).toHaveAttribute('data-gds-list', 'bulleted');
    expect(rule("[data-gds-list='numbered']")).toMatch(/padding-inline-start: max\(var\(--gds-space-lg\), [\d.]+ch\)/);
    await expectNoAxeViolations(container);
  });
});

describe('GdsMarkdown linkDomainEndings (#1332)', () => {
  const links = (value: string, endings?: string[]) => {
    const { container, unmount } = renderWithGds(<GdsMarkdown value={value} linkDomainEndings={endings} />);
    const found = [...container.querySelectorAll('a')].map((link) => link.getAttribute('href'));
    unmount();
    return found;
  };

  it('links the extra endings and keeps the common ones', () => {
    expect(links('shop.studio and b.com')).toEqual(['https://b.com']);
    expect(links('shop.studio, a.co.nz, notes.md and b.com', ['.studio', 'co.nz'])).toEqual(['https://shop.studio', 'https://a.co.nz', 'https://b.com']);
    expect(links('shop.studio')).toEqual([]);
  });

  it('ignores an ending that is not one', () => {
    expect(links('a.md and b.com', ['.*', '(', ''])).toEqual(['https://b.com']);
  });
});

describe('skipLinks of a shell (#1332)', () => {
  it('follow the main one, focus their target, and stay with the outermost shell', async () => {
    renderWithGds(
      <DiscoveryShell header="Head" skipLinks={[{ targetId: 'box', label: 'Skip to message box' }, { targetId: 'rail', label: 'Skip to chats' }]}>
        <AuthShell title="In it" skipLinks={[{ targetId: 'box', label: 'Inner' }]}><textarea id="box" aria-label="Message" /><div id="rail">Chats</div></AuthShell>
      </DiscoveryShell>,
    );
    expect([...document.querySelectorAll('.gds-skip-link')].map((link) => link.textContent)).toEqual(['Skip to main content', 'Skip to message box', 'Skip to chats']);
    await userEvent.click(screen.getByRole('link', { name: 'Skip to message box' }));
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveFocus();
    expect(screen.getByRole('textbox', { name: 'Message' })).not.toHaveAttribute('tabindex');
    await userEvent.click(screen.getByRole('link', { name: 'Skip to chats' }));
    expect(document.getElementById('rail')).toHaveFocus();
  });

  it('work without the main one', () => {
    renderWithGds(<AuthShell title="Sign in" skipLink={false} skipLinks={[{ targetId: 'x', label: 'Skip to form' }]}><div id="x" /></AuthShell>);
    expect([...document.querySelectorAll('.gds-skip-link')].map((link) => link.textContent)).toEqual(['Skip to form']);
  });
});
