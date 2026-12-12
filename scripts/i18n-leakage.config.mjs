// Per-pack leakage budgets for `verify:i18n-leakage`.
//
// CI fails when a pack exceeds its budget, and also when a pack comes in under it without the
// budget being lowered.

export const LEAKAGE_BUDGETS = {
  site: {},
  package: {},
};

/** Locales with no recorded budget must be clean. */
export const DEFAULT_BUDGET = 0;
