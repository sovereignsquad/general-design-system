// Site copy is written for readers outside the project: no internal shorthand ("SSOT",
// "runtime lane") and no tracker numbers ("GH-644", "issue 487") in the text the site renders.
// Checks the string literals of the files that hold page copy (the site phrase corpus), not
// comments, and not code examples (literals containing an import statement).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';
import { TARGET_FILES } from './lib/site-phrases.mjs';

const root = process.cwd();
const BANNED = [
  [/\bSSOT\b/, 'SSOT'],
  [/\bruntime lanes?\b/i, 'runtime lane'],
  [/\bGH-\d+\b/, 'a GH- tracker number'],
  [/\bissues? #?\d{2,}\b/i, 'an issue number'],
];
// The phrase corpus plus the per-locale copy modules (translated by hand, so not in the corpus).
const siteFiles = [...new Set([
  ...TARGET_FILES.filter((file) => file.startsWith('apps/playground/')),
  'apps/playground/src/page-copy.ts',
  'apps/playground/src/site-footer-copy.ts',
  'apps/playground/src/site-copy.ts',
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

if (problems.length) {
  console.error(`Site plain language failed (${problems.length}):\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`Site plain language passed: ${literals} copy literals in ${siteFiles.length} site files use no internal shorthand or tracker numbers.`);
