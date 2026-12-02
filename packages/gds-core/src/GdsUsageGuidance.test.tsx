import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { GdsUsageGuidance } from './GdsUsageGuidance';

describe('GdsUsageGuidance', () => {
  it('renders each section that has content, under headings of the requested level', () => {
    renderWithGds(
      <GdsUsageGuidance
        headingOrder={3}
        whenToUse="To pick one date."
        whenNotToUse="For a range, use GdsDateRangeInput."
        variants={[{ name: 'Date', description: 'One day.' }]}
        states={[{ name: 'Error', description: 'Shows the message under the field.' }]}
        dos={['Label the field.']}
        donts={['Do not type dates into a TextInput.']}
      />,
    );
    for (const name of ['When to use', 'Variants', 'States', 'Do', "Don't"]) {
      expect(screen.getByRole('heading', { level: 3, name })).toBeInTheDocument();
    }
    expect(screen.getByText('For a range, use GdsDateRangeInput.')).toBeInTheDocument();
    expect(screen.getByText('Label the field.')).toBeInTheDocument();
  });

  it('leaves out sections without content', () => {
    renderWithGds(<GdsUsageGuidance whenToUse="Always." />);
    expect(screen.getAllByRole('heading')).toHaveLength(1);
  });
});
