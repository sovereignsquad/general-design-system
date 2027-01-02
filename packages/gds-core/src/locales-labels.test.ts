import { describe, expect, it } from 'vitest';
import { ar } from './locales/ar';
import { de } from './locales/de';
import { en } from './locales/en';
import { es } from './locales/es';
import { fr } from './locales/fr';
import { he } from './locales/he';
import { hu } from './locales/hu';
import { it as italian } from './locales/it';
import { ja } from './locales/ja';
import { ko } from './locales/ko';
import { ru } from './locales/ru';
import { zh } from './locales/zh';
import { referenceThemeExplorerCopy } from './ReferenceThemeExplorer.copy';

const packs: Record<string, Record<string, string>> = { ar, de, es, fr, he, hu, it: italian, ja, ko, ru, zh };
const english: Record<string, string> = en;

// One English word for two senses: a button and a finished state, or a verb and a noun.
const TWO_SENSES = new Set(['Done', 'Reset', 'Search', 'Confirmed']);

// English has one form for several numbers where another language has two or three.
const PLURAL_FORM = /\.(one|two|few|many)$/;

describe('labels of the message packs (#1354)', () => {
  it.each(Object.keys(packs))('%s has one translation for each repeated English label', (locale) => {
    const byLabel = new Map<string, Set<string>>();
    for (const [key, label] of Object.entries(english)) {
      if (TWO_SENSES.has(label) || PLURAL_FORM.test(key)) continue;
      byLabel.set(label, (byLabel.get(label) ?? new Set()).add(packs[locale][key]));
    }
    expect([...byLabel].filter(([, values]) => values.size > 1).map(([label, values]) => [label, ...values])).toEqual([]);
  });

  it('has no Hebrew vowel marks or zero-width spaces', () => {
    const marks = /[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7\u200b\ufeff]/;
    const copy = { ...packs, themeLab: JSON.stringify(referenceThemeExplorerCopy) };
    expect(Object.entries(copy).filter(([, pack]) => marks.test(JSON.stringify(pack))).map(([name]) => name)).toEqual([]);
  });

  it('has no dictionary verb as a Korean action label', () => {
    expect(Object.entries(ko).filter(([key, value]) => key.startsWith('gds.action.') && value.endsWith('다'))).toEqual([]);
  });

  it.each([
    ['ja', 'gds.action.close', '閉じる'],
    ['ko', 'gds.action.clear', '지우기'],
    ['ko', 'gds.confirm.undo', '실행 취소'],
    ['zh', 'gds.usageGuidance.states', '状态'],
    ['ru', 'gds.notifications.dismiss', 'Закрыть'],
    ['ar', 'gds.action.sort', 'فرز'],
    ['he', 'gds.usageGuidance.states', 'מצבים'],
    ['hu', 'gds.action.sort', 'Rendezés'],
    ['de', 'gds.searchableSelect.clear', 'Auswahl aufheben'],
    ['es', 'gds.notifications.retry', 'Reintentar'],
  ])('%s %s is %s', (locale, key, value) => {
    expect(packs[locale][key]).toBe(value);
  });
});
