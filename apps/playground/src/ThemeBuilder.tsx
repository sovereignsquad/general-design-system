import { useMemo, useState } from 'react';
import { BodyText, DocsCodeBlock, MeaningBadge, ReferenceSection, SemanticButton } from '@sovereignsquad/gds-core';
import { AdminTextInput } from '@sovereignsquad/gds-admin';
import { createBrandTheme, GdsBrandThemeError, GDS_DEFAULT_DESIGN_RULE_PROFILE, resolveGdsFontLane } from '@sovereignsquad/gds-theme';

// Five brand colours in, a validated `:root` block of `--gds-*` variables out. The text of this page comes from
// the phrase packs; option names, roles and messages of the generator are code and stay as they are.

type BrandKey = 'navy' | 'terracotta' | 'sage' | 'cream' | 'slate';

const BRAND_FIELDS: { key: BrandKey; label: string; roles: string[] }[] = [
  { key: 'navy', label: 'Primary brand color', roles: ['brand.primary', 'bg.inverse'] },
  { key: 'terracotta', label: 'Accent color', roles: ['brand.accent', 'price'] },
  { key: 'sage', label: 'Success color', roles: ['state.success'] },
  { key: 'cream', label: 'Page background', roles: ['bg.page'] },
  { key: 'slate', label: 'Secondary text', roles: ['text.secondary'] },
];

const FONT = resolveGdsFontLane('inter').label;

const EMPTY_COLORS: Record<BrandKey, string> = {
  navy: '',
  terracotta: '',
  sage: '',
  cream: '',
  slate: '',
};

function toCssFile(cssVariables: Record<string, string>): string {
  const lightEntries = Object.entries(cssVariables).filter(([property]) => !property.endsWith('-dark'));
  return `:root {\n${lightEntries.map(([property, value]) => `  ${property}: ${value};`).join('\n')}\n}`;
}

export function ThemeBuilder() {
  const [colors, setColors] = useState<Record<BrandKey, string>>(EMPTY_COLORS);
  const [copied, setCopied] = useState(false);

  const allEmpty = BRAND_FIELDS.every((field) => colors[field.key].trim() === '');

  const result = useMemo(() => {
    try {
      const { cssVariables } = createBrandTheme({
        brandColors: colors,
        fonts: { display: FONT, body: FONT },
        // A fully custom, user-entered brand has no preset identity to compute a
        // design-rule profile from (issue 648) -- explicit, not merely the implicit default.
        designRuleProfile: GDS_DEFAULT_DESIGN_RULE_PROFILE,
      });
      return { ok: true as const, css: toCssFile(cssVariables) };
    } catch (error) {
      if (error instanceof GdsBrandThemeError) {
        return { ok: false as const, findings: error.findings.map((finding) => finding.message) };
      }
      return { ok: false as const, findings: [error instanceof Error ? error.message : String(error)] };
    }
  }, [colors]);

  const setColor = (key: BrandKey) => (value: string) => {
    setColors((current) => ({ ...current, [key]: value }));
    setCopied(false);
  };

  const copyCss = () => {
    if (result.ok && typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(result.css);
      setCopied(true);
    }
  };

  return (
    <ReferenceSection
      title="Theme builder"
      description="Paste your five brand colors to get a token file for your app. The contrast of the colors is checked against WCAG AA, as in every theme of the system. Put the CSS variables of the file at the root of your document once."
    >
      {BRAND_FIELDS.map((field) => (
        <AdminTextInput
          key={field.key}
          name={field.key}
          label={field.label}
          description={`brandColors.${field.key}: ${field.roles.join(', ')}`}
          placeholder="Paste a 3- or 6-digit hex color"
          size="sm"
          value={colors[field.key]}
          onChange={setColor(field.key)}
        />
      ))}

      <br />

      {allEmpty ? (
        <BodyText>Enter your five brand colors above to get a token file.</BodyText>
      ) : result.ok ? (
        <>
          <MeaningBadge variant="validation" label="Valid: the contrast meets WCAG AA" />
          <DocsCodeBlock code={result.css} language="css" title="Your token file" withCopy={false} />
          <SemanticButton action="copy" brandVariant="secondary" size="sm" onClick={copyCss} />
          {copied ? <BodyText>Copied to clipboard.</BodyText> : null}
        </>
      ) : (
        <>
          <MeaningBadge variant="attention" label="These colors cannot be used" />
          <BodyText>Each field needs a hex color, and both text colors must be readable on the page background.</BodyText>
          <DocsCodeBlock code={result.findings.join('\n')} language="text" title="Messages of the generator" withCopy={false} />
        </>
      )}
    </ReferenceSection>
  );
}
