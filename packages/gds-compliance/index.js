import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, dirname, resolve } from 'node:path';
import { findAccentBackgrounds } from './accent-background.js';
import { hasBrowserDialog } from './browser-dialogs.js';
import { isColorLiteral } from './color-literals.js';
import { findRawCssValues, isStylesheet } from './css-values.js';
import { findDirectImports } from './direct-imports.js';
import { ACCENT_BACKGROUND_VARIABLES } from './generated-accent-background-vars.js';
import { findRawHtmlValues } from './html-values.js';
import { GDS_ENTRY_SPECIFIER, importsAny, localNames, parseImports, readImports } from './import-parser.js';
import { collectInterface } from './interface-files.js';
import { listSkippedAdapters, readManifest, toScannableManifest, validateManifest, validateManifestFile } from './manifest-validation.js';
import { DEFAULT_IGNORED_DIRECTORIES, describeSkip, findSkipReason } from './scan-scope.js';
import { findSourceViolations } from './source-rules.js';
import { createLocator } from './source-tokens.js';
import { findUnresolvedHtmlVars } from './standalone-html.js';
import { ALIGNMENT_ROUTE, findSupersededEntries, supersededEntries } from './superseded-manifest.js';

/** File extensions the source rules read, compared case-insensitively. */
export const scannedExtensions = Object.freeze(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.mts', '.cts']);
const IMPORT_SOURCE_PATTERN = /(?:import\s+[^'"]*?from\s*|import\s*)['"]([^'"]+)['"]/g;
const DEFAULT_FORBIDDEN_IMPORTS = ['@/components/ui/', '@radix-ui/', 'tailwindcss'];
const REMEDIATION = {
  'strict.raw-control': 'Use GDS form, button, action, or public-flow primitives for raw controls.',
  'strict.browser-dialog': 'Use GDS confirmation and notification contracts instead of alert(), window.confirm(), or prompt().',
  'strict.raw-table': 'Use AdminDataTable, AdminAnalyticsTable, SimpleDataTable, or AdvancedDataTable.',
  'strict.local-gds-adapter': 'Declare the adapter in gds-adoption.json or migrate to a package-native GDS contract.',
  'strict.admin.local-wrapper': 'Use package-native GDS admin, core, and semantic primitives instead of product-local admin layout, form, card, badge, button, breadcrumb, or field wrappers.',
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

export { validateManifest };

function getCurrentDate(input) {
  return parseDateInput(input) ?? new Date();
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

/**
 * The manifest entries that no longer change the result of the check.
 *
 * @deprecated Deprecated in 8.0.0. Removed in 10.0.0. No exception is accepted; fix the entries it lists.
 */
export function createExceptionLifecycleReport(manifest, options = {}) {
  const items = supersededEntries(manifest);
  return {
    checkedAt: getCurrentDate(options.currentDate).toISOString().slice(0, 10),
    totalExceptions: items.length,
    items,
  };
}

/** The findings of `runComplianceCheck` as a score, a status and next steps. */
export function createAdoptionReport(report, options = {}) {
  const { errors, warnings } = summarizeFindingSeverity(report.findings);
  const score = Math.max(0, 100 - (errors * 15) - (warnings * 4));

  return {
    ...(report.scanScope ? { scanScope: report.scanScope } : {}),
    checkedAt: getCurrentDate(options.currentDate).toISOString().slice(0, 10),
    owner: report.manifest.owner,
    score,
    status: errors > 0 ? 'blocked' : score >= 90 ? 'excellent' : 'at-risk',
    findings: {
      errors,
      warnings,
      total: report.findings.length,
    },
    topRemediationSteps: [
      errors > 0 ? ALIGNMENT_ROUTE : null,
      warnings > 0 ? 'Resolve the remaining warnings, and open a GDS issue for each part GDS does not export.' : null,
    ].filter(Boolean),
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

function isForbiddenImport(source, forbiddenImports) {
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

const CHART_LIBRARIES = /^(?:recharts|chart\.js|react-chartjs-2|d3(?:-[\w-]+)?|@nivo\/[\w-]+|victory|echarts(?:-for-react)?|apexcharts|react-apexcharts|highcharts(?:-react-official)?|@visx\/[\w-]+|plotly\.js|react-plotly\.js)(?:\/|$)/;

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

function hasLocalAdminWrapperSignature(code, imports) {
  const names = ADMIN_LOCAL_WRAPPER_NAMES.join('|');
  return new RegExp(`(?:function|const|let|var)\\s+(?:${names})\\b|(?:${names})\\.Group\\s*=|Grid\\.Col\\s*=`).test(code)
    || imports.some(({ specifier, named }) => /^(?:\.|@\/|~\/|src\/|components\/)/.test(specifier)
      && named.some(({ imported }) => ADMIN_LOCAL_WRAPPER_NAMES.includes(imported)));
}

/** The source with string and template text blanked: sample code held as text declares nothing. */
function codeOutsideStrings({ source, tokens }) {
  let out = '';
  let from = 0;
  for (const { type, start, end } of tokens) {
    if (type !== 'str') continue;
    out += source.slice(from, start) + ' '.repeat(end - start);
    from = end;
  }
  return out + source.slice(from);
}

/** Rules for local copies of a GDS part: adapters, shells, cards, uploads, charts, access and admin wrappers. */
function scanLocalParts({ manifest, sources }) {
  const findings = [];
  const byPath = new Map(sources.map((source) => [source.path, source]));

  for (const adapter of manifest.localAdapters) {
    if (!isCheckedAdapter(adapter)) continue;
    const surface = inferStrictSurface(adapter.contract);
    const source = byPath.get(manifestPathForm(adapter.path));
    if (!surface || !source) continue;
    const rendersGds = source.module.imports.some(({ specifier, typeOnly }) => !typeOnly && /^@sovereignsquad\/gds(?:-|\/|$)/.test(specifier));
    if (rendersGds) continue;

    findings.push({
      rule: `strict.${surface}.local-adapter`,
      severity: 'error',
      file: adapter.path,
      message: `Local ${surface} adapter "${adapter.contract}" renders no GDS part, so it is a copy. Render the GDS part in it, or replace it with the GDS part.`,
    });
  }

  for (const { path: filePath, text, module: { imports, parsed } } of sources) {
    const content = stripComments(text);
    const code = stripComments(codeOutsideStrings(parsed));
    const rendersNative = (name) => nativeElements(parsed, name).length > 0;
    const rendersMarkup = rendersNative(/^[a-zA-Z]/);
    const usesMantine = (name) => importsAny(imports, content, '@mantine/core', [name]);
    const usesGds = (...names) => importsAny(imports, content, GDS_ENTRY_SPECIFIER, names);

    if (usesMantine('AppShell')
      || (/<MantineAppShell\b/.test(code) && !localNames(imports, GDS_ENTRY_SPECIFIER, 'AppShell').includes('MantineAppShell'))) {
      findings.push({
        rule: 'strict.shell.mantine-app-shell',
        severity: 'error',
        file: filePath,
        message: 'Local Mantine AppShell wrappers are not allowed. Use DiscoveryShell or the approved GDS shell wrapper.',
      });
    }

    if (/(interface|type)\s+\w*(ActionBar|ButtonGroup|ButtonStack|Cta)\w*\s*[\{=]|export function \w*(ActionBar|ButtonGroup|ButtonStack|Cta)\w*/.test(code)
      && usesMantine('Button')
      && !usesGds('ActionBar')) {
      findings.push({
        rule: 'strict.action.legacy-wrapper',
        severity: 'error',
        file: filePath,
        message: 'Do not write local button/action wrapper implementations. Use the canonical GDS ActionBar and semantic actions.',
      });
    }

    if (/export function \w*(Listing|Venue|Event|Community|Product|Card)\w*\s*\(/.test(code)
      && usesMantine('Card')
      && !usesGds('ListingCard', 'PublicProductCard', 'PublicFoodCard', 'MediaCard')) {
      findings.push({
        rule: 'strict.listing.local-card-wrapper',
        severity: 'error',
        file: filePath,
        message: 'Do not write local listing/card wrappers backed by Mantine Card. Use ListingCard, PublicProductCard, PublicFoodCard, or MediaCard.',
      });
    }

    if (/export function \w*(Upload|Media|Asset|ImagePicker|Dropzone)\w*\s*\(/.test(code)
      && ((rendersNative(/^input$/) && /<input[^>]+type=["']file["']/.test(content)) || /\bDropzone\b/.test(code))
      && !usesGds('MediaField', 'UploadDropzone')) {
      findings.push({
        rule: 'strict.media.local-upload-wrapper',
        severity: 'error',
        file: filePath,
        message: 'Do not write local media/upload wrappers. Use MediaField and UploadDropzone while keeping storage logic product-owned.',
      });
    }

    if (/export function \w*(Report|Chart|Evidence|Analytics|Metric)\w*\s*\(/.test(code)
      && (imports.some(({ specifier }) => CHART_LIBRARIES.test(specifier)) || rendersNative(/^canvas$/) || (rendersNative(/^svg$/) && /<svg\s[^>]*role=["']img["']/.test(content)))
      && !usesGds('ReportingSection', 'PeriodSelector', 'EvidencePanel', 'ChartTokenPanel', 'StatsSection', 'MetricCard')) {
      findings.push({
        rule: 'strict.reporting.local-chart-wrapper',
        severity: 'error',
        file: filePath,
        message: 'Do not write local reporting/chart wrappers without the GDS reporting contract. Use ReportingSection, EvidencePanel, PeriodSelector, and ChartTokenPanel.',
      });
    }

    if (/export function \w*(Auth|Login|Social|AccessDenied|Protected|Recovery)\w*\s*\(/.test(code)
      && rendersMarkup
      && (/\b(google|apple|github|microsoft|facebook)\b/i.test(content) || /Access denied|Sign in required|Session expired/i.test(content))
      && !usesGds('AuthShell', 'ProviderIdentityButton', 'ProviderIdentityButtonGroup', 'SocialAuthButtons', 'AccessSummary', 'AccessRecoveryPanel')) {
      findings.push({
        rule: 'strict.access.local-auth-wrapper',
        severity: 'error',
        file: filePath,
        message: 'Do not write local auth/access wrappers. Use AuthShell, provider identity controls, AccessSummary, and AccessRecoveryPanel.',
      });
    }

    if (rendersMarkup && isAdminStrictSource({ manifest, filePath }) && hasLocalAdminWrapperSignature(code, imports)) {
      findings.push({
        rule: 'strict.admin.local-wrapper',
        severity: 'error',
        file: filePath,
        message: REMEDIATION['strict.admin.local-wrapper'],
      });
    }
  }

  return findings;
}

/** Project-relative form of a manifest path: forward slashes, no `./` prefix or trailing slash. */
function manifestPathForm(value) {
  return normalizePath(String(value)).replace(/^(?:\.\/)+/, '').replace(/\/+$/, '').replace(/^\.$/, '');
}

const isCheckedAdapter = ({ status }) => status === 'active' || status === 'exception';

function isWithin(path, directory) {
  return directory === '' || path === directory || path.startsWith(`${directory}/`);
}

/** Declared paths that exist but that no source rule reads, and ignore patterns that cover interface files. */
function collectNotices({ manifestRoot, manifest, files, walked, notApplied }) {
  const isRead = (path) => isScanned(path) || isStylesheet(path) || isHtml(path);
  const notices = notApplied.map(({ pattern, files: covered, reason }) => ({
    rule: 'ignore-path-not-applied',
    field: 'compliance.ignorePaths',
    path: pattern,
    files: covered,
    reason: `checked anyway: ${covered.slice(0, 3).join(', ')}${covered.length > 3 ? ` and ${covered.length - 3} more` : ''}; ${reason}`,
  }));

  for (const surfacePath of manifest.compliance?.protectedSurfacePaths ?? []) {
    const surface = manifestPathForm(surfacePath);
    const absolutePath = resolve(manifestRoot, surface);
    if (!existsSync(absolutePath)) continue;
    if (files.some((path) => isWithin(path, surface) && isRead(path))) continue;

    const reason = findSkipReason(manifestRoot, surface, walked.ignored);
    const extension = statSync(absolutePath).isFile() ? extname(surface).toLowerCase() : null;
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

const isHtml = (path) => /\.html?$/i.test(path);

const CSS_RULES = { selector: 'strict.internal-selector', breakpoint: 'strict.raw-breakpoint', import: 'strict.import.mantine-styles' };

/** Hand-written values in stylesheets, HTML pages and web app manifests. */
function scanDocuments({ files, read }) {
  const located = (path, findings) => findings.map(({ kind, line, message }) => ({
    rule: CSS_RULES[kind] ?? 'strict.raw-css-value', severity: 'error', file: `${path}:${line}`, message,
  }));
  return files.flatMap((path) => {
    if (isStylesheet(path)) return located(path, findRawCssValues(read(path), { preprocessor: !/\.css$/i.test(path) }));
    if (isHtml(path)) return located(path, findRawHtmlValues(read(path)));
    if (/\.webmanifest$|(?:^|\/)manifest\.json$/i.test(path)) {
      return located(path, [...read(path).matchAll(/"(theme_color|background_color)"\s*:\s*"([^"]*)"/g)]
        .filter(([, , value]) => isColorLiteral(value))
        .map((match) => ({
          line: read(path).slice(0, match.index).split('\n').length,
          message: `Colour literal ${match[2]} in ${match[1]}. Generate the web app manifest with getGdsWebAppManifest from the GDS theme colours.`,
        })));
    }
    return [];
  });
}

/** Native JSX elements whose name matches `name`, as token indexes. */
function nativeElements({ tokens }, name) {
  return tokens.flatMap((token, i) => {
    const tag = tokens[i + 1];
    if (token.type !== 'punct' || token.value !== '<' || tag?.type !== 'id' || tag.start !== token.end || !name.test(tag.value)) return [];
    const previous = tokens[i - 1];
    // `Array<string>` and `a<b` continue an expression.
    const continues = previous && previous.end === token.start && (previous.type === 'id' || previous.value === ')' || previous.value === ']');
    return continues ? [] : [i + 1];
  });
}

/** Rules for one source file: imports, native controls, dialogs, tables and hand-written values. */
function scanSource({ path, text, module, forbiddenImports, manifest }) {
  const findings = [];
  const { parsed } = module;
  const { tokens, source } = parsed;
  const locate = createLocator(source);
  const report = (rule, line, message, severity = 'error') => findings.push({ rule, severity, file: `${path}:${line}`, message });
  const lineOf = (index) => locate(tokens[index].start).line;

  for (const { specifier, index } of readImports(parsed)) {
    if (isForbiddenImport(specifier, forbiddenImports)) {
      report('forbidden-import', lineOf(index), `Forbidden UI import detected (${specifier}); use canonical GDS surfaces instead.`);
    }
  }
  for (const { rule, severity, index, message } of findDirectImports(parsed)) report(rule, lineOf(index), message, severity);
  for (const { rule, line, message } of findSourceViolations(module)) report(rule, line, message);

  for (const index of nativeElements(parsed, /^(?:button|input|select|textarea)$/)) {
    // `<input type="hidden">` renders nothing.
    const attributes = source.slice(tokens[index].end, findTagEnd(source, tokens[index].end));
    if (tokens[index].value === 'input' && /(?<![\w-])type\s*=\s*(?:\{\s*)?["'`]hidden["'`]/.test(attributes)) continue;
    report('strict.raw-control', lineOf(index), REMEDIATION['strict.raw-control']);
  }
  for (const index of nativeElements(parsed, /^table$/)) report('strict.raw-table', lineOf(index), REMEDIATION['strict.raw-table']);

  if (hasBrowserDialog(stripComments(text))) {
    findings.push({ rule: 'strict.browser-dialog', severity: 'error', file: path, message: REMEDIATION['strict.browser-dialog'] });
  }
  for (const { name, line } of findUnresolvedHtmlVars(stripComments(text))) {
    report('standalone-html-unresolved-var', line,
      `Standalone HTML references "${name}" without loading the GDS stylesheet, so the variable does not resolve. Link the stylesheet, define the value, or serve the page through GDS.`, 'warn');
  }
  if (/components\/gds\//.test(path) && !manifest.localAdapters.some((adapter) => manifestPathForm(adapter.path) === path)) {
    findings.push({ rule: 'strict.local-gds-adapter', severity: 'error', file: path, message: REMEDIATION['strict.local-gds-adapter'] });
  }
  return findings;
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

/** A local theme built beside the GDS theme API, anywhere in the application. */
function scanThemeGovernance({ manifest, sources }) {
  const approvedThemeLanes = manifest.compliance?.approvedThemeLanes ?? DEFAULT_APPROVED_THEME_LANES;
  const lanes = approvedThemeLanes.length ? approvedThemeLanes : DEFAULT_APPROVED_THEME_LANES;
  const findings = [];

  for (const { path, module: { imports, parsed: { tokens } } } of sources) {
    const uses = (specifier, names) => names.some((name) => localNames(imports, specifier, name)
      .some((local) => tokens.some((token, i) => token.type === 'id' && token.value === local.split('.').at(-1) && tokens[i + 1]?.value === '(')));

    if (imports.some((entry) => !entry.typeOnly && !entry.reExport && GDS_THEME_SPECIFIER.test(entry.specifier)
      && entry.named.some((binding) => binding.imported === 'extendGdsTheme'))) {
      findings.push({
        rule: 'theme.noncanonical-extend-helper',
        severity: 'error',
        file: path,
        message: `"${path}" imports extendGdsTheme(...). Use an approved theme lane (${lanes.join(', ')}) instead of a custom branding-layer helper.`,
      });
    }

    if (uses('@mantine/core', ['createTheme', 'mergeMantineTheme', 'mergeThemeOverrides'])) {
      findings.push({
        rule: 'theme.parallel-branding-layer',
        severity: 'error',
        file: path,
        message: `"${path}" creates a Mantine theme outside the approved GDS theme lanes. Use a shipped preset or createPublicBrandTheme(...) instead of a parallel branding authority.`,
      });
    }
  }

  return findings;
}

const GDS_THEME_SPECIFIER = /^@sovereignsquad\/gds(?:-theme)?(?:\/(?:client|server))?$/;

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
 * has no `scanScope`. `notices` lists declared paths no rule reads and ignore patterns that cover
 * interface files. No manifest entry allows a violation.
 */
export function runComplianceCheck({ manifestPath }) {
  const manifestRoot = dirname(resolve(manifestPath));
  const { isObject, report } = loadManifest(manifestPath);
  if (!isObject) {
    return { ...report, notices: [] };
  }
  const { manifest, findings, skippedAdapters } = report;
  const compliance = manifest.compliance ?? {};
  const protectedSurfacePaths = compliance.protectedSurfacePaths ?? [];
  const staleDocumentationReferences = [
    ...DEFAULT_STALE_DOCUMENTATION_REFERENCES,
    ...(compliance.staleDocumentationReferences ?? []),
  ];
  const forbiddenImports = [...DEFAULT_FORBIDDEN_IMPORTS, ...(compliance.bannedImports ?? [])];

  for (const adapter of manifest.localAdapters) {
    if (isCheckedAdapter(adapter) && !existsSync(resolve(manifestRoot, adapter.path))) {
      findings.push({
        rule: 'missing-adapter',
        severity: 'error',
        file: adapter.path,
        message: `Declared adapter path does not exist: ${adapter.path}`,
      });
    }
  }

  for (const documentationPath of compliance.documentationPaths ?? []) {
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
    if (!existsSync(resolve(manifestRoot, manifestPathForm(protectedSurfacePath)))) {
      findings.push({
        rule: 'missing-protected-surface',
        severity: 'error',
        file: protectedSurfacePath,
        message: `Declared protected surface path does not exist: ${protectedSurfacePath}`,
      });
    }
  }

  const ignorePaths = Array.isArray(compliance.ignorePaths)
    ? compliance.ignorePaths.filter((entry) => typeof entry === 'string' && entry.length > 0)
    : [];
  const protectedPaths = protectedSurfacePaths.map(manifestPathForm);
  const { files, read, moduleOf, notApplied, walked, testFileCount } = collectInterface({
    root: manifestRoot, ignorePaths, protectedPaths, matches: matchesScope,
  });
  const sources = files.filter(isScanned).map((path) => ({ path, text: read(path), module: moduleOf(path) }));
  const sourceFiles = sources.map(({ path }) => resolve(manifestRoot, path));

  for (const source of sources) findings.push(...scanSource({ ...source, forbiddenImports, manifest }));
  findings.push(...scanDocuments({ files, read }));
  findings.push(...scanLocalParts({ manifest, sources }));
  findings.push(...scanThemeGovernance({ manifest, sources }));
  findings.push(...scanIdentityProviderBranding({ manifest, manifestRoot, sourceFiles }));
  findings.push(...scanDesignRuleUsage({ manifestRoot, manifest, sourceFiles }));

  for (const { path, text } of sources) {
    if (!protectedPaths.some((surface) => isWithin(path, surface))) continue;
    if (/className\s*=\s*["'`][^"'`]*(?:bg-|text-|border-|rounded-|shadow-|grid |flex |px-|py-|mx-|my-)/.test(stripComments(text))) {
      findings.push({
        rule: 'protected-surface-utility-drift',
        severity: 'warn',
        file: path,
        message: 'Protected surface contains utility-style className tokens. Prefer canonical GDS surfaces for governed files.',
      });
    }
  }
  findings.push(...findSupersededEntries(manifest));

  return {
    manifest,
    findings,
    skippedAdapters,
    notices: collectNotices({ manifestRoot, manifest, files, walked, notApplied }),
    scanScope: {
      defaultIgnoredDirectories: [...DEFAULT_IGNORED_DIRECTORIES],
      structuralSkips: walked.structuralSkips,
      gitIgnoreApplied: walked.gitIgnoreApplied,
      ignorePaths,
      scannedFileCount: sources.length,
      scannedStylesheetCount: files.filter(isStylesheet).length,
      scannedPageCount: files.filter(isHtml).length,
      testFileCount,
    },
  };
}

/**
 * Throws: there is no baseline to update.
 *
 * @deprecated Deprecated in 8.0.0. Removed in 10.0.0. Fix the findings of `runComplianceCheck` instead.
 */
export function updateCssBaseline() {
  throw new Error(`Baselines no longer allow a violation, so there is nothing to update. ${ALIGNMENT_ROUTE}`);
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
  if (report.scanScope && report.findings.some(({ severity }) => severity === 'error')) {
    lines.push(`To fix: ${ALIGNMENT_ROUTE}`);
  }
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
    const { scannedFileCount, scannedStylesheetCount, scannedPageCount, testFileCount, gitIgnoreApplied } = report.scanScope;
    lines.push(`Scanned ${scannedFileCount} source file(s), ${scannedStylesheetCount} stylesheet(s) and ${scannedPageCount} HTML page(s); ${testFileCount} test file(s) left out; git ignore rules ${gitIgnoreApplied ? 'applied' : 'not applied'}.`);
  }

  return lines.join('\n');
}

/** @deprecated Deprecated in 8.0.0. Removed in 10.0.0. See `createExceptionLifecycleReport`. */
export function formatExceptionLifecycleReport(report, format = 'text') {
  if (format === 'json') {
    return JSON.stringify(report, null, 2);
  }

  const title = 'Manifest entries that no longer allow a violation';
  if (format === 'html') {
    const items = report.items.map(({ field, entry }) => `<li>${escapeHtml(field)}: ${escapeHtml(entry)}</li>`).join('');
    return `<!doctype html><html><body><h1>${title}</h1><p>Checked at: ${report.checkedAt}</p><ul>${items || '<li>None</li>'}</ul></body></html>`;
  }

  return [
    format === 'md' ? `# ${title}\n` : `${title} (${report.checkedAt})`,
    ...(report.items.length ? report.items.map(({ field, entry }) => `- ${field}: ${entry}`) : ['- None']),
    ...(report.items.length ? [ALIGNMENT_ROUTE] : []),
  ].join('\n');
}

const escapeHtml = (text) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);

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
      '',
      '## Top remediation steps',
      ...report.topRemediationSteps.map((step) => `- ${step}`),
    ].join('\n');
  }

  if (format === 'html') {
    return `<!doctype html><html><body><h1>GDS Adoption Report</h1><p>Checked at: ${report.checkedAt}</p><ul><li>Owner: ${report.owner}</li><li>Score: ${report.score}</li><li>Status: ${report.status}</li><li>Findings: ${report.findings.total} total (${report.findings.errors} errors, ${report.findings.warnings} warnings)</li></ul><h2>Top remediation steps</h2><ul>${report.topRemediationSteps.map((step) => `<li>${step}</li>`).join('')}</ul></body></html>`;
  }

  return [
    `GDS adoption report for ${report.owner}`,
    `- checked at: ${report.checkedAt}`,
    `- score: ${report.score}`,
    `- status: ${report.status}`,
    `- findings: ${report.findings.total} total (${report.findings.errors} errors, ${report.findings.warnings} warnings)`,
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
