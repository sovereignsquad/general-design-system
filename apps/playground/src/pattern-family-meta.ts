import type { PatternFamily } from './pattern-registry';

export const patternsDefinition = 'Patterns show how GDS components combine for common tasks: forms, tables, dashboards, sign-in, messaging. Each entry renders the shipped components live, with the code to use them.';

export const familyMeta: Record<PatternFamily, { title: string; description: string }> = {
  foundations: {
    title: 'Foundations',
    description: 'The axes every component and pattern in this system builds on: colour and theming, typography, density and spacing, shape and elevation, motion and micro-interactions, icons, and accessibility.',
  },
  components: {
    title: 'Components',
    description: 'The controls, inputs, and shell/navigation primitives every product assembles pages from — one canonical page per piece.',
  },
  systems: {
    title: 'Systems',
    description: 'The doc-with-proof deep dives: badge system and generated imagery, hosted here; theming, map system, and i18n stay one click away on their own pages.',
  },
  public: {
    title: 'Public, Editorial, & Docs',
    description: 'Public navigation, discovery, storytelling, docs, and branded outward-facing composition.',
  },
  operations: {
    title: 'Operations',
    description: 'Dashboard, editing, section, and operational workflow patterns for day-to-day platform work.',
  },
  data: {
    title: 'Data & Search',
    description: 'Search, filters, tables, analytics rhythm, and responsive data views.',
  },
  access: {
    title: 'Access & Recovery',
    description: 'Auth, access summaries, recovery, sharing, and bounded hardware-adjacent flows.',
  },
  feedback: {
    title: 'Feedback & Messaging',
    description: 'State communication, confirmations, placeholders, and threshold-aware response patterns.',
  },
};

export function sectionSlug(section: string) {
  return `section-${section.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`;
}
