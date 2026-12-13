import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';
import { measureCorpusLeakage } from './lib/i18n-leakage.mjs';
import { TARGET_FILES, extractPhrases } from './lib/site-phrases.mjs';
import { chooseTranslationValue, translate, translationRunFailure, TRANSLATION_LOCALES } from './lib/translate.mjs';
import { readLabelIndexes } from './lib/package-label-precedence.mjs';
import { SITE_PHRASE_CORRECTIONS } from './site-phrase-corrections.mjs';

const traverse = traverseModule.default ?? traverseModule;

const root = process.cwd();
const targetFiles = TARGET_FILES;

// Locale list lives in lib/translate.mjs: the site and the package packs must cover the same locales.
const localeIds = TRANSLATION_LOCALES;
const outDir = resolve(root, 'apps/playground/src/generated-site-phrases');


function parseExistingLocale(locale) {
  try {
    const source = readFileSync(resolve(outDir, `${locale}.ts`), 'utf8');
    const match = source.match(/export const generatedSitePhrases: Record<string, string> = (\{[\s\S]*?\n\}) as const;/);
    if (!match) return {};
    return Function(`return (${match[1]});`)();
  } catch {
    return {};
  }
}


const phrases = new Set();
for (const relativePath of targetFiles) {
  const source = readFileSync(resolve(root, relativePath), 'utf8');
  for (const phrase of extractPhrases(source)) {
    phrases.add(phrase);
  }
}

const sortedPhrases = [...phrases].sort((a, b) => a.localeCompare(b));
const existingByLocale = Object.fromEntries(localeIds.map((locale) => [locale, parseExistingLocale(locale)]));
const generated = Object.fromEntries(localeIds.map((locale) => [locale, {}]));
const translationJobs = [];

// A stored value is retried when it equals its English source AND another locale translated
// the same phrase — peer evidence the phrase is translatable. Values identical across every
// locale (e.g. component-name lists) are left alone.
//
// Retry set comes from `measureCorpusLeakage()`, the same measurement `verify:i18n-leakage` uses.
const leakedByLocale = Object.fromEntries(localeIds.map((locale) => [locale, new Set()]));
if (existsSync(outDir)) {
  for (const row of measureCorpusLeakage(outDir, { referenceIsKey: true }).rows) {
    if (leakedByLocale[row.locale]) leakedByLocale[row.locale] = new Set(row.leakedKeys);
  }
}

// Short labels that a package message also translates take the package value (issue 996).
const labelIndexes = readLabelIndexes(root, localeIds);

let retried = 0;
let failedCalls = 0;
let preservedOnFailure = 0;
const englishFallbacks = [];
let fromPackage = 0;
let replacedByPackage = 0;
let corrected = 0;
for (const en of sortedPhrases) {
  for (const locale of localeIds) {
    const existingTranslation = existingByLocale[locale][en];
    const packageValue = labelIndexes[locale].labels.get(en);
    if (packageValue !== undefined) {
      generated[locale][en] = packageValue;
      fromPackage += 1;
      if (existingTranslation !== packageValue) replacedByPackage += 1;
      continue;
    }

    // Site-only phrases whose machine translation took the wrong sense (issue 999).
    const correction = SITE_PHRASE_CORRECTIONS[locale]?.[en];
    if (correction) {
      generated[locale][en] = correction;
      corrected += 1;
      continue;
    }

    const isStored = typeof existingTranslation === 'string' && existingTranslation.trim().length > 0;
    const leaked = isStored && leakedByLocale[locale].has(en);

    if (isStored && !leaked) {
      generated[locale][en] = existingTranslation;
      continue;
    }

    if (leaked) retried += 1;
    translationJobs.push(async () => {
      // On failure `result.text` is the English source. Writing it over a stored translation
      // would downgrade shipped copy, and the retry path targets exactly the values that
      // already look English-ish — so a failed retry is what turns "looks like leakage" into
      // leakage. `chooseTranslationValue` holds that rule (issue 660).
      const choice = chooseTranslationValue(await translate(en, locale), existingTranslation);
      generated[locale][en] = choice.value;
      if (choice.failed) failedCalls += 1;
      if (choice.preserved) preservedOnFailure += 1;
      if (choice.failed && !choice.preserved) englishFallbacks.push(`${locale}: ${en}`);
    });
  }
}

if (retried > 0) {
  console.log(`Retrying ${retried} peer-evidenced untranslated value(s) (issue 588).`);
}

async function runBounded(jobs, concurrency = 24) {
  let index = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (index < jobs.length) {
      const job = jobs[index];
      index += 1;
      await job();
    }
  });
  await Promise.all(workers);
}

await runBounded(translationJobs);

mkdirSync(outDir, { recursive: true });

for (const locale of localeIds) {
  const sorted = Object.fromEntries(
    Object.entries(generated[locale]).sort((a, b) => a[0].localeCompare(b[0])),
  );
  writeFileSync(
    resolve(outDir, `${locale}.ts`),
    `// Generated by scripts/generate-site-phrase-translations.mjs.\n` +
    `// Per-locale phrase map: English phrase -> ${locale} translation.\n` +
    `export const generatedSitePhrases: Record<string, string> = ${JSON.stringify(sorted, null, 2)} as const;\n`,
  );
}

const totalPairs = localeIds.reduce((sum, locale) => sum + Object.keys(generated[locale]).length, 0);
console.log(`Generated ${sortedPhrases.length} phrases across ${localeIds.length} locales (${totalPairs} translated pairs).`);
console.log(`  package pack labels  ${fromPackage} taken from packages/gds-core/src/locales (${replacedByPackage} changed).`);
console.log(`  corrections ${corrected} taken from scripts/site-phrase-corrections.mjs.`);

const attempted = translationJobs.length;
if (attempted > 0) {
  console.log(`  translation calls    ${attempted} attempted, ${attempted - failedCalls} succeeded, ${failedCalls} failed (${preservedOnFailure} committed value(s) preserved).`);
}

const runFailure = translationRunFailure({ attempted, failedCalls, englishFallbacks });
if (runFailure) {
  console.error(`\n${runFailure}`);
  process.exit(1);
}
