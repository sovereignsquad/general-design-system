'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { ActionIcon, Box, Modal, Stack, Text, TextInput } from '@mantine/core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { formatGdsPlural } from './GdsI18nRuntime.shared';
import { GdsIcons } from './icons';

/** One searchable destination for {@link GdsSiteSearch}. */
export interface GdsSearchItem {
  /** Stable, unique id. */
  id: string;
  /** What the result is called; matched first. */
  title: string;
  /** Where choosing the result goes. */
  href: string;
  /** Heading the result is grouped under (e.g. "Pages", "Components"). */
  group?: string;
  /** One line shown under the title; matched last. */
  description?: string;
  /** Other words people use for it (synonyms, old names); matched after the title. */
  keywords?: string[];
}

/** Props for {@link GdsSiteSearch}. */
export interface GdsSiteSearchProps {
  /** Whether the dialog is open. */
  opened: boolean;
  /** Called when the reader closes the dialog (Escape, the close button, or choosing a result). */
  onClose: () => void;
  /** The searchable items; `undefined` while they load. */
  items: GdsSearchItem[] | undefined;
  /** Called with the chosen item; the dialog closes after it. */
  onNavigate: (item: GdsSearchItem) => void;
  /** Maximum results shown. Default 20. */
  limit?: number;
  /** Groups listed first, in this order; other groups follow in order of their best result. */
  groupOrder?: string[];
}

