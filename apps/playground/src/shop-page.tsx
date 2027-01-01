import { useState } from 'react';
import {
  BodyText,
  Button,
  EditorialHero,
  FeatureBand,
  GdsDocumentTitle,
  GdsDocumentTitleProvider,
  GdsGrid,
  GdsInlineLink,
  GdsProductArt,
  GdsProductArtGroup,
  InlineEmphasis,
  PageBand,
  ProductCard,
  PublicShell,
  PublicSiteFooter,
  SectionTitle,
} from '@sovereignsquad/gds-core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { getSiteRouteLabel } from './site-copy';
import { useSitePhrase } from './site-phrase-translation';
import { publicSiteRoutes } from './site-routes';

const LIVE_PROOFS = publicSiteRoutes.find((route) => route.id === 'live-proofs')!;

const PRODUCTS = [
  { name: 'Fig jam', shape: 'jar' as const, tone: 'brand' as const, category: 'Pantry', detail: '220 g', price: '€7', description: 'Ripe figs with a little lemon.' },
  { name: 'Olive oil', shape: 'bottle' as const, tone: 'inverse' as const, category: 'Pantry', detail: '500 ml', price: '€14', description: 'Pressed within a day of the harvest. Fresh and slightly bitter, for salads, soups and bread.' },
  { name: 'Dark chocolate', shape: 'bar' as const, tone: 'accent' as const, category: 'Snack', detail: '90 g', price: '€5', description: 'Cocoa and cane sugar, nothing else.' },
];
const BRAND = 'Harbour Pantry';

/** The front page of a shop, built from GDS parts alone. */
export function ShopPage() {
  const { locale } = useGdsTranslation();
  const phrase = useSitePhrase(locale);
  const [basket, setBasket] = useState<string[]>([]);
  return (
    <GdsDocumentTitleProvider suffix="General Design System">
      <GdsDocumentTitle title="Shop Page" />
      <PublicShell
        brand={<InlineEmphasis>{BRAND}</InlineEmphasis>}
        hero={(
          <>
            <EditorialHero
              layout="poster"
              eyebrow={BRAND}
              title={phrase('Pantry goods worth waiting for')}
              description="Small batches from makers we know by name, packed on the day they leave."
              actions={[{ label: 'Shop now', href: '#products' }]}
              media={<GdsProductArtGroup products={PRODUCTS.map(({ name, shape, tone, detail }) => ({ name: phrase(name), shape, tone, detail, eyebrow: phrase(BRAND) }))} />}
              badge={{ value: PRODUCTS.length, label: 'Products', outline: false }}
            />
            <FeatureBand
              variant="facts"
              ariaLabel="Shop facts"
              items={[
                { id: 'delivery', title: 'Delivery', description: 'Every Tuesday and Friday' },
                { id: 'pickup', title: 'Pick-up point', description: 'Harbour Market, stall 4' },
              ]}
            />
          </>
        )}
        footer={(
          <PublicSiteFooter tone="inverse" meta="This shop is an example. Nothing is for sale.">
            <GdsInlineLink href={`/general-design-system${LIVE_PROOFS.path}`}>{getSiteRouteLabel(LIVE_PROOFS.id, LIVE_PROOFS.label, locale)}</GdsInlineLink>
          </PublicSiteFooter>
        )}
      >
        <SectionTitle id="products">Fresh this week</SectionTitle>
        <GdsGrid columns="auto-fit" minColumnWidth="aside" gap="md">
          {PRODUCTS.map(({ name, shape, tone, category, detail, price, description }) => (
            <ProductCard
              key={name}
              eyebrow={category}
              title={name}
              description={description}
              media={<GdsProductArt framed decorative name={phrase(name)} shape={shape} tone={tone} detail={detail} eyebrow={phrase(BRAND)} />}
              mediaFit="edge"
              metadata={[{ label: 'Price', value: price }]}
              primaryAction={(
                <Button disabled={basket.includes(name)} onClick={() => setBasket((current) => [...current, name])}>
                  {basket.includes(name) ? 'In your basket' : 'Add to basket'}
                </Button>
              )}
            />
          ))}
        </GdsGrid>
        <PageBand
          eyebrow="Gift"
          title="A gift box from the harbour"
          description="Three products of your choice, packed by hand."
        >
          <BodyText>Order by Thursday and it leaves on Friday.</BodyText>
        </PageBand>
      </PublicShell>
    </GdsDocumentTitleProvider>
  );
}
