import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, dirname, join, resolve } from 'node:path';
import { findAccentBackgrounds } from './accent-background.js';
import { hasBrowserDialog } from './browser-dialogs.js';
import { hasRawColor } from './color-literals.js';
import { compareWithBaseline, readCssBaseline, writeCssBaseline } from './css-baseline.js';
import { findRawCssValues } from './css-values.js';
import { findFontsInMarkup, findFontsInScript } from './fonts.js';
import { parseSource, readCode } from './source-tokens.js';
import { GDS_ENTRY_SPECIFIER, importsAny, localNames, parseImports } from './import-parser.js';
import { findUnresolvedHtmlVars } from './standalone-html.js';
import { findPaletteModules } from './theme-sources.js';
import {
  hasRequiredExceptionFields, listSkippedAdapters, readManifest, toScannableManifest, validateManifest, validateManifestFile,
} from './manifest-validation.js';
import { DEFAULT_IGNORED_DIRECTORIES, describeSkip, findSkipReason, skippedNameReason, walkRepository } from './scan-scope.js';
import { ACCENT_BACKGROUND_VARIABLES } from './generated-accent-background-vars.js';

/** File extensions the source rules read, compared case-insensitively. */
export const scannedExtensions = Object.freeze(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs']);
const INLINE_COLOR_STYLE_PATTERN = /style\s*=\s*\{\s*\{[\s\S]{0,700}\b(?:color|background|backgroundColor|borderColor|fill|stroke)\s*:\s*['"`](?!var\(|currentColor\b|inherit\b|transparent\b|unset\b|none\b)[^'"`]+['"`]/;
// Matches `var(--token, <fallback>)` where <fallback> is a plain value or one hsl()/oklch()
// function without nested parens. A literal used only as a var() fallback is not a styling authority --
// the variable is -- so it must not count the way a bare literal does. INLINE_COLOR_STYLE_PATTERN already excludes var(...) for JSX style={{}}; this
// brings the scan used by the basic and strict raw-color rules to the same standard.
const VAR_FALLBACK_WRAPPER_PATTERN = /var\(\s*--[\w-]+\s*,\s*(?:(?:hsla?|oklch)\([^()]*\)|[^()])*\)/g;

function stripVarFallbacksForColorScan(content) {
  // Blank the fallback segment only, preserving string length so any future line/column
  // reporting stays correct. A bare literal elsewhere in the same file is unaffected.
  return content.replace(VAR_FALLBACK_WRAPPER_PATTERN, (full) =>
    full.replace(/(--[\w-]+\s*,\s*)(.*)(\))$/s, (_m, prefix, fallback, suffix) =>
      prefix + fallback.replace(/[^\s]/g, ' ') + suffix));
}
const NON_TOKEN_RADIUS_PATTERN = /\b(?:borderRadius|radius)\s*[:=]\s*(?:\{\s*)?(?:['"]?\d+(?:\.\d+)?(?:px|rem)?['"]?|\d+(?:\.\d+)?)/;
const IMPORT_SOURCE_PATTERN = /(?:import\s+[^'"]*?from\s*|import\s*)['"]([^'"]+)['"]/g;
const DEFAULT_FORBIDDEN_IMPORTS = ['@/components/ui/', '@radix-ui/', 'tailwindcss', 'lucide-react'];
const STRICT_RULE_METADATA = {
  'strict.import.mantine-core': {
    family: 'package-import',
    allowedExceptionCategories: ['package-coverage-gap', 'migration-bridge', 'dependency-boundary'],
    remediation: 'Use package-native GDS primitives instead of direct @mantine/core imports in consumer code.',
  },
  'strict.import.tabler-icons': {
    family: 'package-import',
    allowedExceptionCategories: ['package-coverage-gap', 'migration-bridge', 'dependency-boundary'],
    remediation: 'Use GdsIcon, GdsIcons, or semantic GDS actions instead of direct @tabler/icons-react imports.',
  },
  'strict.raw-control': {
    family: 'raw-control',
    allowedExceptionCategories: ['runtime-constraint', 'package-coverage-gap', 'migration-bridge'],
    remediation: 'Use GDS form, button, action, or public-flow primitives for raw controls.',
  },
  'strict.browser-dialog': {
    family: 'runtime-control',
    allowedExceptionCategories: ['runtime-constraint', 'migration-bridge'],
    remediation: 'Use GDS confirmation and notification contracts instead of alert(), window.confirm(), or prompt().',
  },
  'strict.raw-table': {
    family: 'raw-table',
    allowedExceptionCategories: ['package-coverage-gap', 'migration-bridge'],
    remediation: 'Use AdminDataTable, AdminAnalyticsTable, SimpleDataTable, or AdvancedDataTable.',
  },
  'strict.inline-style': {
    family: 'inline-style',
    allowedExceptionCategories: ['runtime-constraint', 'product-authored-experience', 'package-coverage-gap', 'migration-bridge'],
    remediation: 'Use GdsSafeBox, GdsMediaFrame, GdsOverflowFrame, GdsResponsiveVisibility, GDS layout primitives, or declare a narrow approved exception.',
  },
  'strict.raw-color': {
    family: 'raw-color',
    allowedExceptionCategories: ['product-authored-experience', 'runtime-constraint', 'package-coverage-gap', 'migration-bridge'],
    remediation: 'Move color authority into GDS theme tokens or a reviewed theme ownership lane; consumer code must not contain app-local colour literals.',
  },
  'strict.inline-color': {
    family: 'inline-color',
    allowedExceptionCategories: ['product-authored-experience', 'runtime-constraint', 'package-coverage-gap', 'migration-bridge'],
    remediation: 'Use semantic GDS tokens, component props, or a governed GDS styling primitive instead of inline color/background/fill/stroke literals.',
  },
  'strict.non-token-radius': {
    family: 'radius-token',
    allowedExceptionCategories: ['product-authored-experience', 'runtime-constraint', 'package-coverage-gap', 'migration-bridge'],
    remediation: 'Use GDS radius tokens or package-native component radius props instead of raw numeric radius values in consumer code.',
  },
  'strict.raw-css-value': {
    family: 'raw-css-value',
    allowedExceptionCategories: ['product-authored-experience', 'runtime-constraint', 'package-coverage-gap', 'migration-bridge'],
    remediation: 'Replace hand-written stylesheet values with GDS tokens, or keep definitions in a theme ownership file.',
  },
  'strict.local-gds-adapter': {
    family: 'local-adapter',
    allowedExceptionCategories: ['package-coverage-gap', 'migration-bridge'],
    remediation: 'Declare the adapter in gds-adoption.json or migrate to a package-native GDS contract.',
  },
  'strict.admin.local-wrapper': {
    family: 'admin-wrapper',
    allowedExceptionCategories: ['package-coverage-gap', 'migration-bridge'],
    remediation: 'Use package-native GDS admin, core, and semantic primitives instead of product-local admin layout, form, card, badge, button, breadcrumb, or field wrappers.',
  },
};
const DEFAULT_STALE_DOCUMENTATION_REFERENCES = [
  '/Users/Shared/Projects/GENERAL_DESIGN_SYSTEM',
  'GENERAL_DESIGN_SYSTEM',
];
const DEFAULT_APPROVED_THEME_LANES = [
  'gdsTheme',
  'gdsDarkPublicTheme',
  'gdsFlatSurfaceTheme',
  'gdsEditorialPublicTheme',
  'createPublicBrandTheme',
];
function parseDateInput(value) {
  if (!value || typeof value !== 'string') {
    return null;
  }

  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function daysBetween(now, future) {
  return Math.ceil((future.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export { validateManifest };

function getCurrentDate(input) {
  return parseDateInput(input) ?? new Date();
}

/** The exception rules that depend on the current date. */
function validateRemovalDates(manifest, currentDate) {
  const findings = [];

  for (const exception of manifest.approvedExceptions ?? []) {
    if (exception.category === 'dependency-boundary' && hasRequiredExceptionFields(exception)) {
      const removeBy = parseDateInput(exception.removeBy);
      if (removeBy) {
        const remainingDays = daysBetween(currentDate, removeBy);
        if (remainingDays < 0) {
          findings.push({
            rule: 'dependency-boundary.remove-by-expired',
            severity: exception.enforcementMode === 'warn' ? 'warn' : 'error',
            file: exception.surface,
            message: `Dependency-boundary exception "${exception.surface}" passed removeBy ${exception.removeBy}. Remove the bypass or renew reviewed governance metadata.`,
          });
        } else if (remainingDays <= 14) {
          findings.push({
            rule: 'dependency-boundary.remove-by-soon',
            severity: 'warn',
            file: exception.surface,
            message: `Dependency-boundary exception "${exception.surface}" reaches removeBy ${exception.removeBy} in ${remainingDays} day(s).`,
          });
        }
      }
    }
  }

  return findings;
}

function summarizeFindingSeverity(findings) {
  return findings.reduce((summary, finding) => {
    if (finding.severity === 'error') {
      summary.errors += 1;
    } else {
      summary.warnings += 1;
    }
    return summary;
  }, { errors: 0, warnings: 0 });
}

export function createExceptionLifecycleReport(manifest, options = {}) {
  const currentDate = getCurrentDate(options.currentDate);
  const exceptions = manifest.approvedExceptions ?? [];
  const dependencyExceptions = exceptions.filter((entry) => entry.category === 'dependency-boundary');
  const items = dependencyExceptions.map((entry) => {
    const removeBy = parseDateInput(entry.removeBy);
    const remainingDays = removeBy ? daysBetween(currentDate, removeBy) : null;
    const expiryBucket =
      entry.status === 'expired' || (remainingDays != null && remainingDays < 0)
        ? 'expired'
        : remainingDays != null && remainingDays <= 14
          ? 'expiring-soon'
          : remainingDays != null
            ? 'scheduled'
            : 'unscheduled';

    return {
      surface: entry.surface,
      owner: entry.owner ?? 'unknown',
      dependency: entry.dependency ?? 'unknown',
      replacementIssue: entry.replacementIssue ?? null,
      status: entry.status ?? 'unknown',
      riskLevel: entry.riskLevel ?? 'unknown',
      enforcementMode: entry.enforcementMode ?? 'error',
      removeBy: entry.removeBy ?? null,
      expiryBucket,
      remainingDays,
    };
  });

  const countsByRisk = {};
  const countsByOwner = {};
  const countsByExpiryBucket = {};

  for (const item of items) {
    countsByRisk[item.riskLevel] = (countsByRisk[item.riskLevel] ?? 0) + 1;
    countsByOwner[item.owner] = (countsByOwner[item.owner] ?? 0) + 1;
    countsByExpiryBucket[item.expiryBucket] = (countsByExpiryBucket[item.expiryBucket] ?? 0) + 1;
  }

  return {
    checkedAt: currentDate.toISOString().slice(0, 10),
    totalExceptions: exceptions.length,
    dependencyBoundaryCount: items.length,
    countsByRisk,
    countsByOwner,
    countsByExpiryBucket,
    items,
  };
}

export function createAdoptionReport(report, options = {}) {
  const lifecycle = createExceptionLifecycleReport(report.manifest, options);
  const { errors, warnings } = summarizeFindingSeverity(report.findings);
  const suppressedExceptionDebt = lifecycle.items.reduce((count, item) => (
    item.expiryBucket === 'expired' || item.expiryBucket === 'expiring-soon' ? count + 1 : count
  ), 0);
  const score = Math.max(0, 100 - (errors * 15) - (warnings * 4) - (suppressedExceptionDebt * 6));
  const status = score >= 90 ? 'excellent' : score >= 70 ? 'at-risk' : 'blocked';

  return {
    ...(report.scanScope ? { scanScope: report.scanScope } : {}),
    checkedAt: lifecycle.checkedAt,
    owner: report.manifest.owner,
    score,
    status,
    findings: {
      errors,
      warnings,
      total: report.findings.length,
    },
    exceptionDebt: {
      total: lifecycle.dependencyBoundaryCount,
      expiringSoon: lifecycle.countsByExpiryBucket['expiring-soon'] ?? 0,
      expired: lifecycle.countsByExpiryBucket.expired ?? 0,
    },
    topRemediationSteps: [
      errors > 0 ? 'Resolve blocking compliance findings before promotion.' : null,
      lifecycle.countsByExpiryBucket.expired ? 'Remove or renew expired dependency-boundary exceptions.' : null,
      lifecycle.countsByExpiryBucket['expiring-soon'] ? 'Backfill replacement work for exceptions nearing removeBy.' : null,
      warnings > 0 ? 'Triage remaining warnings and convert accepted gaps into governed exceptions.' : null,
    ].filter(Boolean),
    lifecycle,
  };
}

const isScanned = (path) => scannedExtensions.includes(extname(path).toLowerCase());

function normalizePath(value) {
  return value.replace(/\\/g, '/');
}

function escapeRegex(value) {
  return value.replace(/[|\\{}()[\]^$+?.]/g, '\\$&');
}

function globToRegExp(pattern) {
  const normalized = normalizePath(pattern).replace(/^\.\//, '');
  let source = '';

  for (let index = 0; index < normalized.length; index += 1) {
    const char = normalized[index];
    const next = normalized[index + 1];

    if (char === '*' && next === '*') {
      source += '.*';
      index += 1;
      continue;
    }

    if (char === '*') {
      source += '[^/]*';
      continue;
    }

    source += escapeRegex(char);
  }

  return new RegExp(`^${source}$`);
}

function matchesScope(relativePath, scopes) {
  const normalizedRelativePath = normalizePath(relativePath).replace(/^\.\//, '');
  return scopes.some((scope) => globToRegExp(scope).test(normalizedRelativePath));
}

/** `x.test.ts`, `x.spec.tsx`, or any file in a `__tests__` directory. */
function isTestFile(filePath) {
  return /\.(?:test|spec)\.[cm]?[jt]sx?$|[\\/]__tests__[\\/]/.test(filePath);
}

function isForbiddenImport(source, allowedImports, forbiddenImports) {
  if (allowedImports.has(source)) {
    return false;
  }

  return forbiddenImports.some((entry) => {
    if (entry.endsWith('/')) {
      return source.startsWith(entry);
    }
    if (entry === 'tailwindcss') {
      return source === 'tailwindcss' || source.startsWith('tailwindcss/');
    }
    return source === entry;
  });
}


// Issue 615 — comments are not code, so no content rule may match inside one.
//
// Two releases went red on exactly this: `#600` in a comment (a GitHub issue reference) matched
// the raw-colour pattern as a three-digit hex, and "`<select>`'s options" in a comment matched
// the raw-control pattern as a native element. A hex in a comment ships nothing and renders
// nothing; it is colour authority to no one. The same holds for every content rule here.
//
// A real lexer state machine rather than a regex, because a regex cannot tell `https://` inside
// a string from the start of a line comment — stripping that would blind the import rules to
// half their inputs. String and template-literal CONTENTS are preserved verbatim unless
// `blankStrings` is set, in which case they become spaces too (quotes and newlines kept), for
// rules that look for code such as a call site and must not match prose that quotes it. Comment
// bodies are replaced with spaces so line numbers and match offsets stay meaningful.
function stripComments(source, { blankStrings = false } = {}) {
  let out = '';
  let i = 0;
  let state = 'code'; // code | line | block | single | double | template
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (state === 'code') {
      if (ch === '/' && next === '/') { state = 'line'; out += '  '; i += 2; continue; }
      if (ch === '/' && next === '*') { state = 'block'; out += '  '; i += 2; continue; }
      if (ch === "'") state = 'single';
      else if (ch === '"') state = 'double';
      else if (ch === '`') state = 'template';
      out += ch; i += 1; continue;
    }
    if (state === 'line') {
      if (ch === '\n') { state = 'code'; out += ch; } else out += ' ';
      i += 1; continue;
    }
    if (state === 'block') {
      if (ch === '*' && next === '/') { state = 'code'; out += '  '; i += 2; continue; }
      out += ch === '\n' ? ch : ' '; i += 1; continue;
    }
    // Inside a string: escapes never end it, and only its own quote does. Template literals are
    // treated as one span — an expression hole can contain nested comments, but a comment inside
    // a hole is rare enough that keeping it beats mis-lexing nested backticks.
    if (ch === '\\') {
      out += blankStrings ? ' ' + (next === '\n' ? '\n' : next === undefined ? '' : ' ') : ch + (next ?? '');
      i += 2; continue;
    }
    if ((state === 'single' && ch === "'") || (state === 'double' && ch === '"') || (state === 'template' && ch === '`')) {
      state = 'code';
      out += ch; i += 1; continue;
    }
    out += blankStrings && ch !== '\n' ? ' ' : ch; i += 1; continue;
  }
  return out;
}

function scanSourceFile(filePath, allowedImports, forbiddenImports, manifest, manifestRoot, paletteModules) {
  const findings = [];
  const content = stripComments(readFileSync(filePath, 'utf8'));
  const normalizedRoot = normalizePath(manifestRoot).replace(/\/$/, '');
  const relativePath = normalizePath(filePath).replace(`${normalizedRoot}/`, '');

  if (!isThemeOwnedPath(relativePath, manifest) && !paletteModules.has(relativePath) && hasRawColor(stripVarFallbacksForColorScan(content))) {
    findings.push({
      rule: 'forbidden-color',
      severity: 'error',
      file: filePath,
      message: 'Raw color literal found outside approved theme/token files.',
    });
  }

  for (const { name, line } of findUnresolvedHtmlVars(content)) {
    findings.push({
      rule: 'standalone-html-unresolved-var',
      severity: 'warn',
      file: `${relativePath}:${line}`,
      message: `Standalone HTML references "${name}" without loading the GDS stylesheet, so the variable does not resolve. Link the stylesheet, define the value, or serve the page through GDS.`,
    });
  }

  for (const match of content.matchAll(IMPORT_SOURCE_PATTERN)) {
    const source = match[1];
    if (source && isForbiddenImport(source, allowedImports, forbiddenImports)) {
      findings.push({
        rule: 'forbidden-import',
        severity: 'error',
        file: filePath,
        message: `Forbidden UI import detected (${source}); use canonical GDS surfaces instead.`,
      });
    }
  }

  return findings;
}

function scanDocumentationFile(filePath, staleReferences) {
  const findings = [];
  const content = readFileSync(filePath, 'utf8');

  for (const staleReference of staleReferences) {
    if (staleReference && content.includes(staleReference)) {
      findings.push({
        rule: 'stale-documentation-reference',
        severity: 'error',
        file: filePath,
        message: `Stale GDS reference detected (${staleReference}). Update local docs to the active SSOT structure.`,
      });
    }
  }

  return findings;
}

function inferStrictSurface(contract) {
  const normalized = contract.toLowerCase();
  if (normalized.includes('shell')) return 'shell';
  if (normalized.includes('detail') || normalized.includes('profile')) return 'detail';
  if (normalized.includes('card') || normalized.includes('listing')) return 'listing';
  if (normalized.includes('action') || normalized.includes('button')) return 'action';
  if (normalized.includes('media') || normalized.includes('upload') || normalized.includes('asset')) return 'media';
  if (normalized.includes('report') || normalized.includes('chart') || normalized.includes('evidence') || normalized.includes('metric')) return 'reporting';
  if (normalized.includes('auth') || normalized.includes('access') || normalized.includes('identity') || normalized.includes('login')) return 'access';
  if (normalized.includes('admin') || normalized.includes('form') || normalized.includes('crud') || normalized.includes('workspace')) return 'admin';
  return null;
}

const ADMIN_LOCAL_WRAPPER_NAMES = [
  'Anchor',
  'Badge',
  'Box',
  'Breadcrumbs',
  'Button',
  'Card',
  'Checkbox',
  'Code',
  'ColorField',
  'Field',
  'FileInput',
  'Grid',
  'Group',
  'Image',
  'Paper',
  'Radio',
  'Select',
  'SimpleGrid',
  'Stack',
  'Text',
  'Textarea',
  'TextInput',
  'Title',
  'UnstyledButton',
];

function isAdminStrictSource({ manifest, filePath }) {
  const normalizedPath = normalizePath(filePath);
  const archetype = String(manifest.productArchetype ?? '').toLowerCase();
  return archetype.includes('admin')
    || archetype.includes('hybrid')
    || /(?:^|\/)(?:app|pages|src|components)\/admin(?:\/|$)/.test(normalizedPath)
    || /(?:^|\/)admin\//.test(normalizedPath);
}

/**
 * True when a local component only draws the inside of a `KanbanBoard` card: it takes no `children`, is
 * not exported, and is rendered nowhere but in a `renderItem`. The board draws the card around it.
 */
function isKanbanCardContent({ code, content, definition }) {
  const name = definition[1];
  if (localNames(parseImports(content), GDS_ENTRY_SPECIFIER, 'KanbanBoard').length === 0) return false;
  if (/\bexport\s+(?:default\s+)?$/.test(code.slice(0, definition.index))) return false;
  if (new RegExp(`\\bexport\\s*(?:default\\s+${name}\\b|\\{[^}]*\\b${name}\\b)`).test(code)) return false;
  const parameters = /^[^(]*\(([^)]*)\)/.exec(code.slice(definition.index + definition[0].length))?.[1];
  if (parameters === undefined || !/^\s*\{/.test(parameters) || /\bchildren\b|\.\.\./.test(parameters)) return false;

  const rendered = [...code.matchAll(new RegExp(`<${name}(?![\\w$])`, 'g'))].map((match) => match.index);
  const slots = [...code.matchAll(/\brenderItem\s*=\s*\{/g)].map((match) => {
    const start = match.index + match[0].length;
    let depth = 1;
    let end = start;
    for (; end < code.length && depth > 0; end += 1) depth += { '{': 1, '}': -1 }[code[end]] ?? 0;
    return [start, end];
  });
  return rendered.length > 0 && rendered.every((at) => slots.some(([start, end]) => at > start && at < end));
}

function hasLocalAdminWrapperSignature(content, code) {
  const wrapperAlternation = ADMIN_LOCAL_WRAPPER_NAMES.join('|');
  if (new RegExp(`(?:${wrapperAlternation})\\.Group\\s*=|Grid\\.Col\\s*=`).test(code)) {
    return true;
  }
  const definitions = [...code.matchAll(new RegExp(`(?:function|const|let|var)\\s+(${wrapperAlternation})\\b`, 'g'))];
  if (definitions.some((definition) => !isKanbanCardContent({ code, content, definition }))) {
    return true;
  }

  const localImportPattern = new RegExp(`import\\s+\\{[^}]*\\b(?:${wrapperAlternation})\\b[^}]*\\}\\s+from\\s+['"](?:\\.|\\.\\.|@/|~/|src/|components/)`, 'g');
  return [...content.matchAll(localImportPattern)].some((match) => code.startsWith('import', match.index));
}

function runStrictCompliance({ manifest, manifestRoot, sourceFiles }) {
  const findings = [];
  const strict = manifest.compliance ?? {};
  const approvedBySurface = {
    shell: new Set(strict.approvedShellPrimitives ?? []),
    detail: new Set(strict.approvedDetailPrimitives ?? []),
    listing: new Set(strict.approvedListingPrimitives ?? []),
    action: new Set(strict.approvedActionPrimitives ?? []),
    media: new Set(strict.approvedMediaPrimitives ?? []),
    reporting: new Set(strict.approvedReportingPrimitives ?? []),
    access: new Set(strict.approvedAccessPrimitives ?? []),
    admin: new Set(strict.approvedAdminPrimitives ?? []),
  };
  const approvedTemporaryExceptions = new Set(strict.approvedTemporaryExceptions ?? []);

  for (const adapter of manifest.localAdapters ?? []) {
    if (!['active', 'exception'].includes(adapter.status)) {
      continue;
    }

    const surface = inferStrictSurface(adapter.contract);
    if (!surface) {
      continue;
    }

    if (approvedBySurface[surface].has(adapter.contract) || approvedTemporaryExceptions.has(adapter.contract)) {
      continue;
    }

    findings.push({
      rule: `strict.${surface}.local-adapter`,
      severity: 'error',
      file: adapter.path,
      message: `Strict mode forbids local ${surface} adapter "${adapter.contract}". Migrate to the approved GDS primitive or declare a reviewed temporary exception.`,
    });
  }

  for (const filePath of sourceFiles) {
    const parsed = parseSource(readFileSync(filePath, 'utf8'));
    const code = readCode(parsed);
    const content = stripComments(parsed.source);
    const imports = parseImports(parsed.source);
    const usesMantine = (name) => importsAny(imports, content, '@mantine/core', [name]);
    const usesGds = (...names) => importsAny(imports, content, GDS_ENTRY_SPECIFIER, names);

    if (usesMantine('AppShell')
      || (/<MantineAppShell\b/.test(content) && !localNames(imports, GDS_ENTRY_SPECIFIER, 'AppShell').includes('MantineAppShell'))) {
      findings.push({
        rule: 'strict.shell.mantine-app-shell',
        severity: 'error',
        file: filePath,
        message: 'Strict mode forbids local Mantine AppShell wrappers. Use DiscoveryShell or the approved GDS shell wrapper.',
      });
    }

    if (/(interface|type)\s+\w*(ActionBar|ButtonGroup|ButtonStack|Cta)\w*\s*[\{=]|export function \w*(ActionBar|ButtonGroup|ButtonStack|Cta)\w*/.test(code)
      && usesMantine('Button')
      && !usesGds('ActionBar')) {
      findings.push({
        rule: 'strict.action.legacy-wrapper',
        severity: 'error',
        file: filePath,
        message: 'Strict mode forbids local button/action wrapper implementations. Use the canonical GDS ActionBar and semantic actions.',
      });
    }

    if (/export function \w*(Listing|Venue|Event|Community|Product|Card)\w*\s*\(/.test(code)
      && usesMantine('Card')
      && !usesGds('ListingCard', 'PublicProductCard', 'PublicFoodCard', 'MediaCard')) {
      findings.push({
        rule: 'strict.listing.local-card-wrapper',
        severity: 'error',
        file: filePath,
        message: 'Strict mode forbids local listing/card wrappers backed by Mantine Card. Use ListingCard, PublicProductCard, PublicFoodCard, or MediaCard.',
      });
    }

    if (/export function \w*(Upload|Media|Asset|ImagePicker|Dropzone)\w*\s*\(/.test(code)
      && (/<input[^>]+type=["']file["']/.test(content) || /\bDropzone\b/.test(content))
      && !usesGds('MediaField', 'UploadDropzone')) {
      findings.push({
        rule: 'strict.media.local-upload-wrapper',
        severity: 'error',
        file: filePath,
        message: 'Strict mode forbids local media/upload wrappers. Use MediaField and UploadDropzone while keeping storage logic product-owned.',
      });
    }

    if (/export function \w*(Report|Chart|Evidence|Analytics|Metric)\w*\s*\(/.test(code)
      && (/\bChart\b|recharts|chart\.js|<canvas\b|svg\s+role=["']img["']/.test(content))
      && !usesGds('ReportingSection', 'PeriodSelector', 'EvidencePanel', 'ChartTokenPanel', 'StatsSection', 'MetricCard')) {
      findings.push({
        rule: 'strict.reporting.local-chart-wrapper',
        severity: 'error',
        file: filePath,
        message: 'Strict mode forbids local reporting/chart wrappers without the GDS reporting contract. Use ReportingSection, EvidencePanel, PeriodSelector, and ChartTokenPanel.',
      });
    }

    if (/export function \w*(Auth|Login|Social|AccessDenied|Protected|Recovery)\w*\s*\(/.test(code)
      && (/\b(google|apple|github|microsoft|facebook)\b/i.test(content) || /Access denied|Sign in required|Session expired/i.test(content))
      && !usesGds('AuthShell', 'ProviderIdentityButton', 'ProviderIdentityButtonGroup', 'SocialAuthButtons', 'AccessSummary', 'AccessRecoveryPanel')) {
      findings.push({
        rule: 'strict.access.local-auth-wrapper',
        severity: 'error',
        file: filePath,
        message: 'Strict mode forbids local auth/access wrappers. Use AuthShell, provider identity controls, AccessSummary, and AccessRecoveryPanel.',
      });
    }

    if (isAdminStrictSource({ manifest, filePath }) && hasLocalAdminWrapperSignature(content, code)) {
      findings.push({
        rule: 'strict.admin.local-wrapper',
        severity: 'error',
        file: filePath,
        message: STRICT_RULE_METADATA['strict.admin.local-wrapper'].remediation,
      });
    }
  }

  return findings;
}

/** Project-relative form of a manifest path: forward slashes, no `./` prefix or trailing slash. */
function manifestPathForm(value) {
  return normalizePath(String(value)).replace(/^(?:\.\/)+/, '').replace(/\/+$/, '').replace(/^\.$/, '');
}

/** Directory holding every file a scope glob can match. */
function staticDirectory(pattern) {
  const segments = manifestPathForm(pattern).split('/');
  const wildcard = segments.findIndex((segment) => segment.includes('*'));
  return segments.slice(0, wildcard === -1 ? -1 : wildcard).join('/');
}

function hasMatchingFile(manifestRoot, directory, pattern) {
  return readdirSync(resolve(manifestRoot, directory), { withFileTypes: true })
    .some((entry) => !entry.isDirectory() && matchesScope(directory ? `${directory}/${entry.name}` : entry.name, [pattern]));
}

/** Skip reasons for a scope, from the paths it names and the git-ignored paths it matches. */
function explainUnmatchedScope(manifestRoot, scope, gitIgnored) {
  const pattern = manifestPathForm(scope);
  const wildcard = pattern.includes('*');
  if (!wildcard && !existsSync(resolve(manifestRoot, pattern))) return [];
  const directory = wildcard ? staticDirectory(pattern) : pattern;
  const reason = findSkipReason(manifestRoot, directory, gitIgnored);
  // git also lists a directory that merely holds nothing but ignored directories, so a
  // scope limited to one directory's own files needs a matching file there.
  const ownFilesOnly = wildcard && pattern.lastIndexOf('/') < pattern.indexOf('*') && !pattern.includes('**');
  if (reason === 'git-ignore' && ownFilesOnly && !hasMatchingFile(manifestRoot, directory, pattern)) return [];
  if (reason) return [reason];
  const segments = pattern.split('/');
  if (!wildcard || segments.includes('..')) return [];

  // Directory names written after the first wildcard, which no single path can be read for.
  const named = segments.slice(segments.findIndex((segment) => segment.includes('*')) + 1, -1)
    .map(skippedNameReason)
    .filter(Boolean);
  if (named.length) return named;

  // git lists a wholly ignored directory as one entry, which is not a file the scope matches.
  return [...gitIgnored].some((path) => matchesScope(path, [pattern]) && statSync(resolve(manifestRoot, path)).isFile())
    ? ['git-ignore']
    : [];
}

function isWithin(path, directory) {
  return directory === '' || path === directory || path.startsWith(`${directory}/`);
}

/** Declared paths that exist but that no source rule reads. */
function collectNotices({ manifestRoot, manifest, repositoryFiles, gitIgnored }) {
  const notices = [];
  const isRead = rawCssConfig(manifest) ? (path) => isScanned(path) || isStylesheet(path) : isScanned;
  const extensionOf = (path) => extname(path).toLowerCase();

  for (const exception of manifest.approvedExceptions ?? []) {
    for (const path of repositoryFiles) {
      if (!isRead(path) && matchesScope(path, exception.scope ?? [])) {
        notices.push({
          rule: 'path-not-scanned', field: 'approvedExceptions[].scope', surface: exception.surface, path, extension: extensionOf(path),
        });
      }
    }
  }

  for (const surfacePath of manifest.compliance?.protectedSurfacePaths ?? []) {
    const surface = manifestPathForm(surfacePath);
    const absolutePath = resolve(manifestRoot, surface);
    if (!existsSync(absolutePath)) continue;
    if (repositoryFiles.some((path) => isWithin(path, surface) && isRead(path))) continue;

    const reason = findSkipReason(manifestRoot, surface, gitIgnored);
    const extension = statSync(absolutePath).isFile() ? extensionOf(surface) : null;
    notices.push({
      rule: 'path-not-scanned',
      field: 'compliance.protectedSurfacePaths',
      path: surfacePath,
      extension,
      ...(reason ? { reason: describeSkip(reason) } : {}),
    });
  }

  return notices;
}

function validateIgnorePaths({ ignorePaths, manifest, repositoryFiles }) {
  const findings = [];
  const report = (message) => findings.push({ rule: 'ignore-path-hides-governed-surface', severity: 'error', message });

  for (const pattern of ignorePaths) {
    for (const surfacePath of manifest.compliance?.protectedSurfacePaths ?? []) {
      const surface = manifestPathForm(surfacePath);
      if (matchesScope(surface, [pattern])
        || repositoryFiles.some((path) => isWithin(path, surface) && matchesScope(path, [pattern]))) {
        report(`compliance.ignorePaths entry "${pattern}" hides protected surface "${surfacePath}". Narrow the pattern.`);
      }
    }
  }

  for (const exception of manifest.approvedExceptions ?? []) {
    const matches = repositoryFiles.filter((path) => matchesScope(path, exception.scope ?? []));
    if (matches.length && matches.every((path) => matchesScope(path, ignorePaths))) {
      report(`compliance.ignorePaths hides every file in the scope of approved exception "${exception.surface}". Narrow the pattern or remove the exception.`);
    }
  }

  return findings;
}

function validateApprovedExceptionsAgainstRepo({ manifestRoot, manifest, walkedFiles, gitIgnored }) {
  const findings = [];

  for (const exception of manifest.approvedExceptions ?? []) {
    const scopes = exception.scope ?? [];
    // A scope hidden only by `compliance.ignorePaths` is reported by validateIgnorePaths.
    if (!scopes.length || walkedFiles.some((path) => matchesScope(path, scopes))) {
      continue;
    }

    const reasons = new Set(scopes.flatMap((scope) => explainUnmatchedScope(manifestRoot, scope, gitIgnored)).map(describeSkip));
    findings.push({
      rule: 'exception-scope-no-matches',
      severity: 'error',
      file: exception.surface,
      message: reasons.size
        ? `Approved exception "${exception.surface}" matches no scanned file. Its scope points at paths that are not scanned because of ${[...reasons].join(' and ')}. Remove the exception or point it at first-party source.`
        : `Approved exception "${exception.surface}" does not match any files in the repository (${scopes.join(', ')}). Remove the stale exception or narrow it to the real implementation path.`,
    });
  }

  for (const adapter of manifest.localAdapters ?? []) {
    if (adapter.status !== 'exception') {
      continue;
    }

    const normalizedAdapterPath = normalizePath(adapter.path).replace(/^\.\//, '');
    const coveredByApprovedException = (manifest.approvedExceptions ?? []).some((exception) =>
      matchesScope(normalizedAdapterPath, exception.scope ?? []));

    if (!coveredByApprovedException) {
      findings.push({
        rule: 'exception-adapter-outside-scope',
        severity: 'error',
        file: adapter.path,
        message: `Local adapter exception "${adapter.contract}" is not covered by any approved exception scope. Tie exception adapters to a reviewed narrow exception instead of leaving local authority unbounded.`,
      });
    }
  }

  return findings;
}

function isCoveredByApprovedException(relativePath, approvedExceptions = []) {
  return approvedExceptions.some((exception) => matchesScope(relativePath, exception.scope ?? []));
}

function getSuppressionDecision({ rule, relativePath, manifest }) {
  const metadata = STRICT_RULE_METADATA[rule];
  if (!metadata) {
    return { suppressed: false, reason: 'Rule has no suppression metadata.' };
  }

  const candidates = (manifest.approvedExceptions ?? []).filter((exception) =>
    matchesScope(relativePath, exception.scope ?? []));

  for (const exception of candidates) {
    if (!['approved', 'temporary'].includes(exception.status)) {
      continue;
    }
    if (!metadata.allowedExceptionCategories.includes(exception.category)) {
      continue;
    }
    return { suppressed: true, exceptionSurface: exception.surface };
  }

  if (candidates.length > 0) {
    return {
      suppressed: false,
      reason: `Matching exception scope exists, but category/status does not allow ${metadata.family}.`,
    };
  }

  return { suppressed: false, reason: 'No approved exception scope matched.' };
}

function pushStrictFinding({ findings, manifest, normalizedRoot, filePath, rule, message, severity = 'error' }) {
  const relativePath = normalizePath(filePath).replace(`${normalizedRoot}/`, '');
  const decision = getSuppressionDecision({ rule, relativePath, manifest });
  if (decision.suppressed) {
    return;
  }
  findings.push({
    rule,
    severity,
    file: relativePath,
    message,
  });
}

function isThemeOwnedPath(relativePath, manifest) {
  return /(?:^|\/)(?:theme|tokens)\//.test(relativePath)
    || matchesScope(relativePath, manifest.compliance?.themeOwnershipPaths ?? []);
}

function scanStrictConsumerViolations({ manifest, sourceFiles, manifestRoot, paletteModules }) {
  const findings = [];
  const normalizedRoot = normalizePath(manifestRoot).replace(/\/$/, '');

  for (const filePath of sourceFiles) {
    const relativePath = normalizePath(filePath).replace(`${normalizedRoot}/`, '');
    const parsed = parseSource(readFileSync(filePath, 'utf8'));
    const code = readCode(parsed);
    const content = stripComments(parsed.source);
    const inGdsPackage = /(^|\/)packages\/gds-(?:core|admin|theme)\//.test(relativePath);
    const inDocumentation = /\.(md|mdx)$/.test(relativePath) || /(^|\/)docs\//.test(relativePath);
    const themeOwnedPath = isThemeOwnedPath(relativePath, manifest);

    if (!inGdsPackage && readsFrom(parsed, '@mantine/core')) {
      pushStrictFinding({
        findings,
        manifest,
        normalizedRoot,
        filePath,
        rule: 'strict.import.mantine-core',
        message: `${STRICT_RULE_METADATA['strict.import.mantine-core'].remediation}`,
      });
    }

    if (!inGdsPackage && readsFrom(parsed, '@tabler/icons-react')) {
      pushStrictFinding({
        findings,
        manifest,
        normalizedRoot,
        filePath,
        rule: 'strict.import.tabler-icons',
        message: `${STRICT_RULE_METADATA['strict.import.tabler-icons'].remediation}`,
      });
    }

    // Case-sensitive here and in strict.raw-table: JSX intrinsic elements are lowercase;
    // `<Button>`, `<Select>`, `<Table>` are components.
    if (!inDocumentation && findNativeTags(code, parsed.source, RAW_CONTROLS).some(isVisibleControl)) {
      pushStrictFinding({
        findings,
        manifest,
        normalizedRoot,
        filePath,
        rule: 'strict.raw-control',
        message: `${STRICT_RULE_METADATA['strict.raw-control'].remediation}`,
      });
    }

    if (hasBrowserDialog(content, { ignoreStrings: isTestFile(filePath) })) {
      pushStrictFinding({
        findings,
        manifest,
        normalizedRoot,
        filePath,
        rule: 'strict.browser-dialog',
        message: `${STRICT_RULE_METADATA['strict.browser-dialog'].remediation}`,
      });
    }

    if (!inDocumentation && findNativeTags(code, parsed.source, RAW_TABLE_TAGS).length > 0) {
      pushStrictFinding({
        findings,
        manifest,
        normalizedRoot,
        filePath,
        rule: 'strict.raw-table',
        message: `${STRICT_RULE_METADATA['strict.raw-table'].remediation}`,
      });
    }

    if (!inGdsPackage && !inDocumentation && !themeOwnedPath && !paletteModules.has(relativePath) && hasRawColor(stripVarFallbacksForColorScan(content))) {
      pushStrictFinding({
        findings,
        manifest,
        normalizedRoot,
        filePath,
        rule: 'strict.raw-color',
        message: `${STRICT_RULE_METADATA['strict.raw-color'].remediation}`,
      });
    }

    if (!inGdsPackage && !inDocumentation && !themeOwnedPath && INLINE_COLOR_STYLE_PATTERN.test(content)) {
      pushStrictFinding({
        findings,
        manifest,
        normalizedRoot,
        filePath,
        rule: 'strict.inline-color',
        message: `${STRICT_RULE_METADATA['strict.inline-color'].remediation}`,
      });
    }

    if (!inGdsPackage && !inDocumentation && !themeOwnedPath && NON_TOKEN_RADIUS_PATTERN.test(content)) {
      pushStrictFinding({
        findings,
        manifest,
        normalizedRoot,
        filePath,
        rule: 'strict.non-token-radius',
        message: `${STRICT_RULE_METADATA['strict.non-token-radius'].remediation}`,
      });
    }

    if (/style\s*=\s*\{\s*\{/.test(code)) {
      pushStrictFinding({
        findings,
        manifest,
        normalizedRoot,
        filePath,
        rule: 'strict.inline-style',
        severity: manifest.compliance?.strictMode === true ? 'error' : 'warn',
        message: `${STRICT_RULE_METADATA['strict.inline-style'].remediation}`,
      });
    }

    if (/components\/gds\//.test(relativePath)) {
      const declared = (manifest.localAdapters ?? []).some((adapter) => normalizePath(adapter.path).replace(/^\.\//, '') === relativePath);
      if (!declared) {
        pushStrictFinding({
          findings,
          manifest,
          normalizedRoot,
          filePath,
          rule: 'strict.local-gds-adapter',
          message: `${STRICT_RULE_METADATA['strict.local-gds-adapter'].remediation}`,
        });
      }
    }
  }

  return findings;
}

/** Stylesheets and pages, which only the font rules read by default. */
const FONT_MARKUP_FILE = /\.(?:css|scss|less|html?)$/i;
const isStylesheet = (path) => extname(path).toLowerCase() === '.css';

/** `compliance.rawCssValues` when the rule is switched on, or null. */
function rawCssConfig(manifest) {
  const config = manifest.compliance?.rawCssValues;
  return config?.enabled === true ? config : null;
}

/** Findings of `strict.raw-css-value` that exceptions and theme ownership leave, before the baseline. */
function scanStylesheets({ manifest, stylesheets, manifestRoot }) {
  return stylesheets.flatMap((path) => {
    const inGdsPackage = /(^|\/)packages\/gds-(?:core|admin|theme)\//.test(path);
    const inDocumentation = /(^|\/)docs\//.test(path);
    if (inGdsPackage || inDocumentation || isThemeOwnedPath(path, manifest)
      || getSuppressionDecision({ rule: 'strict.raw-css-value', relativePath: path, manifest }).suppressed) {
      return [];
    }
    return findRawCssValues(readFileSync(join(manifestRoot, path), 'utf8')).map((finding) => ({ ...finding, file: path }));
  });
}

const asCssFinding = ({ file, line, message }) => ({ rule: 'strict.raw-css-value', severity: 'error', file: `${file}:${line}`, message });

function checkStylesheets({ manifest, config, stylesheets, manifestRoot }) {
  const found = scanStylesheets({ manifest, stylesheets, manifestRoot });
  if (!config.baseline) return found.map(asCssFinding);

  let entries;
  try {
    entries = readCssBaseline(resolve(manifestRoot, config.baseline)) ?? [];
  } catch {
    return [{
      rule: 'raw-css-baseline-invalid',
      severity: 'error',
      file: config.baseline,
      message: `Baseline "${config.baseline}" cannot be read. Delete it and run gds-compliance update-baseline.`,
    }, ...found.map(asCssFinding)];
  }

  const { fresh, stale } = compareWithBaseline(found, entries);
  return [
    ...fresh.map(asCssFinding),
    ...stale.map((entry) => ({
      rule: 'raw-css-baseline-stale',
      severity: 'error',
      file: config.baseline,
      message: `The baseline allows ${entry.count} more "${entry.property}: ${entry.value}" (${entry.kind}) in ${entry.file} than the file holds. Run gds-compliance update-baseline to shrink it.`,
    })),
  ];
}

function normalizeProviderId(value) {
  return String(value).trim().toLowerCase();
}

function parseProviderIdsFromSocialAuthUsage(usageChunk) {
  const providers = new Set();
  const providerObjectRegex = /\b(?:id|provider)\s*:\s*['"]([^'"]+)['"]/g;
  const providerAttributeRegex = /provider\s*=\s*['"]([^'"]+)['"]/g;
  const providerArrayRegex = /providers\s*=\s*\[(.*?)\]/s;

  for (const match of usageChunk.matchAll(providerObjectRegex)) {
    providers.add(normalizeProviderId(match[1]));
  }

  for (const match of usageChunk.matchAll(providerAttributeRegex)) {
    providers.add(normalizeProviderId(match[1]));
  }

  if (providers.size > 0) {
    return providers;
  }

  const arrayMatch = usageChunk.match(providerArrayRegex);
  if (!arrayMatch) {
    return providers;
  }

  const idRegex = /['"]([^'"]+)['"]/g;
  for (const match of arrayMatch[1].matchAll(idRegex)) {
    providers.add(normalizeProviderId(match[1]));
  }

  return providers;
}

function hasForbiddenCustomization(usageChunk, forbiddenCustomizations = []) {
  if (!forbiddenCustomizations.length) {
    return [];
  }

  return forbiddenCustomizations
    .map((customization) => normalizeProviderId(customization))
    .filter((customization) => new RegExp(`\\b${escapeRegex(customization)}\\s*[:=]`, 'i').test(usageChunk));
}

const BRAND_PROVIDERS = ['google', 'apple', 'facebook', 'github', 'microsoft', 'linkedin', 'discord', 'x'];
const MANTINE_CONTROL_NAMES = ['Button', 'UnstyledButton', 'ActionIcon'];

function mantineControlImports(content) {
  const imports = parseImports(content);
  return MANTINE_CONTROL_NAMES.flatMap((name) => localNames(imports, '@mantine/core', name));
}

/** Index of the `>` that ends the tag whose attributes start at `start`, skipping braces and quotes. */
function findTagEnd(content, start) {
  let index = start;
  let depth = 0;
  let quote = null;
  for (; index < content.length; index += 1) {
    const char = content[index];
    if (quote) {
      if (char === quote) quote = null;
    } else if (char === '"' || char === "'" || char === '`') {
      quote = char;
    } else if (char === '{') {
      depth += 1;
    } else if (char === '}') {
      depth -= 1;
    } else if (char === '>' && depth === 0) {
      break;
    }
  }
  return index;
}

const RAW_CONTROLS = ['button', 'input', 'select', 'textarea'];
const RAW_TABLE_TAGS = ['table', 'th', 'td'];

/** True when the code imports or re-exports from `specifier`. */
function readsFrom({ tokens }, specifier) {
  return tokens.some((token, index) => token.type === 'str' && token.value === specifier
    && tokens[index - 1]?.type === 'id' && tokens[index - 1].value === 'from');
}

/**
 * The native elements named in `names`, with their attributes. Text in a string is not an element,
 * and neither is a type argument such as `readTable<table>()`, which nothing closes.
 */
function findNativeTags(code, source, names) {
  return [...code.matchAll(new RegExp(`<(${names.join('|')})\\b`, 'g'))].flatMap((match) => {
    const start = match.index + match[0].length;
    const attributes = source.slice(start, findTagEnd(source, start));
    const closed = attributes.trimEnd().endsWith('/') || code.includes(`</${match[1]}`);
    return !closed && /[\w$]/.test(code[match.index - 1] ?? '') ? [] : [{ name: match[1], attributes }];
  });
}

/** `<input type="hidden">` renders nothing. */
function isVisibleControl({ name, attributes }) {
  return name !== 'input' || !/(?<![\w-])type\s*=\s*(?:\{\s*)?["'`]hidden["'`]/.test(attributes);
}

/** Reads each `<Name ...>children</Name>` or `<Name ... />` element, skipping `>` inside braces and quotes. */
function readJsxElements(content, name) {
  const elements = [];
  const opener = new RegExp(`<${escapeRegex(name)}(?=[\\s/>])`, 'g');
  for (const match of content.matchAll(opener)) {
    const index = findTagEnd(content, match.index + match[0].length);
    const attributes = content.slice(match.index + match[0].length, index);
    if (attributes.trimEnd().endsWith('/')) {
      elements.push({ attributes, children: '', offset: match.index });
      continue;
    }
    const close = content.indexOf(`</${name}>`, index);
    elements.push({ attributes, children: close === -1 ? '' : content.slice(index + 1, close), offset: match.index });
  }
  return elements;
}

/**
 * Offsets of Mantine button-like controls that name a sign-in provider in their own label,
 * `aria-label`, `label` or brand icon, or start a provider sign-in from `href`/`onClick`. A
 * provider word elsewhere in the file (a form field, a linked-accounts list) does not count.
 */
function handBuiltProviderControls(content, approvedProviders) {
  const brand = BRAND_PROVIDERS.join('|');
  // `email` is matched by its sign-in phrase only, so "Resend email" is not a provider control.
  const named = [...new Set([...BRAND_PROVIDERS, ...approvedProviders])]
    .filter((provider) => provider !== 'email')
    .map(escapeRegex)
    .join('|');
  const brandLabel = new RegExp(`\\b(?:${named})\\b|IconBrand(?:${brand})`, 'i');
  const emailSignIn = /\b(?:sign|log)\s*(?:in|up)\b[^<{]*\bemail\b|\bcontinue\s+with\s+email\b/i;
  const signInAction = new RegExp(`/api/auth/(?:signin/)?(?:${brand}|email)\\b|signIn\\(\\s*['"\`](?:${brand}|email)['"\`]`, 'i');
  const offsets = [];
  for (const name of mantineControlImports(content)) {
    for (const { attributes, children, offset } of readJsxElements(content, name)) {
      const labels = [...attributes.matchAll(/(?<![\w-])(?:aria-label|label)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*['"`]([^'"`]*)['"`]\s*\})/g)]
        .map((match) => match[1] ?? match[2] ?? match[3]);
      const label = [children, ...labels].join(' ');
      if (brandLabel.test(label) || emailSignIn.test(label) || signInAction.test(attributes)) offsets.push(offset);
    }
  }
  return offsets.sort((a, b) => a - b);
}

function scanIdentityProviderBranding({ manifest, manifestRoot, sourceFiles }) {
  const findings = [];
  const policy = manifest.compliance?.identityProviderBranding;
  if (!policy || !Array.isArray(policy.approvedProviders) || !policy.approvedProviders.length) {
    return findings;
  }

  const approvedProviders = new Set(policy.approvedProviders.map((provider) => normalizeProviderId(provider)));
  const forbiddenCustomizations = Array.isArray(policy.forbiddenCustomizations)
    ? policy.forbiddenCustomizations
    : [];
  const allowedVariants = Array.isArray(policy.allowedVariants)
    ? new Set(policy.allowedVariants.map((variant) => normalizeProviderId(variant)))
    : null;
  const socialAuthUsages = /<(?:SocialAuthButtons|ProviderIdentityButton|ProviderIdentityButtonGroup)[\s\S]*?(?:\/\s*>|>[\s\S]*?<\/(?:SocialAuthButtons|ProviderIdentityButton|ProviderIdentityButtonGroup)>)/g;
  const providerTextRegex = /\b(google|apple|facebook|github|microsoft|linkedin|discord|\bx\b|email)\b/i;
  const sourceRoot = normalizePath(manifestRoot).replace(/\/$/, '');

  for (const filePath of sourceFiles) {
    const content = stripComments(readFileSync(filePath, 'utf8'));
    const relativePath = normalizePath(filePath).replace(`${sourceRoot}/`, '');

    if (!/(?:SocialAuthButtons|ProviderIdentityButton|ProviderIdentityButtonGroup)/.test(content)) {
      for (const offset of handBuiltProviderControls(content, approvedProviders)) {
        findings.push({
          rule: 'identity.provider.custom-controls.warn',
          severity: 'warn',
          file: `${relativePath}:${content.slice(0, offset).split('\n').length}`,
          message: 'Social identity controls appear to use Mantine primitives directly. Consider using SocialAuthButtons or ProviderIdentityButton/ProviderIdentityButtonGroup and policy-conformant provider rendering.',
        });
      }
      continue;
    }

    const usages = [...content.matchAll(socialAuthUsages)];
    for (const usage of usages) {
      const providerIds = parseProviderIdsFromSocialAuthUsage(usage[0]);
      const forbiddenInUsage = hasForbiddenCustomization(usage[0], forbiddenCustomizations);

      for (const forbidden of forbiddenInUsage) {
        findings.push({
          rule: 'identity.provider.forbidden-customization',
          severity: 'error',
          file: relativePath,
          message: `Social identity usage in ${relativePath} sets forbidden customization "${forbidden}". Use ProviderIdentityButton/ProviderIdentityButtonGroup or SocialAuthButtons instead.`,
        });
      }

      if (allowedVariants) {
        for (const match of usage[0].matchAll(/\bvariant\s*[:=]\s*['"]([^'"]+)['"]/g)) {
          const variant = normalizeProviderId(match[1]);
          if (!allowedVariants.has(variant)) {
            findings.push({
              rule: 'identity.provider.disallowed-variant',
              severity: 'error',
              file: relativePath,
              message: `Social identity usage sets variant "${variant}" outside compliance.identityProviderBranding.allowedVariants.`,
            });
          }
        }
      }

      for (const providerId of providerIds) {
        if (!approvedProviders.has(providerId)) {
          findings.push({
            rule: 'identity.provider.unapproved-id',
            severity: 'error',
            file: relativePath,
            message: `Social identity usage uses provider "${providerId}" not listed in compliance.identityProviderBranding.approvedProviders.`,
          });
        }
      }
    }

    if (/<(?:SocialAuthButtons|ProviderIdentityButton|ProviderIdentityButtonGroup)\b/.test(content) && !usages.length && providerTextRegex.test(content)) {
      findings.push({
        rule: 'identity.provider.missing-provider-list',
        severity: 'warn',
        file: relativePath,
        message: 'Social identity controls are present but provider ids could not be parsed for policy validation. Keep provider ids explicit and canonical.',
      });
    }
  }

  return findings;
}

// No `\s*` before the paren: real call syntax never has a space here in this codebase's
// style, and allowing one matched English prose mentioning the function name before an
// unrelated parenthetical (e.g. "...supporting createBrandTheme (GH-316).") as if it were
// a call site -- a real false positive caught by this scan's own first live run against
// this repository's reference site (issue #652).
const CREATE_BRAND_THEME_CALL_PATTERN = /\bcreateBrandTheme\(/;

/**
 * Scans a consumer's own source for the same accent-as-background misuse issue #647's
 * ESLint rule catches inside this monorepo (issue #652) -- the consumer-facing half of
 * that enforcement, since a consumer app has no obligation to run gds-eslint-config.
 * Also flags a `createBrandTheme(...)` call site with no `designRuleProfile` (issue
 * #648), as an adoption-visibility signal, never a hard requirement.
 *
 * `designRuleProfile.enforced` (manifest, default false) controls only the severity of
 * the accent-as-background finding ('error' vs 'warn') -- the scan itself always runs, so
 * a consumer sees the finding before opting into enforcement, not only after.
 */
function scanDesignRuleUsage({ manifestRoot, manifest, sourceFiles }) {
  const findings = [];
  const enforced = manifest.compliance?.designRuleProfile?.enforced === true;
  const normalizedRoot = normalizePath(manifestRoot).replace(/\/$/, '');

  for (const filePath of sourceFiles) {
    const raw = readFileSync(filePath, 'utf8');
    const codeOnly = stripComments(raw, { blankStrings: true });
    const relativePath = normalizePath(filePath).replace(`${normalizedRoot}/`, '');
    for (const { token, line, column } of findAccentBackgrounds(raw, ACCENT_BACKGROUND_VARIABLES)) {
      findings.push({
        rule: 'design-rule.accent-as-background',
        severity: enforced ? 'error' : 'warn',
        file: `${relativePath}:${line}:${column}`,
        message: `Token "${token}" is classified accent (issue #644) -- meant to be scarce, never a background fill.`,
      });
    }

    // A call in code, not the name quoted in a string (documentation copy that names the API).
    if (CREATE_BRAND_THEME_CALL_PATTERN.test(codeOnly) && !/\bdesignRuleProfile\b/.test(codeOnly)) {
      const lineIndex = codeOnly.split('\n').findIndex((line) => CREATE_BRAND_THEME_CALL_PATTERN.test(line));
      findings.push({
        rule: 'design-rule.missing-profile',
        severity: 'warn',
        file: `${relativePath}:${lineIndex + 1}`,
        message: 'createBrandTheme(...) call has no designRuleProfile (issue #648) -- adoption-visibility signal, not a hard requirement.',
      });
    }
  }

  return findings;
}

const FONT_FINDINGS = {
  'other-font': {
    rule: 'font.not-google',
    message: (name) => `"${name}" leads a font stack and is not a Google font. Lead with a Google font and keep "${name}" as fallback only, or read var(--gds-font-family-body), -display or -mono. An error from 8.0.0.`,
  },
  'google-request': {
    rule: 'font.google-request',
    message: (name) => `"${name}" loads fonts from Google's servers. styles.css serves every GDS lane; for another Google font install its @fontsource package or use next/font. An error from 8.0.0.`,
  },
};

/** Fonts that are no Google font, or come from Google's servers instead of the app. */
function scanFonts({ manifestRoot, sourceFiles, markupFiles }) {
  const normalizedRoot = normalizePath(manifestRoot).replace(/\/$/, '');
  const scan = (path, find) => find(readFileSync(path, 'utf8')).map(({ kind, name, line, column }) => ({
    rule: FONT_FINDINGS[kind].rule,
    severity: 'warn',
    file: `${normalizePath(path).replace(`${normalizedRoot}/`, '')}:${line}:${column}`,
    message: FONT_FINDINGS[kind].message(name),
  }));
  return [
    ...sourceFiles.flatMap((path) => scan(path, findFontsInScript)),
    ...markupFiles.flatMap((path) => scan(path, findFontsInMarkup)),
  ];
}

function findThemeOwnershipFiles({ manifestRoot, sourceFiles, themeOwnershipPaths = [] }) {
  if (!themeOwnershipPaths.length) {
    return [];
  }

  const normalizedRoot = normalizePath(manifestRoot).replace(/\/$/, '');
  return sourceFiles.filter((absolutePath) => {
    const relativePath = normalizePath(absolutePath).replace(`${normalizedRoot}/`, '');
    return themeOwnershipPaths.some((scope) => matchesScope(relativePath, [scope]));
  });
}

function scanThemeGovernance({ manifestRoot, manifest, sourceFiles }) {
  const findings = [];
  const approvedThemeLanes = new Set(manifest.compliance?.approvedThemeLanes ?? DEFAULT_APPROVED_THEME_LANES);
  const themeOwnershipPaths = manifest.compliance?.themeOwnershipPaths ?? [];
  const themeFiles = findThemeOwnershipFiles({ manifestRoot, sourceFiles, themeOwnershipPaths });
  const normalizedRoot = normalizePath(manifestRoot).replace(/\/$/, '');

  for (const filePath of themeFiles) {
    const content = stripComments(readFileSync(filePath, 'utf8'));
    const relativePath = normalizePath(filePath).replace(`${normalizedRoot}/`, '');

    if (isCoveredByApprovedException(relativePath, manifest.approvedExceptions ?? [])) {
      continue;
    }

    const importsExtendHelper = parseImports(content).some((entry) => !entry.typeOnly && !entry.reExport
      && /^@sovereignsquad\/gds(?:-theme)?(?:\/(?:client|server))?$/.test(entry.specifier)
      && entry.named.some((binding) => binding.imported === 'extendGdsTheme'));
    if (importsExtendHelper) {
      findings.push({
        rule: 'theme.noncanonical-extend-helper',
        severity: 'error',
        file: relativePath,
        message: `Theme ownership file "${relativePath}" imports extendGdsTheme(...). Consumer repos must use approved theme lanes (${[...approvedThemeLanes].join(', ')}) instead of a custom branding-layer helper.`,
      });
    }

    if (/\b(createTheme|mergeMantineTheme|mergeThemeOverrides)\s*\(/.test(content)) {
      findings.push({
        rule: 'theme.parallel-branding-layer',
        severity: 'error',
        file: relativePath,
        message: `Theme ownership file "${relativePath}" creates a local Mantine theme layer outside the approved GDS theme lanes. Use a shipped preset or createPublicBrandTheme(...) instead of a parallel branding authority.`,
      });
    }
  }

  return findings;
}

function loadManifest(manifestPath) {
  const absoluteManifestPath = resolve(manifestPath);
  const read = readManifest(absoluteManifestPath);
  const manifest = toScannableManifest(read.manifest);
  return {
    isObject: read.manifest !== null && typeof read.manifest === 'object' && !Array.isArray(read.manifest),
    report: {
      manifest,
      findings: read.findings ?? validateManifestFile(absoluteManifestPath, read.manifest),
      skippedAdapters: listSkippedAdapters(manifest),
    },
  };
}

/**
 * Validates the manifest as a file, without reading the repository.
 * `skippedAdapters` lists the adapters no adapter check covers because of their status.
 */
export function runManifestValidation({ manifestPath }) {
  return loadManifest(manifestPath).report;
}

/**
 * Runs `runManifestValidation` and then the repository rules, so its findings include every
 * manifest finding. A manifest that is not a JSON object is not scanned, and the report then
 * has no `scanScope`. `notices` lists declared paths no rule reads.
 */
export function runComplianceCheck({ manifestPath, currentDate }) {
  const manifestRoot = dirname(resolve(manifestPath));
  const { isObject, report } = loadManifest(manifestPath);
  if (!isObject) {
    return { ...report, notices: [] };
  }
  const { manifest, findings, skippedAdapters } = report;
  const resolvedCurrentDate = getCurrentDate(currentDate);
  const allowedImports = new Set();
  const documentationPaths = manifest.compliance?.documentationPaths ?? [];
  const staleDocumentationReferences = [
    ...DEFAULT_STALE_DOCUMENTATION_REFERENCES,
    ...(manifest.compliance?.staleDocumentationReferences ?? []),
  ];
  const protectedSurfacePaths = manifest.compliance?.protectedSurfacePaths ?? [];
  const forbiddenImports = [
    ...DEFAULT_FORBIDDEN_IMPORTS,
    ...(manifest.compliance?.bannedImports ?? []),
  ];
  const strictMode = manifest.compliance?.strictMode === true;

  for (const exception of manifest.approvedExceptions ?? []) {
    if (exception.dependency) {
      allowedImports.add(exception.dependency);
    }
    for (const value of exception.allowImports ?? []) {
      allowedImports.add(value);
    }
  }

  for (const adapter of manifest.localAdapters ?? []) {
    if (adapter.status === 'active' || adapter.status === 'exception') {
      const adapterPath = resolve(manifestRoot, adapter.path);
      if (!existsSync(adapterPath)) {
        findings.push({
          rule: 'missing-adapter',
          severity: 'error',
          file: adapter.path,
          message: `Declared adapter path does not exist: ${adapter.path}`,
        });
      }
    }
  }

  for (const documentationPath of documentationPaths) {
    const absoluteDocumentationPath = resolve(manifestRoot, documentationPath);
    if (!existsSync(absoluteDocumentationPath)) {
      findings.push({
        rule: 'missing-documentation-path',
        severity: 'error',
        file: documentationPath,
        message: `Declared documentation path does not exist: ${documentationPath}`,
      });
      continue;
    }

    findings.push(...scanDocumentationFile(absoluteDocumentationPath, staleDocumentationReferences));
  }

  for (const protectedSurfacePath of protectedSurfacePaths) {
    const absoluteProtectedSurfacePath = resolve(manifestRoot, manifestPathForm(protectedSurfacePath));
    if (!existsSync(absoluteProtectedSurfacePath)) {
      findings.push({
        rule: 'missing-protected-surface',
        severity: 'error',
        file: protectedSurfacePath,
        message: `Declared protected surface path does not exist: ${protectedSurfacePath}`,
      });
    }
  }

  const walked = walkRepository(manifestRoot);
  const declaredIgnorePaths = manifest.compliance?.ignorePaths;
  const ignorePaths = Array.isArray(declaredIgnorePaths)
    ? declaredIgnorePaths.filter((entry) => typeof entry === 'string' && entry.length > 0)
    : [];
  const repositoryFiles = walked.files.filter((path) => !matchesScope(path, ignorePaths));
  const sourceFiles = repositoryFiles
    .filter(isScanned)
    .map((path) => join(manifestRoot, path));
  findings.push(...validateIgnorePaths({ ignorePaths, manifest, repositoryFiles: walked.files }));
  const paletteModules = findPaletteModules(repositoryFiles
    .filter((path) => isScanned(path) && !isTestFile(path))
    .map((path) => ({ path: normalizePath(path), absolutePath: join(manifestRoot, path) })));
  for (const filePath of sourceFiles) {
    findings.push(...scanSourceFile(filePath, allowedImports, forbiddenImports, manifest, manifestRoot, paletteModules));
  }

  findings.push(...validateRemovalDates(manifest, resolvedCurrentDate));
  findings.push(...validateApprovedExceptionsAgainstRepo({
    manifestRoot,
    manifest,
    walkedFiles: walked.files,
    gitIgnored: walked.ignored,
  }));
  findings.push(...scanThemeGovernance({ manifestRoot, manifest, sourceFiles }));
  findings.push(...scanIdentityProviderBranding({ manifest, manifestRoot, sourceFiles }));
  findings.push(...scanDesignRuleUsage({ manifestRoot, manifest, sourceFiles }));
  findings.push(...scanFonts({
    manifestRoot,
    sourceFiles,
    markupFiles: repositoryFiles.filter((path) => FONT_MARKUP_FILE.test(path)).map((path) => join(manifestRoot, path)),
  }));

  if (protectedSurfacePaths.length) {
    const normalizedProtectedSurfacePaths = protectedSurfacePaths.map((value) => normalizePath(resolve(manifestRoot, manifestPathForm(value))));

    for (const filePath of sourceFiles) {
      const normalizedFilePath = normalizePath(filePath);
      const isProtectedSurface = normalizedProtectedSurfacePaths.some((protectedSurfacePath) =>
        normalizedFilePath === protectedSurfacePath || normalizedFilePath.startsWith(`${protectedSurfacePath}/`));

      if (!isProtectedSurface) {
        continue;
      }

      const content = stripComments(readFileSync(filePath, 'utf8'));
      if (/className\s*=\s*["'`][^"'`]*(?:bg-|text-|border-|rounded-|shadow-|grid |flex |px-|py-|mx-|my-)/.test(content)) {
        findings.push({
          rule: 'protected-surface-utility-drift',
          severity: 'warn',
          file: filePath,
          message: 'Protected surface contains utility-style className tokens. Prefer canonical GDS surfaces or Mantine-native styling for governed files.',
        });
      }
    }
  }

  if (strictMode) {
    findings.push(...runStrictCompliance({ manifest, manifestRoot, sourceFiles }));
    findings.push(...scanStrictConsumerViolations({ manifest, manifestRoot, sourceFiles, paletteModules }));
  }

  const rawCss = rawCssConfig(manifest);
  const stylesheets = rawCss ? repositoryFiles.filter(isStylesheet) : [];
  if (rawCss) {
    findings.push(...checkStylesheets({ manifest, config: rawCss, stylesheets, manifestRoot }));
  }

  return {
    manifest,
    findings,
    skippedAdapters,
    notices: collectNotices({ manifestRoot, manifest, repositoryFiles, gitIgnored: walked.ignored }),
    scanScope: {
      defaultIgnoredDirectories: [...DEFAULT_IGNORED_DIRECTORIES],
      structuralSkips: walked.structuralSkips,
      gitIgnoreApplied: walked.gitIgnoreApplied,
      ignorePaths,
      scannedFileCount: sourceFiles.length,
      ...(rawCss ? { scannedStylesheetCount: stylesheets.length } : {}),
    },
  };
}

/**
 * Creates or shrinks the `compliance.rawCssValues.baseline` file. A new file records every
 * finding; an existing one only loses entries. `refused` counts findings it does not accept.
 */
export function updateCssBaseline({ manifestPath }) {
  const manifestRoot = dirname(resolve(manifestPath));
  const { isObject, report: { manifest } } = loadManifest(manifestPath);
  const config = isObject ? rawCssConfig(manifest) : null;
  if (!config?.baseline) {
    throw new Error('Set compliance.rawCssValues to { "enabled": true, "baseline": "<file>.json" } before updating a baseline.');
  }
  const ignorePaths = manifest.compliance.ignorePaths ?? [];
  const stylesheets = walkRepository(manifestRoot).files.filter((path) => isStylesheet(path) && !matchesScope(path, ignorePaths));
  const path = resolve(manifestRoot, config.baseline);
  const found = scanStylesheets({ manifest, stylesheets, manifestRoot });
  return { baseline: config.baseline, ...writeCssBaseline(path, found, readCssBaseline(path)) };
}

export function formatReport(report, format = 'text') {
  if (format === 'json') {
    return JSON.stringify(report, null, 2);
  }

  const lines = report.findings.length
    ? [
      `GDS compliance check found ${report.findings.length} issue(s):`,
      ...report.findings.map((finding) => {
        const location = finding.file ? ` (${finding.file})` : '';
        return `- [${finding.severity}] ${finding.rule}${location}: ${finding.message}`;
      }),
    ]
    : [`GDS compliance check passed for ${report.manifest.owner}.`];
  if (report.skippedAdapters?.length) {
    lines.push('Skipped adapters:', ...report.skippedAdapters.map((adapter) => `- ${adapter.contract} (${adapter.path}): ${adapter.reason}`));
  }
  if (report.notices?.length) {
    lines.push('Not scanned:', ...report.notices.map((notice) => {
      const type = notice.extension === null ? 'no scanned files' : notice.extension || 'no extension';
      return `- ${notice.field}: ${notice.path} (${notice.reason ?? type})`;
    }));
  }
  if (report.scanScope) {
    const { scannedFileCount, scannedStylesheetCount, gitIgnoreApplied } = report.scanScope;
    const stylesheets = scannedStylesheetCount === undefined ? '' : ` and ${scannedStylesheetCount} stylesheet(s)`;
    lines.push(`Scanned ${scannedFileCount} source file(s)${stylesheets}; git ignore rules ${gitIgnoreApplied ? 'applied' : 'not applied'}.`);
  }

  return lines.join('\n');
}

export function formatExceptionLifecycleReport(report, format = 'text') {
  if (format === 'json') {
    return JSON.stringify(report, null, 2);
  }

  if (format === 'md') {
    const rows = report.items.map((item) =>
      `| ${item.surface} | ${item.owner} | ${item.dependency} | ${item.riskLevel} | ${item.enforcementMode} | ${item.status} | ${item.removeBy ?? '-'} | ${item.expiryBucket} |`);
    return [
      '# GDS Exception Lifecycle Report',
      '',
      `Checked at: ${report.checkedAt}`,
      '',
      '| Surface | Owner | Dependency | Risk | Enforcement | Status | Remove by | Expiry bucket |',
      '| --- | --- | --- | --- | --- | --- | --- | --- |',
      ...(rows.length > 0 ? rows : ['| None | - | - | - | - | - | - | - |']),
    ].join('\n');
  }

  if (format === 'html') {
    const rows = report.items.map((item) => `<tr><td>${item.surface}</td><td>${item.owner}</td><td>${item.dependency}</td><td>${item.riskLevel}</td><td>${item.enforcementMode}</td><td>${item.status}</td><td>${item.removeBy ?? '-'}</td><td>${item.expiryBucket}</td></tr>`).join('');
    return `<!doctype html><html><body><h1>GDS Exception Lifecycle Report</h1><p>Checked at: ${report.checkedAt}</p><table><thead><tr><th>Surface</th><th>Owner</th><th>Dependency</th><th>Risk</th><th>Enforcement</th><th>Status</th><th>Remove by</th><th>Expiry bucket</th></tr></thead><tbody>${rows || '<tr><td colspan="8">None</td></tr>'}</tbody></table></body></html>`;
  }

  if (report.items.length === 0) {
    return `GDS exception lifecycle check passed for ${report.checkedAt}; no dependency-boundary exceptions declared.`;
  }

  return [
    `GDS exception lifecycle report (${report.checkedAt})`,
    `- dependency-boundary exceptions: ${report.dependencyBoundaryCount}`,
    ...report.items.map((item) =>
      `- ${item.surface} | owner=${item.owner} | dependency=${item.dependency} | risk=${item.riskLevel} | enforcement=${item.enforcementMode} | status=${item.status} | removeBy=${item.removeBy ?? '-'} | bucket=${item.expiryBucket}`),
  ].join('\n');
}

export function formatAdoptionReport(report, format = 'text') {
  if (format === 'json') {
    return JSON.stringify(report, null, 2);
  }

  if (format === 'md') {
    return [
      '# GDS Adoption Report',
      '',
      `- Checked at: ${report.checkedAt}`,
      `- Owner: ${report.owner}`,
      `- Score: ${report.score}`,
      `- Status: ${report.status}`,
      `- Findings: ${report.findings.total} total (${report.findings.errors} errors, ${report.findings.warnings} warnings)`,
      `- Exception debt: ${report.exceptionDebt.total} total (${report.exceptionDebt.expired} expired, ${report.exceptionDebt.expiringSoon} expiring soon)`,
      '',
      '## Top remediation steps',
      ...report.topRemediationSteps.map((step) => `- ${step}`),
    ].join('\n');
  }

  if (format === 'html') {
    return `<!doctype html><html><body><h1>GDS Adoption Report</h1><p>Checked at: ${report.checkedAt}</p><ul><li>Owner: ${report.owner}</li><li>Score: ${report.score}</li><li>Status: ${report.status}</li><li>Findings: ${report.findings.total} total (${report.findings.errors} errors, ${report.findings.warnings} warnings)</li><li>Exception debt: ${report.exceptionDebt.total} total (${report.exceptionDebt.expired} expired, ${report.exceptionDebt.expiringSoon} expiring soon)</li></ul><h2>Top remediation steps</h2><ul>${report.topRemediationSteps.map((step) => `<li>${step}</li>`).join('')}</ul></body></html>`;
  }

  return [
    `GDS adoption report for ${report.owner}`,
    `- checked at: ${report.checkedAt}`,
    `- score: ${report.score}`,
    `- status: ${report.status}`,
    `- findings: ${report.findings.total} total (${report.findings.errors} errors, ${report.findings.warnings} warnings)`,
    `- exception debt: ${report.exceptionDebt.total} total (${report.exceptionDebt.expired} expired, ${report.exceptionDebt.expiringSoon} expiring soon)`,
    ...report.topRemediationSteps.map((step) => `- remediation: ${step}`),
  ].join('\n');
}

export function ensureManifestExists(manifestPath) {
  const absoluteManifestPath = resolve(manifestPath);
  if (!existsSync(absoluteManifestPath) || !statSync(absoluteManifestPath).isFile()) {
    throw new Error(`Manifest not found: ${manifestPath}`);
  }
  return absoluteManifestPath;
}
