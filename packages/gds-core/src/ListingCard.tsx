'use client';

import { useId, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { ActionIcon, Badge, Box, Card, Group, Stack, Text } from '@mantine/core';
import { GdsIcons } from './icons';
import { GdsGeneratedThumbnail } from './GdsGeneratedThumbnail';
import { GdsBadge, type GdsBadgeTone } from './GdsBadge';
import type { GdsGlyphKey } from './glyph';
import { GdsMeter } from './GdsMeter';
import { GdsVocabulary, getSemanticActionLabel, type SemanticAction } from './vocabulary';
import { resolveGdsCardContract, type GdsCardDensity, type GdsCardInteractiveMode, type GdsCardSize, type GdsCardVariant } from './CardContracts';
import { GDS_LISTING_PICK_BADGE_PADDING_INLINE_PX, GDS_LISTING_PICK_BADGE_PADDING_BLOCK_PX, GDS_LISTING_PICK_BADGE_LINE_HEIGHT_PX, GDS_LISTING_PICK_BADGE_FONT_SIZE_PX, GDS_LISTING_PICK_BADGE_ICON_PX, GDS_LISTING_PICK_BADGE_INSET_PX, GDS_LISTING_TILE_SIZE_PX, MAX_LISTING_CARD_ACTIONS } from './ListingCard.shared';
import { GdsTitle } from './GdsExampleScope.client';

/** Aspect ratio for a `ListingCard`'s media slot. */
export type ListingCardMediaRatio = '1:1' | '4:3' | '16:9';

/** One key/value metadata row shown in a `ListingCard` (with an optional icon and tone). */
export interface ListingMetadataRow {
  id: string;
  label: ReactNode;
  value?: ReactNode;
  icon?: ReactNode;
  tone?: 'default' | 'positive' | 'warning' | 'muted';
}

/** A save/share-style affordance on a `ListingCard`, described by a semantic `action` and its handler/href. */
export interface ListingCardAffordance {
  action: SemanticAction;
  onClick?: () => void;
  href?: string;
  /** Defaults to the action and the listing's title, such as "Save Studio space". */
  ariaLabel?: string;
  disabled?: boolean;
  active?: boolean;
  /**
   * `contained` (default) keeps the usual subtle disc. `outline-on-media` drops the disc entirely
   * and carries a shadow instead, so the glyph stays legible directly over a photograph — the
   * presentation a save control needs when it sits on the media rather than in the footer
   *.
   */
  presentation?: 'contained' | 'outline-on-media';
}

/** Governed `pickBadge` config: `true` for the localized default, or an override. */
export interface ListingCardPickBadge {
  /** Overrides the visible label. Defaults to the localized `gds.listingCard.pickLabel`. */
  label?: ReactNode;
  /** Overrides the accessible name. Defaults to the visible label when it is a plain string. */
  ariaLabel?: string;
}

/** Progress through the listed thing, shown as a labelled meter on a `ListingCard`. */
export interface ListingCardProgress {
  /** Current value. Held between `0` and `max`. */
  value: number;
  /** Full value. Defaults to `100`, which shows `value` as a percentage. */
  max?: number;
  /** Visible label and accessible name of the meter. */
  label: string;
  /** Value as text, shown and announced. Defaults to a localized percentage, or "value of max". */
  valueText?: string;
  /** Extra line under the meter, such as "Day 14 of 30". Left out in compact density. */
  detail?: ReactNode;
}

/** State of the listed thing, shown as a badge in a `ListingCard`'s header row. */
export interface ListingCardStatus {
  label: string;
  /** Defaults to `neutral`. */
  tone?: GdsBadgeTone;
  /** Decorative icon ahead of the label. */
  icon?: GdsGlyphKey;
}

/**
 * Props for {@link ListingCard}.
 *
 * - Required: `title` and `primaryAction` (or `actions`).
 * - Expected, left out only by decision: a photo, one location row in `metadata`, `description`, and
 *   `saveAction`.
 * - Optional: everything else.
 *
 * An absent slot takes no space; an absent photo is a generated picture.
 */
export interface ListingCardProps {
  title: ReactNode;
  href?: string;
  /** Context before the title, such as the company that makes an offer. One line, and no heading. */
  eyebrow?: ReactNode;
  /** One emphasised statement between the title and the description, at most two lines. */
  highlight?: ReactNode;
  /** Holds its own line limit; `eyebrow` and `highlight` take nothing from it. */
  description?: ReactNode;
  /** State badge in the header row, after the featured badge. No badge without it. */
  status?: ListingCardStatus;
  /** Labelled meter after the metadata and before the reason. */
  progress?: ListingCardProgress;
  image?: ReactNode;
  imageAlt?: string;
  /**
   * Stable identity seeding the generated thumbnail shown when no `image` is supplied — same
   * seed, same composition, every render. Defaults to `href`, then `imageAlt`, then the title
   * when it is a plain string. Supply it explicitly when a listing's title or URL can change
   * while the listing itself does not, so its art stays put.
   */
  mediaSeed?: string;
  mediaRatio?: ListingCardMediaRatio;
  metadata?: ListingMetadataRow[];
  featured?: boolean;
  /**
   * Marks this card as the current selection in a browse surface (e.g. the card whose map pin
   * is selected, driven by {@link useGdsBrowseSelection}). Renders the identical ring surface
   * treatment as `featured` — one visual language, two semantic triggers. Sets
   * `aria-current="true"` when `interactiveMode` is `'surface-link'`; in every mode the
   * `data-gds-listing-selected` attribute is present, and the composing browse surface owns any
   * list-level ARIA semantics (e.g. `listbox`/`option`) beyond that.
   */
  selected?: boolean;
  sponsoredDisclosure?: ReactNode;
  price?: ReactNode;
  rating?: ReactNode;
  ratingLabel?: string;
  primaryAction?: ReactNode;
  /** "Why this fits" reason content (e.g. 2–4 reasons). Rendered as a labeled region. */
  reason?: ReactNode;
  /** Accessible label for the reason region. */
  reasonLabel?: string;
  /** Match-quality element, typically a `<FitScoreChip />`. */
  score?: ReactNode;
  /** Footer affordances (2–4). When present, replaces the default primaryAction footer slot. */
  actions?: ReactNode[];
  /**
   * Content overlaid on the media's top-left corner — typically a category pill. A theme cannot
   * express this (it is composition, not a default), and absolute positioning it consumer-side
   * would be a page-local reimplementation, so the card owns it. A string stands on a dark pill
   * like the pick badge's; an element keeps its own paint, so plain text goes in as a string.
   */
  mediaOverlay?: ReactNode;
  /**
   * Affordance overlaid on the media's top-right corner, e.g. a save control that sits on the
   * photo rather than in the footer. It stands for a `saveAction` with the
   * same `action`, and the footer shows none. Pass `presentation: 'outline-on-media'` for the no-disc form.
   */
  mediaAffordance?: ListingCardAffordance;
  /**
   * Governed editorial "Pick" badge rendered inside the media tile's inline-start/top corner: a
   * pill on a dark scrim with a star glyph, sitting first in the same top-left overlay stack as
   * `mediaOverlay` when both are given. `true` renders the localized default label
   * (`gds.listingCard.pickLabel`); an object overrides the label and/or accessible name. Renders
   * over both a supplied `image` and the generated fallback.
   */
  pickBadge?: boolean | ListingCardPickBadge;
  saveAction?: ListingCardAffordance;
  saved?: boolean;
  shareAction?: ListingCardAffordance;
  compact?: boolean;
  size?: GdsCardSize;
  density?: GdsCardDensity;
  variant?: GdsCardVariant;
  interactiveMode?: GdsCardInteractiveMode;
  revealContent?: ReactNode;
  onSurfaceActivate?: () => void;
  defaultFlipped?: boolean;
}

const toneColorMap: Record<NonNullable<ListingMetadataRow['tone']>, string | undefined> = {
  default: undefined,
  positive: 'teal',
  warning: 'orange',
  muted: 'gray',
};

function resolveCardActions(actions?: ReactNode[]): ReactNode[] | null {
  if (!actions || actions.length === 0) {
    return null;
  }
  if (actions.length > MAX_LISTING_CARD_ACTIONS) {
    throw new Error(`ListingCard supports at most ${MAX_LISTING_CARD_ACTIONS} actions, received ${actions.length}.`);
  }
  return actions;
}

function isNestedInteractiveTarget(eventTarget: EventTarget | null, currentTarget: EventTarget | null) {
  if (!(eventTarget instanceof Element) || !(currentTarget instanceof Element)) {
    return false;
  }

  const nestedInteractive = eventTarget.closest('a, button, input, select, textarea, [role="button"], [role="link"]');
  return Boolean(nestedInteractive && nestedInteractive !== currentTarget);
}

/**
 * Fallback when no image is supplied: deterministic branded art from the listing's identity
 * (same seed, same composition every render), themed by the active preset.
 */
function ListingImageFallback({
  mediaRatio,
  seed,
  title,
}: {
  mediaRatio: ListingCardMediaRatio;
  seed: string;
  title: string;
}) {
  return (
    <GdsGeneratedThumbnail
      seed={seed}
      // Title used as the category label; no invented taxonomy.
      categories={[{ key: 'listing', label: title, icon: 'Gallery' }]}
      // Title already renders below; avoids duplicate text.
      badges="none"
      aspectRatio={mediaRatio === '1:1' ? '1:1' : mediaRatio === '16:9' ? '16:9' : '4:3'}
    />
  );
}

// Two tight shadows make a dark edge around the light glyph, so it reads on a white photo as well.
const ON_MEDIA_EDGE = 'drop-shadow(0 0 1px var(--gds-bg-inverse, var(--mantine-color-black))) drop-shadow(0 0 1px var(--gds-bg-inverse, var(--mantine-color-black))) drop-shadow(0 1px 2px var(--gds-bg-inverse, var(--mantine-color-black)))';

function ListingAffordance({ affordance, title }: { affordance: ListingCardAffordance; title?: string }) {
  const { t } = useGdsTranslation();
  const config = GdsVocabulary[affordance.action];
  const Icon = config.icon;
  const actionLabel = getSemanticActionLabel(affordance.action, t);
  const label =
    affordance.ariaLabel ??
    (title
      ? t('gds.listingCard.actionOnListing', "{action} {title}").replace('{action}', () => actionLabel).replace('{title}', () => title)
      : actionLabel);
  const onMedia = affordance.presentation === 'outline-on-media';
  // No disc: the glyph reads directly against the photograph, so it carries its own shadow
  // rather than relying on a container for separation. Tokens, not literals, so any preset
  // can recolour it.
  const mediaStyle = onMedia
    ? {
        background: 'transparent',
        color: 'var(--gds-text-on-inverse, var(--mantine-color-white))',
        filter: ON_MEDIA_EDGE,
      }
    : undefined;
  const activeStyle = affordance.active
    ? {
        // Accent on its own tint is 1.60:1 in high-contrast dark; use the tint's derived foreground.
        color: 'var(--gds-brand-accent-tint-fg, var(--gds-brand-accent-action, var(--gds-vibe-accent, var(--mantine-primary-color-filled))))',
        background: 'var(--gds-brand-accent-tint, var(--mantine-color-default-hover))',
      }
    : undefined;

  if (affordance.href) {
    return (
      <ActionIcon
        component="a"
        href={affordance.href}
        variant={onMedia ? 'transparent' : 'subtle'}
        size="xl"
        aria-label={label}
        data-gds-active={affordance.active ? 'true' : undefined}
        style={{ ...mediaStyle, ...activeStyle }}
        disabled={affordance.disabled}
      >
        <Icon size="1rem" stroke={1.75} />
      </ActionIcon>
    );
  }

  return (
    <ActionIcon
      variant={onMedia ? 'transparent' : 'subtle'}
      size="xl"
      aria-label={label}
      aria-pressed={affordance.active}
      onClick={affordance.onClick}
      data-gds-active={affordance.active ? 'true' : undefined}
      style={{ ...mediaStyle, ...activeStyle }}
      disabled={affordance.disabled}
    >
      <Icon size="1rem" stroke={1.75} />
    </ActionIcon>
  );
}

const highlightStyle: CSSProperties = { color: 'var(--gds-listing-highlight, var(--gds-text-primary, var(--mantine-color-text)))' };

function ListingProgress({ progress, compact, ids }: { progress: ListingCardProgress; compact: boolean; ids: { value: string; detail: string } }) {
  const { t, locale } = useGdsTranslation();
  const max = progress.max ?? 100;
  const value = Math.min(Math.max(progress.value, 0), max);
  const valueText =
    progress.valueText ??
    (progress.max === undefined
      ? new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(value / 100)
      : t('gds.listingCard.progressValue', "{value} of {max}")
          .replace('{value}', () => new Intl.NumberFormat(locale).format(value))
          .replace('{max}', () => new Intl.NumberFormat(locale).format(max)));

  return (
    <Stack gap="text-gap-tight" data-gds-listing-progress="">
      {/* The meter announces the label and the value. */}
      <Group id={ids.value} justify="space-between" gap="inline-gap-tight" wrap="nowrap" aria-hidden="true">
        <Text component="span" size="sm" c="dimmed">{progress.label}</Text>
        <Text component="span" size="sm" fw={500}>{valueText}</Text>
      </Group>
      <GdsMeter value={value} max={max} label={progress.label} valueText={valueText} size="sm" />
      {progress.detail && !compact ? (
        <Text component="div" id={ids.detail} size="xs" c="dimmed">{progress.detail}</Text>
      ) : null}
    </Stack>
  );
}

/**
 * Governed "Pick" overlay badge: a pill on a dark scrim, star glyph plus label, rendered inside
 * the media tile's top-left corner. The scrim guarantees legibility over arbitrary media —
 * consumer-supplied photo or the generated fallback alike.
 */
const mediaPillStyle: CSSProperties = {
  width: 'fit-content',
  borderRadius: 'var(--gds-radius-pill)',
  backgroundColor: 'var(--gds-badge-pick-bg, color-mix(in srgb, var(--gds-bg-inverse) 80%, transparent))',
  color: 'var(--gds-text-on-inverse, var(--mantine-color-white))',
  fontSize: `${GDS_LISTING_PICK_BADGE_FONT_SIZE_PX}px`,
  lineHeight: `${GDS_LISTING_PICK_BADGE_LINE_HEIGHT_PX}px`,
  fontWeight: 700,
  paddingBlock: `${GDS_LISTING_PICK_BADGE_PADDING_BLOCK_PX}px`,
  paddingInline: `${GDS_LISTING_PICK_BADGE_PADDING_INLINE_PX}px`,
};

function ListingPickBadge({
  config,
  defaultLabel,
}: {
  config: boolean | ListingCardPickBadge;
  defaultLabel: string;
}) {
  const override = typeof config === 'object' ? config : undefined;
  const label = override?.label ?? defaultLabel;
  const ariaLabel = override?.ariaLabel ?? (typeof label === 'string' ? label : defaultLabel);

  return (
    <Group
      gap="text-gap-tight"
      wrap="nowrap"
      align="center"
      role="group"
      aria-label={ariaLabel}
      data-gds-listing-pick-badge
      style={mediaPillStyle}
    >
      <GdsIcons.Star size={GDS_LISTING_PICK_BADGE_ICON_PX} stroke={1.75} fill="currentColor" aria-hidden="true" />
      <span>{label}</span>
    </Group>
  );
}

/**
 * Governed listing/result card for search, catalog, and recommendation surfaces:
 * media, title with an optional eyebrow and highlight, description, metadata rows,
 * progress, a status badge, price/rating, an optional match
 * `score` and "why this fits" `reason` region, and up to
 * {@link MAX_LISTING_CARD_ACTIONS} footer affordances plus save/share actions.
 * Honors the shared card contract (`size`/`density`/`variant`/`interactiveMode`)
 * and supports an optional flip-to-reveal back face via `revealContent`.
 *
 * `featured`/`selected` render an identical ring surface treatment (1px accent border, featured
 * ring, elevated shadow) — never a hover-lift, so selection always reads as a persistent ring,
 * not a transient transform.
 */
export function ListingCard({
  title,
  href,
  eyebrow,
  highlight,
  description,
  status,
  progress,
  image,
  imageAlt,
  mediaSeed,
  mediaRatio = '4:3',
  metadata = [],
  featured = false,
  selected = false,
  sponsoredDisclosure,
  price,
  rating,
  ratingLabel: ratingLabelProp,
  primaryAction,
  reason,
  reasonLabel: reasonLabelProp,
  score,
  actions,
  mediaOverlay: mediaOverlayProp,
  mediaAffordance,
  pickBadge,
  saveAction,
  saved = false,
  shareAction,
  compact = false,
  size = 'md',
  density = 'comfortable',
  variant = 'default',
  interactiveMode = 'none',
  revealContent,
  onSurfaceActivate,
  defaultFlipped = false,
}: ListingCardProps) {
  const { t } = useGdsTranslation();
  const ratingLabel = ratingLabelProp ?? t('gds.listingCard.ratingLabel', "Rating");
  const reasonLabel = reasonLabelProp ?? t('gds.listingCard.reasonLabel', "Why this fits");
  const featuredLabel = t('gds.listingCard.featuredLabel', "Featured");
  const pickLabel = t('gds.listingCard.pickLabel', "Pick");

  const slotId = useId();
  const [flipped, setFlipped] = useState(defaultFlipped);
  const resolvedActions = resolveCardActions(actions);
  const contract = resolveGdsCardContract({ compact, size, density, variant });
  const resolvedSaveAction =
    saveAction && mediaAffordance?.action !== saveAction.action ? { ...saveAction, active: saveAction.active ?? saved } : undefined;
  const resolvedMediaAffordance =
    mediaAffordance?.action === 'save' ? { ...mediaAffordance, active: mediaAffordance.active ?? saved } : mediaAffordance;
  const cardPadding = contract.padding;
  const isInteractive = interactiveMode !== 'none';
  const isFlipMode = interactiveMode === 'flip' && Boolean(revealContent);
  const isRowTile = contract.mediaPlacement === 'left';
  const emphasized = featured || selected;
  const titleContent =
    href && typeof title === 'string' && interactiveMode === 'none' ? (
      <Text component="a" href={href} inherit td="none">
        {title}
      </Text>
    ) : (
      title
    );

  const activateSurface = (event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>) => {
    if (isNestedInteractiveTarget(event.target, event.currentTarget)) {
      return;
    }

    if (isFlipMode) {
      setFlipped((current) => !current);
      onSurfaceActivate?.();
      return;
    }

    if (interactiveMode === 'surface-button') {
      onSurfaceActivate?.();
      return;
    }

    if (interactiveMode === 'surface-link' && href) {
      onSurfaceActivate?.();
      if (typeof window !== 'undefined') {
        window.location.assign(href);
      }
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!isInteractive || isNestedInteractiveTarget(event.target, event.currentTarget)) {
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activateSurface(event);
    }
  };

  const titleText = typeof title === 'string' ? title : undefined;
  const surfaceLabel = typeof title === 'string' ? title : t('gds.listingCard.untitled', "Listing");
  const frontFace = !(isFlipMode && flipped);
  const describedBy = [
    status && `${slotId}-status`,
    eyebrow && `${slotId}-eyebrow`,
    highlight && `${slotId}-highlight`,
    progress && `${slotId}-progress`,
    progress?.detail && contract.density !== 'compact' && `${slotId}-progress-detail`,
  ].filter(Boolean).join(' ');
  const interactiveProps = isInteractive
    ? {
        role: interactiveMode === 'surface-link' ? 'link' : 'button',
        tabIndex: 0,
        onClick: activateSurface,
        onKeyDown: handleKeyDown,
        'aria-expanded': isFlipMode ? flipped : undefined,
        'aria-current': selected && interactiveMode === 'surface-link' ? ('true' as const) : undefined,
        'aria-label': isFlipMode ? t('gds.listingCard.toggleDetails', "Toggle details for {title}").replace('{title}', () => surfaceLabel) : surfaceLabel,
        'aria-describedby': (frontFace && describedBy) || undefined,
      }
    : {};

  // Same seed/title resolution the fallback thumbnail has always used (regression-pinned).
  const mediaSeedValue = mediaSeed ?? href ?? imageAlt ?? (typeof title === 'string' ? title : 'gds-listing');
  const fallbackTitle = typeof title === 'string' ? title : (imageAlt ?? t('gds.listingCard.untitled', "Listing"));
  const mediaContent =
    image ?? (
      <ListingImageFallback
        // The row tile is a fixed square frame; the fallback fills it edge to edge rather than
        // rendering at the card's own (possibly non-square) mediaRatio and letterboxing.
        mediaRatio={isRowTile ? '1:1' : mediaRatio}
        seed={mediaSeedValue}
        title={fallbackTitle}
      />
    );

  const mediaOverlay = typeof mediaOverlayProp === 'string' && mediaOverlayProp ? <Box style={mediaPillStyle}>{mediaOverlayProp}</Box> : mediaOverlayProp;
  const pickBadgeElement = pickBadge ? <ListingPickBadge config={pickBadge} defaultLabel={pickLabel} /> : null;

  // Pick badge and mediaOverlay share one top-left stack (badge first) when both are present;
  // an overlay-only card keeps its original standalone wrapper exactly (issue 679 invariant).
  const topLeftOverlay = pickBadgeElement ? (
    <Box
      style={{
        position: 'absolute',
        insetBlockStart: `${GDS_LISTING_PICK_BADGE_INSET_PX}px`,
        insetInlineStart: `${GDS_LISTING_PICK_BADGE_INSET_PX}px`,
        zIndex: 1,
      }}
    >
      {mediaOverlay ? (
        <Stack gap="stack-gap-xtight">
          {pickBadgeElement}
          {mediaOverlay}
        </Stack>
      ) : (
        pickBadgeElement
      )}
    </Box>
  ) : mediaOverlay ? (
    <Box style={{ position: 'absolute', top: 'var(--mantine-spacing-xs)', insetInlineStart: 'var(--mantine-spacing-xs)', zIndex: 1 }}>
      {mediaOverlay}
    </Box>
  ) : null;

  const affordanceOverlay = resolvedMediaAffordance ? (
    <Box style={{ position: 'absolute', top: 0, insetInlineEnd: 0, zIndex: 1 }}>
      <ListingAffordance affordance={resolvedMediaAffordance} title={titleText} />
    </Box>
  ) : null;

  const hasMediaOverlayContent = Boolean(mediaOverlay || mediaAffordance || pickBadge);

  const mediaBlock = isRowTile ? (
    <Box
      data-gds-listing-row-tile
      style={{
        position: 'relative',
        flex: `0 0 ${GDS_LISTING_TILE_SIZE_PX}px`,
        width: GDS_LISTING_TILE_SIZE_PX,
        height: GDS_LISTING_TILE_SIZE_PX,
        overflow: 'hidden',
        borderRadius: 'var(--gds-radius-thumbnail)',
      }}
    >
      {mediaContent}
      {topLeftOverlay}
      {affordanceOverlay}
    </Box>
  ) : hasMediaOverlayContent ? (
    // Positioned wrapper only when something is actually overlaid, so a card without
    // overlays keeps its previous DOM exactly (issue 679).
    <Box style={{ position: 'relative' }}>
      {mediaContent}
      {topLeftOverlay}
      {affordanceOverlay}
    </Box>
  ) : (
    mediaContent
  );

  const hasPrice = price !== undefined && price !== null && price !== '' && price !== false;
  const footerAction = resolvedActions ? null : primaryAction;
  const hasFooter = Boolean(hasPrice || rating || score || resolvedSaveAction || shareAction || footerAction || isFlipMode);
  // Nothing stands beside the action, so it takes the width.
  const fillAction = Boolean(footerAction && !hasPrice && !rating && !score && !isFlipMode);

  const featuredBadge = featured ? (
    <Badge
      variant="light"
      style={{
        color: 'var(--gds-brand-accent-tint-fg, var(--gds-brand-accent-action, var(--gds-vibe-accent, var(--mantine-primary-color-filled))))',
        backgroundColor: 'var(--gds-brand-accent-tint, var(--mantine-color-default-hover))',
      }}
    >
      {featuredLabel}
    </Badge>
  ) : null;
  const statusBadge = status ? (
    <Box component="span" id={`${slotId}-status`} data-gds-listing-status="">
      <GdsBadge tone={status.tone ?? 'neutral'} icon={status.icon} label={status.label} />
    </Box>
  ) : null;

  const contentItems = (
    <>
      {(featured || status || sponsoredDisclosure) ? (
        <Group justify="space-between" gap="inline-gap-tight" wrap="wrap">
          {featuredBadge && statusBadge ? (
            <Group gap="inline-gap-xtight" wrap="wrap">
              {featuredBadge}
              {statusBadge}
            </Group>
          ) : (
            featuredBadge ?? statusBadge ?? <span />
          )}
          {sponsoredDisclosure ? (
            <Text size="xs" c="dimmed">
              {sponsoredDisclosure}
            </Text>
          ) : null}
        </Group>
      ) : null}

      <Stack gap="text-gap-tight">
        {eyebrow ? (
          <Text component="div" id={`${slotId}-eyebrow`} data-gds-listing-eyebrow="" size="xs" c="var(--gds-text-meta, var(--mantine-color-dimmed))" lineClamp={1}>
            {eyebrow}
          </Text>
        ) : null}
        <GdsTitle order={contract.titleOrder} lineClamp={2}>
          {titleContent}
        </GdsTitle>
        {highlight ? (
          <Text component="div" id={`${slotId}-highlight`} data-gds-listing-highlight="" fw={700} lineClamp={2} style={highlightStyle}>
            {highlight}
          </Text>
        ) : null}
        {description ? (
          <Text size="sm" c="dimmed" lineClamp={contract.descriptionClamp}>
            {description}
          </Text>
        ) : null}
      </Stack>

      {metadata.length ? (
        <Stack gap="stack-gap-xtight">
          {metadata.map((item) => (
            <Group key={item.id} justify="space-between" align="flex-start" gap="inline-gap-tight" wrap="nowrap">
              <Group gap="inline-gap-xtight" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
                {item.icon ? <Box component="span" display="contents" aria-hidden="true">{item.icon}</Box> : null}
                <Text size="sm" c={item.tone ? toneColorMap[item.tone] : 'dimmed'} lineClamp={1}>
                  {item.label}
                </Text>
              </Group>
              {item.value ? (
                <Text size="sm" fw={500} ta="right">
                  {item.value}
                </Text>
              ) : null}
            </Group>
          ))}
        </Stack>
      ) : null}

      {progress ? (
        <ListingProgress progress={progress} compact={contract.density === 'compact'} ids={{ value: `${slotId}-progress`, detail: `${slotId}-progress-detail` }} />
      ) : null}

      {reason ? (
        <Stack gap="text-gap-tight" role="group" aria-label={reasonLabel}>
          <Text size="xs" c="dimmed" data-gds-text-role="overline">
            {reasonLabel}
          </Text>
          {reason}
        </Stack>
      ) : null}

      {hasFooter ? (
      <Group justify="space-between" align="center" gap="inline-gap-tight" wrap="wrap">
        {fillAction ? null : (
        <Stack gap="text-gap-xtight" data-gds-listing-price="" style={{ minWidth: 0, flexGrow: 1 }}>
          {hasPrice ? (
            <Text
              fw={700}
              size={contract.size === 'xs' || contract.size === 'sm' ? 'md' : 'lg'}
              style={{ color: 'var(--gds-price, var(--gds-brand-accent-action, var(--gds-vibe-accent, var(--mantine-primary-color-filled))))' }}
            >
              {price}
            </Text>
          ) : null}
          {rating ? (
            <Group gap="text-gap-tight" wrap="nowrap" aria-label={ratingLabel}>
              <GdsIcons.Star
                size="1rem"
                stroke={1.75}
                fill="currentColor"
                style={{ color: 'var(--gds-star, var(--gds-brand-accent-action, var(--gds-vibe-accent, var(--mantine-primary-color-filled))))' }}
              />
              <Text size="sm" fw={600} style={{ color: 'var(--gds-star, var(--gds-brand-accent-action, var(--gds-vibe-accent, var(--mantine-primary-color-filled))))' }}>
                {rating}
              </Text>
            </Group>
          ) : null}
        </Stack>
        )}

        {score ? <Group gap="inline-gap-xtight" wrap="nowrap">{score}</Group> : null}

        <Group gap="inline-gap-xtight" wrap="nowrap" justify="flex-end" style={fillAction ? { flex: 1 } : { marginInlineStart: 'auto' }}>
          {resolvedSaveAction ? <ListingAffordance affordance={resolvedSaveAction} title={titleText} /> : null}
          {shareAction ? <ListingAffordance affordance={shareAction} title={titleText} /> : null}
          {footerAction ? <Box component="span" display="contents" data-gds-primary-action-slot={fillAction ? 'fill' : ''}>{footerAction}</Box> : null}
          {isFlipMode ? <Text size="xs" c="dimmed">{t('gds.listingCard.revealHint', "Press Enter or Space to reveal details.")}</Text> : null}
        </Group>
      </Group>
      ) : null}

      {resolvedActions ? (
        <Group gap="inline-gap-tight" wrap="wrap" role="group" aria-label={t('gds.listingCard.actions', "Listing actions")}>
          {resolvedActions.map((action, index) => (
            // eslint-disable-next-line react/no-array-index-key
            <span key={index}>{action}</span>
          ))}
        </Group>
      ) : null}
    </>
  );

  return (
    <Card
      withBorder
      padding={cardPadding}
      {...contract.dataAttributes}
      data-gds-listing-card
      data-gds-card-interactive-mode={interactiveMode}
      data-gds-card-flipped={isFlipMode ? String(flipped) : undefined}
      data-gds-listing-featured={featured ? 'true' : undefined}
      data-gds-listing-selected={selected ? 'true' : undefined}
      style={{
        background: 'var(--gds-bg-card, var(--gds-vibe-surface, var(--mantine-color-body)))',
        borderColor: 'var(--gds-border-card, var(--gds-vibe-border, var(--mantine-color-default-border)))',
        ...(isInteractive ? { cursor: 'pointer', transition: 'transform var(--gds-motion-duration-fast) var(--gds-motion-ease-standard), box-shadow var(--gds-motion-duration-fast) var(--gds-motion-ease-standard)' } : {}),
        // Emphasis is a ring, never a lift: no transform is set here, in any state.
        ...(emphasized
          ? {
              borderColor: 'var(--gds-listing-featured-border, var(--gds-brand-accent-action, var(--gds-vibe-accent, var(--mantine-primary-color-filled))))',
              boxShadow: 'var(--gds-ring-featured, 0 0 0 3px color-mix(in srgb, var(--gds-vibe-accent) 14%, transparent)), var(--gds-elevation-panel)',
            }
          : {}),
      }}
      {...interactiveProps}
    >
      <Stack gap={contract.gap}>
        {isFlipMode && flipped ? (
          revealContent
        ) : isRowTile ? (
          <Group gap={contract.gap} wrap="nowrap" align="flex-start" data-gds-listing-row>
            {mediaBlock}
            <Stack gap={contract.gap} style={{ minWidth: 0, flex: 1 }}>
              {contentItems}
            </Stack>
          </Group>
        ) : (
          <>
            {mediaBlock}
            {contentItems}
          </>
        )}
      </Stack>
    </Card>
  );
}
