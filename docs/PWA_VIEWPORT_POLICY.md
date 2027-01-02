# PWA Viewport & Zoom Policy

Status: Active SSOT
Version: 7.23.0
Last updated: 2026-08-08

GDS owns one canonical answer for mobile viewport configuration, including whether a product may disable pinch-zoom for an installed PWA that should feel like a native app shell. Consumers must use `getGdsPwaViewportMetaContent(...)` from `@sovereignsquad/gds-theme` instead of hand-writing a `<meta name="viewport">` string per project.

## The two lanes

| `zoomPolicy` | Behavior | When to use |
|---|---|---|
| `'browser-default'` (default) | `width=device-width, initial-scale=1` — zoom untouched | Nearly every product. Required for any product with body text, articles, forms, tables, or other reading-heavy content. |
| `'app-shell-fixed'` | Adds `maximum-scale=1, user-scalable=no` | Only a bounded, reviewed exception for an installed (`display: standalone`/`fullscreen`) PWA app-shell that a product owner has explicitly decided should suppress pinch-zoom for a native-app feel. |

```ts
import { getGdsPwaViewportMetaContent } from '@sovereignsquad/gds-theme';

getGdsPwaViewportMetaContent();
// "width=device-width, initial-scale=1"

getGdsPwaViewportMetaContent({ zoomPolicy: 'app-shell-fixed', viewportFit: 'cover' });
// "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
```

GDS does not render this tag itself — `<meta name="viewport">` must be set once in the document head, outside React render, alongside the mandatory `@sovereignsquad/gds-theme/styles.css` import (see `INSTALLATION_GUIDE.md`):

- **Vite** (`index.html`): `<meta name="viewport" content="<%= viewport content %>" />`, or set it directly since the value is static per build.
- **Next.js App Router**: return the string from `generateViewport()` in the root layout.

## Why `app-shell-fixed` is an exception, not a default

Disabling user zoom conflicts with two release-gate accessibility requirements in `FOUNDATION.md` (§1.5 Accessibility as a Release Gate):

- **WCAG 1.4.4 Resize Text** — text must be resizable up to 200% without loss of content or function.
- **WCAG 1.4.10 Reflow** — content must reflow to a single column at 320 CSS px without requiring horizontal scrolling or zoom.

A fixed viewport that blocks pinch-zoom removes one of the two ways low-vision users compensate (the other being OS-level display/font-size scaling, which `app-shell-fixed` does **not** and must never block). This is why the lane is opt-in, reviewed per product, and documented — not the shipped default.

**Practical caveat:** most current mobile browsers (iOS Safari 10+, current Chrome/Android WebView) ignore `user-scalable=no` outright and always allow pinch-zoom. `app-shell-fixed` mainly suppresses double-tap-to-zoom and affects older/embedded WebViews — treat it as a best-effort native-app signal, not a guaranteed zoom lock, and never as a substitute for the mitigations below.

## Required mitigations when choosing `app-shell-fixed`

