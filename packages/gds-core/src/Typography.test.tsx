import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { BodyText, CardTitle, InlineEmphasis, InlineText, LabelText, MetadataText, PageTitle, SectionTitle } from './Typography';

describe('typography roles', () => {
  it.each([
    ['PageTitle', PageTitle],
    ['SectionTitle', SectionTitle],
    ['CardTitle', CardTitle],
    ['BodyText', BodyText],
    ['MetadataText', MetadataText],
    ['LabelText', LabelText],
  ])('%s clamps to lineClamp lines and aligns with ta', (_name, Role) => {
    renderWithGds(<Role lineClamp={2} ta="center">Long copy</Role>);
    const node = screen.getByText('Long copy');
    expect(node).toHaveAttribute('data-line-clamp', 'true');
    expect(node.style.getPropertyValue('--text-line-clamp') || node.style.getPropertyValue('--title-line-clamp')).toBe('2');
    expect(node.style.textAlign).toBe('center');
    expect(node.style.display).toBe('');
  });

  it('makes an aligned span a block and leaves other elements alone', () => {
    renderWithGds(
      <>
        <MetadataText ta="end">Span</MetadataText>
        <LabelText component="div" ta="end">Div</LabelText>
        <LabelText>Plain</LabelText>
      </>,
    );
    expect(screen.getByText('Span').style.display).toBe('block');
    expect(screen.getByText('Div').style.display).toBe('');
    expect(screen.getByText('Plain').style.display).toBe('');
    expect(screen.getByText('Plain')).not.toHaveAttribute('data-line-clamp');
  });

  it('rejects the props a role owns, spread objects included', () => {
    const owned = { size: 'lg', fw: 700 };
    const colour = { c: 'dimmed' };
    const clamp = { lineClamp: 2 as const };
    const rejected = () => (
      <>
        {/* @ts-expect-error size and fw belong to the role */}
        <BodyText {...owned}>a</BodyText>
        {/* @ts-expect-error colour belongs to the role */}
        <SectionTitle {...colour}>a</SectionTitle>
        {/* @ts-expect-error truncate is lineClamp={1} */}
        <MetadataText truncate>a</MetadataText>
        {/* @ts-expect-error line height belongs to the role */}
        <LabelText lh={2}>a</LabelText>
        {/* @ts-expect-error an inline run is not clamped */}
        <InlineText {...clamp}>a</InlineText>
        {/* @ts-expect-error an inline run is not aligned */}
        <InlineEmphasis ta="center">a</InlineEmphasis>
        {/* @ts-expect-error a clamp is a bounded step */}
        <BodyText lineClamp={12}>a</BodyText>
      </>
    );
    expect(rejected).toBeTypeOf('function');
  });
});
