# I18n Runtime

Status: package-native runtime contract
Packages: `@sovereignsquad/gds-core`, `@sovereignsquad/gds-theme`  
Issue: `#264`

The i18n runtime closes the gap between translated strings and localized product behavior. It provides SSR-safe helpers and small React components for formatting, pluralization, locale-aware sorting, RTL direction, text expansion fixtures, and missing-key telemetry.

## Exports

```ts
import {
  GdsLocaleText,
  GdsFormattedNumber,
  GdsFormattedCurrency,
  GdsFormattedDate,
  GdsRelativeTime,
  GdsPlural,
  GdsDirectionBoundary,
  resolveGdsLocale,
  resolveGdsMessage,
  formatGdsNumber,
  formatGdsCurrency,
  formatGdsDate,
  formatGdsRelativeTime,
  formatGdsPlural,
  compareGdsLocaleString,
  sortGdsLocaleStrings,
  createGdsMissingKeyTracker,
  createGdsTextExpansionFixture,
  useGdsDirection,
} from '@sovereignsquad/gds-core';
```

`@sovereignsquad/gds-theme` remains the locale metadata authority through:

- `gdsLocaleMetadata`
- `getGdsLocaleMetadata(...)`
- `isGdsRtlLocale(...)`
- `getGdsLocaleIdsByScript(...)`
- `GdsI18nContext`

## Runtime Flow

```text
consumer locale / GdsProvider context
  -> resolveGdsLocale(...)
  -> Intl formatter or message resolver
  -> visible localized text
  -> optional metadata-only event
  -> consumer-owned telemetry adapter
```

Formatters memoize `Intl` constructors by locale and options. Unsupported locales fall back deterministically to `en` unless a different `fallbackLocale` is supplied.

## Formatters

```ts
formatGdsNumber(1234.5, { locale: 'de', maximumFractionDigits: 1 });
formatGdsCurrency(20, 'EUR', { locale: 'de' });
formatGdsDate('2026-06-14T12:00:00Z', {
  locale: 'en',
  timeZone: 'UTC',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});
formatGdsRelativeTime(-1, 'day', { locale: 'en' });
formatGdsPlural(0, { zero: 'No files', one: 'One file', other: 'Files' }, { locale: 'en' });
```

`formatGdsDate` and `GdsFormattedDate` read a date-only `yyyy-mm-dd` string as a calendar day: it shows as that day in every time zone, and a `timeZone` option has no effect on it. `GdsFormattedDate` writes the string unchanged as the `<time>` element's `dateTime`. A string with `Z` or an offset, a number and a `Date` are instants and show in the `timeZone` option or the runtime's time zone.

React components render the same contract:

```tsx
<GdsFormattedCurrency value={20} currency="USD" locale="en" />
<GdsRelativeTime value={1} unit="day" locale="en" />
<GdsPlural value={count} messages={{ one: 'One alert', other: 'Many alerts' }} />
```

## Messages

`resolveGdsMessage(...)` and `GdsLocaleText` use the package locale packs and fall back to the provided default message:

```tsx
<GdsLocaleText
  id="gds.action.save"
  defaultMessage="Save"
  locale="de"
/>
```

Missing keys emit `missing_key` events when `onEvent` is supplied. Use `createGdsMissingKeyTracker(...)` to dedupe repeated events per locale/key before sending them to an analytics adapter.

### Opt-in lazy locale registry (issue 662)

The default path above (`getGdsMessages`, and everything `GdsProvider`/`GdsI18nRuntime` build on
it) bundles all twelve locale dictionaries — zero setup, but every consumer pays for every
locale whether or not they ship it. Measured directly (esbuild, minified, isolated from the
rest of the client bundle): the eager path is **202.7KB**; registering a single non-English
locale through the lazy registry is **11.3KB**.

`@sovereignsquad/gds-core/locales/lazy` is the opt-in alternative for a consumer that wants to
register only the locales it ships:

```ts
import { getGdsMessagesLazy } from '@sovereignsquad/gds-core/locales/lazy';
import '@sovereignsquad/gds-core/locales/lazy/de';
import '@sovereignsquad/gds-core/locales/lazy/fr';

const messages = getGdsMessagesLazy('de');
```

`GdsProvider` reads the same registry, so an imported locale needs no `messages`:

```tsx
'use client';

import { GdsProvider } from '@sovereignsquad/gds/client';
import '@sovereignsquad/gds-core/locales/lazy/de';

<GdsProvider locale="de">{children}</GdsProvider>;
```

Import the entry in the client module that renders the provider: a registration made only in a Server
Component does not reach the browser. A regional id such as `de-AT` uses the `de` entry. An app's own
`messages` win key by key. A `locale` with neither an imported entry nor `messages` leaves component
texts in English and says so once in the development console.

