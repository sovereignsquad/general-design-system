# The GDS Map System

Status: Active SSOT
Version: 7.23.0
Owner: GDS core
Last updated: 2026-11-13

The map is the first GDS surface with a **runtime external-service dependency**: every other
component renders from the bundle, while a map needs a network, a tile host, a CSP entry, and a
degraded path when none of those hold. This document is the single place that records what GDS
owns, what a consuming product owns, which obligations a consumer *inherits* by rendering a map
at all, and why the load-bearing decisions went the way they did — so they are re-decided on
purpose or not at all.

Where this document names a number or a contract, the value lives in source and is cited;
nothing here is a second copy that can drift. Where a capability does not exist yet,
this document says so and names the issue that carries it: an honest gap is
documentation; a workaround that looks like the system is a lie about the system.

## 1. What GDS owns, what the product owns

| Concern | Owner | Where |
| --- | --- | --- |
| Panel chrome, loading/empty/error states | GDS | `MapPanel` (`@sovereignsquad/gds-core`) |
| Map engine, tiles, markers, credit, a11y | GDS | `GdsMap` (`@sovereignsquad/gds-core/map`) |
| Basemap treatment (wash) | GDS | `GdsMapBasemapWash` (`@sovereignsquad/gds-core`) |
| Pin vocabulary and states | GDS | `GdsMapPinBadge`, `GdsSavedIndicator` |
| Tile-source choice at scale, CSP, credentials | **Product** | see §4 — obligations travel with this |
| What the map is *of* (data, filtering, routing) | **Product** | consumer code |

`MapPanel.renderMap` is deliberately consumer-supplied: GDS governs how a map surface looks,
degrades, and announces itself — not which map a product renders. `GdsMap` is the governed
default for products that do not bring their own engine.

## 2. The layer model

```text
MapPanel                      panel chrome; renders StateBlocks INSTEAD of the map
└─ renderMap() →
   GdsMapBasemapWash          theme wash host (§5); pointer-events pass through
   └─ GdsMap                  Leaflet engine, subpath export
      ├─ tile layer           validated source (§4)
      ├─ marker layer         keyboard-focusable, labelled (§6)
      ├─ ODbL credit          GDS UI, not Leaflet chrome — cannot be styled away
      └─ list view            the text equivalent; not optional (§6)
```

Two structural consequences, both enforced by construction rather than convention: a state
block can never render *under* a wash (the wash renders nothing without children, and
`MapPanel` renders states instead of `renderMap`), and the credit cannot be removed by styling
(it is a GDS-rendered element, with Leaflet's own attribution control disabled —
`GdsMap.client.tsx`).

## 3. The engine: Leaflet, pinned exactly

Recorded at the decision (`boundary/vendor-governance.json`, CHANGELOG "#566/#567"): **Leaflet,
not MapLibre**, because nothing in scope requires WebGL — which matters under forced-colors and
on low-end devices — and raster tiles suffice while vector-tile styling is out of scope.
Pinned **exactly**, never by range: a map engine renders third-party tiles and holds imperative
DOM, and a silent minor bump is not something to learn about from a broken map.

Two properties follow from "imperative DOM" and are easy to trip over:

- **Theme switches re-initialise the map.** Leaflet reads pane geometry when it constructs; a
  CSS-variable change cannot reach back into it. The theme identity remounts `GdsMap` (issue
  561); `verify:stale-theme-values-runtime` (issue 598) is the detector for anything that
  survives such a remount when it should not.
- **The engine is CSS-dependent.** `.leaflet-tile { position: absolute }` is load-bearing;
  without the stylesheet, tiles render as a vertical strip. The `@sovereignsquad/gds-core/map.css`
  export exists for exactly this, and its build step refuses to emit a file missing that rule.
  The build also removes Leaflet's `url(images/…)` declarations (layers-control toggle and the
  `L.Icon.Default` path probe): `GdsMap` renders markers with `L.divIcon` and adds no layers
  control, GDS ships no vendor imagery, and an unresolvable `url()` fails consumer bundlers.
  `npm run verify:built-entries` bundles `map.css` as a consumer would.

Coordinates are `{ lat, lng }` (WGS84); rendering uses Leaflet's default Web-Mercator
projection (EPSG:3857), the projection every raster tile host serves. Products needing another
CRS are outside `GdsMap`'s contract and own their engine via `renderMap`.

## 4. Tiles, and the obligations a consumer inherits

