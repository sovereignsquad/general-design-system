'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { Title, type TitleProps } from '@mantine/core';

const ExampleScopeContext = createContext(false);

/** Props for {@link GdsExampleScope}. */
export interface GdsExampleScopeProps {
  children: ReactNode;
}

/**
 * Marks its children as an example rendered inside another page. Page shells inside it
 * (`DocsPageShell`, `PageHeader`, `ArticleShell`, `EditorialHero`, `BrowseSurface`, the
 * `PartnerDiscovery` pages) title themselves with an `h2` instead of the page's `h1`, and
 * `GdsDocumentTitle` leaves `document.title` to the host page.
 */
export function GdsExampleScope({ children }: GdsExampleScopeProps) {
  return <ExampleScopeContext.Provider value>{children}</ExampleScopeContext.Provider>;
}

/** True inside a {@link GdsExampleScope}. */
export function useGdsInExample() {
  return useContext(ExampleScopeContext);
}

/** Props for {@link GdsPageTitle}: Mantine `Title` props without `order`. */
export type GdsPageTitleProps = Omit<TitleProps, 'order'>;

/** A page's main heading: `h1`, or `h2` inside a {@link GdsExampleScope}. */
export function GdsPageTitle(props: GdsPageTitleProps) {
  return <Title {...props} order={useGdsInExample() ? 2 : 1} />;
}
