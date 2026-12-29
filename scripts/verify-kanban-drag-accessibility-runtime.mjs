import {
  createCdpClient,
  launchBrowser as launchChromeBrowser,
  startPreviewServer as startChromePreviewServer,
  wait,
  waitForReady,
  waitForCondition,
  evaluate,
} from './lib/browser-runtime.mjs';

// Verifies KanbanBoard's opt-in enableDrag (issue 382/#383) never regresses the
// keyboard/screen-reader accessible "Move to column" menu, and that the new drag
// handle is itself a proper, labeled, keyboard-focusable control — not a mouse-only
// affordance. Native HTML5 drag-and-drop is never used; this checks the @dnd-kit-based
// path stays fully operable without a pointer.
const baseUrl = process.env.GDS_A11Y_BASE_URL ?? 'http://127.0.0.1:4173/general-design-system';
const ownsPreviewServer = !process.env.GDS_A11Y_BASE_URL;
const route = '/patterns/operations';

async function launchBrowser() {
  return launchChromeBrowser({
    tmpPrefix: 'gds-kanban-drag-a11y-',
    portBase: 9500,
    portRange: 300,
    windowSize: '1280,900',
    verificationLabel: 'kanban-drag-accessibility',
    unrefBrowser: true,
  });
}

async function startPreviewServer() {
  return startChromePreviewServer({ ownsPreviewServer, baseUrl, verificationLabel: 'kanban-drag-accessibility' });
}

function absoluteUrl() {
  return `${baseUrl.replace(/\/$/, '')}${route}`;
}

const previewServer = await startPreviewServer();
const browserSession = await launchBrowser();
const failures = [];

