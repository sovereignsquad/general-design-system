# @sovereignsquad/gds-compliance

Adoption enforcement for apps built on the General Design System (GDS): checks a consumer repository against its `gds-adoption.json` manifest for forbidden imports, raw colors, raw controls and other contract violations, and reports adoption status and exceptions.

## Install

```bash
npm install -D @sovereignsquad/gds-compliance
```

Installs from npmjs.com need no `.npmrc` entry and no token.

## Entry points

- `@sovereignsquad/gds-compliance`: the programmatic API.
- `@sovereignsquad/gds-compliance/gds-adoption.schema.json`: the manifest schema.
- `gds-compliance` command:

```bash
gds-compliance validate-manifest --manifest ./gds-adoption.json
gds-compliance check --manifest ./gds-adoption.json
```

The scan skips git-ignored files, nested repositories, Python virtualenvs and `compliance.ignorePaths`.

`check` warns when a font stack leads with a font that is no Google font, and when a script, stylesheet or HTML file names a Google font server: the app serves the files itself. Both become errors in 8.0.0.

With `compliance.rawCssValues.enabled`, `check` also reads `.css` files for hand-written values, colour literals and `!important`; `gds-compliance update-baseline` records today's findings in a file that only shrinks.

`validate-manifest` checks the manifest against the packaged `gds-adoption.schema.json`; `check` also scans the repository.

Commands, output formats, strict mode and the manifest contract: https://github.com/sovereignsquad/general-design-system/blob/main/COMPLIANCE_TOOLKIT.md

## License

MIT. See https://github.com/sovereignsquad/general-design-system/blob/main/LICENSE.
