// Token-level contrast of the text roles in the theme lanes, both schemes, resolved from the lane's
// theme object and the :root role layer of styles.css.

const ROLES = ['--gds-text-primary', '--gds-text-secondary'];

/** The first top-level `light-dark(a, b)` arm for `scheme`; other values pass through. */
function schemeArm(value, scheme) {
  const match = /^light-dark\(((?:[^(),]|\([^()]*\))+),((?:[^(),]|\([^()]*\))+)\)$/.exec(value.trim());
  return match ? match[scheme === 'light' ? 1 : 2].trim() : value.trim();
}

/** `--gds-*` colour values declared at `:root` in the stylesheet, first declaration wins. */
export function rootRoleValues(css) {
  const values = {};
  for (const [, block] of css.matchAll(/^:root\s*\{([^}]*)\}/gm)) {
    for (const [, name, value] of block.matchAll(/^\s*(--gds-(?:text|bg)-[\w-]+):\s*([^;]+);/gm)) values[name] ??= value.trim();
  }
  return values;
}

/** Concrete colour of `value` in one scheme, or `null` when a reference cannot be followed. */
export function resolveLaneColor(value, scheme, vars, theme, depth = 0) {
  if (value === undefined || depth > 8) return null;
  const arm = schemeArm(value, scheme);
  const reference = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(arm);
  if (!reference) return /^(#|rgb)/.test(arm) ? arm : null;
  const [, name, fallback] = reference;
  if (name === '--mantine-color-white') return theme.white;
  const mantine = /^--mantine-color-([a-zA-Z]+)-(\d)$/.exec(name);
  if (mantine) return theme.colors[mantine[1]]?.[Number(mantine[2])] ?? null;
  return resolveLaneColor(vars[name] ?? fallback, scheme, vars, theme, depth + 1);
}

/** Every value the lane resolves in one scheme: the :root layer, then the theme's own roles. */
function laneVariables(theme, scheme, rootValues) {
  const own = theme.other?.gdsCssVariables ?? {};
  const vars = { ...rootValues, ...own };
  if (scheme === 'dark') {
    for (const [name, value] of Object.entries(own)) {
      if (name.endsWith('-dark')) vars[name.slice(0, -'-dark'.length)] = value;
    }
  }
  return vars;
}

/**
 * Scores primary and secondary text on each surface a lane paints. `ratio` is unrounded; a pair
 * that cannot be resolved scores 0.
 */
export function scoreThemeLane({ id, theme }, rootValues, contrastRatio) {
  const rows = [];
  for (const scheme of ['light', 'dark']) {
    const vars = laneVariables(theme, scheme, rootValues);
    const components = theme.components ?? {};
    const surfaces = {
      body: scheme === 'light' ? theme.white : theme.colors.dark[7],
      page: vars['--gds-bg-page'],
      card: vars['--gds-bg-card'],
      'AppShell main': components.AppShell?.styles?.main?.background,
      Card: components.Card?.styles?.root?.background?.startsWith('var(--gds-vibe-card') ? undefined : components.Card?.styles?.root?.background,
      Paper: components.Paper?.styles?.root?.background,
    };
    for (const [surface, declared] of Object.entries(surfaces)) {
      if (declared === undefined) continue;
      const background = resolveLaneColor(declared, scheme, vars, theme);
      for (const role of ROLES) {
        const foreground = resolveLaneColor(vars[role], scheme, vars, theme);
        const ratio = foreground && background ? contrastRatio(foreground, background) : 0;
        rows.push({ lane: id, scheme, role, surface, foreground, background, ratio });
      }
    }
  }
  return rows;
}