The tile source and its attribution are **one object** (`map-tile-policy.ts`): OSM data is
ODbL-licensed and the credit is a licence condition, not a styling preference, so
`GdsMapTileSource` cannot be constructed without `attributionText`, `assertGdsTileSource`
throws rather than substituting a default (silently rendering a *different* map would be worse
than failing), and `GDS_OSM_TILE_SOURCE` is frozen so the credit cannot be mutated off the
shared object.

What GDS cannot enforce, the consumer owns — these are the decisions with licence or terms
consequences:

1. **The default OSM host is for light use.** The OSM Foundation's tile usage policy requires
   an identifying User-Agent/Referer and forbids heavy bulk use. A product with real traffic
   is expected to move to its own tile host — which is why the source is configurable — and any
   replacement carries its host's own terms *plus* the ODbL credit if it serves OSM-derived
   data.
2. **CSP.** Tiles are cross-origin images; the product's `img-src` must include its tile host.
3. **Wrapping.** A product that hides, covers, or crops the credit region has removed a licence
   condition, whatever the CSS that did it looks like.

## 5. Themed presentation: the wash

Raster tiles arrive in the tile host's palette and read as a foreign surface inside a themed
page. The recorded rationale (issue 549, from the source spec): **desaturation alone yields a
grey map — the canvas-colour composite is what makes it read as ours.** `GdsMapBasemapWash`
is that recipe as one layer: `backdrop-filter: saturate(GDS_MAP_WASH_SATURATION)` pulls the
tiles' palette down, and a `GDS_MAP_WASH_TINT` composite of `--gds-vibe-canvas` (falling back
to `--gds-bg-canvas`) tints toward the **active theme** — a cream theme washes cream, a dark
theme washes dark, and no literal colour exists anywhere in the component. Both constants are
exports; consult them there rather than here. The layer is `pointer-events: none` and
`aria-hidden`. Over a `GdsMap` the recipe goes on the tile pane alone (saturation as a filter, the
tint as canvas colour showing through), so pins, previews, the place list and the credit keep their
colours; over any other map content the layer covers all of it.

**Area fills** (issue 550, shipped): `getGdsMapAreaFill(accentColor, canvasColor)` from
`@sovereignsquad/gds-theme` computes the governed neighborhood-fill recipe — the accent mixed
into the **active theme's** canvas at the exported weight, painted at the exported opacity,
with a canvas-coloured hairline between areas so boundaries read as paper. Categorical always,
never a measurement scale: an area fill that encodes intensity is a choropleth, a different
chart with different obligations. Painting the polygons is the consumer's map library; the
colour is this recipe. **The adjacency constraint is the consumer's**: "adjacent areas never
share an accent family" needs the actual adjacency graph, which only the product holds — GDS
supplies the ten-family palette discipline; assigning families so neighbours differ is a
graph-colouring decision the utility cannot see.

**Theme-scaled geometry** (issue 569, shipped): the map introduces no map-specific constant.
Pin dots derive from the density axis (1.5 × the `sm` space step — 18px at default density,
measured live shrinking to 12px under a compact step), container radius and elevation come
from their axes, Leaflet's own chrome is disabled in favour of GDS UI, and the default
heights are rem-based through the same `--mantine-scale` factor the axes use, so raising the
scale raises the map with everything else. The one deliberate literal is the pin dot's 2px
halo — map paint per the documented literal-values allowlist, a hairline inside an
engine-injected string. The map participates in the theme coverage matrix by construction:
the matrix sweeps every declared route, and the map's proof route is one of them.

## 6. Accessibility architecture, and why there is no clustering

A map pane is imperative DOM a keyboard user can pan blind through — so the architecture is
that **the map is never the only way to read the data**:

- The map region is a labelled, announced region; marker changes announce debounced counts
  ("N places in view") rather than firing per pan frame (`GdsMap.client.tsx`).
