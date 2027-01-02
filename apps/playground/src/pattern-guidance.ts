import type { GdsUsageGuidanceProps } from '@sovereignsquad/gds-core';

/**
 * Design guidance for pattern entries, keyed by registry id and rendered with
 * GdsUsageGuidance in the entry panel. scripts/verify-pattern-guidance.mjs rejects unknown ids
 * and holds the number of entries without guidance to a budget that only goes down.
 */
export const patternGuidance: Record<string, Omit<GdsUsageGuidanceProps, 'headingOrder'>> = {
  'accessibility-mode': {
    whenToUse: 'Offer it in an app that blocks zooming, or that people install on their phone. Put the switch next to the account settings.',
    whenNotToUse: 'Do not use it in place of a layout that already works with the browser text size.',
    states: [
      { name: 'Mode switched off', description: 'This is the default. The app looks and zooms as it did before.' },
      { name: 'Mode switched on', description: 'The text takes the chosen size, pinch zoom is allowed and the choice is remembered.' },
    ],
    dos: ['Place the switch where it can be found without zooming.'],
    donts: ['Do not size text in pixels, because it does not follow the mode.'],
  },
  'gds-map-panel': {
    whenToUse: 'A map next to or above a list of places, where people move the map and need a way back.',
    whenNotToUse: 'For one fixed place with nothing to explore, use GdsMap alone.',
    states: [
      { name: 'No place in view', description: 'The map was moved away from every place. The message points to Reset.' },
      { name: 'No map images', description: 'The pins, the list and a button to try again stay usable.' },
    ],
    dos: ['Keep the list of the same places near the map, for people who cannot use a map.'],
    donts: ['Do not add a second set of zoom buttons.'],
  },
  'pane-layout': {
    whenToUse: 'A list with its content, such as messages, tasks or projects, in an app that fills the screen.',
    whenNotToUse: 'For a page that people read from top to bottom, use a page frame. For one panel beside a page, use GdsSidePanelLayout.',
    states: [
      { name: 'One pane', description: 'An upright phone shows the list, the content or the details, one at a time.' },
      { name: 'Two panes', description: 'A phone held sideways or an upright tablet shows the list beside the content.' },
      { name: 'Three panes', description: 'A tablet held sideways or a desktop computer shows all three.' },
    ],
    dos: ['Use GdsPaneButton for the way back to the list. It disappears while the list is visible.'],
    donts: ['Do not show a back button beside a visible list.'],
  },
  'tab-nav': {
    whenToUse: 'Sections that are each their own page with their own address, so a reader can open, share or bookmark one.',
    whenNotToUse: 'When the sections are panels of one page, use SegmentedPanel. For the primary destinations of the app, use the shell navigation.',
    states: [
      { name: 'Current page', description: 'The tab whose href equals activeHref is marked with aria-current.' },
      { name: 'Overflow', description: 'Tabs that do not fit scroll sideways or wrap, and the current tab is scrolled into view.' },
    ],
    dos: ['Give each navigation on a page its own accessible name.'],
    donts: ['Do not use tabs for actions.'],
  },
  'pull-to-refresh': {
    whenToUse: 'A list that changes on the server and is read on a phone, such as an inbox or a feed.',
    whenNotToUse: 'When new items can appear on their own, add them as they arrive. When one load has failed, offer a retry button.',
    states: [
      { name: 'Refreshing', description: 'The indicator stays until onRefresh finishes, and another refresh cannot start.' },
      { name: 'Failed', description: 'A message says the refresh failed. The next pull or button press tries again.' },
    ],
    dos: ['Let onRefresh wait for the request, so the indicator lasts as long as the request does.'],
    donts: ['Do not add your own touch handlers around the list.'],
  },
  'sortable-list': {
    whenToUse: 'A short list whose order the reader decides, such as a playlist, a set of priorities or the steps of a plan.',
    whenNotToUse: 'When items move between groups, use KanbanBoard. When the order follows a value such as a date or a name, sort the data instead.',
    states: [
      { name: 'While dragging', description: 'A row being moved is raised, and its position is announced as it moves.' },
      { name: 'Not saved', description: 'The row goes back to its old place, and the row and a screen reader say so.' },
      { name: 'Disabled', description: 'The list reads in order and shows no move controls.' },
    ],
    dos: ['Store the new sequence that onMove reports, together with the neighbouring items.'],
    donts: ['Do not hide the move buttons: a drag alone leaves out people who cannot drag.'],
  },
  'multi-choice-controls': {
    whenToUse: 'A few short options where several can apply, or a colour picked from a fixed set.',
    whenNotToUse: 'For exactly one of a few options use PillBar or GdsSegmentedControl. For a long list use a searchable select.',
    states: [
      { name: 'Selected', description: 'A check mark appears together with the fill or ring.' },
      { name: 'Disabled', description: 'The option is dimmed and cannot be chosen.' },
    ],
    dos: ['Give every colour a name that says which colour it is.'],
    donts: ['Do not rely on colour to say which option is chosen.'],
  },
  'poster-hero': {
    whenToUse: 'The front page of a shop or a campaign.',
    whenNotToUse: 'On a page people work in use a page header.',
    states: [
      { name: 'Dark ground', description: 'The headline stands on the dark band and the media side takes the brand colour.' },
      { name: 'Brand ground', description: 'The headline stands on the brand colour and the media side is dark.' },
    ],
    dos: ['Keep the headline to a few words.'],
    donts: ['Do not set the size of the headline on the page. The theme sets it.'],
  },
  'page-band': {
    whenToUse: 'One part of a public page should stand out, such as an offer between two rows of products.',
    whenNotToUse: 'For a group of related content in an app use SectionPanel.',
    states: [
      { name: 'Brand tint', description: 'The background is a light tint of the brand colour in light mode and a dark one in dark mode.' },
    ],
    dos: ['Use one or two bands on a page.'],
    donts: ['Do not put it beside another column. Its background reaches both sides of the window.'],
  },
  'product-art': {
    whenToUse: 'A product without a photo, in a card or on the media side of a hero.',
    whenNotToUse: 'When a photo of the product exists.',
    states: [
      { name: 'Framed', description: 'The pack stands on a quiet ground that fills a card.' },
      { name: 'Group', description: 'Up to four packs stand side by side.' },
    ],
    dos: ['Mark it as decorative where the product name is written beside it.'],
    donts: ['Do not use it for something that is not sold in a pack.'],
  },
  'picture-choice': {
    whenToUse: 'A few options that are easier to tell apart by picture than by name.',
    whenNotToUse: 'For options without a meaningful picture use a plain list or chips.',
    states: [
      { name: 'Selected', description: 'A check mark appears together with a thicker border.' },
      { name: 'Invalid', description: 'The tiles take the error colour and a message says what to do.' },
    ],
    dos: ['Give every tile a name that says what the picture shows.'],
    donts: ['Do not put a button or a link inside a tile.'],
  },
  'color-field': {
    whenToUse: 'Any colour is allowed, such as a brand or label colour.',
    whenNotToUse: 'For a choice from a fixed set use the colour samples alone.',
    states: [
      { name: 'Invalid', description: 'A message under the field says how to write the code. The last valid colour stays.' },
      { name: 'Empty', description: 'The sample is struck through. Only a clearable field accepts it.' },
    ],
    dos: ['Offer the colours people need most as suggested colours.'],
    donts: ['Do not save a colour for text without checking its contrast.'],
  },
  'consent-banner': {
    whenToUse: 'The app stores or shares something that needs agreement first.',
    whenNotToUse: 'For a message that needs no answer use a notification.',
    states: [
      { name: 'Asking', description: 'Both buttons look the same and nothing is chosen in advance.' },
      { name: 'Answered', description: 'The app removes the banner and keeps the answer.' },
    ],
    dos: ['Offer a way to change the answer later, such as a link in the footer.'],
    donts: ['Do not store anything before the answer.'],
  },
  'unsaved-changes': {
    whenToUse: 'A form where typed work is lost if the reader leaves before saving.',
    whenNotToUse: 'When the form saves as the reader types, or holds too little to matter.',
    states: [
      { name: 'Nothing changed', description: 'No question is asked and nothing is held.' },
      { name: 'Waiting for an answer', description: 'The dialog waits for a choice. Closing it keeps the reader on the page.' },
    ],
    dos: ['Warn only while the values differ from the saved ones, so that undoing an edit removes the warning.'],
    donts: ['Do not use it to keep readers on a page for any other reason.'],
  },
  'task-row': {
    whenToUse: 'A list of things to finish, each with a few facts and actions of its own.',
    whenNotToUse: 'For a choice among options, or for a row that only links to another page.',
    states: [
      { name: 'Open', description: 'The checkbox is empty and the title is plain.' },
      { name: 'Done', description: 'The checkbox is checked and the title is struck through.' },
      { name: 'Narrow', description: 'The text takes its own line under the checkbox and the actions.' },
    ],
    dos: ['State the meaning of the edge colour in words, in the second line.'],
    donts: ['Do not put a second card around a row that is already in one. Use the plain surface there.'],
  },
  'swipe-actions': {
    whenToUse: 'Rows in a list read on a phone, where the same few actions are used often.',
    whenNotToUse: 'On content that is itself swiped sideways, such as a map, a carousel or a wide table.',
    states: [
      { name: 'Closed', description: 'Only the menu button shows.' },
      { name: 'Swiped open', description: 'The actions show as buttons under or beside the row.' },
    ],
    dos: ['Name the row in label, so that each menu button can be told apart.'],
    donts: ['Do not run an action from the swipe alone.'],
  },
  forms: {
    whenToUse: 'Collect structured input with labelled fields, inline validation and one submit action. For dates, use GdsDateInput (one day), GdsDateTimeInput (a day and a time) or GdsDateRangeInput (a span of days). For a code sent by e-mail or text message, use GdsOneTimeCodeInput.',
    whenNotToUse: 'For a single setting that applies immediately, use a switch or a select next to what it changes instead of a form with a submit button.',
    variants: [
      { name: 'GdsDateInput', description: 'One calendar day; value is a Date or an ISO yyyy-mm-dd string, and onChange receives a Date or null.' },
      { name: 'GdsDateTimeInput', description: 'A day and a time in one field.' },
      { name: 'GdsDateRangeInput', description: 'A start and an end day.' },
      { name: 'GdsOneTimeCodeInput', description: 'One field for a numeric code: number keyboard, autofill of the received code, and paste with spaces or dashes.' },
      { name: 'GdsDivider', description: 'A line between two groups, with an optional short label such as "or".' },
    ],
    states: [
      { name: 'Required', description: 'required marks the field and is announced with its label.' },
      { name: 'Error', description: 'error shows the message under the field and marks it invalid.' },
      { name: 'Disabled', description: 'disabled keeps the value visible but not editable.' },
      { name: 'Bounded', description: 'minDate and maxDate make days outside the range unselectable.' },
    ],
    dos: [
      'Give every field a visible label, or an aria-label when the context names it.',
      'Set minDate and maxDate when only some days are valid, instead of rejecting them after submit.',
      "Import '@sovereignsquad/gds-theme/dates.css' once next to styles.css when a date field renders.",
    ],
    donts: [
      'Do not collect dates in a plain text input.',
      'Do not rely on the placeholder to explain the format; set valueFormat so the value reads the same everywhere.',
    ],
  },
  'simple-data-tables': {
    whenToUse: 'Show read-only rows and columns, with the loading, empty and error states built in.',
    whenNotToUse: 'When readers sort, filter, select rows or act on them, use the Admin Data Table entry instead.',
    variants: [
      { name: 'SimpleDataTable', description: 'Columns ({ key, header }) over rows; read-only.' },
    ],
    states: [
      { name: 'Loading', description: 'loading replaces the rows with a loading state.' },
      { name: 'Empty', description: 'No rows shows emptyTitle and emptyDescription (translated defaults when omitted).' },
      { name: 'Error', description: 'error shows the message instead of the rows.' },
    ],
    dos: [
      'Pass getRowKey so rows keep their identity when the data changes.',
      'Write emptyTitle for the situation ("No orders yet"), not a generic "No data".',
    ],
    donts: [
      'Do not render an empty table without the empty state.',
      'Do not put actions in cells of a read-only table; move to the Admin Data Table.',
    ],
  },
  'admin-data-table': {
    whenToUse: 'Show records readers sort, select and act on, such as an admin registry, with sticky headers and a card layout on small screens.',
    whenNotToUse: 'For read-only rows, use SimpleDataTable. For search, filters and pages over a large set, use GdsDataTable.',
    variants: [
      { name: 'AdvancedDataTable', description: 'Columns ({ key, label, sortable, render, sortAccessor }) over rows; rowId gives each row a stable id.' },
      { name: 'density', description: 'comfortable (the default) or compact rows.' },
      { name: 'responsiveFallback', description: 'stacked-cards (the default) shows rows as cards on small screens; none keeps the table.' },
    ],
    states: [
      { name: 'Loading', description: 'loading replaces the table with a loading state.' },
      { name: 'Empty', description: 'No rows shows an empty state in place of the table.' },
      { name: 'Error', description: 'error shows the message instead of the table.' },
      { name: 'Selected', description: 'selectedRowIds with onSelectedRowIdsChange controls which rows are selected.' },
    ],
    dos: [
      'Give rowId an id from the data, not the row index, so selection survives sorting.',
      'Give sortAccessor a number or date for columns whose text does not sort in order, such as prices.',
    ],
    donts: [
      'Do not turn off stickyHeader on a long table.',
      'Do not set responsiveFallback to none unless the columns fit a phone screen.',
    ],
  },
  modals: {
    whenToUse: 'Ask for a decision or a short input that blocks the task until it is answered, such as confirming an irreversible action with ConfirmDialog.',
    whenNotToUse: 'For information the reader can read and move past, show it on the page; for a longer side task, use GdsDrawer or GdsSheet.',
    variants: [
      { name: 'ConfirmDialog', description: 'A question with confirm and cancel; the confirm button is destructive unless isDanger is false.' },
      { name: 'GdsDialog / GdsModal', description: 'Your own content in a dialog.' },
      { name: 'GdsDrawer / GdsSheet', description: 'A side panel, or a bottom sheet that goes full screen on phones.' },
    ],
    states: [
      { name: 'Loading', description: 'ConfirmDialog loading shows progress on the confirm button and disables cancel.' },
    ],
    dos: [
      'Name the action on the confirm button with confirmLabel ("Delete project"), not "OK".',
      'Keep the destructive style for actions that cannot be undone.',
    ],
    donts: [
      'Do not put a long form in ConfirmDialog; use GdsDialog, or a page.',
      'Do not use a dialog to show a success message; use a notification.',
    ],
  },
  'page-templates': {
    whenToUse: 'Start a whole page from a template when it matches a common shape (dashboard, settings, list and detail, editor, event, error, empty), so its loading, empty, error and permission states are already handled.',
    whenNotToUse: 'For a page that matches none of them, compose DocsPageShell or the shells and sections directly.',
    states: [
      { name: 'state', description: 'Each template takes a state (ready, loading, empty, error, permission-denied ...) and shows the matching screen; onRetry adds a retry action to the error state.' },
    ],
    dos: ['Pass the real state from your data loading, so readers see loading and errors instead of an empty page.'],
    donts: ['Do not rebuild a template\'s empty or error screen by hand next to it.'],
  },
  'theme-geometry': {
    whenToUse: 'Check that a theme you are building renders the way you declared it: place GdsThemeGeometryReference on a page that uses the theme, and see which sizes and shapes the components follow.',
    whenNotToUse: 'To document the default scales, use the components GdsDensitySpacingSystemReference, GdsTypographySystemReference and GdsShapeElevationSystemReference.',
    states: [
      { name: 'Measuring', description: 'Each row shows a dash until the page has finished loading, including its fonts.' },
      { name: 'Does not match', description: 'The theme sets a value that the component does not use. The row shows both values.' },
    ],
    dos: ['Read it on a page that uses the theme exactly as your product applies it.'],
    donts: ['Do not treat a matching row as proof for a component the table does not render.'],
  },
  'usage-guidance': {
    whenToUse: 'Document how to use a component or pattern in your own docs, next to its example.',
    dos: ['Name the alternative in whenNotToUse, so the reader knows where to go instead.'],
    donts: ['Do not restate the prop list; say what each choice is for.'],
  },
  buttons: {
    whenToUse: 'Trigger an action. SemanticButton takes a vocabulary action (save, delete, send ...) and supplies its label, icon, motion and translations.',
    variants: [
      { name: 'Filled (default)', description: 'The main action of a surface; one per surface.' },
      { name: 'brandVariant', description: 'primary, secondary, accent, outline-accent or gradient brand treatments; disabled also disables the button.' },
      { name: 'Destructive', description: 'destructive paints an irreversible action (delete, remove, revoke) in the danger colour in every preset.' },
    ],
    states: [
      { name: 'Loading', description: 'loading shows progress and blocks clicks.' },
      { name: 'Feedback', description: 'onAction runs a promise and shows the pending, success or error label; feedbackState sets success or error directly.' },
      { name: 'Disabled', description: 'disabled, or brandVariant="disabled".' },
    ],
    dos: [
      'Use the vocabulary action that matches the verb, so the label and icon read the same across products.',
      'Mark irreversible actions destructive and confirm them.',
    ],
    donts: [
      'Do not combine destructive with a brandVariant.',
      'Do not pass children; the label comes from the action, or from label.',
    ],
  },
};
