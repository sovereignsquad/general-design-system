# Client Upgrade Prompt

## What this is

Use this for every product team migrating to the current stable `7.15.0` GDS adoption-platform release.

## Copy/paste message for 7.15.0 after publish verification

Team, we completed the GDS upgrade to the 7.15.0 adoption platform release.

- GDS installs from npmjs.com with no `.npmrc` entry and no token. If your `.npmrc` has `@sovereignsquad:registry=https://npm.pkg.github.com` and the matching `_authToken` line from an earlier setup, remove both (and the CI and deployment-host token settings that only GDS needed) unless your organization requires the authenticated GitHub Packages mirror; see INSTALLATION_GUIDE.md "Switching an existing app from GitHub Packages to npmjs.com".
- Update dependencies:
  - `@sovereignsquad/gds@7.15.0`
  - `@sovereignsquad/gds-eslint-config@7.15.0` (dev)
  - `@sovereignsquad/gds-compliance@7.15.0` (dev)
- If you use granular packages, keep every GDS package on the same version:
  - `@sovereignsquad/gds-theme@7.15.0`
  - `@sovereignsquad/gds-core@7.15.0`
  - `@sovereignsquad/gds-admin@7.15.0`
- Install Mantine peers normally; do not force peer resolution.
- Import the stylesheet as `@sovereignsquad/gds/styles.css` (and `dates.css` for date components) if you install the umbrella; releases up to `7.4.1` export it only from `@sovereignsquad/gds-theme`.
- Keep the App Router split:
  - `app/layout.tsx` owns `ColorSchemeScript`
  - `app/providers.tsx` is the only client boundary mounting `GdsProvider`
- Delete `'use client'` files that only re-export a GDS `/client` entry: a Server Component imports from `/client` directly (INSTALLATION_GUIDE.md "Server Components").
- Replace local mirror/theme wrappers with approved GDS lanes:
  - `gdsTheme`
  - `gdsDarkPublicTheme`
  - `gdsFlatSurfaceTheme`
  - `gdsEditorialPublicTheme`
  - `createPublicBrandTheme(...)`
- Remove `extendGdsTheme(...)` from consumer-owned code paths.
- Replace local shell/navigation/action/card/detail wrappers with shipped GDS primitives.
- Run:
  - `npm run build`
  - `npm run test:run`
  - `gds-compliance check --manifest ./gds-adoption.json`

Do not start this migration until the GDS release owner confirms `npm run verify:published` passed for all <!-- gds:count:packages-word -->seven<!-- /gds:count --> packages.

### References

- Install and migration docs: https://sovereignsquad.github.io/general-design-system/install
- Governance and strict-mode rules: https://sovereignsquad.github.io/general-design-system/governance
- Pattern coverage and runtime examples: https://sovereignsquad.github.io/general-design-system/patterns
- Theme governance reference: https://github.com/sovereignsquad/general-design-system/blob/main/THEME_GOVERNANCE.md

### When an issue appears

- If migration fails, keep `strictMode` false until the exception is resolved.
- Add a narrow exception in `gds-adoption.json` with a clear owner/review date/exit condition.
- Remove the exception as soon as the canonical surface is adopted.
