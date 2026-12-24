// Client and sport vocabulary in the reference site's content, and how much of it is allowed.
// `scripts/demo-content.test.mjs` counts the terms in string literals and JSX text under
// DEMO_CONTENT_ROOT. A count above its budget fails, and so does a count below it: lower the
// number in the same change that removes the usage.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

export const DEMO_CONTENT_ROOT = 'apps/playground/src';

/** Term name to pattern. Matching is case-insensitive and on whole words. */
export const DEMO_CONTENT_TERMS = {
  dance: 'danc(?:e|es|er|ers|ing)',
  padel: 'padel',
  swim: 'swim(?:s|mer|mers|ming)?',
  soccer: 'soccer',
  football: 'football',
  basketball: 'basketball',
  volleyball: 'volleyball',
  handball: 'handball',
  tennis: 'tennis',
  darts: 'darts',
  curling: 'curling',
  motorsport: 'motorsports?',
  athlete: 'athletes?',
  sport: 'sports?',
  coach: 'coach(?:es|ing)?(?!-mark)',
  camp: 'camps?',
  gym: 'gyms?',
  fitness: 'fitness',
  yoga: 'yoga',
  kids: 'kids?|child age|toddlers?',
  'class usa': 'class[ -]?usa',
  classscout: 'class ?scout',
  'your field': 'your[ -]field',
  'gold athlete': 'gold[ -]athlete',
  habigoal: 'habigoal',
  seyu: 'seyu',
};

/**
 * Allowed occurrences per term. A term that is not listed is allowed none.
 * All of these belong to the sport identity table (`GDS_SPORT_IDENTITIES`) and its
 * `GdsSportBadge` reference, where sport is the subject being documented.
 */
export const DEMO_CONTENT_BUDGET = {
  sport: 9,
  soccer: 1,
  basketball: 1,
  volleyball: 1,
  handball: 1,
  swim: 1,
  darts: 1,
  motorsport: 1,
  curling: 1,
};

const SKIPPED = /(^|\/)(__tests__|generated[^/]*)(\/|$)|\.test\.[a-z]+$/;

export function listDemoContentFiles(root) {
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .map((file) => file.split('\\').join('/'))
    .filter((file) => /\.(tsx?|json)$/.test(file) && !SKIPPED.test(file))
    .sort();
}

/** The text a visitor can read: string literals, template text and JSX text. */
export function extractDemoContentText(fileName, source) {
  const kind = fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : fileName.endsWith('.json') ? ts.ScriptKind.JSON : ts.ScriptKind.TS;
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, kind);
  const texts = [];
  const visit = (node) => {
    const isModulePath = ts.isStringLiteral(node) && node.parent
      && (ts.isImportDeclaration(node.parent) || ts.isExportDeclaration(node.parent));
    if (!isModulePath && (ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node)
      || ts.isTemplateMiddle(node) || ts.isTemplateTail(node))) {
      texts.push(node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return texts;
}

export function countDemoContentTerms(texts) {
  const counts = {};
  for (const [term, pattern] of Object.entries(DEMO_CONTENT_TERMS)) {
    const matcher = new RegExp(`\\b(?:${pattern})\\b`, 'gi');
    const total = texts.reduce((sum, text) => sum + (text.match(matcher)?.length ?? 0), 0);
    if (total) counts[term] = total;
  }
  return counts;
}

export function compareDemoContentBudget(counts, budget) {
  const terms = [...new Set([...Object.keys(counts), ...Object.keys(budget)])].sort();
  return terms.flatMap((term) => {
    const found = counts[term] ?? 0;
    const allowed = budget[term] ?? 0;
    if (found > allowed) return [`"${term}": ${found} found, ${allowed} allowed. Use a subject from another domain.`];
    if (found < allowed) return [`"${term}": ${found} found, budget says ${allowed}. Lower the budget to ${found}.`];
    return [];
  });
}

export function scanDemoContent(repoRoot) {
  const root = join(repoRoot, DEMO_CONTENT_ROOT);
  const files = listDemoContentFiles(root);
  const perFile = files.map((file) => ({
    file,
    counts: countDemoContentTerms(extractDemoContentText(file, readFileSync(join(root, file), 'utf8'))),
  }));
  const totals = {};
  for (const { counts } of perFile) {
    for (const [term, count] of Object.entries(counts)) totals[term] = (totals[term] ?? 0) + count;
  }
  return { files, perFile: perFile.filter((entry) => Object.keys(entry.counts).length), totals };
}