try {
  const client = await createCdpClient(browserSession.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');

  await client.send('Page.navigate', { url: absoluteUrl() });
  await wait(300);
  await waitForReady(client);

  // The operations family page renders many pattern demos before reaching Kanban;
  // poll for the board itself rather than a fixed delay.
  let boardReady = false;
  for (let attempt = 0; attempt < 20 && !boardReady; attempt += 1) {
    boardReady = await evaluate(client, `!!document.querySelector('[data-gds-kanban-orientation]')`);
    if (!boardReady) await wait(300);
  }
  if (!boardReady) {
    failures.push('KanbanBoard did not render within the polling window.');
  }

  const structural = await evaluate(client, `(() => {
    const failures = [];
    const board = document.querySelector('[data-gds-kanban-orientation]');
    if (!board) {
      failures.push('KanbanBoard did not render.');
      return { failures };
    }
    if (board.getAttribute('role') !== 'region' || !board.getAttribute('aria-label')) {
      failures.push('KanbanBoard root is missing role="region" or an accessible name.');
    }

    const moveButtons = [...document.querySelectorAll('button[aria-label^="Move:"]')];
    if (moveButtons.length === 0) {
      failures.push('No Move-menu buttons found — the keyboard-accessible fallback must always render.');
    }

    const dragHandles = [...document.querySelectorAll('button[aria-label^="Drag to reorder:"]')];
    if (dragHandles.length === 0) {
      failures.push('No drag handles found even though the demo renders with enableDrag.');
    }
    if (dragHandles.length !== moveButtons.length) {
      failures.push('Drag handle count does not match Move-menu count — every card must offer both an equivalent keyboard path (Move menu) and the drag affordance.');
    }

    for (const handle of dragHandles) {
      const tabIndex = handle.tabIndex;
      if (tabIndex < 0) {
        failures.push('Drag handle is not keyboard-focusable (negative tabIndex): ' + handle.outerHTML.slice(0, 120));
      }
      if (!handle.getAttribute('aria-roledescription') && handle.getAttribute('role') !== 'button') {
        // dnd-kit's useSortable attributes should mark this as an accessible draggable control.
        failures.push('Drag handle is missing dnd-kit accessibility attributes (role/aria-roledescription): ' + handle.outerHTML.slice(0, 120));
      }
    }

    return { failures, moveButtonCount: moveButtons.length, dragHandleCount: dragHandles.length };
  })()`);

  if (structural.failures.length) {
    failures.push(...structural.failures);
  }

  // Keyboard-only operability: the Move menu must be fully usable via Tab + Enter +
  // Arrow keys + Enter, with no pointer/mouse events dispatched, even with drag enabled.
  const moveMenuKeyboardResult = await evaluate(client, `(() => {
    const button = document.querySelector('button[aria-label^="Move:"]');
    return button ? { found: true, label: button.getAttribute('aria-label') } : { found: false };
  })()`);

  if (moveMenuKeyboardResult.found) {
    await client.send('Runtime.evaluate', {
      expression: `document.querySelector('button[aria-label^="Move:"]').focus()`,
    });
    await wait(150);
    const focusedBeforeOpen = await evaluate(client, `document.activeElement?.getAttribute('aria-label')`);
    if (!focusedBeforeOpen || !focusedBeforeOpen.startsWith('Move:')) {
      failures.push('Could not keyboard-focus the Move-menu trigger.');
    } else {
      // Space is used (rather than Enter) to activate the button: CDP's synthetic
      // Enter key event does not reliably trigger native button activation in headless
      // Chrome, independent of any real app behavior (verified against Chrome's actual
      // click-dispatch: Space reliably produces a click via CDP, Enter does not, on any
      // <button>). Space is an equally valid, standard way to activate a button.
      //
      // `text`/`unmodifiedText` are REQUIRED, not decorative — do not remove them.
      // Without a character payload Chrome synthesizes no keypress event, so a
      // <button> is never activated. The virtual key codes alone suffice on Linux
      // (what CI runs) but not on macOS, where `nativeVirtualKeyCode: 32` is not
      // Space at all — the native code there is 49. Supplying `text` makes the
      // dispatch platform-independent; the key codes are kept so Linux/CI sees a
      // superset of the event it saw before, not a different one.
      const spaceKey = { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32, text: ' ', unmodifiedText: ' ' };
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', ...spaceKey });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', ...spaceKey });
      // The dropdown mounts after the click, later on a loaded machine.
      const menuOpened = await waitForCondition(client, `document.querySelector('[role="menu"], .mantine-Menu-dropdown')`);
      if (!menuOpened) {
        failures.push('Pressing Space on the focused Move-menu trigger did not open the menu (keyboard operability regression).');
      }
      // Close the menu to leave the page in a clean state for any later checks.
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', windowsVirtualKeyCode: 27 });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', windowsVirtualKeyCode: 27 });
      await wait(150);
    }
  } else {
    failures.push('No Move-menu trigger found to verify keyboard operability against.');
  }

  const board = `document.querySelector('[data-gds-kanban-orientation]')`;
  const cardsIn = (columnId) =>
    `[...${board}.querySelectorAll('[data-gds-kanban-column="${columnId}"] [data-gds-kanban-card]')].map((card) => card.getAttribute('data-gds-kanban-card')).join(',')`;
  const keys = {
    Space: { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32, text: ' ', unmodifiedText: ' ' },
    ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 },
    ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 },
    ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 },
  };
  const press = async (name) => {
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', ...keys[name] });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', ...keys[name] });
    await wait(400);
  };
  const expect = async (expression, expected, message) => {
    await waitForCondition(client, `(${expression}) === ${JSON.stringify(expected)}`);
    const actual = await evaluate(client, expression);
    if (actual !== expected) failures.push(`${message} Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}.`);
  };
  const drag = async (card, ...arrows) => {
    await evaluate(client, `(() => {
      const handle = ${board}.querySelector('[data-gds-kanban-card="${card}"] [data-gds-kanban-drag-handle]');
      handle.scrollIntoView({ block: 'center' });
      handle.focus();
    })()`);
    await wait(200);
    await press('Space');
    for (const arrow of arrows) await press(arrow);
    await press('Space');
  };
  const focused = `(() => {
    const element = document.activeElement;
    const card = element?.closest('[data-gds-kanban-card]')?.getAttribute('data-gds-kanban-card');
    const toggle = element?.hasAttribute('data-gds-kanban-column-toggle') ? element.closest('[data-gds-kanban-column]') : null;
    return card ?? (toggle ? 'toggle:' + toggle.getAttribute('data-gds-kanban-column') : element?.tagName);
  })()`;

  // One arrow press moves a card one place or one column, in both writing directions.
  for (const direction of ['ltr', 'rtl']) {
    const [forward, back] = direction === 'rtl' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    // The locale, not a dir attribute, is what mirrors the board.
    await client.send('Page.navigate', { url: `${absoluteUrl()}${direction === 'rtl' ? '?locale=he' : ''}` });
    await waitForReady(client);
    await waitForCondition(client, `!!${board} && document.documentElement.dir === '${direction}'`, { timeout: 15000 });
    await wait(500);
    const columnOrder = `(() => {
      const left = (id) => ${board}.querySelector('[data-gds-kanban-column="' + id + '"]').getBoundingClientRect().left;
      return left('todo') > left('done') ? 'rtl' : 'ltr';
    })()`;
    await expect(columnOrder, direction, `${direction}: the columns are not laid out in the writing direction.`);

    await drag('draft-proposal', 'ArrowDown');
    await expect(cardsIn('todo'), 'schedule-review,draft-proposal', `${direction}: keyboard reorder failed.`);
    await expect(focused, 'draft-proposal', `${direction}: focus did not stay on the reordered card.`);

    await drag('draft-proposal', forward);
    await expect(cardsIn('in-progress'), 'design-review,draft-proposal', `${direction}: keyboard move across columns failed.`);
    await expect(focused, 'draft-proposal', `${direction}: focus did not follow the card across columns.`);

    await drag('draft-proposal', forward);
    await expect(cardsIn('in-progress'), 'design-review', `${direction}: drop on the folded column failed.`);
    await expect(focused, 'toggle:done', `${direction}: focus was lost after a drop on a folded column.`);
    await evaluate(client, `document.activeElement.click()`);
    await expect(cardsIn('done'), 'draft-proposal', `${direction}: the folded column did not receive the card.`);

    await drag('design-review', back);
    await expect(cardsIn('todo'), 'design-review,schedule-review', `${direction}: keyboard move back failed.`);
  }

  // The menu reorders, keeps focus on the card and announces the position.
  await evaluate(client, `localStorage.removeItem('gds-reference-locale')`);
  await client.send('Page.navigate', { url: absoluteUrl() });
  await waitForReady(client);
  await waitForCondition(client, `!!${board} && document.documentElement.dir === 'ltr'`, { timeout: 15000 });
  await evaluate(client, `${board}.querySelector('[data-gds-kanban-card="draft-proposal"] [data-gds-action-menu]').focus()`);
  await press('Space');
  await waitForCondition(client, `!!document.querySelector('[role="menuitem"]')`);
  await expect(
    `(() => {
      const items = [...document.querySelectorAll('[role="menuitem"]')];
      const box = items[0].getBoundingClientRect();
      return items.every((item) => item.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
        && items[0].contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
    })()`,
    true,
    'The open card menu is not visible.',
  );
  await evaluate(client, `[...document.querySelectorAll('[role="menuitem"]')].find((entry) => entry.textContent === 'Move down').click()`);
  await expect(cardsIn('todo'), 'schedule-review,draft-proposal', 'Move down in the menu failed.');
  await expect(focused, 'draft-proposal', 'Focus was lost after a menu reorder.');
  await expect(
    `[...${board}.querySelectorAll('[role="status"]')].some((node) => node.textContent.includes('position 2 of 2'))`,
    true,
    'The menu reorder was not announced.',
  );

  // Centre points of a card's handle and of a drop target, with both in view.
  const points = (card, target, keepTargetCentred = false) => evaluate(client, `(() => {
    const handle = ${board}.querySelector('[data-gds-kanban-card="${card}"] [data-gds-kanban-drag-handle]');
    // A release near the window edge would auto-scroll the target away.
    (${keepTargetCentred} ? ${board}.querySelector('${target}') : handle).scrollIntoView({ block: 'center' });
    const centre = (node) => {
      const box = node.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    };
    return { from: centre(handle), to: centre(${board}.querySelector('${target}')) };
  })()`);
  const along = ({ from, to }) => [1, 2, 3, 4, 5, 6, 7, 8].map((step) => ({ x: from.x + ((to.x - from.x) * step) / 8, y: from.y + ((to.y - from.y) * step) / 8 }));

  // A mouse drag lands on the card under the pointer.
  const mouse = await points('schedule-review', '[data-gds-kanban-card="design-review"]');
  await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...mouse.from, button: 'left', clickCount: 1 });
  for (const point of along(mouse)) {
    await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point, button: 'left', buttons: 1 });
    await wait(60);
  }
  await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...mouse.to, button: 'left', clickCount: 1 });
  await expect(cardsIn('in-progress'), 'schedule-review,design-review', 'A mouse drag did not land where it was released.');

  // Column headers stay in view while the cards scroll under them, and the card accent shows.
  const loadMore = `[...${board}.querySelectorAll('[data-gds-kanban-footer="todo"] button')][0]`;
  for (let page = 0; page < 2; page += 1) {
    await evaluate(client, `${loadMore}?.click()`);
    await wait(300);
  }
  const scrolled = await evaluate(client, `(() => {
    const viewport = ${board}.querySelector('.mantine-ScrollArea-viewport');
    const header = ${board}.querySelector('[data-gds-kanban-column-header="todo"]');
    viewport.scrollIntoView({ block: 'center' });
    viewport.scrollLeft = 0;
    const before = header.getBoundingClientRect().top;
    viewport.scrollTop = viewport.scrollHeight;
    const card = ${board}.querySelector('[data-gds-kanban-accent="ocean"]');
    return {
      scrolled: viewport.scrollTop > 0,
      moved: Math.round(header.getBoundingClientRect().top - before),
      above: header.getBoundingClientRect().top - viewport.getBoundingClientRect().top,
      covering: header.contains(document.elementFromPoint(header.getBoundingClientRect().left + 4, header.getBoundingClientRect().top + 4)),
      stripe: card ? getComputedStyle(card).borderInlineStartWidth : null,
    };
  })()`);
  if (!scrolled.scrolled) failures.push('The demo board did not scroll, so the sticky header was not exercised.');
  if (scrolled.above < -1 || !scrolled.covering) failures.push(`The column header did not stay in view after scrolling (${JSON.stringify(scrolled)}).`);
  if (scrolled.stripe !== '3px') failures.push(`The card accent stripe is ${scrolled.stripe}, expected 3px.`);
  await evaluate(client, `${board}.querySelector('.mantine-ScrollArea-viewport').scrollTop = 0`);

  // Drag, menu and fold buttons: 44px on a touch screen, compact with a mouse.
  const sizes = `[...${board}.querySelectorAll('[data-gds-kanban-drag-handle], [data-gds-action-menu], [data-gds-kanban-column-toggle]')]
    .map((node) => Math.round(Math.min(node.getBoundingClientRect().width, node.getBoundingClientRect().height)))`;
  await expect(`Math.max(...${sizes}) < 44`, true, 'Buttons are no longer compact with a fine pointer.');
  await client.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await client.send('Page.navigate', { url: absoluteUrl() });
  await waitForReady(client);
  await waitForCondition(client, `!!${board}`, { timeout: 15000 });
  await expect(`Math.min(...${sizes}) >= 44`, true, 'A board button is under 44px on a touch screen.');

  // A touch drag reaches a folded column of the stacked board.
  const touch = await points('design-review', '[data-gds-kanban-column="done"]', true);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch.from] });
  for (const point of along(touch)) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
    await wait(60);
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(cardsIn('in-progress'), '', 'A touch drag onto a folded column did not move the card.');
  await expect(
    `${board}.querySelector('[data-gds-kanban-column="done"] [data-gds-kanban-column-header] .mantine-Badge-root').textContent`,
    '1',
    'The folded column did not count the card dropped on it.',
  );

  await client.close();
} finally {
  await browserSession.close();
  await previewServer?.kill('SIGTERM');
}

if (failures.length) {
  console.error('GDS Kanban drag accessibility runtime verification failed:');
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log(`GDS Kanban drag accessibility runtime verification passed at ${baseUrl}${route}.`);
// Exit explicitly: orphaned preview-server/browser child handles keep the event loop alive
// under CI and would hang verify:release until the job timeout. The OS reaps the orphans.
process.exit(0);