function words(text: string): string[] {
  return text
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

interface PreparedItem {
  item: GdsSearchItem;
  title: string;
  titleWords: string[];
  /** Each title word's start offset in the title with its spaces removed. */
  titleWordStarts: number[];
  keywordWords: string[];
  /** Each keyword as its normalised words, to recognise a keyword typed in full. */
  keywordPhrases: string[];
  descriptionWords: string[];
}

function prepare(item: GdsSearchItem): PreparedItem {
  const titleWords = words(item.title);
  const titleWordStarts: number[] = [];
  titleWords.reduce((offset, word) => {
    titleWordStarts.push(offset);
    return offset + word.length;
  }, 0);
  return {
    item,
    title: titleWords.join(' '),
    titleWords,
    titleWordStarts,
    keywordWords: (item.keywords ?? []).flatMap(words),
    keywordPhrases: (item.keywords ?? []).map((keyword) => words(keyword).join(' ')),
    descriptionWords: words(item.description ?? ''),
  };
}

function wordScore(prepared: PreparedItem, word: string): number {
  if (prepared.titleWords.includes(word)) return 40;
  if (prepared.titleWords.some((w) => w.startsWith(word))) return 30;
  // A query word spanning several title words ("datatable" for DataTable), from a word start.
  const joined = prepared.title.replace(/ /g, '');
  if (prepared.titleWordStarts.some((start) => joined.startsWith(word, start))) return 15;
  if (prepared.keywordWords.some((w) => w.startsWith(word))) return 20;
  if (prepared.descriptionWords.some((w) => w.startsWith(word))) return 8;
  return 0;
}

/**
 * Ranks items for a query. Every word of the query must match the title, a keyword or the
 * description (a word or the start of one; camelCase names count as separate words); titles outrank keywords, keywords outrank
 * descriptions, and a title equal to or starting with the whole query ranks first. A keyword equal to
 * the whole query adds as much as a title match, so a reviewed synonym beats a partial name match.
 * Accents and case are ignored. Returns at most `limit` items.
 */
export function rankGdsSearchItems(items: GdsSearchItem[], query: string, limit = 20): GdsSearchItem[] {
  const queryWords = words(query);
  if (queryWords.length === 0) return [];
  const whole = queryWords.join(' ');
  const scored: Array<{ item: GdsSearchItem; score: number }> = [];
  for (const item of items) {
    const prepared = prepare(item);
    let score = 0;
    let matchedAll = true;
    for (const word of queryWords) {
      const s = wordScore(prepared, word);
      if (s === 0) {
        matchedAll = false;
        break;
      }
      score += s;
    }
    if (!matchedAll) continue;
    if (prepared.title === whole) score += 100;
    else if (prepared.title.startsWith(whole)) score += 50;
    // A keyword typed in full ranks like a title match: the item was named for that query.
    if (prepared.keywordPhrases.includes(whole)) score += 60;
    scored.push({ item, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.item.title.length - b.item.title.length || a.item.title.localeCompare(b.item.title))
    .slice(0, limit)
    .map(({ item }) => item);
}

interface SearchGroup {
  name: string;
  entries: Array<{ item: GdsSearchItem; index: number }>;
}

/** The number of results as a sentence, in the plural form the active locale uses for it. */
function useResultCount() {
  const { t, locale } = useGdsTranslation();
  return (count: number) => {
    const english = '{count} results';
    const other = t('gds.search.count', english);
    const message = formatGdsPlural(count, {
      // A dictionary with only the general message uses it for one result too.
      one: t('gds.search.count.one', other === english ? '{count} result' : other),
      two: t('gds.search.count.two', other),
      few: t('gds.search.count.few', other),
      many: t('gds.search.count.many', other),
      other,
    }, { locale });
    return String(message).replace('{count}', String(count));
  };
}

const optionId = (listId: string, index: number) => `${listId}-option-${index}`;

/** Results are shown grouped; `results` is the displayed order, which the keyboard follows. */
function useGroupedResults(items: GdsSearchItem[] | undefined, query: string, limit: number, groupOrder: string[] | undefined) {
  const ranked = useMemo(() => (items ? rankGdsSearchItems(items, query, limit) : []), [items, query, limit]);
  return useMemo(() => {
    const byName: Array<{ name: string; items: GdsSearchItem[] }> = [];
    for (const item of ranked) {
      const name = item.group ?? '';
      let group = byName.find((g) => g.name === name);
      if (!group) {
        group = { name, items: [] };
        byName.push(group);
      }
      group.items.push(item);
    }
    const rank = (name: string) => {
      const position = groupOrder?.indexOf(name) ?? -1;
      return position === -1 ? Number.MAX_SAFE_INTEGER : position;
    };
    const sorted = byName
      .map((group, firstSeen) => ({ ...group, firstSeen }))
      .sort((a, b) => rank(a.name) - rank(b.name) || a.firstSeen - b.firstSeen);
    let index = 0;
    const displayed: SearchGroup[] = sorted.map((group) => ({
      name: group.name,
      entries: group.items.map((item) => ({ item, index: index++ })),
    }));
    return { groups: displayed, results: displayed.flatMap((group) => group.entries.map((entry) => entry.item)) };
  }, [ranked, groupOrder]);
}

interface SearchResultsProps {
  listId: string;
  groups: SearchGroup[];
  active: number;
  onActiveChange: (index: number) => void;
  onChoose: (item: GdsSearchItem) => void;
  optionMinHeight?: string;
  hidden?: boolean;
}

function SearchResults({ listId, groups, active, onActiveChange, onChoose, optionMinHeight, hidden }: SearchResultsProps) {
  const { t } = useGdsTranslation();
  return (
    <Box id={listId} role="listbox" aria-label={t('gds.search.results', 'Search results')} hidden={hidden}>
      {groups.map((group) => (
        <Box key={group.name} role="group" aria-label={group.name || undefined} mb="section-gap-tight">
          {group.name ? (
            <Text size="xs" c="dimmed" mb="text-gap-tight" aria-hidden data-gds-text-role="overline">
              {group.name}
            </Text>
          ) : null}
          {group.entries.map(({ item, index }) => {
            const selected = index === active;
            return (
              <Box
                key={item.id}
                id={optionId(listId, index)}
                role="option"
                aria-selected={selected}
                data-gds-search-href={item.href}
                onMouseEnter={() => onActiveChange(index)}
                // Keeps focus in the input while a result is pressed.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onChoose(item)}
                p="panel-padding-xtight"
                mih={optionMinHeight}
                style={{
                  cursor: 'pointer',
                  borderRadius: 'var(--gds-radius-sm)',
                  background: selected ? 'var(--gds-nav-active-bg)' : undefined,
                  color: selected ? 'var(--gds-nav-active-fg)' : undefined,
                }}
              >
                <Text size="sm" fw={600} inherit={selected}>
                  {item.title}
                </Text>
                {item.description ? (
                  <Text size="xs" c={selected ? undefined : 'dimmed'} lineClamp={2}>
                    {item.description}
                  </Text>
                ) : null}
              </Box>
            );
          })}
        </Box>
      ))}
    </Box>
  );
}

/**
 * Site search dialog: type to find pages, components and other destinations, move through the
 * results with the arrow keys, open one with Enter or a click. Results are grouped and ranked by
 * {@link rankGdsSearchItems}. Pair it with {@link GdsSearchButton}.
 */
export function GdsSiteSearch({ opened, onClose, items, onNavigate, limit = 20, groupOrder }: GdsSiteSearchProps) {
  const { t } = useGdsTranslation();
  const resultCount = useResultCount();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();

  const { groups, results } = useGroupedResults(items, query, limit, groupOrder);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    if (!opened) setQuery('');
  }, [opened]);

  const choose = (item: GdsSearchItem | undefined) => {
    if (!item) return;
    onClose();
    onNavigate(item);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && results.length > 0) {
      event.preventDefault();
      setActive((current) => (current + 1) % results.length);
    } else if (event.key === 'ArrowUp' && results.length > 0) {
      event.preventDefault();
      setActive((current) => (current - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(results[active]);
    }
  };

  const status = !items
    ? t('gds.search.loading', 'Loading the search index…')
    : query.trim() === ''
      ? t('gds.search.hint', 'Type to search pages, components and patterns.')
      : results.length === 0
        ? t('gds.search.empty', 'No results. Try another word.')
        : null;

  return (
    <Modal opened={opened} onClose={onClose} title={t('gds.search.title', 'Search')} size="lg" closeButtonProps={{ 'aria-label': t('gds.overlay.close', 'Close') }} data-gds-site-search="">
      <Stack gap="stack-gap-tight">
        <TextInput
          data-autofocus
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          onKeyDown={onKeyDown}
          placeholder={t('gds.search.placeholder', 'Search pages, components, patterns')}
          aria-label={t('gds.search.inputLabel', 'Search the site')}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-activedescendant={results.length > 0 ? optionId(listId, active) : undefined}
          leftSection={<GdsIcons.Search size="1rem" aria-hidden />}
        />
        <Text size="sm" c="dimmed" aria-live="polite">
          {status ?? resultCount(results.length)}
        </Text>
        <SearchResults listId={listId} groups={groups} active={active} onActiveChange={setActive} onChoose={choose} />
      </Stack>
    </Modal>
  );
}

/** Props for {@link GdsSearchField}. */
export interface GdsSearchFieldProps {
  /** The searchable items; `undefined` while they load. */
  items: GdsSearchItem[] | undefined;
  /** Called with the chosen item; the field clears first. */
  onNavigate: (item: GdsSearchItem) => void;
  /** Visible label of the field; defaults to the translated "Search". */
  label?: string;
  /** Example or hint shown in the empty field; none by default. */
  placeholder?: string;
  /** Maximum results shown. Default 8. */
  limit?: number;
  /** Groups listed first, in this order; other groups follow in order of their best result. */
  groupOrder?: string[];
}

/**
 * Search field in the page: a combobox that lists ranked destinations below itself as the reader
 * types. Arrow keys move through them, Enter or a click opens one, Escape closes the list and a
 * second Escape clears the field. Ranking and result rows are those of {@link GdsSiteSearch}.
 */
export function GdsSearchField({ items, onNavigate, label, placeholder, limit = 8, groupOrder }: GdsSearchFieldProps) {
  const { t } = useGdsTranslation();
  const resultCount = useResultCount();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const { groups, results } = useGroupedResults(items, query, limit, groupOrder);

  const showing = open && query.trim() !== '';
  const expanded = showing && results.length > 0;
  const current = Math.min(active, Math.max(results.length - 1, 0));

  const choose = (item: GdsSearchItem) => {
    setOpen(false);
    setQuery('');
    onNavigate(item);
  };

  const move = (index: number) => {
    setActive(index);
    document.getElementById(optionId(listId, index))?.scrollIntoView?.({ block: 'nearest' });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (query.trim() === '') return;
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      if (!showing) {
        setOpen(true);
        setActive(step === 1 ? 0 : Math.max(results.length - 1, 0));
      } else if (results.length > 0) {
        move((current + step + results.length) % results.length);
      }
    } else if (event.key === 'Enter' && expanded) {
      event.preventDefault();
      choose(results[current]);
    } else if (event.key === 'Escape') {
      if (showing) {
        event.preventDefault();
        setOpen(false);
      } else if (query !== '') {
        event.preventDefault();
        setQuery('');
      }
    }
  };

  const status = !showing
    ? ''
    : !items
      ? t('gds.search.loading', 'Loading the search index…')
      : results.length === 0
        ? t('gds.search.empty', 'No results. Try another word.')
        : resultCount(results.length);

  return (
    <Stack gap="stack-gap-tight" data-gds-search-field="">
      <TextInput
        value={query}
        onChange={(event) => {
          setQuery(event.currentTarget.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        label={label ?? t('gds.search.title', 'Search')}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={expanded ? optionId(listId, current) : undefined}
        // An enclosing dialog stays open while Escape still has something to dismiss here.
        data-mantine-stop-propagation={query !== '' ? 'true' : undefined}
        leftSection={<GdsIcons.Search size="1rem" aria-hidden />}
      />
      <Text size="sm" c="dimmed" aria-live="polite">
        {status}
      </Text>
      <SearchResults
        listId={listId}
        groups={expanded ? groups : []}
        active={current}
        onActiveChange={setActive}
        onChoose={choose}
        optionMinHeight="var(--gds-control-height-md)"
        hidden={!expanded}
      />
    </Stack>
  );
}

/** Props for {@link GdsSearchButton}. */
export interface GdsSearchButtonProps {
  /** Opens the search; also called on Ctrl+K / Cmd+K unless `shortcut` is false. */
  onOpen: () => void;
  /** Bind Ctrl+K / Cmd+K on the window. Default true; set false when another search on the page owns it. */
  shortcut?: boolean;
}

/** Header button that opens site search, with a Ctrl+K / Cmd+K shortcut. At least 44px square. */
export function GdsSearchButton({ onOpen, shortcut = true }: GdsSearchButtonProps) {
  const { t } = useGdsTranslation();
  useEffect(() => {
    if (!shortcut) return undefined;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        onOpen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onOpen, shortcut]);

  return (
    <ActionIcon
      variant="subtle"
      size={44}
      onClick={onOpen}
      aria-label={shortcut ? t('gds.search.open', 'Search the site (Ctrl+K)') : t('gds.search.openPlain', 'Search the site')}
      data-gds-search-button=""
    >
      <GdsIcons.Search size="1.25rem" aria-hidden />
    </ActionIcon>
  );
}