- Every marker is keyboard-focusable with a consumer-supplied accessible name — never a name
  derived from an icon import (`GdsMapPinBadge.label`'s rule).
- **The list view is the text equivalent and it is not optional.** Selection state is shared
  between pin and list row (`aria-pressed`), so the list is the same data, not a summary.
  This is also why the accessibility evidence registry directs consumers to prefer
  `MapPanel`'s fallback states and text summaries whenever an embedded provider does not meet
  the required contract (`accessibility-evidence-registry.ts:108`): an iframe map has no
  governed text equivalent of its own.

**No clustering, no DOM markers racing the canvas** is a decision, not a gap (source spec,
preserved; issue 550): every result renders as its own mark, in the same render pass as the
tiles, so it cannot visually drift during a pan — a separately-positioned DOM element racing
the map's own repaint is exactly the drift the rule exists to prevent. Clustering would also
make the announced counts and the list equivalence lie — a cluster of 12 is one focus stop for
what the list presents as twelve rows. If a product has too many pins to render individually,
the governed answer is filtering the data, not hiding results inside a numbered circle.

These two rules are **required architecture for any `renderMap` integration**, not advice —
`MapPanel`'s own JSDoc points here so a consumer meets them without having to find this
document separately. Mechanical enforcement was evaluated and rejected as infeasible without
fragility: a lint rule cannot see whether a map library clusters, and flagging `MapPanel`
usages "with no adjacent list sibling" would misfire on every legitimate composition —
documentation plus the accessibility-evidence registry's existing embedded-provider guidance
is the honest enforcement level (issue 550's own acceptable outcome).

## 7. Pins

**The marker on the map IS the governed pin** (issue 620, after an owner report that the map
drew plain dots): the engine-injected marker is an SVG built from `GDS_PIN_SILHOUETTE_PATH` —
the same path `GdsBadgeShapePin` renders — with **live `var()` colour references** (marker
markup is DOM, so the cascade re-resolves on a theme switch without waiting for the identity
remount), the #545 contract applied on-map (selected scales around the tail tip at the
emphasis stroke; approximate renders the dashed neutral), density-scaled size, and the tail
tip as the anchor so the pin points at the coordinate it claims. Selecting a marker with
`renderMarkerPreview` supplied opens the preview as real GDS UI through a React portal —
typically `GdsMapPinPreviewCard` — re-opened deterministically across the selection-triggered
re-init. **The preview adapts to the container** (owner report, phone screenshot): a preview
card is taller than a phone-sized map, so a pin-anchored balloon can never fit there — Leaflet
clips it to a sliver. Below 480px of container width the preview DOCKS to the map surface
instead (full-width, height-capped at 85%, scrollable — the reachability rule); at or above it,
the balloon renders, height-capped and opened only after the container re-measure so auto-pan
aims at true geometry.

**The ambient theme** (issue 621): the map bakes resolved values, so it must know the active
theme. `useGdsAmbientTheme` reads the attributes the runtime writes to `<html>` (observed
live), and `GdsMap`/`GdsPinSystemReference` default to it — props still override for
deliberate per-preset composition. Before this, both defaulted to `'default'/'light'` and the
reference site itself rendered them off-theme.

**Icon per pin**: `GdsMapMarker.icon` takes a `GdsIcons` or pictogram key, or an icon element, drawn in
the pin head at the scale and offset of `GdsMapPinBadge`. Without one the pin has a dot.

**Brand colours**: `GdsMapMarker.colors` takes `{ accent, onAccent? }` for a pin in a colour outside
the curated accents, resolved by `resolveGdsMapPinColors`, as on `GdsMapPinBadge`.

The pin vocabulary is `GdsMapPinBadge` (see `docs/BADGE_SYSTEM.md`, "Map markers" and "Marker
states"): curated accents, darker-only shades, and the issue-545 state contract governed by
**the fill belongs to the activity — state is carried by silhouette and scale**. Saved is a
composition (`GdsSavedIndicator mode="corner"`), not a pin state, because a pin can be saved
while hovered and saving is a user action with its own labelled control.

## 8. Degradation model (issue 570, shipped)

The map is the first GDS surface whose imagery depends on a third-party fetch, and every map
library's default failure is an unexplained grey grid. `GdsMap` replaces that with a governed
state built on two facts:

- **Total failure only degrades the surface.** `GDS_TILE_FAILURE_THRESHOLD` consecutive tile
  errors with **zero** successful loads flips the state; a flaky host dropping some tiles
  keeps its mostly-working map, because replacing working imagery with an error is worse than
  the flake.
- **Classification is honest** (`classifyGdsTileFailure`): a cross-origin `<img>` error
  carries no status, so the browser cannot distinguish network, CSP, a missing identification
  header, or a downed host — the only exposed cause is being offline. The copy says "offline"
  when `navigator.onLine` says so, and otherwise says plainly that the cause is
  indeterminate, naming the candidates rather than guessing one (Rule 11 as a component
  contract).

The degraded state is a `StateBlock` banner **beside** the map, never a replacement for it:
markers, fills, the list and the ODbL credit need no tiles and keep working, and "no tiles"
must never read as "no places" — the count line keeps telling the truth about content. Retry
is bounded (`GDS_TILE_RETRY_DELAYS_MS`: two jittered auto-attempts, so a client fleet does not
re-hit a struggling host in lockstep) plus a labelled manual control.

**`offline` prop:** a consumer in an air-gapped or restricted-network environment declares it,
the tile layer is never requested at all, and the notice renders in empty-state voice — the
degraded presentation as the *intended* state, not a permanent error about a fetch that was
never going to happen. Offline tile packs and service-worker tile caching remain out of scope
(licensed, infrastructure-shaped); a consumer-supplied local `tileSource` is the supported
boundary.

Verified live, not assumed: with the tile host blocked at the network layer in a real
browser, the banner and retry render while the list still carries every place and the credit
still shows. Also standing: `MapPanel`'s state blocks, `assertGdsTileSource` failing loudly,
and the map.css guard (§3).

### `GdsMapPanel`: the map with its frame (issue 686)

`GdsMapPanel` from `@sovereignsquad/gds-core/map` is a `GdsMap` with a heading, a `status` slot for
coverage facts, a reset and zoom buttons. It takes every `GdsMap` prop except the view, which it works
out from its markers with `resolveGdsMapView`:

| Markers | First view, and where the reset goes |
| --- | --- |
| None | `fallbackView`, the whole world by default |
| One, or several at the same point | That point at `singlePinZoom` (`GDS_MAP_SINGLE_PIN_ZOOM`) |
| Several | The rectangle around them, no closer than `maxFitZoom` (`GDS_MAP_MAX_FIT_ZOOM`) |

A new set of markers with another rectangle is fitted again. Markers that cross the 180° meridian are
fitted the long way round.

Each state has its own message, and `data-gds-map-panel-state` names it:

| State | Shows |
| --- | --- |
| `loading` | A loading message over the whole map area |
| `ready` | The map. The reset is disabled, and stays focusable, until the view moves. |
| `empty` | "No places in this view", with the list and the reset as the way on. It counts the markers in view, so it also shows after a pan away. Without any marker it says so. `emptyState` replaces it. |
| `tiles-unavailable` | The banner of `GdsMap` below the map, never "no places" |
| `error` | "The map could not be loaded", with the list as the way on |

A change of state is announced. Markers without a valid latitude and longitude are left out of the map,
counted in a line under the heading and named in a development warning. In every state the place list
stays below the map, and so does the credit.

Parts of `GdsMap` it is built on, for a frame of your own: `mapRef` (`setView`, `fitBounds`, `zoomIn`,
`zoomOut`), `maxFitZoom`, `overlay`, `onTilesFailedChange`, and the `bounds` that `onViewportChange`
gives as its third argument. `onViewportChange` says `programmatic` for a move the code asked for and
`user` for any other. A view a person moved to stays when a marker is selected or the theme changes.
A map without a height warns in development.

## 9. The rail and the preview card

**`GdsMapFilterRail`** (issue 547, shipped): horizontally scrolling filter pills composed on
`PillBar` — which already owns the scrollable roving-tabindex radiogroup and the
contrast-correct selected treatment — plus the rail contract: an "All" pseudo-option always
first (consumers speak `null`, never a sentinel), counts rendered into labels when supplied
(the "All" total only when *every* option carries a count — a partial sum reads as a total and
is not one), and a ResizeObserver-backed `onHeightChange` so the consumer insets the map
viewport by the rail's real height — the half of the spec that needs rail/map coordination.
Counts are the consumer's and are expected to follow the map bounds; recomputing them is data
logic (§1).

**`GdsMapPinPreviewCard`** (issue 548, shipped): what opens when a pin is tapped. Composed,
not built — the generated-imagery thumbnail with `badges="none"` (at this tile size badge
pills keep their real type size and become clutter; the activity is named in text on the meta
line), `GdsSavedIndicator` beside the primary action, `MeaningBadge` for trust, and the
elevation axis's `sheet` role for the surface shadow. Every field has a defined absent
treatment: no categories → no media region, no trust badge → row omitted (the absence of a
claim is not a claim), no price and no last-checked → no estimate block, `loading` → a
same-shape skeleton. Control labels are consumer-supplied and required — the same
no-shipped-English rule the pin's `label` follows.

Both are proven on the reference site's gds-map demo as one composition over one data set:
the rail's counts come from the markers the map renders, and selecting a pin opens that pin's
own card.

## 10. Programme status

Every issue the map programme nominated this document for has landed and moved its content
here: the wash and SSOT (#549/#572), the pin states (#545), the saved indicator (#546), the
rail and preview card (#547/#548), the area-fill recipe and architecture rules (#550), the
degradation model (#570), and themed geometry (#569). The standing rule remains: any future
map issue lands its architectural content in this file, and a "not built yet" section
outliving its issue is a defect in this document.
