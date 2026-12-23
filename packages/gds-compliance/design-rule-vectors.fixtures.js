// Shared by the gds-compliance and gds-eslint-config accent-as-background tests.
export const ACCENT = '--gds-brand-accent';
export const DANGER = '--gds-state-danger';

export const ACCENT_BACKGROUND_VECTORS = [
  { name: 'accent text colour beside a dominant background', code: `const s = { background: 'var(--gds-bg-page)', color: 'var(${ACCENT})' };`, tokens: [] },
  { name: 'custom-property definition key', code: `const s = { '${ACCENT}': brand, background: 'var(--gds-bg-page)' };`, tokens: [] },
  { name: 'minified definitions beside an unrelated background', code: `var a={"${ACCENT}":t,"${DANGER}":d};var b={background:x.page};`, tokens: [] },
  { name: 'template with two declarations', code: `const css = \`background: var(--gds-bg-page); color: var(${ACCENT});\`;`, tokens: [] },
  { name: 'value wrapped onto the next line', code: `const s = {\n  background:\n    'var(${ACCENT})',\n};`, tokens: [ACCENT] },
  { name: 'JSX bg attribute', code: `const a = <Box bg="var(${ACCENT})" />;`, tokens: [ACCENT] },
  { name: 'JSX background expression attribute', code: `const a = <Box background={'var(${ACCENT})'} />;`, tokens: [ACCENT] },
  { name: 'backgroundColor property', code: `const s = { backgroundColor: 'var(${DANGER})' };`, tokens: [DANGER] },
  { name: 'gradient value', code: `const s = { background: 'linear-gradient(var(--gds-bg-page), var(${ACCENT}))' };`, tokens: [ACCENT] },
  { name: 'template property value', code: `const s = { background: \`var(${ACCENT})\` };`, tokens: [ACCENT] },
  { name: 'longer unrelated name', code: `const s = { background: 'var(${ACCENT}-tint)' };`, tokens: [] },
  { name: 'var() fallback', code: `const s = { background: 'var(--gds-bg-page, var(${ACCENT}))' };`, tokens: [ACCENT] },
  { name: 'properties on separate lines', code: `const s = {\n  color: 'var(${ACCENT})',\n  background: 'var(--gds-bg-page)',\n};`, tokens: [] },
  { name: 'declaration in a CSS string', code: `const css = \`.x { background-color: var(${DANGER}); }\`;`, tokens: [DANGER] },
  { name: 'definition and dominant background in a CSS string', code: `const css = \`.x { ${DANGER}: red; background: var(--gds-bg-page); }\`;`, tokens: [] },
  { name: 'declaration in a quoted string', code: `const css = 'background: var(${ACCENT});';`, tokens: [ACCENT] },
  { name: 'template hole inside a gradient', code: `const css = \`background: linear-gradient(\${angle}, var(${ACCENT}));\`;`, tokens: [ACCENT] },
  { name: 'conditional value', code: `const s = { bg: active ? 'var(${ACCENT})' : 'var(--gds-bg-page)' };`, tokens: [ACCENT] },
  { name: 'style member assignment', code: `element.style.background = 'var(${ACCENT})';`, tokens: [ACCENT] },
  { name: 'comment', code: `// background: 'var(${ACCENT})'\nconst a = 1;`, tokens: [] },
  { name: 'next JSX attribute', code: `const a = <Box bg="var(--gds-bg-page)" c="var(${ACCENT})" />;`, tokens: [] },
];
