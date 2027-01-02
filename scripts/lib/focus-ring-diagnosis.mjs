import { evaluate } from './browser-runtime.mjs';

/** What decides the ring of the focused element, as one line for the log of a failed check. */
export async function describeFocusRing(client) {
  const state = await evaluate(client, `(() => {
    const el = document.activeElement;
    const style = getComputedStyle(el);
    return {
      token: style.getPropertyValue('--gds-focus-ring-offset') || 'unset',
      focusVisible: el.matches(':focus-visible'),
      pageFocus: document.hasFocus(),
      transition: style.transitionProperty + ' ' + style.transitionDuration,
      animations: el.getAnimations().map((animation) => animation.transitionProperty ?? animation.animationName ?? animation.playState),
    };
  })()`);
  const offsets = await matchedOffsets(client);
  const later = await evaluate(client, 'new Promise((done) => setTimeout(() => done(getComputedStyle(document.activeElement).outlineOffset), 300))');
  return `--gds-focus-ring-offset is ${state.token}; matched offsets: ${offsets.join(' | ') || 'none'}; :focus-visible ${state.focusVisible}, page focused ${state.pageFocus}; transition ${state.transition}; animations: ${state.animations.join(', ') || 'none'}; offset 300ms later ${later}`;
}

// Read by the browser's inspector: a page cannot read the rules of a stylesheet from a file.
async function matchedOffsets(client) {
  await client.send('DOM.enable');
  await client.send('CSS.enable');
  await client.send('DOM.getDocument');
  const { result } = await client.send('Runtime.evaluate', { expression: 'document.activeElement' });
  const { nodeId } = await client.send('DOM.requestNode', { objectId: result.objectId });
  const { matchedCSSRules = [] } = await client.send('CSS.getMatchedStylesForNode', { nodeId });
  return matchedCSSRules.flatMap(({ rule, matchingSelectors }) => rule.style.cssProperties
    .filter(({ name, disabled }) => name === 'outline-offset' && !disabled)
    .map(({ value, important }) => `${rule.origin} ${matchingSelectors.map((index) => rule.selectorList.selectors[index].text).join(', ')} { ${value}${important && !value.includes('!important') ? ' !important' : ''} }`));
}
