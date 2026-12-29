/**
 * Stored appearance: storage keys, document attributes and the pre-paint script.
 * Server-safe (no React, no DOM). The provider and the script both read these values.
 */

/** The text sizes of the accessibility mode, in percent of the reader's own size. */
export const GDS_ACCESSIBILITY_TEXT_SIZES = [125, 150, 175, 200] as const;

/** One step of {@link GDS_ACCESSIBILITY_TEXT_SIZES}. */
export type GdsAccessibilityTextSize = (typeof GDS_ACCESSIBILITY_TEXT_SIZES)[number];

export const GDS_ACCESSIBILITY_STORAGE_KEY = 'gds-accessibility-mode';
export const gdsTextSizeStorageKey = (storageKey: string) => `${storageKey}-text-size`;
export const GDS_ACCESSIBILITY_ATTRIBUTE = 'data-gds-accessibility-mode';
export const GDS_TEXT_SIZE_ATTRIBUTE = 'data-gds-text-size';
export const GDS_VIEWPORT_LOCKED_ATTRIBUTE = 'data-gds-viewport-locked';
export const GDS_COLOR_SCHEME_ATTRIBUTE = 'data-mantine-color-scheme';
export const GDS_COLOR_SCHEMES = ['light', 'dark', 'auto'] as const;

const VIEWPORT_SEPARATOR = /[,;]/;
const ZOOM_LOCK = /^(maximum-scale|user-scalable)\s*=/i;

/** Removes the zoom lock (`maximum-scale`, `user-scalable`) from viewport meta content. */
export function unlockGdsViewportZoom(content: string): string {
  const parts = content.split(VIEWPORT_SEPARATOR).map((part) => part.trim()).filter(Boolean);
  const open = parts.filter((part) => !ZOOM_LOCK.test(part));
  return open.length === parts.length ? content : open.join(', ');
}

/** Options for `getGdsAppearanceScript`; they must match the settings `GdsProvider` receives. */
export interface GdsAppearanceScriptOptions {
  /** `accessibilityMode.storageKey` of the provider. Default `'gds-accessibility-mode'`. */
  accessibilityStorageKey?: string;
  /** `colorSchemeStorageKey` of the provider. Without it, no stored colour scheme is read. */
  colorSchemeStorageKey?: string;
  /** `forceColorScheme` of the provider. It is painted whatever storage holds. */
  forceColorScheme?: 'light' | 'dark';
  /** Values for a device with no stored choice. */
  defaults?: {
    /** `accessibilityMode.defaultEnabled` of the provider. Default `false`. */
    accessibilityEnabled?: boolean;
    /** `accessibilityMode.defaultTextSize` of the provider. Default `200`. */
    textSize?: GdsAccessibilityTextSize;
    /** `defaultColorScheme` of the provider. Default `'light'`. */
    colorScheme?: (typeof GDS_COLOR_SCHEMES)[number];
  };
}

// `<`, U+2028 and U+2029 are escaped so a value cannot end the script element or a string.
const literal = (value: unknown) => JSON.stringify(value).replace(/[<\u2028\u2029]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`);

/**
 * Returns the source of a script that applies the saved accessibility mode, text size and colour
 * scheme to `<html>` before the first paint, and lifts the viewport zoom lock while accessibility
 * mode is on. Put it inline in `<head>`, after the viewport meta and before the app bundle.
 * Storage that cannot be read falls back to the defaults. Server-safe.
 *
 * With a strict content security policy, give the `<script>` element the request's `nonce`.
 *
 * @example
 * ```tsx
 * <html suppressHydrationWarning>
 *   <head>
 *     <script nonce={nonce} dangerouslySetInnerHTML={{ __html: getGdsAppearanceScript({ colorSchemeStorageKey: 'app-scheme' }) }} />
 *   </head>
 * ```
 */
export function getGdsAppearanceScript(options: GdsAppearanceScriptOptions = {}): string {
  const { accessibilityStorageKey = GDS_ACCESSIBILITY_STORAGE_KEY, colorSchemeStorageKey, forceColorScheme, defaults = {} } = options;
  const { accessibilityEnabled = false, textSize = 200, colorScheme = 'light' } = defaults;
  return [
    '(function () {',
    '  var root = document.documentElement;',
    '  function read(key) {',
    '    try { return window.localStorage.getItem(key); } catch (error) { return null; }',
    '  }',
    `  var scheme = ${literal(forceColorScheme ?? colorScheme)};`,
    ...(colorSchemeStorageKey && !forceColorScheme ? [
      `  var storedScheme = read(${literal(colorSchemeStorageKey)});`,
      `  if (${literal(GDS_COLOR_SCHEMES)}.indexOf(storedScheme) !== -1) scheme = storedScheme;`,
    ] : []),
    "  if (scheme === 'auto') {",
    "    scheme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';",
    '  }',
    `  root.setAttribute(${literal(GDS_COLOR_SCHEME_ATTRIBUTE)}, scheme);`,
    `  var mode = read(${literal(accessibilityStorageKey)});`,
    `  if (mode !== 'on' && mode !== 'off') mode = ${literal(accessibilityEnabled ? 'on' : 'off')};`,
    "  if (mode !== 'on') return;",
    `  var size = Number(read(${literal(gdsTextSizeStorageKey(accessibilityStorageKey))}));`,
    `  if (${literal(GDS_ACCESSIBILITY_TEXT_SIZES)}.indexOf(size) === -1) size = ${literal(textSize)};`,
    `  root.setAttribute(${literal(GDS_ACCESSIBILITY_ATTRIBUTE)}, 'on');`,
    `  root.setAttribute(${literal(GDS_TEXT_SIZE_ATTRIBUTE)}, String(size));`,
    "  var metas = document.querySelectorAll('meta[name=\"viewport\"]');",
    '  for (var i = 0; i < metas.length; i += 1) {',
    "    var content = metas[i].getAttribute('content') || '';",
    `    var parts = content.split(${VIEWPORT_SEPARATOR}).map(function (part) { return part.trim(); }).filter(Boolean);`,
    `    var open = parts.filter(function (part) { return !${ZOOM_LOCK}.test(part); });`,
    '    if (open.length === parts.length) continue;',
    `    metas[i].setAttribute(${literal(GDS_VIEWPORT_LOCKED_ATTRIBUTE)}, content);`,
    "    metas[i].setAttribute('content', open.join(', '));",
    '  }',
    '})();',
  ].join('\n');
}
