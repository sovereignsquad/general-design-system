import { beforeEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useGdsLocalePreference } from './locale-preference';

const supported = ['en', 'de', 'hu'];

describe('useGdsLocalePreference', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, '', '/install');
  });

  it('prefers ?locale=, then the stored choice, then the fallback', () => {
    expect(renderHook(() => useGdsLocalePreference({ supported })).result.current.locale).toBe('en');
    window.localStorage.setItem('gds-locale', 'hu');
    expect(renderHook(() => useGdsLocalePreference({ supported })).result.current.locale).toBe('hu');
    window.history.replaceState(null, '', '/install?locale=de');
    expect(renderHook(() => useGdsLocalePreference({ supported })).result.current.locale).toBe('de');
  });

  it('ignores unsupported locales from the URL, storage and the setter', () => {
    window.localStorage.setItem('gds-locale', 'xx');
    window.history.replaceState(null, '', '/install?locale=yy');
    const { result } = renderHook(() => useGdsLocalePreference({ supported, fallback: 'de' }));
    expect(result.current.locale).toBe('de');
    act(() => result.current.setLocale('zz'));
    expect(result.current.locale).toBe('de');
  });

  it('remembers a choice across a reload and reflects it in the URL without a history entry', () => {
    const before = window.history.length;
    const { result } = renderHook(() => useGdsLocalePreference({ supported }));
    act(() => result.current.setLocale('hu'));
    expect(result.current.locale).toBe('hu');
    expect(window.localStorage.getItem('gds-locale')).toBe('hu');
    expect(new URL(window.location.href).searchParams.get('locale')).toBe('hu');
    expect(window.history.length).toBe(before);
    window.history.replaceState(null, '', '/patterns');
    expect(renderHook(() => useGdsLocalePreference({ supported })).result.current.locale).toBe('hu');
  });
});
