import { useMemo, useState } from 'react';
import { AdminTextInput } from '@sovereignsquad/gds-admin';
import {
  BodyText,
  DocsPageShell,
  GdsInlineLink,
  InlineText,
  MetadataText,
  ReferenceLinkGrid,
  ReferenceSection,
  SimpleDataTable,
} from '@sovereignsquad/gds-core';
import { gdsComponentIndex } from './generated-component-index';
import type { GdsComponentIndexRow } from './generated-component-index';
import { getFamilyEntries } from './pattern-registry';
import { FamilyEntryBrowser } from './pattern-pages';
import { familyMeta, patternsDefinition, sectionSlug } from './pattern-family-meta';
import type { PatternFamily } from './pattern-registry';
import { resolveSitePath } from './site-routes';

/**
 * Composed exclusively from GDS exports; no raw Mantine table or styling of its own.
 * Rows are derived from the same census the parity gate reads, not hand-maintained.
 */
export function ComponentsIndexPage() {
  const componentsFamilyEntries = getFamilyEntries('components');
  const [query, setQuery] = useState('');
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return gdsComponentIndex;
    return gdsComponentIndex.filter((row) =>
      row.name.toLowerCase().includes(needle)
      || row.home?.section.toLowerCase().includes(needle)
      || row.reason?.toLowerCase().includes(needle));
  }, [query]);

  const registered = gdsComponentIndex.filter((row) => row.status === 'registered').length;
  const familyHref = (family: string) => `/general-design-system${resolveSitePath(`/patterns/${family}`)}`;
  const familyLabel = (family: string) => familyMeta[family as PatternFamily]?.title ?? family;
  const homeHref = (home: NonNullable<GdsComponentIndexRow['home']>) => `${familyHref(home.family)}#entry-${home.id}`;
  const exempt = gdsComponentIndex.length - registered;

  const homes = useMemo(() => {
    const seen = new Map<string, { family: string; section: string; count: number }>();
    for (const row of gdsComponentIndex) {
      if (!row.home) continue;
      const key = `${row.home.family}|${row.home.section}`;
      const current = seen.get(key);
      if (current) current.count += 1;
      else seen.set(key, { family: row.home.family, section: row.home.section, count: 1 });
    }
    return [...seen.values()].sort((a, b) => b.count - a.count);
  }, []);

  return (
    <DocsPageShell pageNavigation
      title="Components — the complete element list"
      lead={`Every public component the packages export, derived from the same census the release gates read — ${gdsComponentIndex.length} components: ${registered} with a canonical catalog home, ${exempt} reviewed helpers that compose into them. A hand-maintained list hides its first omission; this one cannot omit.`}
    >
      <ReferenceSection title="How the catalog is organized" description="Four kinds of page document the system.">
        <ReferenceLinkGrid
          columns={2}
          items={[
            { id: 'kind-foundations', title: familyMeta.foundations.title, description: familyMeta.foundations.description, href: familyHref('foundations') },
            { id: 'kind-components', title: familyMeta.components.title, description: familyMeta.components.description, href: familyHref('components') },
            { id: 'kind-patterns', title: 'Patterns', description: patternsDefinition, href: '/general-design-system/patterns' },
            { id: 'kind-systems', title: familyMeta.systems.title, description: familyMeta.systems.description, href: familyHref('systems') },
          ]}
        />
      </ReferenceSection>
      <FamilyEntryBrowser entries={componentsFamilyEntries} />
      <ReferenceSection title="Where components are documented" description="Every catalog section that documents a component, on this page and on others, largest first.">
        <ReferenceLinkGrid
          columns={3}
          items={homes.map((home) => ({
            id: `${home.family}-${home.section}`,
            // Two families can use the same section name; the family keeps the titles apart.
            title: homes.filter((other) => other.section === home.section).length > 1 ? `${home.section} · ${familyLabel(home.family)}` : home.section,
            description: `${home.count} component${home.count === 1 ? '' : 's'} live here.`,
            href: `${familyHref(home.family)}#${sectionSlug(home.section)}`,
            meta: familyLabel(home.family),
          }))}
        />
      </ReferenceSection>
      <ReferenceSection title="All components, A to Z" description="Derived at build time; drift fails the release chain.">
        <AdminTextInput
          name="component-filter"
          label="Filter"
          placeholder="e.g. Badge, Motion, avatar…"
          value={query}
          onChange={setQuery}
        />
        <BodyText>
          Showing {rows.length} of {gdsComponentIndex.length}. Registered components name their
          canonical home (linked in the grid above); exempt ones state the reviewed reason they
          have no page of their own.
        </BodyText>
        <SimpleDataTable<GdsComponentIndexRow & Record<string, unknown>>
          columns={[
            {
              key: 'name',
              header: 'Component',
              render: (row) => (row.home
                ? <GdsInlineLink href={homeHref(row.home)}>{row.name}</GdsInlineLink>
                : <InlineText>{row.name}</InlineText>),
            },
            {
              key: 'home',
              header: 'Home',
              render: (row) => (row.home
                ? (
                  <GdsInlineLink href={homeHref(row.home)}>
                    {`${row.home.section} (${familyLabel(row.home.family)})`}
                  </GdsInlineLink>
                )
                : <MetadataText>composition helper</MetadataText>),
            },
            {
              key: 'notes',
              header: 'Notes',
              render: (row) => (
                <MetadataText>
                  {row.reason
                    ?? (row.alsoAppearsIn && row.alsoAppearsIn.length > 0
                      ? `Also exercised by: ${row.alsoAppearsIn.join(', ')}`
                      : '')}
                </MetadataText>
              ),
            },
          ]}
          rows={rows as (GdsComponentIndexRow & Record<string, unknown>)[]}
          getRowKey={(row) => row.name}
          getRowId={(row) => `component-${row.name}`}
        />
      </ReferenceSection>
    </DocsPageShell>
  );
}
