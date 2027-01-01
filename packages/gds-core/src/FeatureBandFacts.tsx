import type { FeatureBandItem } from './FeatureBand';

/** The `facts` variant of `FeatureBand`: terms and values on one dark or brand band. */
export function FeatureBandFacts({ items, columns, tone, label }: { items: FeatureBandItem[]; columns?: number; tone: 'inverse' | 'brand'; label: string }) {
  return (
    <section data-gds-facts={tone} data-columns={columns ?? Math.min(4, Math.max(2, items.length))} data-gds-fixed-tone="" aria-label={label}>
      <dl>
        {items.map((item) => (
          <div key={item.id}>
            <dt>
              {item.icon ? <span aria-hidden="true">{item.icon}</span> : null}
              <div>{item.title}</div>
            </dt>
            {item.description ? <dd>{item.description}</dd> : null}
            {item.meta ? <dd>{item.meta}</dd> : null}
          </div>
        ))}
      </dl>
    </section>
  );
}
