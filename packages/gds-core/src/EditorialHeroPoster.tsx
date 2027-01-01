import type { CSSProperties, ReactNode } from 'react';
import { Skeleton } from '@mantine/core';
import { AccentPanel } from './AccentPanel';
import type { EditorialHeroProps } from './EditorialHero';
import { GdsPageTitle } from './GdsExampleScope.client';
import { gdsLongestWord } from './poster-text';

/** Round mark on the media side of a poster hero, such as a product count. */
export interface EditorialHeroBadge {
  /** Short main text, such as `12`. */
  value: ReactNode;
  /** What the value counts, on a second line. */
  label?: ReactNode;
  /** Ring around the badge in the colour of its text. Defaults to `true`. */
  outline?: boolean;
}

type PosterProps = Omit<EditorialHeroProps, 'actions'> & { actions: NonNullable<EditorialHeroProps['actions']> };

function PosterSkeleton() {
  return (
    <div data-gds-poster-copy="" aria-hidden>
      <Skeleton height="var(--gds-font-size-sm)" width="30%" radius="var(--gds-radius-badge)" />
      <Skeleton height="var(--gds-control-height-xl)" width="90%" radius="var(--gds-radius-md)" />
      <Skeleton height="var(--gds-control-height-xl)" width="70%" radius="var(--gds-radius-md)" />
      <Skeleton height="var(--gds-control-height-md)" width="40%" radius="var(--gds-radius-button)" />
    </div>
  );
}

function PosterAction({ action, variant }: { action: PosterProps['actions'][number]; variant: string }) {
  const off = Boolean(action.disabled || action.loading);
  const shared = { 'data-gds-poster-action': variant, 'data-gds-fixed-tone': '', 'aria-busy': action.loading || undefined };
  if (action.href && !off) return <a {...shared} href={action.href} onClick={action.onClick}>{action.label}</a>;
  if (action.href) return <a {...shared} role="link" aria-disabled="true">{action.label}</a>;
  return <button {...shared} type="button" onClick={action.onClick} disabled={off}>{action.label}</button>;
}

/** The `poster` layout of {@link EditorialHeroProps}. */
export function EditorialHeroPoster({
  eyebrow, title, description, actions, meta = [], media, mediaAlt, mediaPosition = 'right', mediaFit = 'natural',
  align = 'start', compact = false, loading = false, error, tone = 'inverse', badge, classNames,
}: PosterProps) {
  const side = Boolean(media || badge || error || loading);
  const longest = typeof title === 'string' ? gdsLongestWord(title) : 8;
  let primary = false;
  return (
    <section
      data-gds-poster={tone}
      data-gds-fixed-tone=""
      data-side={side ? mediaPosition : 'none'}
      data-align={align}
      data-compact={compact || undefined}
      aria-busy={loading || undefined}
      className={classNames?.root}
      style={{ '--gds-poster-word': longest } as CSSProperties}
    >
      <div data-gds-poster-body="">
        <div data-gds-poster-text="" className={classNames?.content}>
          {loading ? <PosterSkeleton /> : (
            <div data-gds-poster-copy="">
              {eyebrow ? <p data-gds-poster-eyebrow="" data-gds-fixed-tone="">{eyebrow}</p> : null}
              <GdsPageTitle data-gds-poster-title="" data-gds-fixed-tone="" c="inherit">{title}</GdsPageTitle>
              {description ? <div data-gds-poster-description="">{description}</div> : null}
              {actions.length ? (
                <div data-gds-poster-actions="" className={classNames?.actions}>
                  {actions.slice(0, 3).map((action, index) => {
                    const requested = action.variant ?? (index === 0 ? 'primary' : 'secondary');
                    const variant = requested === 'primary' && primary ? 'secondary' : requested;
                    primary ||= variant === 'primary';
                    return <PosterAction key={`${action.label}-${index}`} action={action} variant={variant} />;
                  })}
                </div>
              ) : null}
              {meta.length ? (
                <ul data-gds-poster-meta="" className={classNames?.meta}>
                  {meta.map((item) => <li key={item.id}>{item.icon}{item.label}</li>)}
                </ul>
              ) : null}
            </div>
          )}
        </div>
        {side ? (
          <div data-gds-poster-side="">
            {error ? (
              <div data-gds-poster-media="natural"><AccentPanel tone="red" variant="soft-outline">{error}</AccentPanel></div>
            ) : media && !loading ? (
              <figure data-gds-poster-media={mediaFit} aria-label={mediaAlt} className={classNames?.media}>{media}</figure>
            ) : null}
            {badge && !loading ? (
              <p data-gds-poster-badge={badge.outline === false ? 'plain' : ''} data-gds-fixed-tone="">
                <span data-gds-poster-badge-value="">{badge.value}</span>
                {badge.label ? <> <span>{badge.label}</span></> : null}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
