import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useGdsPhraseTranslation } from './useGdsPhraseTranslation.client';

const packs: Record<string, Record<string, string>> = { hu: { 'Fig jam': 'Fügelekvár' }, de: { 'Fig jam': 'Feigenmarmelade' } };
const loadIndex = async (locale: string) => {
  if (locale === 'xx') throw new Error('offline');
  return new Map(Object.entries(packs[locale] ?? {}));
};

describe('useGdsPhraseTranslation', () => {
  it('translates once the index is loaded, and never shows the previous locale', async () => {
    const { result, rerender } = renderHook(({ locale }) => useGdsPhraseTranslation({ locale, loadIndex }), { initialProps: { locale: 'hu' } });
    expect(result.current('Fig jam')).toBe('Fig jam');
    await waitFor(() => expect(result.current(' Fig  jam ')).toBe('Fügelekvár'));
    expect(result.current('Honey')).toBe('Honey');
    rerender({ locale: 'de' });
    expect(result.current('Fig jam')).toBe('Fig jam');
    await waitFor(() => expect(result.current('Fig jam')).toBe('Feigenmarmelade'));
  });

  it('keeps English when the index cannot be loaded', async () => {
    const { result } = renderHook(() => useGdsPhraseTranslation({ locale: 'xx', loadIndex }));
    await act(async () => {});
    expect(result.current('Fig jam')).toBe('Fig jam');
  });
});