A product adopting `app-shell-fixed` must still satisfy, and document per this checklist (owner + review date recorded in the product's local adoption note, mirroring the exception-contract shape in `EXCEPTION_SURFACES.md`):

1. **Owner** — a named product owner accountable for the choice.
2. **Reflow still works** — every route renders correctly at 320 CSS px width with no horizontal scroll, independent of zoom (WCAG 1.4.10 stays satisfied through layout, not through zoom).
3. **OS-level text scaling still works** — the app must never set a fixed root font size that ignores the user's OS/browser text-size preference (`rem`-based type only, no hard-coded `px` type scale). GDS typography tokens already satisfy this; do not override them with fixed pixel values.
4. **No unique zoom-dependent content** — nothing on the bounded app-shell surface should require pinch-zoom to read or operate in the first place; if it does, the surface is not a good candidate for this lane.
5. **Scope stays narrow** — apply the fixed viewport only to the installed/standalone app-shell entry point, not to any marketing, docs, article, or public browser-tab surface the same product may also serve.
6. **Testing** — verify at OS text-size 200% (or the platform-equivalent "Larger Text" setting) that the shell remains usable before shipping.
7. **Exit condition** — revert to `'browser-default'` if the product later grows reading-heavy content (articles, long-form tables, dense forms) that the standalone shell was not scoped for.

## Viewport height

`@sovereignsquad/gds-theme/styles.css` defines `--gds-viewport-height`: `100dvh`, or `100vh` where dynamic viewport units are unsupported. Use it to size a region to the visible viewport, as `var(--gds-viewport-height, 100dvh)`, so it does not reach under a mobile browser toolbar. For a region that must also follow the on-screen keyboard, use `useGdsViewportFill`.

## On-screen keyboard

`DiscoveryShell` and `DocsShell` take `keyboardBehavior`:

| Value | While the keyboard is open |
| --- | --- |
| `none` (default without `contentLayout="anchored"`) | Nothing changes |
| `hide-bottom-bar` | The bottom bar or `footer` is hidden |
| `fit` | Also: the header follows the top of the visible area, the focused field is scrolled into it, the page can be scrolled until its end clears the keyboard, and on a sideways screen of the `short` height class (at most about 500px high without the keyboard) the header and top navigation are hidden |

With `contentLayout="anchored"` the default is `fit`: the content covers the visible area below the header and ends on the keyboard, so a `GdsAnchoredLayout` bottom block sits on it. Without the keyboard the content is fixed to the screen and sized by layout alone (the screen less the shell's offsets). See [Anything held at the bottom](RESPONSIVE_AND_PLATFORM_GUIDANCE.md#anything-held-at-the-bottom).

A part of the shell that holds the focused field is not hidden; with `fit` a footer that holds it sits above the keyboard.

`useGdsKeyboard()` gives the same answer to other components: `{ open, visibleTop, visibleHeight, inset }`. While a component uses it, an open keyboard sets `data-gds-keyboard="open"` on `<html>`, with `--gds-visible-viewport-top` and `--gds-visible-viewport-height`; give those a fallback in CSS, as they are absent otherwise.

The keyboard counts as open when all of these hold:

- the primary pointer is a finger (`pointer: coarse`), so a mouse or trackpad never triggers it;
- a text field has the focus (text-like inputs, text areas and editable content, unless read-only or `inputmode="none"`);
- the visible height is more than 120px below the height without the keyboard, which leaves out browser toolbars.

While such a field has the focus, the visible area is also compared four times a second, because iOS can move it without sending an event.

It works whether the browser lays the keyboard over the page or resizes the page (`interactive-widget=resizes-content`, and some Android browsers). A pinch zoom keeps the last answer. After a field loses the focus the state is held for 400ms, so a tap on a button lands; a short viewport report that outlives it, as iOS can send, is then ignored.

Limits: a field inside a frame is not detected, and nothing is detected while the page is already pinch zoomed. The browser gate (`verify:keyboard-runtime`) simulates the viewport; test on real phones before relying on it.

## Accessibility mode

To show the stored mode and text size on the first paint, and lift the zoom lock before the app
loads, add `getGdsAppearanceScript` to the page head: THEME_GOVERNANCE.md, "Remembering the choice
and painting it first".

A product that locks zoom offers its reader the accessibility mode: render `GdsAccessibilityModeSwitch` in the settings or account surface.

```tsx
<GdsProvider accessibilityMode={{ defaultEnabled: false }}>
  <GdsAccessibilityModeSwitch />
</GdsProvider>
```

| State | Viewport meta | Text |
|---|---|---|
| Off (default) | Untouched: an `app-shell-fixed` app keeps its zoom lock | The reader's browser or OS size |
| On | `maximum-scale` and `user-scalable` are removed, and stay removed if the app rewrites the tag | The chosen step of the reader's size |

- The text size steps are 125, 150, 175 and 200% (`GDS_ACCESSIBILITY_TEXT_SIZES`); the default is 200%, or `accessibilityMode.defaultTextSize`. The switch offers them, and `useGdsAccessibilityMode()` returns `textSize` and `setTextSize`.
- The mode is stored in `localStorage` (`gds-accessibility-mode`, or `accessibilityMode.storageKey`) and the size under the same key with `-text-size`; `onChange` and `onTextSizeChange` report changes.
- The outermost `GdsProvider` applies it to the document; nested providers share it.
- The scale is the root font size (`--gds-text-scale` on `html[data-gds-accessibility-mode='on']`, one value per step), so `rem` sizes follow. Shells scale their pixel header, sidebar and bar sizes by the same value. Sizes an application sets in pixels do not follow.
- Columns fold earlier: the width at which the sidebar of `DiscoveryShell`, `DocsShell` and `AppShell` and the rail of `DocsPageShell` take a place beside the content is multiplied by the text size. At 200% the sidebar needs 1536px instead of 768px, and the rail 2400px instead of 1200px; below that the sidebar is in the menu and the section list above the text. `navigation="adaptive"` keeps its own breakpoints.
- Up to 48em wide, `--gds-space-md` and `--gds-space-lg` to `--gds-space-3xl` take the small steps, and rows inside `main` wrap. `GdsSidePanelLayout fillHeight` does not wrap: it keeps its height, and a docked panel takes at most half its width.
- A shell header row wider than the screen wraps, and the header grows to hold the rows. Taller than a third of the screen, it scrolls away with the page; with `contentLayout="anchored"` the page does not scroll, so keep the text in that header short. A row inside it that cannot wrap, such as a nested `Flex` or a grid of fixed columns, scrolls sideways: use `Group`.
- The mode is applied after the page loads, and media queries keep the reader's browser text size, so layout breakpoints do not move.

## Input-focus auto-zoom — a separate mechanism, guarded by default

The two lanes above (`zoomPolicy`) only ever control **pinch-zoom** (`user-scalable`). Mobile Safari and Chrome have an entirely separate zoom behavior: the browser force-zooms the whole page when a focused text input's *computed* font-size is under 16px, regardless of `zoomPolicy` or any viewport meta content. This is not something `getGdsPwaViewportMetaContent(...)` can affect at all.

GDS guards this by default, not via this API: `gdsTheme`'s `components.Input.vars` floors the effective font-size of every Input-based control (`TextInput`, `Textarea`, `NativeSelect`, `Select`, `PasswordInput`, `NumberInput`, `MultiSelect`, `Autocomplete`, `TagsInput` — including `gds-admin`'s `AdminTextInput`/`AdminTextarea`/`AdminSelect`, which are thin pass-throughs over the same Mantine primitives) to at least 16px at the risky `xs`/`sm`/default sizes, using `max(1rem, var(--mantine-font-size-sm))` so OS-level text-size scaling is never blocked. `md`/`lg`/`xl` sizes already render at 16px+ and are untouched.

Unlike `app-shell-fixed`, this requires no opt-in and no per-product review — it only raises a legibility floor on already-tiny text and never touches pinch-zoom or OS text scaling, so it carries none of the WCAG 1.4.4/1.4.10 trade-offs discussed above. If your app uses raw native `<input>`/`<select>`/`<textarea>` elements outside any GDS component (for example, a fully custom form), this guard does not reach them — apply the same `max(1rem, 1em)`-style floor yourself.

## Relationship to the PWA manifest

`zoomPolicy: 'app-shell-fixed'` only affects in-browser zoom gestures. It does not, by itself, make a site installable or standalone — that is controlled by the web app manifest's `display` field (`standalone` or `fullscreen`) and a registered service worker, which remain product-owned and outside GDS's scope. Use the two together deliberately: a manifest `display: standalone` PWA is the intended target for this lane, not a plain browser-tab site. GDS ships a governed manifest **generator** (`getGdsWebAppManifest`, below) so the manifest's colors stay aligned to the active theme, but serving the manifest and registering a service worker stay product-owned.

## PWA thin-build helpers (#458)

GDS is a component/theme library, not an app framework, so its PWA surface is a deliberate **partial build** (see [`RESPONSIVE_AND_PLATFORM_GUIDANCE.md`](RESPONSIVE_AND_PLATFORM_GUIDANCE.md)): the standards-based pieces that belong in a design system, and nothing more. **Explicit non-goals** (owned by the consuming app): service-worker/offline caching and an install-prompt UX framework — GDS documents the integration point only.

### Web app manifest — `getGdsWebAppManifest(options)`

Generator exported from `@sovereignsquad/gds-theme/tokens`, which loads neither Mantine nor React (also from the root, `/server` and `/client`, which load both), that returns a valid, spec-shaped web-app-manifest object from GDS theme/brand inputs, so the manifest's `theme_color`/`background_color` stay aligned to the active theme instead of a hand-maintained duplicate. GDS does not serve the manifest — serialize the result and expose it at your `manifest.webmanifest` URL.

```ts
// Next.js app/manifest.ts. A route handler cannot load Mantine, so import from /tokens.
import { getGdsThemeColors, getGdsWebAppManifest } from '@sovereignsquad/gds-theme/tokens';

const { light } = getGdsThemeColors('cosmic');

export default function manifest() {
  return getGdsWebAppManifest({
    name: 'Cosmic App',
    themeColor: light.brand,
    backgroundColor: light.page,
    display: 'standalone', // default
    icons: [{ src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
  });
}
```

Required: `name`, `themeColor`, `backgroundColor` (throws otherwise). Defaults: `display: 'standalone'`, `start_url`/`scope`/`id: '/'`, and `short_name` falls back to `name`.

### Theme colours for scripts — `getGdsThemeColors(theme)`

Returns `{ light, dark }`, each with `page`, `surface` and `brand` as `#rrggbb`, for places that cannot read a CSS variable. `theme` is a preset id or the result of `createBrandTheme`. A brand theme that replaces one of these variables with something other than a literal colour throws. A manifest holds one scheme: pass the one your app starts in.

### Browser bar colour — `getGdsThemeColorMeta(theme, role?)`

Returns the light and dark `theme-color` tags; `role` is `page` (default), `surface` or `brand`.

```tsx
{getGdsThemeColorMeta('cosmic').map((meta) => <meta key={meta.media} {...meta} />)}
```

The browser picks a tag by the system setting. An app with its own light and dark switch writes one tag without `media`, from `getGdsThemeColors(theme)[scheme].page`, and updates it on a switch.

### Standalone detection — `useGdsStandaloneDisplayMode()`

Client hook (`@sovereignsquad/gds-theme`, `/client`) reporting whether the app is running as an installed PWA and its current `display-mode`, updating live if the mode changes mid-session. SSR-safe: returns `{ isStandalone: false, displayMode: 'browser' }` until mounted on the client. Detects `standalone`/`fullscreen`/`minimal-ui` via `display-mode` media queries plus iOS Safari's legacy `navigator.standalone`.

```tsx
const { isStandalone } = useGdsStandaloneDisplayMode();
return isStandalone ? <AppShellHeader /> : <BrowserHeaderWithInstallHint />;
```

### Safe-area insets — `gdsSafeAreaInset`

`@sovereignsquad/gds-theme/styles.css` defines governed `--gds-safe-area-inset-{top,right,bottom,left}` custom properties, each `env(safe-area-inset-*, 0px)` (resolving to `0px` on non-notched displays). `gdsSafeAreaInset` exposes them as ready-to-use `var(...)` strings for JS/inline styling, so shells and consumers read one governed inset source instead of hard-coding `env(safe-area-inset-*)`:

```tsx
import { gdsSafeAreaInset } from '@sovereignsquad/gds-theme';

<footer style={{ paddingBottom: gdsSafeAreaInset.bottom }} />;
```

### Safe areas in the shells

`DiscoveryShell`, `PublicShell`, `AuthShell`, `PublicFlowShell` and `BottomTabBar` take
`safeArea`. Insets are zero unless the viewport meta carries `viewport-fit=cover`
(`getGdsPwaViewportMetaContent({ viewportFit: 'cover' })`).

| Shell | Unset | `vertical` | `all` |
| --- | --- | --- | --- |
| `DiscoveryShell`, `PublicShell`, `BottomTabBar` | top and bottom | the same as unset | also left and right |
| `AuthShell`, `PublicFlowShell` | no inset | top and bottom | all four sides |

With `all`, a padding is `max(own padding, inset)`, so an inset is never added to the padding
already there; a `DiscoveryShell` side navigation widens by the part of the inset its padding does
not cover. Left and right are physical, so the layout is correct in both directions. Remove the
application's own side padding when opting in, and any top inset added to `headerHeight`: the shell
adds it. `PublicFlowShell` is a card, so give it `safeArea` only where it reaches the screen edges.

#### Only the side of the camera

Held sideways, an iPhone reports the same inset on the left and on the right, although the camera is
on one side. By default both are applied as reported. `safeAreaSides="camera"` on `GdsProvider` keeps
the inset only on the side of the camera:

```tsx
<GdsProvider safeAreaSides="camera">
```

- The four `--gds-safe-area-inset-*` variables are used for the padding of the page shells and of `GdsPageFrame`.
- It sets `--gds-safe-area-inset-left` or `--gds-safe-area-inset-right` to 0, so everything that reads
  the tokens follows. A shell with `safeArea="all"` then has its own padding on that side.
- It acts only while both insets are equal and above zero. A browser that reports a camera on one
  side by itself is left alone.
- The side comes from `window.orientation`, or `screen.orientation.angle` where that is missing.
- It is applied once the app runs. A page rendered on the server first shows both insets.
- Content comes closer to the rounded corners on the other side. Keep `both` where controls sit at
  the very edge.
- The browser check emulates insets and rotation. Test on a real phone, turned both ways.
