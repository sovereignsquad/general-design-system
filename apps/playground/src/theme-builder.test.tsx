import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createBrandTheme, GDS_DEFAULT_DESIGN_RULE_PROFILE } from '@sovereignsquad/gds-theme';
import { renderWithGds } from '../../../test-utils/render';
import { generatedSitePhrases as hungarian } from './generated-site-phrases/hu';
import { ThemeBuilder } from './ThemeBuilder';

const { cssVariables } = createBrandTheme('harbor', { designRuleProfile: GDS_DEFAULT_DESIGN_RULE_PROFILE });
const COLORS = ['brand-primary', 'brand-accent', 'state-success', 'bg-page', 'text-secondary'].map((role) => cssVariables[`--gds-${role}`]);

/** Text a reader sees outside code. Field descriptions and the language of a code block are names from the code. */
function copy() {
  const texts: string[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent!.trim();
    if (text && !walker.currentNode.parentElement!.closest('pre, code, button, style, script') && !/^(brandColors\.|css$|text$)/.test(text)) texts.push(text);
  }
  return [...texts, ...screen.getAllByRole('textbox').map((field) => field.getAttribute('placeholder')!)];
}

const fill = (colors: string[]) => screen.getAllByRole('textbox').forEach((field, index) => fireEvent.change(field, { target: { value: colors[index] } }));

describe('ThemeBuilder', () => {
  it.each([
    ['empty', null, 'Enter your five brand colors above to get a token file.'],
    ['valid', COLORS, 'Valid: the contrast meets WCAG AA'],
    ['not valid', [COLORS[0], 'none', ...COLORS.slice(2)], 'These colors cannot be used'],
  ])('has every text in the phrase packs when it is %s', (_state, colors, expected) => {
    renderWithGds(<ThemeBuilder />);
    if (colors) fill(colors);
    const seen = copy();
    expect(seen).toContain(expected);
    expect(seen.filter((text) => !hungarian[text])).toEqual([]);
  });
});
