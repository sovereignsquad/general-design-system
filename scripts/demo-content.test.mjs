import { describe, expect, it } from 'vitest';
import {
  DEMO_CONTENT_BUDGET,
  compareDemoContentBudget,
  countDemoContentTerms,
  extractDemoContentText,
  scanDemoContent,
} from './demo-content.config.mjs';

const ROOT = process.cwd();

describe('reference site demo content', () => {
  it('keeps client and sport terms at their budget', () => {
    const { files, totals } = scanDemoContent(ROOT);
    expect(files).toContain('pattern-pages.tsx');
    expect(files).toContain('showcase-pages.tsx');
    expect(compareDemoContentBudget(totals, DEMO_CONTENT_BUDGET)).toEqual([]);
  });

  it('counts string literals, template text and JSX text', () => {
    const source = "const a = 'Padel court'; const b = `${n} dancers at Class USA`; const c = <p title=\"Swim\">Soccer camp</p>;";
    expect(countDemoContentTerms(extractDemoContentText('a.tsx', source))).toEqual({
      dance: 1, padel: 1, swim: 1, soccer: 1, camp: 1, 'class usa': 1,
    });
  });

  it('ignores identifiers, import paths, comments and longer words', () => {
    const source = "import x from './sport';\n// soccer\nconst sport = GdsSportBadge; const t = 'Transport campaign coach-marks';";
    expect(countDemoContentTerms(extractDemoContentText('a.ts', source))).toEqual({});
  });

  it('fails above the budget and below it', () => {
    expect(compareDemoContentBudget({ padel: 1 }, {})).toEqual([expect.stringContaining('1 found, 0 allowed')]);
    expect(compareDemoContentBudget({}, { sport: 2 })).toEqual([expect.stringContaining('Lower the budget to 0')]);
  });
});
