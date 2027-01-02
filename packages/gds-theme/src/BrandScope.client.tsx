'use client';

import type { CSSProperties, ReactNode } from 'react';
import { getGdsBrandScopeColors } from './brand-scope';
import { emitBrandScopeCssVariables } from './semantic-token-source';
import { normalizeGdsThemePresetId } from './presets/aliases';
import type { GdsThemeColorSource } from './theme-colors';
import type { GdsThemePresetId } from './theme-presets';
import { useGdsAmbientTheme } from './theme-runtime';
import { useGdsThemeScope } from './theme-scope.client';

/** Props for {@link GdsBrandScope}. */
export interface GdsBrandScopeProps {
  /** The brand colour, as hex or `rgb()`. Any other value leaves the theme's own colour. */
  color: string;
  /** The theme whose surfaces the colour is fitted to; defaults to the active preset. Pass the result of `createBrandTheme` when the app uses one. */
  theme?: GdsThemeColorSource;
  /**
   * Takes the height of its parent, for a layout inside that fills its room, such as `GdsAnchoredLayout`.
   * In a flex column it takes the height that is left. Defaults to `false`.
   */
  fillHeight?: boolean;
  className?: string;
  children?: ReactNode;
}

/**
 * Gives its content one brand colour, such as a customer's, and leaves the rest of the page alone.
 * Buttons, links, meters, avatars and accent edges inside take it. The colour is fitted to the
 * light and the dark surfaces with `getGdsBrandScopeColors`, so white, black and pale colours stay
 * visible. Status colours and the focus ring stay the theme's. Dialogs and menus render outside
 * the scope and keep the theme's colour.
 *
 * @example
 * <GdsBrandScope color={customer.color}>
 *   <GdsMeter value={40} label="Answered" />
 * </GdsBrandScope>
 */
export function GdsBrandScope({ color, theme, fillHeight = false, className, children }: GdsBrandScopeProps) {
  const ambient = useGdsAmbientTheme();
  const scope = useGdsThemeScope();
  const colors = getGdsBrandScopeColors(color, theme ?? normalizeGdsThemePresetId((scope?.preset ?? ambient.preset) as GdsThemePresetId));
  const pick = (part: 'fill' | 'onFill' | 'text' | 'inverseFill' | 'onInverseFill') => (scope ? colors![scope.colorScheme][part] : `light-dark(${colors!.light[part]}, ${colors!.dark[part]})`);
  const style = colors ? emitBrandScopeCssVariables({ fill: pick('fill'), onFill: pick('onFill'), text: pick('text'), inverseFill: pick('inverseFill'), onInverseFill: pick('onInverseFill') }) : undefined;
  return (
    <div data-gds-brand-scope={colors ? '' : undefined} data-gds-brand-scope-fill={fillHeight ? '' : undefined} className={className} style={style as CSSProperties | undefined}>
      {children}
    </div>
  );
}
