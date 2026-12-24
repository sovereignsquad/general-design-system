// Which stylesheet a documented install path imports. The umbrella sheet goes with umbrella
// imports; the gds-theme sheet is allowed only in a snippet that imports the split packages.
const THEME_SHEET_IMPORT = /import\s+(["'])@sovereignsquad\/gds-theme\/(styles|dates)\.css\1/g;
const SPLIT_PACKAGE_IMPORT = /from\s+(["'])@sovereignsquad\/gds-(theme|core|admin)(\/[\w./-]+)?\1/;
const UMBRELLA_IMPORT = /from\s+(["'])@sovereignsquad\/gds(\/(client|server))?\1/;

/** Code blocks of a Markdown or info-page source, each checked on its own; the rest is one snippet per line. */
function snippets(file, contents) {
  const block = /\.(md|txt)$/.test(file) ? /^```[^\n]*\n[\s\S]*?^```/gm : /\.tsx$/.test(file) ? /`[^`]*`/g : null;
  if (!block) return [contents];
  return [...(contents.match(block) ?? []), ...contents.replace(block, '').split('\n')];
}

export function findStylesheetPairingFailures(file, contents) {
  return snippets(file, contents).flatMap((snippet) => {
    if (SPLIT_PACKAGE_IMPORT.test(snippet) && !UMBRELLA_IMPORT.test(snippet)) return [];
    return [...snippet.matchAll(THEME_SHEET_IMPORT)].map(
      (match) => `${file} pairs an umbrella install path with @sovereignsquad/gds-theme/${match[2]}.css; import @sovereignsquad/gds/${match[2]}.css.`,
    );
  });
}

/** The last release that exports no umbrella stylesheet. */
export const LAST_RELEASE_WITHOUT_UMBRELLA_SHEETS = '7.4.1';
const UMBRELLA_SHEET_IMPORT = /import\s+(["'])@sovereignsquad\/gds\/(styles|dates)\.css\1/;

/**
 * While the documented version is that release, every place that shows an umbrella stylesheet
 * import also names it.
 */
export function findUnreleasedImportFailures(file, contents, version) {
  if (version !== LAST_RELEASE_WITHOUT_UMBRELLA_SHEETS) return [];
  return snippets(file, contents)
    .filter((snippet) => UMBRELLA_SHEET_IMPORT.test(snippet) && !snippet.includes(version))
    .map((snippet) => `${file} shows ${UMBRELLA_SHEET_IMPORT.exec(snippet)[0]} without saying that ${version} does not export it.`);
}