`getGdsMessagesLazy` is synchronous with the same fallback-to-English behavior as
`getGdsMessages` — no async, no Suspense boundary, drop-in anywhere `getGdsMessages` is called.
The difference is *what* triggers the fallback: importing a locale's subpath is what makes it
available, and a lookup for a locale nothing registered falls back to English with a dev-only
console warning naming the missing subpath import, rather than the silent "just works" every
locale gets under the default eager path.

`@sovereignsquad/gds-core/locales/lazy/all` registers all eleven non-English locales in one
import — the lazy-registry equivalent of today's default coverage, for a consumer that wants
the registry's dev-warning behavior without yet trimming which locales it ships.

The lazy subpaths work as ESM `import`, as CommonJS `require`, and through bundlers that honour `sideEffects`: `gds-core` declares the `locales/lazy/*` entries as side-effectful, so a bare `import '@sovereignsquad/gds-core/locales/lazy/de'` is kept, and every entry registers into one registry per JavaScript realm. `npm run verify:built-entries` checks the built output in all three ways.

This is purely additive. `getGdsMessages`, `gdsLocales`, and the individual `en`/`de`/...
exports are unaffected by this subpath existing or not being imported — no existing consumer's
behavior changes by this shipping.

## Document language and the reader's locale

`GdsProvider` sets `lang` and `dir` on `<html>` from its `locale`, and restores them when it
unmounts. `applyDocumentLanguage` turns this on or off; it defaults to `applyDocumentColorScheme`,
so a scoped preview provider (`applyDocumentColorScheme={false}`) leaves the document alone.

`useGdsLocalePreference({ supported, fallback, storageKey, queryParam })` keeps the reader's
locale across reloads and navigation. `?locale=` wins, so a shared link opens in its language;
then the stored choice; then `fallback` (`'en'`). `setLocale` ignores unsupported ids, stores the
choice and writes it to the URL without adding a history entry. On the server it returns
`fallback`.

```tsx
const { locale, setLocale } = useGdsLocalePreference({ supported: ['en', 'de', 'hu'] });
return <GdsProvider locale={locale}>{/* … */}</GdsProvider>;
```

## Where translations come from

The three sources of visible strings (package messages, site phrase packs, structured page copy) are listed in README, "Where the language files are".

### Fixing a wrong translation

**Package messages** and **structured page copy** are ordinary source. Edit the value for the
locale and commit — nothing rewrites a value that is already there.

### Where the package messages come from

A component's user-visible default is written once, at the call site, and the packs are derived
from it:

```tsx
export function AsyncSurface({ emptyTitle: emptyTitleProp, … }) {
  const { t } = useGdsTranslation();
  const emptyTitle = emptyTitleProp ?? t('gds.asyncSurface.emptyTitle', 'No results');
```

`node scripts/generate-component-message-packs.mjs` reads every `t('id', 'English')` call in
`packages/gds-core/src` and appends whatever is missing to all 12 packs, machine-translating the
non-English ones. It **never overwrites an existing value**, so a corrected translation survives
every later run — which is what makes "edit directly" safe.

`npm run verify:i18n-message-parity` then holds three properties: the packs cover the same keys as
each other, every `t()` id in the components exists in the packs, and each pack's English matches
the fallback at its call site. The middle one is the load-bearing addition. A pack-vs-pack check
passes happily when an id is missing from *all* twelve packs, and that component then renders its
English fallback in every language, permanently and silently — four ids were in exactly that state
when the check was added (`gds.navigation.openMobile` and three `gds.featureBand.*`).

As with the site phrases, **the wording is machine translation and ships without a human review
step.** A wrong translation is fixed at its source when it is reported. The same single-word
limits below apply, and for the same reason.

The reference site says so on every page. In every locale other than English, a
`ReferenceLocaleNotice` states that the page is machine-translated and links to a new GitHub issue
prefilled with the locale and the page.

**Site phrase packs are regenerated**, so an edit there is overwritten on the next
`npm run artifacts:refresh`. The generator keeps any existing non-empty value, with **three
exceptions**:

- **Short labels follow the package packs** (issue 996). A site phrase that is a short label
  (capitalised, at most three words, no punctuation) and equals the English text of package
  messages takes that locale's package value, as long as every message with that English text
  agrees in the locale. To correct a wrong-sense short label on the site, correct it in
  `packages/gds-core/src/locales/<locale>.ts` and run `npm run artifacts:refresh`; one edit fixes
  the component and the site. Labels whose package messages disagree (zh `Back`: 上一步 in the
  tour, 后退 elsewhere) keep their site value. `verify-site-phrase-translations.mjs` fails when a
  site pack disagrees with the package value. Lower-case fragments the package composes with a
  field name (`is required.`) are excluded, because their word order is the component's, not
  the site's.
