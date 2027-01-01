'use client';

import { createContext, useContext } from 'react';

/** How a shell presents the navigation it renders: as a column, or as a row in a top or bottom bar. */
export type GdsNavOrientation = 'vertical' | 'horizontal';

/** Navigation presentation a shell provides to the navigation it renders. */
export interface GdsNavPresentation {
  /** `horizontal` in a top bar or a phone bottom bar; `vertical` in a sidebar or drawer. */
  orientation: GdsNavOrientation;
  /** True in an icon-only rail: items with an icon hide their label visually and keep it as their accessible name. */
  rail: boolean;
  /**
   * True in a `DiscoveryShell` with `navigation="adaptive"`. The same markup serves the bottom bar,
   * the icon rail and the side bar, and the stylesheet arranges it for the layout class; `orientation`
   * stays `vertical` and `rail` stays `false`.
   */
  adaptive?: boolean;
}

const GdsNavPresentationContext = createContext<GdsNavPresentation>({ orientation: 'vertical', rail: false });

/** Provides the navigation presentation; `DiscoveryShell` sets it around the navigation it renders. */
export const GdsNavPresentationProvider = GdsNavPresentationContext.Provider;

/** The navigation presentation of the enclosing shell; vertical with labels outside a shell. */
export function useGdsNavPresentation(): GdsNavPresentation {
  return useContext(GdsNavPresentationContext);
}
