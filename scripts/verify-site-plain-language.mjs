// Site copy is written for readers outside the project: no internal shorthand ("SSOT",
// "runtime lane", "VibeTheme") and no tracker numbers ("GH-644", "issue 487", "#970") in the text
// the site renders. Checks the string literals (not comments, not code examples) of the site copy
// files, the registries the site renders, and every package source, whose copy reaches readers
// through the reference site and through consumers' screens; and the catalog exemption reasons.
// Text hidden until expanded (API summaries, accordions) is covered here; the rendered text of
// every route is checked by verify:site-navigation-runtime.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import ts from 'typescript';
import { TARGET_FILES } from './lib/site-phrases.mjs';

const root = process.cwd();
const BANNED = [
  [/\bSSOT\b/, 'SSOT'],
  [/\bruntime lanes?\b/i, 'runtime lane'],
  [/\bGH-\d+\b/, 'a GH- tracker number'],
  [/\b(?:issues?|epic) #?\d{2,}\b/i, 'an issue number'],
  [/(?<![A-Za-z])VibeThemes?(?![A-Za-z])/, 'VibeTheme'],
  [/(?:^|[\s(,])#[1-9]\d{2,3}(?![\w])/, 'a #NNN tracker number'],
];
const packageSources = [];
for (const pkg of ['gds-theme', 'gds-core', 'gds-admin']) {
  (function walk(dir) {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(ts|tsx)$/.test(name) && !/\.test\.|^generated-|\.d\.ts$/.test(name)) packageSources.push(path.slice(root.length + 1));
    }
  })(resolve(root, 'packages', pkg, 'src'));
}
// The phrase corpus plus the per-locale copy modules (translated by hand, so not in the corpus).
const siteFiles = [...new Set([
  ...TARGET_FILES.filter((file) => file.startsWith('apps/playground/')),
  'apps/playground/src/page-copy.ts',
  'apps/playground/src/site-footer-copy.ts',
  'apps/playground/src/site-copy.ts',
  'apps/playground/src/pattern-registry.ts',
  'apps/playground/src/pattern-export-coverage.ts',
  'apps/playground/src/accessibility-evidence-registry.ts',
  ...packageSources,
])];
if (siteFiles.length === 0) {
  console.error('Site plain language: no site copy files found — refusing to pass vacuously.');
  process.exit(1);
}

const problems = [];
let literals = 0;
for (const file of siteFiles) {
  const source = ts.createSourceFile(file, readFileSync(resolve(root, file), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const visit = (node) => {
    let text = null;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isJsxText(node)) text = node.text;
    else if (ts.isTemplateExpression(node)) text = [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join(' ');
    if (text !== null && !/\bimport\s.+\sfrom\s/.test(text)) {
      literals += 1;
      for (const [pattern, label] of BANNED) {
        if (pattern.test(text)) {
          const { line } = source.getLineAndCharacterOfPosition(node.getStart());
          problems.push(`${file}:${line + 1} uses ${label}: "${text.trim().slice(0, 90)}"`);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

const exemptions = JSON.parse(readFileSync(resolve(root, 'boundary/component-catalog-exemptions.json'), 'utf8'));
for (const [name, reason] of Object.entries(exemptions.exemptions ?? {})) {
  for (const [pattern, label] of BANNED) {
    if (typeof reason === 'string' && pattern.test(reason)) problems.push(`boundary/component-catalog-exemptions.json ${name} uses ${label}: "${reason.slice(0, 90)}"`);
  }
}

if (problems.length) {
  console.error(`Site plain language failed (${problems.length}):\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`Site plain language passed: ${literals} copy literals in ${siteFiles.length} site files use no internal shorthand or tracker numbers.`);
