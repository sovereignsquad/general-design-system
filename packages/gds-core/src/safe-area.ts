/**
 * Which safe-area insets a shell keeps clear: `vertical` is top and bottom, `all` adds left and
 * right. A padding becomes `max(own padding, inset)`. Insets are zero unless the viewport meta
 * carries `viewport-fit=cover`.
 */
export type GdsSafeArea = 'vertical' | 'all';

export type GdsSafeAreaSide = 'top' | 'right' | 'bottom' | 'left';

export const gdsInset = (side: GdsSafeAreaSide) => `var(--gds-safe-area-inset-${side}, 0px)`;

export const gdsClearInset = (own: string, side: GdsSafeAreaSide) => `max(${own}, ${gdsInset(side)})`;

/**
 * Left and right padding that keeps content out of both side insets. Insets are physical. These are
 * style props, because a component's `p` or `px` prop overrides a padding given in `style`.
 */
export const gdsSidePadding = (own: string) => ({
  pl: gdsClearInset(own, 'left'),
  pr: gdsClearInset(own, 'right'),
});

/**
 * Side padding of a centred `Container`. Its automatic margin already clears part of the inset, so
 * only the remainder is padded.
 */
export const gdsContainerSidePadding = () => {
  const clear = (side: GdsSafeAreaSide) => `max(var(--gds-space-md), calc(${gdsInset(side)} - max(0px, (100% - var(--container-size)) / 2)))`;
  return { paddingLeft: clear('left'), paddingRight: clear('right') };
};
