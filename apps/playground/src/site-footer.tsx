import {
  PublicBrandFooter,
  ReferenceLinkGrid,
} from '@sovereignsquad/gds-core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { siteFacts } from './generated-site-facts';
import { siteFooterCopy } from './site-footer-copy';
import { getSiteCopy } from './site-copy';

/** The site footer, rendered on every page through DocsShell's pageFooter slot. */
export function SiteFooter() {
  const { locale } = useGdsTranslation();
  const i18n = getSiteCopy(siteFooterCopy, locale);
  return (
    <PublicBrandFooter
      brandTitle="General Design System"
      description={i18n.description}
      links={[
        { id: 'install', label: i18n.install, href: '/general-design-system/install' },
        { id: 'github', label: 'GitHub', href: siteFacts.repositoryUrl },
        { id: 'npm', label: 'npm', href: siteFacts.npmUrl },
        { id: 'releases', label: 'Releases', href: '/general-design-system/releases' },
        { id: 'issues', label: 'Issues', href: siteFacts.issuesUrl },
        { id: 'bug', label: 'Report a bug', href: `${siteFacts.issuesUrl}/new?template=bug.yml` },
        { id: 'questions', label: 'Questions', href: siteFacts.discussionsUrl },
        { id: 'email', label: siteFacts.supportEmail, href: `mailto:${siteFacts.supportEmail}` },
      ]}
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
