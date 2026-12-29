# @sovereignsquad/gds-compliance

Adoption enforcement for apps built on the General Design System (GDS): checks a consumer repository against its `gds-adoption.json` manifest and fails on every hand-written value, override, internal selector, direct Mantine or icon import and local control. There is no exception, baseline or switch ([the rule](https://github.com/sovereignsquad/general-design-system/blob/main/GOVERNANCE_AND_ADOPTION.md#full-alignment-rule)).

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

The check reads script, stylesheets, HTML pages and web app manifests. It skips git-ignored files, nested repositories, Python virtualenvs and tests. `compliance.ignorePaths` leaves out tests, generated output and vendored files; a file the interface uses is checked anyway.

`validate-manifest` checks the manifest against the packaged `gds-adoption.schema.json`; `check` also scans the repository.

Commands, rules, limits and the manifest contract: https://github.com/sovereignsquad/general-design-system/blob/main/COMPLIANCE_TOOLKIT.md

## License

MIT. See https://github.com/sovereignsquad/general-design-system/blob/main/LICENSE.
