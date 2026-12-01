import {
  GdsInline,
  GdsInlineLink,
  PublicBrandFooter,
  ReferenceLinkGrid,
} from '@sovereignsquad/gds-core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { siteFacts } from './generated-site-facts';
import { siteFooterCopy } from './site-footer-copy';
import { getSiteCopy } from './site-copy';

/** The site footer, rendered on every page through DocsShell's footer slot. */
export function SiteFooter() {
  const { locale } = useGdsTranslation();
  const i18n = getSiteCopy(siteFooterCopy, locale);
  return (
    <PublicBrandFooter
      brandTitle="General Design System"
      description={i18n.description}
      actions={(
        <GdsInline gap="md">
          <GdsInlineLink href="/general-design-system/install">{i18n.install}</GdsInlineLink>
          <GdsInlineLink href={siteFacts.repositoryUrl}>GitHub</GdsInlineLink>
          <GdsInlineLink href={siteFacts.npmUrl}>npm</GdsInlineLink>
          <GdsInlineLink href="/general-design-system/releases">Releases</GdsInlineLink>
          <GdsInlineLink href={siteFacts.issuesUrl}>Issues</GdsInlineLink>
          <GdsInlineLink href={`${siteFacts.issuesUrl}/new?template=bug.yml`}>Report a bug</GdsInlineLink>
          <GdsInlineLink href={`mailto:${siteFacts.supportEmail}`}>{siteFacts.supportEmail}</GdsInlineLink>
        </GdsInline>
      )}
      secondary={(
        <ReferenceLinkGrid
          columns={2}
          items={[...i18n.links]}
        />
      )}
      legal={`${siteFacts.license} licence · version ${siteFacts.version}`}
    />
  );
}
