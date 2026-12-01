// Reads the pattern registry's entries field by field, one entry at a time. Entries start at a
// four-space-indented `id:` line; every field is read only inside its own entry, so an entry
// without a field never borrows the next entry's value.

const ENTRY_START = /^ {4}id: '([^']+)',/gm;

function field(block, name) {
  const match = new RegExp(`^ {4}${name}: (?:'((?:[^'\\\\]|\\\\.)*)'|"((?:[^"\\\\]|\\\\.)*)")`, 'm').exec(block);
  if (!match) return undefined;
  return (match[1] ?? match[2]).replace(/\\(.)/g, '$1');
}

/** `[{ id, title, family, section, summary, sourceComponent? }]` in registry order. */
export function parseRegistryEntries(source) {
  const starts = [...source.matchAll(ENTRY_START)];
  return starts.map((match, index) => {
    const block = source.slice(match.index, index + 1 < starts.length ? starts[index + 1].index : source.length);
    return {
      id: match[1],
      title: field(block, 'title'),
      family: field(block, 'family'),
      section: field(block, 'section'),
      summary: field(block, 'summary'),
      sourceComponent: field(block, 'sourceComponent'),
    };
  });
}

/** Component names an entry's `sourceComponent` lists. */
export function sourceComponentNames(entry) {
  return (entry.sourceComponent ?? '').split(/[\/,\s]+/).map((token) => token.trim()).filter(Boolean);
}
