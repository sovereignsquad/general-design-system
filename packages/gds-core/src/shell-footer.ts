/** Height a fixed shell footer reserves: its bar plus one bottom safe-area inset. */
export const gdsShellFooterHeight = (barHeight: string) => `calc(${barHeight} + env(safe-area-inset-bottom, 0px))`;

/** Sizes the footer element to the reserved height; Mantine would add the inset to it again. */
export const GDS_SHELL_FOOTER_STYLE = {
  height: 'var(--app-shell-footer-height)',
  paddingBottom: 'env(safe-area-inset-bottom, 0px)',
} as const;
