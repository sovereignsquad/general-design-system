'use client';

import { createContext, forwardRef, useContext, type HTMLAttributes, type ReactNode } from 'react';
import { Title } from '@mantine/core';

const ExampleScopeContext = createContext(false);

/** Props for {@link GdsExampleScope}. */
export interface GdsExampleScopeProps {
  children: ReactNode;
}

/**
 * Marks its children as an example rendered inside another page. Every GDS heading inside it
 * renders one level lower at its original size (`h1` becomes `h2`, `h2` becomes `h3`, down to
 * `h6`), so the host page keeps its single `h1` and the example keeps its own outline beneath
 * it. `GdsDocumentTitle` leaves `document.title` to the host page. The subtree is wrapped in a
 * `display: contents` element carrying `data-gds-example-scope`, so it adds no box to the layout.
 */
export function GdsExampleScope({ children }: GdsExampleScopeProps) {
  return (
    <ExampleScopeContext.Provider value>
      <div data-gds-example-scope="" style={{ display: 'contents' }}>
        {children}
      </div>
    </ExampleScopeContext.Provider>
  );
}

/** True inside a {@link GdsExampleScope}. */
export function useGdsInExample() {
  return useContext(ExampleScopeContext);
}

/** A heading level, `1` (`h1`) to `6` (`h6`). */
export type GdsHeadingOrder = 1 | 2 | 3 | 4 | 5 | 6;

/** A heading's visual size, named after the level whose size and weight it takes. */
export type GdsHeadingSize = `h${GdsHeadingOrder}`;

/** Props for {@link GdsTitle}. */
export interface GdsTitleProps extends Omit<HTMLAttributes<HTMLHeadingElement>, 'color'> {
  /** Heading level outside a {@link GdsExampleScope}. Defaults to `1`. */
  order?: GdsHeadingOrder;
  /** Visual size and weight. Defaults to the size of `order`. */
  size?: GdsHeadingSize;
  /** Clamp the heading to this many lines. */
  lineClamp?: number;
  /** Line height. */
  lh?: number | string;
  /** Text alignment. */
  ta?: 'start' | 'end' | 'left' | 'right' | 'center' | 'justify';
  /** Maximum inline size. */
  maw?: number | string;
  /** `inherit` takes the surrounding text colour; `dimmed` the secondary text colour. */
  c?: 'inherit' | 'dimmed';
}

/** The heading level a GDS heading of `order` renders at: one lower inside a {@link GdsExampleScope}, at most 6. */
export function useGdsHeadingOrder(order: GdsHeadingOrder): GdsHeadingOrder {
  return useGdsInExample() ? (Math.min(order + 1, 6) as GdsHeadingOrder) : order;
}

/**
 * Mantine `Title` whose level follows {@link useGdsHeadingOrder}. `order` defaults to 1. Inside a
 * {@link GdsExampleScope} only the level changes: without an explicit `size` the heading keeps the
 * size and weight of `order`, so the example looks the same as the page it represents.
 */
export const GdsTitle = forwardRef<HTMLHeadingElement, GdsTitleProps>(function GdsTitle({ order = 1, size, ...props }, ref) {
  const renderedOrder = useGdsHeadingOrder(order);
  return <Title {...props} ref={ref} order={renderedOrder} size={size ?? (renderedOrder === order ? undefined : `h${order}`)} />;
});

/** Props for {@link GdsPageTitle}: {@link GdsTitleProps} without `order`. */
export type GdsPageTitleProps = Omit<GdsTitleProps, 'order'>;

/** A page's main heading: `h1`, or an `h2` at `h1` size inside a {@link GdsExampleScope}. */
export function GdsPageTitle(props: GdsPageTitleProps) {
  return <GdsTitle {...props} order={1} />;
}
