import type { AriaRole, ElementType, ReactElement, ReactNode } from 'react';
import { Text } from '@mantine/core';
import type { TitleProps } from '@mantine/core';
import { GdsPageTitle, GdsTitle } from './GdsExampleScope.client';

const TextRole = Text as unknown as (props: Record<string, unknown>) => ReactElement;

/** Number of lines a text role can be clamped to. */
export type GdsLineClamp = 1 | 2 | 3 | 4 | 5 | 6;

/** Logical text alignment of a text role; `start` and `end` follow the writing direction. */
export type GdsTextAlign = 'start' | 'center' | 'end';

/**
 * Shared props for every GDS typography role: content plus optional `id`, `className` and `role`.
 * The role sets size, weight, colour and line height, so those props are typed `never`: a spread
 * object that carries one fails to type-check.
 */
export interface GdsTypographyProps {
  children: ReactNode;
  id?: string;
  className?: string;
  /** ARIA role, e.g. `status` for a live text line. */
  role?: AriaRole;
  /** Not accepted: the role sets the size. */
  size?: never;
  /** Not accepted: the role sets the weight. Use `LabelText` or `InlineEmphasis`. */
  fw?: never;
  /** Not accepted: the role sets the colour. Use `MetadataText` for secondary text. */
  c?: never;
  /** Not accepted: the role sets the line height. */
  lh?: never;
  /** Not accepted: use `lineClamp={1}`. */
  truncate?: never;
}

/** Layout of a role that owns a block of text. */
export interface GdsTextBlockProps {
  /**
   * Show at most this many lines and end the last one with an ellipsis. The full text stays in the
   * DOM and is read by assistive technology, so keep anything a sighted reader needs in view.
   */
  lineClamp?: GdsLineClamp;
  /** Text alignment. */
  ta?: GdsTextAlign;
}

/** Whitespace of a role that shows text as somebody typed it. */
export interface GdsPreservedTextProps {
  /** Keep typed line breaks and repeated spaces, for notes and messages. Long lines still wrap. */
  preserveLineBreaks?: boolean;
}

/** Props for the heading roles, adding `order` to set the semantic heading level while keeping the role's visual size. */
export interface GdsTitleRoleProps extends GdsTypographyProps, GdsTextBlockProps {
  order?: TitleProps['order'];
}

/**
 * The page's primary heading, rendered at `h1` visual size. Use exactly one
 * `PageTitle` per route so the document outline and assistive-tech landmark tree
 * have a single top-level heading; use {@link SectionTitle} / {@link CardTitle}
 * for the nested levels beneath it. `order` defaults to a semantic `<h1>` (`<h2>` inside a
 * `GdsExampleScope`) — set it only to correct the heading level while keeping the h1 appearance.
 */
export function PageTitle({ children, id, className, role, order, lineClamp, ta }: GdsTitleRoleProps) {
  if (order === undefined) {
    return (
      <GdsPageTitle id={id} className={className} role={role} size="h1" lh="var(--gds-heading-h1-title-line-height, 1.1)" lineClamp={lineClamp} ta={ta}>
        {children}
      </GdsPageTitle>
    );
  }
  return (
    <GdsTitle id={id} className={className} role={role} order={order} size="h1" lh="var(--gds-heading-h1-title-line-height, 1.1)" lineClamp={lineClamp} ta={ta}>
      {children}
    </GdsTitle>
  );
}

/** Section-level heading rendered at `h2` visual size; defaults to a semantic `<h2>`. Use beneath {@link PageTitle}. */
export function SectionTitle({ children, id, className, role, order = 2, lineClamp, ta }: GdsTitleRoleProps) {
  return (
    <GdsTitle id={id} className={className} role={role} order={order} size="h2" lh="var(--gds-heading-h2-title-line-height, 1.2)" lineClamp={lineClamp} ta={ta}>
      {children}
    </GdsTitle>
  );
}

/** Card or subsection heading rendered at `h4` visual size; defaults to a semantic `<h3>`. */
export function CardTitle({ children, id, className, role, order = 3, lineClamp, ta }: GdsTitleRoleProps) {
  return (
    <GdsTitle id={id} className={className} role={role} order={order} size="h4" lh="var(--gds-heading-h4-title-line-height, 1.25)" lineClamp={lineClamp} ta={ta}>
      {children}
    </GdsTitle>
  );
}

/** Props for the body, metadata and label roles, adding `component` to override the rendered element. */
export interface GdsTextRoleProps extends GdsTypographyProps, GdsTextBlockProps {
  component?: ElementType;
}

/** Props for the inline roles. They style a run of text, so clamping and alignment belong to the containing role. */
export interface GdsInlineTextRoleProps extends Omit<GdsTextRoleProps, keyof GdsTextBlockProps> {
  lineClamp?: never;
  ta?: never;
}

/** A `span` ignores alignment unless it is a block; a clamped element already has its own box. */
function textBlockProps({ lineClamp, ta }: GdsTextBlockProps, component: ElementType) {
  return { lineClamp, ta, display: ta && !lineClamp && component === 'span' ? 'block' : undefined };
}

/** Default body copy: small size with comfortable line height, rendered as a `<p>` by default. */
export function BodyText({ children, id, className, role, component = 'p', lineClamp, ta, preserveLineBreaks }: GdsTextRoleProps & GdsPreservedTextProps) {
  return (
    <TextRole id={id} className={className} role={role} component={component} size="sm" lh={1.55} data-gds-preserve-lines={preserveLineBreaks || undefined} {...textBlockProps({ lineClamp, ta }, component)}>
      {children}
    </TextRole>
  );
}

/** Secondary metadata text: extra-small and dimmed, rendered as a `<span>` by default. */
export function MetadataText({ children, id, className, role, component = 'span', lineClamp, ta }: GdsTextRoleProps) {
  return (
    <TextRole id={id} className={className} role={role} component={component} size="xs" c="dimmed" {...textBlockProps({ lineClamp, ta }, component)}>
      {children}
    </TextRole>
  );
}

/** Inline label text: small and semibold, rendered as a `<span>` by default. */
export function LabelText({ children, id, className, role, component = 'span', lineClamp, ta }: GdsTextRoleProps) {
  return (
    <TextRole id={id} className={className} role={role} component={component} size="sm" fw={600} {...textBlockProps({ lineClamp, ta }, component)}>
      {children}
    </TextRole>
  );
}

/** Inline span that inherits the surrounding type styles, for wrapping a run of text without changing its appearance. */
export function InlineText({ children, id, className, role, component = 'span', preserveLineBreaks }: GdsInlineTextRoleProps & GdsPreservedTextProps) {
  return (
    <TextRole id={id} className={className} role={role} component={component} span inherit data-gds-preserve-lines={preserveLineBreaks || undefined}>
      {children}
    </TextRole>
  );
}

/** Inline emphasis that inherits surrounding styles but bolds the text, rendered as `<strong>` by default. */
export function InlineEmphasis({ children, id, className, role, component = 'strong' }: GdsInlineTextRoleProps) {
  return (
    <TextRole id={id} className={className} role={role} component={component} span inherit fw={700}>
      {children}
    </TextRole>
  );
}
