import { describe, expect, it } from 'vitest';
import { chooseTranslationValue, translationRunFailure } from './translate.mjs';

describe('chooseTranslationValue (issue 660)', () => {
  it('writes the translation when the call succeeded', () => {
    expect(chooseTranslationValue({ text: 'Layoutschema JSON', ok: true }, 'Layoutschema JSON'))
      .toEqual({ value: 'Layoutschema JSON', preserved: false, failed: false });
  });

  it('keeps the committed translation when the call failed, rather than downgrading it to English', () => {
    expect(chooseTranslationValue({ text: 'Layout schema JSON', ok: false }, 'Layoutschema JSON'))
      .toEqual({ value: 'Layoutschema JSON', preserved: true, failed: true });
  });

  it('falls back to English only when nothing is committed to preserve', () => {
    expect(chooseTranslationValue({ text: 'Layout schema JSON', ok: false }, undefined))
      .toEqual({ value: 'Layout schema JSON', preserved: false, failed: true });
  });

  it('treats a blank stored value as nothing to preserve', () => {
    expect(chooseTranslationValue({ text: 'Overlay stack governance', ok: false }, '   '))
      .toEqual({ value: 'Overlay stack governance', preserved: false, failed: true });
  });

  it('reports a successful call that legitimately returns the source text as a success, not a fallback', () => {
    expect(chooseTranslationValue({ text: 'JSON', ok: true }, 'JSON'))
      .toEqual({ value: 'JSON', preserved: false, failed: false });
  });
});

describe('translationRunFailure', () => {
  it('passes a run with no failed calls', () => {
    expect(translationRunFailure({ attempted: 40, failedCalls: 0, englishFallbacks: [] })).toBeNull();
  });

  it('passes a run whose few failures all kept a committed translation', () => {
    expect(translationRunFailure({ attempted: 40, failedCalls: 2, englishFallbacks: [] })).toBeNull();
  });

  it('fails a run over the failure-rate limit', () => {
    expect(translationRunFailure({ attempted: 10, failedCalls: 10, englishFallbacks: [] })).toMatch(/10 of 10 translation calls failed/);
  });

  it('fails a run below the rate limit that wrote English where nothing was committed (issue 1094)', () => {
    const message = translationRunFailure({ attempted: 40, failedCalls: 1, englishFallbacks: ['ja: Sport marks'] });
    expect(message).toMatch(/1 phrase\(s\) have no translation/);
    expect(message).toContain('ja: Sport marks');
  });
});
