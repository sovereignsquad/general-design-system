// Known failures of verify:theme-geometry-runtime, each owned by the issue that removes it.
//
// A failure not listed here fails the gate. A listed entry that no longer fails anywhere also
// fails the gate, so an entry is deleted in the change that fixes it. `scopes` is a list of
// preset ids and `canary`, or '*' for every scope where the check fails, or an object of such
// lists keyed by @mantine/core major version when the versions render differently.

export const THEME_GEOMETRY_KNOWN_FAILURES = [];
