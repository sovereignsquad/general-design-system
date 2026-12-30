import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Release-doc completeness gate (issue 446).
//
// The recurring failure this guards against: a feature ships and its
// human-facing doc (COMPONENTS_AND_PATTERNS.md, docs/*) is updated, but the
// two *release-surface index* docs — `llms.txt` (AI-facing) and `README.md`
// (human-facing "What You Can Find Here") — are forgotten, so they silently
// go stale and no gate catches it.
//
// The rule: every entry below names a marker string that MUST appear verbatim
// in BOTH `llms.txt` and `README.md`. When a release adds a user-facing
// surface, the author adds one line here — which then fails CI until both
// index docs mention it. Adding the marker without updating the docs cannot
// pass, so the docs cannot fall behind the shipped surface again.
//
// Keep markers to durable, literal API/prop/import tokens (not prose), so the
// check stays deterministic and low-maintenance across releases.

const root = process.cwd();

const RELEASE_DOC_FILES = ['llms.txt', 'README.md'];

const RELEASE_DOC_SURFACE = [
  // 3.14.0 — KanbanBoard server-pagination / footer / collapsible
  { marker: 'totalCount', since: '3.14.0', surface: 'KanbanBoard server-paginated column count badge' },
  { marker: 'renderColumnFooter', since: '3.14.0', surface: 'KanbanBoard per-column footer (load-more/pagination)' },
  { marker: 'collapsible', since: '3.14.0', surface: 'KanbanBoard opt-in collapsible columns' },
  // 3.14.0 — GdsSchemaForm field types + opt-in date CSS
  { marker: 'checkbox-group', since: '3.14.0', surface: 'GdsSchemaForm grouped multi-select field type' },
  { marker: 'repeatable', since: '3.14.0', surface: 'GdsSchemaForm add-another-row field type' },
  { marker: 'dates.css', since: '3.14.0', surface: 'opt-in @sovereignsquad/gds-theme/dates.css import for date field types' },
  // 6.8.0 — element-level opt-out from the theme-preset repaint (#724)
  { marker: 'data-gds-fixed-tone', since: '6.8.0', surface: 'element-level opt-out from the theme-preset repaint' },
  // 7.13.0 — wide-screen task boards and docked panels (#1246)
  { marker: 'columnSizing', since: '7.13.0', surface: 'KanbanBoard equal column sizing' },
  { marker: 'canMoveItem', since: '7.13.0', surface: 'KanbanBoard per-card drop rules' },
  { marker: 'GdsSidePanelLayout', since: '7.13.0', surface: 'side panel docked beside the content' },
  // 7.14.0 — first paint, task board movement, named sizes and value checks
  { marker: 'getGdsAppearanceScript', since: '7.14.0', surface: 'stored appearance applied before the first paint' },
  { marker: 'safeArea', since: '7.14.0', surface: 'left and right safe-area insets' },
  { marker: 'reorderable', since: '7.14.0', surface: 'KanbanBoard reorder actions' },
  { marker: 'stickyColumnHeaders', since: '7.14.0', surface: 'KanbanBoard sticky column headers' },
  { marker: 'lineClamp', since: '7.14.0', surface: 'text role line clamping' },
  { marker: 'mentionListMaxRows', since: '7.14.0', surface: 'chat composer mention list cap' },
  { marker: 'numericDesignValues', since: '7.14.0', surface: 'ESLint check for hand-written numbers' },
  { marker: 'rawCssValues', since: '7.14.0', surface: 'compliance check for hand-written CSS values' },
  // 7.15.0 — anchored bottom layout, sign-in parts and client parts
  { marker: 'GdsAnchoredLayout', since: '7.15.0', surface: 'scrolling content above a bottom block that stays in place' },
  { marker: 'keyboardBehavior', since: '7.15.0', surface: 'shell behaviour while the phone keyboard is open' },
  { marker: 'GdsOneTimeCodeInput', since: '7.15.0', surface: 'one-time code field' },
  { marker: 'GdsTaskRow', since: '7.15.0', surface: 'task row' },
  { marker: 'GdsBrandScope', since: '7.15.0', surface: 'one brand colour for a part of a page' },
  { marker: 'GdsFileButton', since: '7.15.0', surface: 'button that opens the file dialog' },
  { marker: 'useGdsPointer', since: '7.15.0', surface: 'pointer and orientation hooks' },
  { marker: 'getGdsThemeColors', since: '7.15.0', surface: 'theme colours for manifests and build scripts' },
  // 7.16.0 — hidden column names
  { marker: 'hideLabel', since: '7.16.0', surface: 'DataTable column name for screen readers only' },
  // 7.17.0 — enlarged headers and the camera side
  { marker: 'safeAreaSides', since: '7.17.0', surface: 'side inset only beside the camera' },
  // 7.18.0 — step content and long questionnaires
  { marker: 'stepNavigation', since: '7.18.0', surface: 'wizard without the row of step buttons' },
];

const contentsByFile = Object.fromEntries(
  RELEASE_DOC_FILES.map((file) => [file, readFileSync(resolve(root, file), 'utf8')]),
);

const failures = [];

for (const { marker, since, surface } of RELEASE_DOC_SURFACE) {
  for (const file of RELEASE_DOC_FILES) {
    if (!contentsByFile[file].includes(marker)) {
      failures.push(
        `${file} does not mention \`${marker}\` (${surface}, since ${since}). ` +
          'Both llms.txt and README.md must describe every shipped release surface.',
      );
    }
  }
}

if (failures.length) {
  console.error('Release-doc completeness verification failed:');
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log(
  `Release-doc completeness verification passed: ${RELEASE_DOC_SURFACE.length} release-surface markers present in ${RELEASE_DOC_FILES.join(' + ')}.`,
);
