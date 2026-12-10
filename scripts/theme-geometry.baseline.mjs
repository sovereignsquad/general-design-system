// Known failures of verify:theme-geometry-runtime, each owned by the issue that removes it.
//
// A failure not listed here fails the gate. A listed entry that no longer fails anywhere also
// fails the gate, so an entry is deleted in the change that fixes it. `scopes` is a list of
// preset ids and `canary`, or '*' for every scope where the check fails, or an object of such
// lists keyed by @mantine/core major version when the versions render differently.

export const THEME_GEOMETRY_KNOWN_FAILURES = [
  { check: 'control.button.xs', scopes: '*', issue: 1070 },
  { check: 'control.button.sm', scopes: '*', issue: 1070 },
  { check: 'control.button.md', scopes: '*', issue: 1070 },
  { check: 'control.button.lg', scopes: '*', issue: 1070 },
  { check: 'control.button.xl', scopes: '*', issue: 1070 },
  { check: 'control.input.xs', scopes: '*', issue: 1070 },
  { check: 'control.input.sm', scopes: '*', issue: 1070 },
  { check: 'control.input.md', scopes: '*', issue: 1070 },
  { check: 'control.input.lg', scopes: '*', issue: 1070 },
  { check: 'control.input.xl', scopes: '*', issue: 1070 },
  { check: 'type.family.body', scopes: ['canary'], issue: 1073 },
  { check: 'type.family.display', scopes: ['canary'], issue: 1073 },
  { check: 'layout.header', scopes: '*', issue: 1072 },
  { check: 'radius.role.button', scopes: ['partner-discovery', 'linen'], issue: 1074 },
  { check: 'radius.role.input', scopes: { 7: ['partner-discovery', 'meadow', 'linen'], 9: ['partner-discovery'] }, issue: 1074 },
  { check: 'radius.role.card', scopes: ['partner-discovery'], issue: 1074 },
  { check: 'identity', scopes: '*', issue: 1074 },
];
