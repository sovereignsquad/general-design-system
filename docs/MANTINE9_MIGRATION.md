# Mantine 9 Migration Guide

GDS ships compatibility smokes for Mantine 7, 8, and 9 (see `scripts/verify-mantine8-compat.mjs`). All three have passed since GDS 3.5.0. This document records the audit findings and any steps required for consumer repos upgrading their Mantine peer dep.

## Smoke test status

| Mantine version | React | GDS 3.5.0 status |
|---|---|---|
| 7.x | 18 | ✅ Pass |
| 8.x | 19 | ✅ Pass |
| 9.x | 19 | ✅ Pass |

Run the smoke at any time: `npm run verify:mantine`

## What changed in Mantine 8 → 9

The Mantine 9 changelog (mantine.dev) introduced several API changes. Below is each change assessed against GDS's component surface.

### Component API changes with GDS impact

| Change | Mantine 9 behavior | GDS impact | Action |
|---|---|---|---|
| `TextInput` / `Textarea` — `icon` prop removed | Use `leftSection` / `rightSection` | `TextInput` and `Textarea` are GDS passthroughs (`packages/gds-core/src/GdsPrimitives.tsx`), so consumer code using them must migrate whether it imports them from GDS or from `@mantine/core` | Use `leftSection` |
| `Select` / `MultiSelect` — `searchable` prop renamed | No change in Mantine 9 (still present) | None | — |
| `Badge` — `variant="filled"` default changed | Still available; default variant is now `"light"` | `FitScoreChip`, `MeaningBadge` both explicitly set `variant="filled"` — unaffected | — |
| `Card` — `withBorder` still present | No breaking change | GDS cards all use `withBorder radius="lg"` — unaffected | — |
| `ActionIcon` — `loading` prop shape stable | No change | SemanticButton's ActionIcon usage unaffected | — |
| `Combobox` (new in Mantine 7) — API stable in 8/9 | No breaking change | `SearchableSelect` uses Mantine's low-level `Combobox` — unaffected | — |
| `AspectRatio` — stable | No change | `MediaWithFallback` uses `AspectRatio` — unaffected | — |
| `@mantine/modals` — `openContextModal` API stable | No change | GDS modal system unaffected | — |
| `@mantine/notifications` — stable API | No change | `GdsNotificationProvider` unaffected | — |
| CSS layer order — Mantine 9 ships layers | CSS specificity may change | GDS tokens use CSS custom properties, not Mantine class overrides; impact minimal | Verify consumer CSS doesn't fight Mantine layers |

### Peer dep update for consumer repos

```bash
# From Mantine 8
npm install @mantine/core@^9 @mantine/hooks@^9 @mantine/modals@^9 @mantine/notifications@^9
# If you use the GDS date inputs, @mantine/dates moves with core
npm install @mantine/dates@^9

# GDS peer dep range allows ^8 || ^9 — no GDS version bump required
```

### Consumer-side raw Mantine usage to migrate

A direct `@mantine/core` import is off-governance without an approved exception; [DEPENDENCY_GOVERNANCE.md, "Mantine boundary"](../DEPENDENCY_GOVERNANCE.md#mantine-boundary) lists the GDS entries and replacements. The GDS passthroughs (`TextInput` and the other names re-exported by `packages/gds-core/src/GdsPrimitives.tsx`) are Mantine components, so the same props apply to them. The following props need attention for Mantine 9:

```tsx
// Mantine 8 — icon prop (removed in 9)
<TextInput icon={<IconSearch />} />

// Mantine 9 — use leftSection
<TextInput leftSection={<IconSearch />} />
```

```tsx
// Mantine 8 — Loader size="xs" string
<Loader size="xs" />  // still valid in 9

// No change needed
```

### GitHub Actions matrix job (CI) — shipped

Mantine 9 is in the CI matrix of
[`.github/workflows/quality.yml`](../.github/workflows/quality.yml):

```yaml
# .github/workflows/quality.yml
name: validate (mantine-${{ matrix.mantine-version }})
strategy:
  matrix:
    mantine-version: [7, 9]
steps:
  - name: Override to Mantine 9
    if: matrix.mantine-version == 9
    run: |
      # every workspace manifest asks for @mantine/*@^9, dates included
      sed -i -E 's#("@mantine/[a-z]+": )"\^7\.9\.0"#\1"^9.0.0"#' packages/*/package.json apps/*/package.json
      rm -rf node_modules packages/*/node_modules apps/*/node_modules package-lock.json
      npm install --omit=optional --no-audit --no-fund
  - name: Verify release alignment and quality gates
    run: npm run verify:release
```

Both legs run the full `verify:release` chain, not just `verify:mantine`. The Mantine 9 leg
resolves the tree fresh with every `@mantine/*` package at 9, so one hoisted copy serves all
workspaces and npm reports no peer overrides. `npm run preflight -- --mantine-9` replays the
same steps locally.
Confirmed green on `main`: run
[31492464125](https://github.com/sovereignsquad/general-design-system/actions/runs/31492464125),
jobs `validate (mantine-7)` and `validate (mantine-9)`.

## Summary

GDS has been Mantine 9 compatible since 3.5.0 — no GDS code changes are needed. Consumer repos should:
1. Upgrade their Mantine peer deps to `^9`
2. Migrate any raw `TextInput icon={}` usages to `leftSection={}`
3. Verify any custom CSS that overrides Mantine classes still works under Mantine 9's CSS layer model
