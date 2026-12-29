// Names the manifest entries that used to allow a violation and no longer change the result.

export const GDS_ISSUES = 'https://github.com/sovereignsquad/general-design-system/issues';

/** What to do about a violation; every failing report ends with it. */
export const ALIGNMENT_ROUTE = `Use the GDS part or token the finding names. Set a brand choice in the theme, through the GDS theme API. Open a GDS issue (${GDS_ISSUES}) when GDS cannot meet the requirement.`;

const list = (value) => (Array.isArray(value) ? value : []);

/** `{ field, entry, scope }` for each exception, baseline and switch the check ignores. */
export function supersededEntries(manifest) {
  const compliance = manifest?.compliance ?? {};
  return [
    ...list(manifest?.approvedExceptions).map((exception) => ({
      field: 'approvedExceptions',
      entry: String(exception?.surface ?? 'unnamed entry'),
      scope: [...list(exception?.scope), ...list(exception?.allowImports)].map(String),
    })),
    ...list(compliance.approvedTemporaryExceptions).map((entry) => ({ field: 'compliance.approvedTemporaryExceptions', entry: String(entry), scope: [] })),
    ...(compliance.rawCssValues?.baseline ? [{ field: 'compliance.rawCssValues.baseline', entry: String(compliance.rawCssValues.baseline), scope: [] }] : []),
    ...(compliance.rawCssValues?.enabled === false ? [{ field: 'compliance.rawCssValues.enabled', entry: 'false', scope: [] }] : []),
    ...(compliance.strictMode === false ? [{ field: 'compliance.strictMode', entry: 'false', scope: [] }] : []),
  ];
}

/** One `exception-without-effect` warning per superseded entry. */
export const findSupersededEntries = (manifest) => supersededEntries(manifest).map(({ field, entry, scope }) => ({
  rule: 'exception-without-effect',
  severity: 'warn',
  file: field,
  message: `"${entry}"${scope.length ? ` (${scope.join(', ')})` : ''} no longer allows a violation. Fix what this check reports, then remove the entry.`,
}));
