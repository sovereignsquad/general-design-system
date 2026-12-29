// Finds imports of Mantine and of icon libraries, and names the GDS part to use instead.
import { ICON_LIBRARIES, MANTINE_PARTS, TABLER_PARTS } from './gds-parts.js';
import { readImportCalls, readImports } from './import-parser.js';

const MANTINE = /^@mantine\/([\w-]+)(?:\/(.*))?$/;
const TABLER = /^@tabler\/icons-react(?:\/|$)/;

/** The property names read from a namespace binding, as `Namespace.Name`. */
const namespaceNames = (tokens, binding) => [...new Set(tokens.flatMap((token, i) => (
  token.type === 'id' && token.value === binding && tokens[i + 1]?.value === '.' && tokens[i + 2]?.type === 'id' ? [tokens[i + 2].value] : []
)))];

/**
 * `{ rule, severity, index, message }` for each imported name. A name GDS replaces is an error. A
 * name GDS has no part for is a warning that asks for a GDS issue. Type-only imports render nothing.
 */
export function findDirectImports(parsed) {
  const { tokens, partners } = parsed;
  const findings = [];
  const report = (index, rule, severity, message) => findings.push({ index, rule, severity, message });
  const missing = (index, name, specifier) => report(index, 'strict.import.no-gds-part', 'warn',
    `GDS exports no part for ${name} from ${specifier}. Open a GDS issue so that GDS adds it.`);

  const checkNames = (index, specifier, names) => {
    if (TABLER.test(specifier)) {
      for (const name of names) {
        const key = TABLER_PARTS[name];
        if (key) report(index, 'strict.import.tabler-icons', 'error', `Import ${name} through GDS: use GdsIcons.${key}, or GdsIcon with its semantic key.`);
        else if (/^Icon[A-Z]/.test(name)) missing(index, name, specifier);
      }
      return;
    }
    const parts = MANTINE_PARTS[specifier.split('/').slice(0, 2).join('/')] ?? {};
    for (const name of names) {
      const replacement = parts[name] ?? parts['*'];
      const rule = specifier.startsWith('@mantine/core') ? 'strict.import.mantine-core' : 'strict.import.mantine';
      if (replacement) {
        const use = replacement.includes(name) ? `${name} from @sovereignsquad/gds` : `${replacement.join(', ')} from GDS`;
        report(index, rule, 'error', `${name === '*' ? specifier : name} is imported from Mantine. Use ${use}.`);
      }
      else if (/^[A-Z]/.test(name)) missing(index, name, specifier);
    }
  };

  const checkWhole = (index, specifier) => {
    if (TABLER.test(specifier)) report(index, 'strict.import.tabler-icons', 'error', 'Use GdsIcon or GdsIcons instead of the whole icon library.');
    else if (/^@mantine\/core(?:\/|$)/.test(specifier)) report(index, 'strict.import.mantine-core', 'error', 'Import each part from @sovereignsquad/gds instead of the whole of @mantine/core.');
    else if (MANTINE_PARTS[specifier]?.['*']) checkNames(index, specifier, ['*']);
  };

  const checkSpecifier = (index, specifier) => {
    if (/^@mantine\/.*\.css$/.test(specifier)) {
      report(index, 'strict.import.mantine-styles', 'error', 'The GDS stylesheet already loads the Mantine stylesheets. Import @sovereignsquad/gds/styles.css (and dates.css for date inputs) instead.');
      return true;
    }
    if (ICON_LIBRARIES.test(specifier)) {
      report(index, 'strict.import.icon-library', 'error', `Use GdsIcon or GdsIcons instead of ${specifier}.`);
      return true;
    }
    return !(MANTINE.test(specifier) || TABLER.test(specifier));
  };

  for (const { specifier, typeOnly, named, namespaceBinding, defaultBinding, reExport, index } of readImports(parsed)) {
    if (typeOnly || checkSpecifier(index, specifier)) continue;
    checkNames(index, specifier, named.map(({ imported }) => imported));
    const names = namespaceBinding && !reExport ? namespaceNames(tokens, namespaceBinding) : [];
    if (names.length) checkNames(index, specifier, names);
    else if (namespaceBinding || defaultBinding || (reExport && !named.length)) {
      const typesOnly = reExport && tokens[index + 1]?.value === '{';
      if (!typesOnly) checkWhole(index, specifier);
    }
  }
  for (const { specifier, index } of readImportCalls(parsed)) {
    if (checkSpecifier(index, specifier)) continue;
    // `const { Button } = require('@mantine/core')` and `const { Button } = await import(...)`.
    let at = index - 1;
    if (tokens[at]?.value === 'await') at -= 1;
    const open = tokens[at]?.value === '=' && tokens[at - 1]?.value === '}' ? partners.get(at - 1) : undefined;
    const names = open === undefined ? [] : tokens.slice(open + 1, at - 1)
      .filter((token, i, list) => token.type === 'id' && list[i - 1]?.value !== ':').map(({ value }) => value);
    if (names.length) checkNames(index, specifier, names);
    else checkWhole(index, specifier);
  }
  return findings;
}