- **Reviewed corrections** (issue 999). A site phrase with no package message whose machine
  translation took the wrong sense ("Slug" as the animal, "Lists" as a slope) is corrected in
  `scripts/site-phrase-corrections.mjs`. `verify-site-phrase-translations.mjs` fails when a site
  pack does not carry a correction, or when a correction names a phrase the site no longer uses;
  a unit test rejects a correction for a label a package message translates, which belongs in the
  package pack instead.
- **Untranslated values are retried**: a value identical to its English source is retried when
  another locale translated the same phrase (issue 588), because that is the signature of a
  missed translation. So a deliberate "this term stays in English" needs to be recorded, not
  just typed.

### Where the phrase packs come from

`scripts/generate-site-phrase-translations.mjs` extracts every string literal from a fixed list
of source files at the top of that script — the playground's pages plus the GDS files that own
user-visible copy (theme presets, component defaults, the Theme Lab) — and translates each one.
**If a string renders in English on a translated page, the usual cause is that its source file
is not in that list.**

A failed translation call never overwrites a committed translation. The endpoint is reachable
over the network, so a rate-limited, sandboxed or offline run would otherwise write the English
source over good copy — and the retry path targets exactly the values that already look
English-ish, so a failed retry is what turns "looks like leakage" into leakage. The generator
preserves what is committed, reports how many calls succeeded, and exits non-zero when more
than 10% of them failed, because a run against a dead endpoint must not be mistaken for a
refresh.

Machine translation is the source and **there is no human review step**: a reported error is
corrected in `scripts/site-phrase-corrections.mjs` (or the package pack, for a package message)
and regenerated. Two known limits, both measured rather than assumed:

- **Single words are unreliable**, because one word carries no context. Measured on Korean:
  `Browse` → 먹다 ("to eat"), `About` → the preposition, `Adoption` → adopting a child. Ordinary
  capitalised words are still included; bare lowercase tokens, acronyms and identifier shapes
  (`GdsBadge`, `partner-discovery`) are deliberately excluded.
- **API value names stay in English on purpose.** A contrast matrix listing `plum`, `outline` or
  `deepest` is naming values a consumer types in code; translating them would make the page
  disagree with the API.

`npm run verify:i18n-leakage` fails when a pack ships English where a translation belongs, using
peer evidence (another locale translated the same phrase) and the locale's script. A phrase no
locale translated is still caught when it is prose, or, in a non-Latin-script locale, when it
carries a lower-case English word. The phrase generator fails rather than write English for a
phrase whose translation call failed with nothing committed to keep.

## Sorting

Use locale-aware sorting for labels, menus, filters, and exported rows:

```ts
sortGdsLocaleStrings(['item 10', 'item 2'], { locale: 'en' });
compareGdsLocaleString('á', 'a', { locale: 'hu', sensitivity: 'base' });
```

The default collator is numeric and base-sensitive so common UI lists sort predictably.

## RTL

Use `useGdsDirection(locale?)` for runtime direction checks and `GdsDirectionBoundary` for mixed-direction inline content:

```tsx
const { dir, isRtl } = useGdsDirection();

<GdsDirectionBoundary locale="ar">
  {publicArabicCopy}
</GdsDirectionBoundary>
```

Rules:

- use logical layout terms such as start/end
- use `dir="auto"` for user-generated mixed LTR/RTL data where appropriate
- do not hardcode left/right spacing as a layout authority
- validate Arabic and Hebrew routes in narrow viewports

## Text Expansion

`createGdsTextExpansionFixture(locale, sample)` returns an expansion sample and minimum inline-size guidance for headers, tabs, cards, controls, and toolbars:

```ts
const fixture = createGdsTextExpansionFixture('de', 'Save changes');
```

Use it to prove localized copy wraps, truncates, or reflows through governed components instead of pushing sibling actions off screen.

## Telemetry

Supported event types:

- `missing_key`
- `fallback_locale_used`
- `unsupported_format_option`

Events are metadata-only. Do not include secrets, user-entered content, raw form values, or private resource bodies.

## Accessibility

- formatted values render readable text
- dates render with a semantic `time` element
- direction boundaries set `dir`
- missing keys keep user-facing fallback copy visible
- text expansion fixtures are required for narrow responsive surfaces with translated copy

## Rollback

The runtime is additive. Existing `GdsProvider` and locale packs remain compatible. Consumers can pin the previous package version or continue using host i18n libraries while migrating individual formatters to GDS.
