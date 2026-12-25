# Site Navigation: Route Scroll and Site Search

Two `@sovereignsquad/gds-core` client components cover what a browser does not do for a
single-page app: put the reader in the right place after a route change, and let them find a
page by name. The GDS reference site uses both; `npm run verify:site-navigation-runtime`
checks them there in a browser.

## GdsRouteScroll

Renders nothing. Mount it once inside your router with the current location:

```tsx
import { useLocation, useNavigationType } from 'react-router';
import { GdsRouteScroll } from '@sovereignsquad/gds-core';

function RouteScroll() {
  const location = useLocation();
  const navigationType = useNavigationType();
  return (
    <GdsRouteScroll
      pathname={location.pathname}
      hash={location.hash}
      locationKey={location.key}
      navigationType={navigationType}
    />
  );
}
```

| Navigation | Result |
| --- | --- |
| A new page (`PUSH`, `REPLACE`) without a hash | Starts at the top. |
| A location with `#id` | Scrolls the element with that id to the top of the viewport once it renders (up to `waitMs`, default 3000 ms), then moves focus to it (`tabindex="-1"` is added when the element is not focusable). The hash is URI-decoded. For `settleMs` (default 1000 ms) it re-aligns the target whenever the page resizes, so late fonts or content above it do not push it away; a wheel, touch, key or pointer press by the reader ends that early. |
| Back / Forward (`POP`), or a reload | Returns to the position the entry was left at, once the page is tall enough to reach it (or at `waitMs`). |
| A page opened by following a link or typing its address | Treated as a new page, even though the router reports its first location as `POP`: it goes to the `#id` or starts at the top, and never restores a position saved by another page. |

While mounted it sets `history.scrollRestoration` to `manual` and restores the previous value
on unmount. Positions are kept per history entry and path in `sessionStorage` under `gds-route-scroll`. The
router gives every document's first entry the same key, so the path keeps two pages apart;
without storage, Back starts at the top.

Props: `pathname`, `hash`, `locationKey`, `navigationType` (`'POP' | 'PUSH' | 'REPLACE'`),
`waitMs?`, `settleMs?`.

## GdsSiteSearch and GdsSearchButton

`GdsSearchButton` is a 44px header button that calls `onOpen`, also on Ctrl+K / Cmd+K. Pass
`shortcut={false}` when another search on the page owns the shortcut; its label then drops the
"(Ctrl+K)" hint.
`GdsSiteSearch` is the dialog: a combobox input over a grouped listbox. Arrow keys move
through the results, Enter or a click opens one, and Escape closes the dialog.

```tsx
import { useState } from 'react';
import { GdsSearchButton, GdsSiteSearch, type GdsSearchItem } from '@sovereignsquad/gds-core';

function Search({ navigate }: { navigate: (href: string) => void }) {
  const [opened, setOpened] = useState(false);
  const [items, setItems] = useState<GdsSearchItem[]>();
  const open = () => {
    setOpened(true);
    if (!items) void import('./search-index').then((m) => setItems(m.searchIndex));
  };
  return (
    <>
      <GdsSearchButton onOpen={open} />
      <GdsSiteSearch opened={opened} onClose={() => setOpened(false)} items={items} onNavigate={(item) => navigate(item.href)} />
    </>
  );
}
```

`items` is `undefined` while the index loads; the dialog says so. Results are shown in groups;
`groupOrder` (for example `['Pages', 'Patterns', 'Components']`) lists those groups first, in
that order, and the rest follow in the order of their best result. Arrow keys and Enter follow
the order shown. Each `GdsSearchItem` has
`id`, `title`, `href`, and optional `group`, `description` and `keywords` (synonyms and old
names).

## GdsSearchField

A search field in the page, for example on a settings page. It takes the same `items` and lists
ranked results below itself as the reader types, using the ranking and result rows of the dialog.

```tsx
import { GdsSearchField, type GdsSearchItem } from '@sovereignsquad/gds-core';

function SettingsSearch({ items, navigate }: { items: GdsSearchItem[]; navigate: (href: string) => void }) {
  return <GdsSearchField items={items} label="Find a setting" onNavigate={(item) => navigate(item.href)} />;
}
```

Props: `items`, `onNavigate`, `label?` (default: translated "Search"), `placeholder?`,
`limit?` (default 8), `groupOrder?`. Arrow keys move through the results, Enter or a click opens
one and clears the field, Escape closes the list and a second Escape clears the field, and the
list closes when focus leaves. The number of results, the loading message and the no-results
message are announced.

## Ranking

`rankGdsSearchItems(items, query, limit = 20)` is the ranking both use, exported for
tests and server-side use:

- every word of the query must match a word, or the start of a word, in the title, a keyword
  or the description. A query word may also span several title words from a word start
  ("datatable" matches `DataTable`), but never starts mid-word ("table" does not match
  "Stable Shell");
- camelCase names count as separate words (`GdsDateInput` matches "date input");
- case and accents are ignored;
- a title match outranks a keyword match, which outranks a description match;
- a title equal to, or starting with, the whole query ranks first;
- a keyword equal to the whole query adds as much as a title match, so a reviewed synonym
  ("GdsProvider" on the section that explains it) beats partial name matches.

Messages use the `gds.search.*` keys, shipped in every GDS locale pack.

## On the reference site

`scripts/generate-site-search-index.mjs` builds the site's index from the route registry, the
pattern registry and the component index. It covers every page, every pattern entry and every
component. A component links to its home entry, or, without one, to its row in the Components
A–Z table (`#component-<Name>`, set with `SimpleDataTable` `getRowId`). Synonyms, and page
sections worth finding on their own (for example the Install page's Server Components and "When
something fails" sections), live in `apps/playground/src/site-search-keywords.json`; a synonym
or section naming an unknown route, component or pattern fails the generator, and
`verify:site-navigation-runtime` fails when a result's `#fragment` is missing from its page. The
site passes no `groupOrder`, so the group holding the best match comes first. The index is
loaded only when search first opens.

## Document titles

`DocsShell` `documentTitleSuffix` turns on document titles: each `DocsPageShell` inside it sets
`document.title` to "Page title · suffix" and restores the previous title when it unmounts, so
browser tabs and history entries can be told apart. Without the suffix, `DocsPageShell` leaves
the title alone. `GdsDocumentTitleProvider` and `GdsDocumentTitle` are the parts `DocsShell` and
`DocsPageShell` use, exported for shells of your own.
