'use client';

import { useEffect, useRef, useState } from 'react';
import { Box, Button, Stack, Text } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { gdsZIndexToken, useGdsTranslation } from '@sovereignsquad/gds-theme';
import { GdsInlineLink } from './GdsInlineLink';

/** One link in a {@link GdsPageContents} list. */
export interface GdsPageContentsItem {
  /** Id of the section heading the link jumps to. */
  id: string;
  label: string;
}

/** Props for {@link GdsPageContents}. */
export interface GdsPageContentsProps {
  /** Sections to list. Without it, the list is read from the enclosing `article`'s section headings after render (see {@link collectGdsPageSections}). */
  items?: GdsPageContentsItem[];
  /** Accessible name and summary text; defaults to the `gds.pageContents.label` message ("On this page"). */
  label?: string;
  /** `true` (default): a disclosure that starts collapsed. `false`: an always-open list, for a side rail. */
  collapsible?: boolean;
}

function slugify(text: string) {
  return text.trim().toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'section';
}

/**
 * Reads the section headings of `article`: the highest heading level below `h1` that it contains,
 * outside any `GdsExampleScope`. Each heading without an id gets a unique slug id.
 */
export function collectGdsPageSections(article: Element): GdsPageContentsItem[] {
  const used = new Set([...article.ownerDocument.querySelectorAll('[id]')].map((element) => element.id));
  const headings = [...article.querySelectorAll<HTMLElement>('h2, h3, h4, h5, h6')]
    .filter((heading) => !heading.closest('[data-gds-example-scope]') && heading.textContent?.trim());
  const level = Math.min(...headings.map((heading) => Number(heading.tagName[1])));
  return headings
    .filter((heading) => Number(heading.tagName[1]) === level)
    .map((heading) => {
      if (!heading.id) {
        const base = `section-${slugify(heading.textContent ?? '')}`;
        let id = base;
        for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`;
        used.add(id);
        heading.id = id;
      }
      return { id: heading.id, label: heading.textContent!.trim() };
    });
}

/**
 * A page's section list: links to each section heading. By default it is a disclosure that
 * starts collapsed, so it adds one row above the content until the reader opens it; with
 * `collapsible={false}` it is an open list for a side rail. Without `items`, it lists the section
 * headings ({@link collectGdsPageSections}) of the enclosing `article`, or of the `article` in the
 * enclosing `[data-gds-docs-page]` when it sits beside the article, re-reads them when the article's
 * content changes (a filter that hides sections), and renders nothing when there are fewer than two.
 */
export function GdsPageContents({ items, label, collapsible = true }: GdsPageContentsProps) {
  const { t } = useGdsTranslation();
  const ref = useRef<HTMLElement>(null);
  const [found, setFound] = useState<GdsPageContentsItem[]>([]);
  const name = label ?? t('gds.pageContents.label', 'On this page');

  useEffect(() => {
    if (items) return;
    const node = ref.current;
    const article = node?.closest('article') ?? node?.closest('[data-gds-docs-page]')?.querySelector('article');
    if (!article) return;
    const collect = () => {
      const next = collectGdsPageSections(article);
      setFound((current) =>
        current.length === next.length && current.every((item, index) => item.id === next[index].id && item.label === next[index].label) ? current : next);
    };
    collect();
    let frame = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(collect);
    });
    observer.observe(article, { childList: true, subtree: true, characterData: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [items]);

  const sections = items ?? found;
  if (!items && sections.length < 2) return <nav ref={ref} aria-label={name} hidden />;

  const list = (
    <Stack component="ul" gap="stack-gap-xtight" m={0} pl={collapsible ? 'panel-padding' : 0} style={collapsible ? undefined : { listStyle: 'none' }}>
      {sections.map((section) => (
        <li key={section.id}>
          <GdsInlineLink href={`#${section.id}`}>{section.label}</GdsInlineLink>
        </li>
      ))}
    </Stack>
  );

  return (
    <nav ref={ref} aria-label={name} data-gds-page-contents="">
      {collapsible ? (
        <details>
          <Box component="summary" fw={600} mih="var(--gds-control-height-md)" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
            {name}
          </Box>
          {list}
        </details>
      ) : (
        <Stack gap="stack-gap-xtight">
          <Text fw={600}>{name}</Text>
          {list}
        </Stack>
      )}
    </nav>
  );
}

/** Props for {@link GdsBackToTop}. */
export interface GdsBackToTopProps {
  /** Button label; defaults to the `gds.backToTop.label` message ("Back to top"). */
  label?: string;
}

/**
 * A fixed "Back to top" button that appears once the reader has scrolled past the first screen.
 * It scrolls to the top (instantly under `prefers-reduced-motion`) and moves focus to the page's
 * `h1`, so keyboard and screen-reader users land where sighted readers do.
 */
export function GdsBackToTop({ label }: GdsBackToTopProps) {
  const { t } = useGdsTranslation();
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => setVisible(window.scrollY > window.innerHeight);
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  if (!visible) return null;

  const backToTop = () => {
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    const title = document.querySelector<HTMLElement>('article h1') ?? document.querySelector<HTMLElement>('h1');
    if (title) {
      if (!title.hasAttribute('tabindex')) title.setAttribute('tabindex', '-1');
      title.focus({ preventScroll: true });
    }
  };

  return (
    <Box
      data-gds-back-to-top=""
      style={{ position: 'fixed', zIndex: gdsZIndexToken.app, insetBlockEnd: 'var(--gds-space-md)', insetInlineEnd: 'var(--gds-space-md)' }}
    >
      <Button variant="default" size="md" mih="var(--gds-control-height-md)" onClick={backToTop}>
        {label ?? t('gds.backToTop.label', 'Back to top')}
      </Button>
    </Box>
  );
}
