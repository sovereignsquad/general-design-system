import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, dirname, join, resolve } from 'node:path';
import { findAccentBackgrounds } from './accent-background.js';
import { hasBrowserDialog } from './browser-dialogs.js';
import { hasRawColor } from './color-literals.js';
import { GDS_ENTRY_SPECIFIER, importsAny, localNames, parseImports } from './import-parser.js';
import { findUnresolvedHtmlVars } from './standalone-html.js';
import { DEFAULT_IGNORED_DIRECTORIES, describeSkip, findSkippedFiles, walkRepository } from './scan-scope.js';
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
const STRICT_COMPLIANCE_FIELDS = [
  'approvedShellPrimitives',
  'approvedDetailPrimitives',
  'approvedListingPrimitives',
  'approvedActionPrimitives',
  'approvedMediaPrimitives',
  'approvedReportingPrimitives',
  'approvedAccessPrimitives',
  'approvedAdminPrimitives',
  'approvedTemporaryExceptions',
  'approvedThemeLanes',
  'themeOwnershipPaths',
];
const DEFAULT_APPROVED_THEME_LANES = [
  'gdsTheme',
  'gdsDarkPublicTheme',
  'gdsFlatSurfaceTheme',
  'gdsEditorialPublicTheme',
  'createPublicBrandTheme',
];
const EXCEPTION_CATEGORIES = new Set([
  'runtime-constraint',
  'product-authored-experience',
  'package-coverage-gap',
  'migration-bridge',
  'dependency-boundary',
]);
const EXCEPTION_STATUSES = new Set(['temporary', 'approved', 'deprecated', 'removed', 'active', 'expired', 'removing']);
const EXCEPTION_REQUIRED_FIELDS = [
  'category',
  'scope',
  'allowedImplementation',
  'mustStillUse',
  'mustNotDo',
  'exitCondition',
  'status',
];
const PRODUCT_AUTHORED_REQUIRED_FIELDS = [
  'a11yRequirements',
  'testingRequirements',
  'observabilityRequirements',
];
const DEPENDENCY_BOUNDARY_REQUIRED_FIELDS = [
  'dependency',
  'replacementIssue',
  'rollbackPlan',
  'riskLevel',
  'enforcementMode',
  'a11yRequirements',
  'testingRequirements',
  'observabilityRequirements',
];
const DEPENDENCY_BOUNDARY_RISK_LEVELS = new Set(['low', 'medium', 'high', 'critical']);
const DEPENDENCY_BOUNDARY_ENFORCEMENT_MODES = new Set(['warn', 'error']);
const IDENTITY_PROVIDER_BRANDING_FIELDS = [
  'approvedProviders',
  'forbiddenCustomizations',
  'allowedVariants',
  'colorAuthority',
  'minTouchTargetPx',
  'policyDocument',
];
export function validateManifest(manifest) {
  const findings = [];

  const requiredFields = [
    'schemaVersion',
    'gdsVersion',
    'productArchetype',
    'requiredContracts',
    'localAdapters',
    'approvedExceptions',
    'migrationStatus',
    'owner',
    'lastReviewedAt',
  ];

  for (const field of requiredFields) {
    if (!(field in manifest)) {
      findings.push({
        rule: 'manifest.missingField',
        severity: 'error',
        message: `Missing required manifest field: ${field}`,
      });
    }
  }

  for (const exception of manifest.approvedExceptions ?? []) {
    for (const field of ['surface', 'reason', 'owner', 'reviewDate']) {
      if (!exception[field]) {
        findings.push({
          rule: 'manifest.invalidException',
          severity: 'error',
          message: `Approved exception is missing ${field}.`,
        });
      }
    }
  }

  for (const [field, value] of Object.entries({
    documentationPaths: manifest.compliance?.documentationPaths ?? [],
    staleDocumentationReferences: manifest.compliance?.staleDocumentationReferences ?? [],
    protectedSurfacePaths: manifest.compliance?.protectedSurfacePaths ?? [],
    bannedImports: manifest.compliance?.bannedImports ?? [],
  })) {
    if (!Array.isArray(value)) {
      findings.push({
        rule: 'manifest.invalidComplianceConfig',
        severity: 'error',
        message: `compliance.${field} must be an array when provided.`,
      });
    }
  }

  const ignorePaths = manifest.compliance?.ignorePaths;
  if (ignorePaths != null && !(Array.isArray(ignorePaths)
    && ignorePaths.every((entry) => typeof entry === 'string' && entry.length > 0)
    && new Set(ignorePaths).size === ignorePaths.length)) {
    findings.push({
      rule: 'manifest.invalidComplianceConfig',
      severity: 'error',
      message: 'compliance.ignorePaths must be an array of unique, non-empty strings when provided.',
    });
  }

  const identityProviderBranding = manifest.compliance?.identityProviderBranding;
  if (identityProviderBranding != null) {
    if (typeof identityProviderBranding !== 'object') {
      findings.push({
        rule: 'manifest.invalidComplianceConfig',
        severity: 'error',
        message: 'compliance.identityProviderBranding must be an object when provided.',
      });
    } else {
      if (!Array.isArray(identityProviderBranding.approvedProviders) || identityProviderBranding.approvedProviders.length === 0) {
        findings.push({
          rule: 'manifest.invalidComplianceConfig',
          severity: 'error',
          message: 'compliance.identityProviderBranding.approvedProviders must be a non-empty array.',
        });
      }

      for (const field of IDENTITY_PROVIDER_BRANDING_FIELDS) {
        const value = identityProviderBranding[field];
        if (value == null) {
          continue;
        }

        if ((field === 'forbiddenCustomizations' || field === 'allowedVariants') && !Array.isArray(value)) {
          findings.push({
            rule: 'manifest.invalidComplianceConfig',
            severity: 'error',
            message: `compliance.identityProviderBranding.${field} must be an array when provided.`,
          });
        }
      }

      if (Array.isArray(identityProviderBranding.allowedVariants)) {
        const invalidVariants = identityProviderBranding.allowedVariants.filter((value) => !['solid', 'outline', 'neutral'].includes(String(value).trim().toLowerCase()));
        if (invalidVariants.length > 0) {
          findings.push({
            rule: 'manifest.invalidComplianceConfig',
            severity: 'error',
            message: `compliance.identityProviderBranding.allowedVariants contains invalid values: ${invalidVariants.join(', ')}.`,
          });
        }
      }

      if (Array.isArray(identityProviderBranding.forbiddenCustomizations)) {
        const hasNonStringCustomization = identityProviderBranding.forbiddenCustomizations.some((value) => typeof value !== 'string');
        if (hasNonStringCustomization) {
          findings.push({
            rule: 'manifest.invalidComplianceConfig',
            severity: 'error',
            message: 'compliance.identityProviderBranding.forbiddenCustomizations may only contain strings.',
          });
        }
      }

      if (identityProviderBranding.minTouchTargetPx != null &&
          (typeof identityProviderBranding.minTouchTargetPx !== 'number' || identityProviderBranding.minTouchTargetPx < 24)) {
        findings.push({
          rule: 'manifest.invalidComplianceConfig',
          severity: 'error',
          message: 'compliance.identityProviderBranding.minTouchTargetPx must be >= 24 when provided.',
        });
      }

      if (identityProviderBranding.colorAuthority != null && !['provider', 'gds-outline', 'gds-neutral'].includes(identityProviderBranding.colorAuthority)) {
        findings.push({
          rule: 'manifest.invalidComplianceConfig',
          severity: 'error',
          message: 'compliance.identityProviderBranding.colorAuthority must be one of: provider, gds-outline, gds-neutral.',
        });
      }

      if (identityProviderBranding.policyDocument != null && typeof identityProviderBranding.policyDocument !== 'string') {
        findings.push({
          rule: 'manifest.invalidComplianceConfig',
          severity: 'error',
          message: 'compliance.identityProviderBranding.policyDocument must be a string when provided.',
        });
      }
    }
  }

  if (manifest.compliance?.strictMode != null && typeof manifest.compliance.strictMode !== 'boolean') {
    findings.push({
      rule: 'manifest.invalidComplianceConfig',
      severity: 'error',
      message: 'compliance.strictMode must be a boolean when provided.',
    });
  }

  for (const field of STRICT_COMPLIANCE_FIELDS) {
    const value = manifest.compliance?.[field];
    if (value != null && !Array.isArray(value)) {
      findings.push({
        rule: 'manifest.invalidComplianceConfig',
        severity: 'error',
        message: `compliance.${field} must be an array when provided.`,
      });
    }
  }

  return findings;
}

function hasBroadScope(scope) {
  return scope.some((entry) =>
    ['*', '**', 'app/**', 'src/**', './**', '/**'].includes(entry) || /(^|\/)\*\*$/.test(entry));
}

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

function getCurrentDate(input) {
  return parseDateInput(input) ?? new Date();
}

function validateApprovedExceptions(manifest, currentDate) {
  const findings = [];

  for (const exception of manifest.approvedExceptions ?? []) {
    const missingFields = EXCEPTION_REQUIRED_FIELDS.filter((field) => {
      const value = exception[field];
      if (Array.isArray(value)) {
        return value.length === 0;
      }
      return !value;
    });

    if (missingFields.length > 0) {
      findings.push({
        rule: 'exception-required-fields',
        severity: 'error',
        file: exception.surface,
        message: `Approved exception "${exception.surface}" must define ${missingFields.join(', ')}. Upgrade legacy exception entries to the canonical exception-surface contract.`,
      });
      continue;
    }

    if (!EXCEPTION_CATEGORIES.has(exception.category)) {
      findings.push({
        rule: 'exception-invalid-category',
        severity: 'error',
        file: exception.surface,
        message: `Approved exception "${exception.surface}" uses unsupported category "${exception.category}".`,
      });
    }

    if (!EXCEPTION_STATUSES.has(exception.status)) {
      findings.push({
        rule: 'exception-invalid-status',
        severity: 'error',
        file: exception.surface,
        message: `Approved exception "${exception.surface}" uses unsupported status "${exception.status}".`,
      });
    }

    if (hasBroadScope(exception.scope ?? [])) {
      findings.push({
        rule: 'exception-broad-scope',
        severity: 'error',
        file: exception.surface,
        message: `Approved exception "${exception.surface}" has an over-broad scope. Exception scopes must stay narrow and reviewable.`,
      });
    }

    if (exception.category === 'product-authored-experience') {
      const missingProductAuthoredFields = PRODUCT_AUTHORED_REQUIRED_FIELDS.filter((field) => {
        const value = exception[field];
        return !Array.isArray(value) || value.length === 0;
      });

      if (missingProductAuthoredFields.length > 0) {
        findings.push({
          rule: 'exception-product-authored-metadata',
          severity: 'error',
          file: exception.surface,
          message: `Creator-authored experience exception "${exception.surface}" must define ${missingProductAuthoredFields.join(', ')} so accessibility, testing, and observability obligations remain explicit.`,
        });
      }
    }

    if (exception.category === 'dependency-boundary') {
      const missingDependencyFields = DEPENDENCY_BOUNDARY_REQUIRED_FIELDS.filter((field) => {
        const value = exception[field];
        if (Array.isArray(value)) {
          return value.length === 0;
        }
        return !value;
      });

      if (missingDependencyFields.length > 0) {
        findings.push({
          rule: 'dependency-boundary.missing-metadata',
          severity: 'error',
          file: exception.surface,
          message: `Dependency-boundary exception "${exception.surface}" must define ${missingDependencyFields.join(', ')} so dependency drift remains owned, testable, observable, and recoverable.`,
        });
      }

      if (exception.riskLevel && !DEPENDENCY_BOUNDARY_RISK_LEVELS.has(exception.riskLevel)) {
        findings.push({
          rule: 'dependency-boundary.invalid-risk-level',
          severity: 'error',
          file: exception.surface,
          message: `Dependency-boundary exception "${exception.surface}" uses unsupported risk level "${exception.riskLevel}".`,
        });
      }

      if (exception.enforcementMode && !DEPENDENCY_BOUNDARY_ENFORCEMENT_MODES.has(exception.enforcementMode)) {
        findings.push({
          rule: 'dependency-boundary.invalid-enforcement-mode',
          severity: 'error',
          file: exception.surface,
          message: `Dependency-boundary exception "${exception.surface}" uses unsupported enforcement mode "${exception.enforcementMode}".`,
        });
      }

      if (exception.status === 'expired') {
        findings.push({
          rule: 'dependency-boundary.expired',
          severity: 'error',
          file: exception.surface,
          message: `Dependency-boundary exception "${exception.surface}" is expired. Remove the dependency bypass or update it through reviewed governance.`,
        });
      }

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

function scanSourceFile(filePath, allowedImports, forbiddenImports, manifest, manifestRoot) {
  const findings = [];
  const content = stripComments(readFileSync(filePath, 'utf8'));
  const normalizedRoot = normalizePath(manifestRoot).replace(/\/$/, '');
  const relativePath = normalizePath(filePath).replace(`${normalizedRoot}/`, '');

  if (!isThemeOwnedPath(relativePath, manifest) && hasRawColor(stripVarFallbacksForColorScan(content))) {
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

function hasLocalAdminWrapperSignature(content) {
  const wrapperAlternation = ADMIN_LOCAL_WRAPPER_NAMES.join('|');
  const localDefinitionPattern = new RegExp(`(?:function|const|let|var)\\s+(?:${wrapperAlternation})\\b|(?:${wrapperAlternation})\\.Group\\s*=|Grid\\.Col\\s*=`);
  if (localDefinitionPattern.test(content)) {
    return true;
  }

  const localImportPattern = new RegExp(`import\\s+\\{[^}]*\\b(?:${wrapperAlternation})\\b[^}]*\\}\\s+from\\s+['"](?:\\.|\\.\\.|@/|~/|src/|components/)`);
  return localImportPattern.test(content);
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
    const raw = readFileSync(filePath, 'utf8');
    const content = stripComments(raw);
    const imports = parseImports(raw);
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

    if (/(interface|type)\s+\w*(ActionBar|ButtonGroup|ButtonStack|Cta)\w*\s*[\{=]|export function \w*(ActionBar|ButtonGroup|ButtonStack|Cta)\w*/.test(content)
      && usesMantine('Button')
      && !usesGds('ActionBar')) {
      findings.push({
        rule: 'strict.action.legacy-wrapper',
        severity: 'error',
        file: filePath,
        message: 'Strict mode forbids local button/action wrapper implementations. Use the canonical GDS ActionBar and semantic actions.',
      });
    }

    if (/export function \w*(Listing|Venue|Event|Community|Product|Card)\w*\s*\(/.test(content)
      && usesMantine('Card')
      && !usesGds('ListingCard', 'PublicProductCard', 'PublicFoodCard', 'MediaCard')) {
      findings.push({
        rule: 'strict.listing.local-card-wrapper',
        severity: 'error',
        file: filePath,
        message: 'Strict mode forbids local listing/card wrappers backed by Mantine Card. Use ListingCard, PublicProductCard, PublicFoodCard, or MediaCard.',
      });
    }

    if (/export function \w*(Upload|Media|Asset|ImagePicker|Dropzone)\w*\s*\(/.test(content)
      && (/<input[^>]+type=["']file["']/.test(content) || /\bDropzone\b/.test(content))
      && !usesGds('MediaField', 'UploadDropzone')) {
      findings.push({
        rule: 'strict.media.local-upload-wrapper',
        severity: 'error',
        file: filePath,
        message: 'Strict mode forbids local media/upload wrappers. Use MediaField and UploadDropzone while keeping storage logic product-owned.',
      });
    }

    if (/export function \w*(Report|Chart|Evidence|Analytics|Metric)\w*\s*\(/.test(content)
      && (/\bChart\b|recharts|chart\.js|<canvas\b|svg\s+role=["']img["']/.test(content))
      && !usesGds('ReportingSection', 'PeriodSelector', 'EvidencePanel', 'ChartTokenPanel', 'StatsSection', 'MetricCard')) {
      findings.push({
        rule: 'strict.reporting.local-chart-wrapper',
        severity: 'error',
        file: filePath,
        message: 'Strict mode forbids local reporting/chart wrappers without the GDS reporting contract. Use ReportingSection, EvidencePanel, PeriodSelector, and ChartTokenPanel.',
      });
    }

    if (/export function \w*(Auth|Login|Social|AccessDenied|Protected|Recovery)\w*\s*\(/.test(content)
      && (/\b(google|apple|github|microsoft|facebook)\b/i.test(content) || /Access denied|Sign in required|Session expired/i.test(content))
      && !usesGds('AuthShell', 'ProviderIdentityButton', 'ProviderIdentityButtonGroup', 'SocialAuthButtons', 'AccessSummary', 'AccessRecoveryPanel')) {
      findings.push({
        rule: 'strict.access.local-auth-wrapper',
        severity: 'error',
        file: filePath,
        message: 'Strict mode forbids local auth/access wrappers. Use AuthShell, provider identity controls, AccessSummary, and AccessRecoveryPanel.',
      });
    }

    if (isAdminStrictSource({ manifest, filePath }) && hasLocalAdminWrapperSignature(content)) {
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

function isWithin(path, directory) {
  return directory === '' || path === directory || path.startsWith(`${directory}/`);
}

/** Declared paths that exist but that no source rule reads. */
function collectNotices({ manifestRoot, manifest, repositoryFiles, gitIgnored }) {
  const notices = [];
  const extensionOf = (path) => extname(path).toLowerCase();

  for (const exception of manifest.approvedExceptions ?? []) {
    for (const path of repositoryFiles) {
      if (!isScanned(path) && matchesScope(path, exception.scope ?? [])) {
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
    if (repositoryFiles.some((path) => isWithin(path, surface) && isScanned(path))) continue;

    const skipped = findSkippedFiles(manifestRoot, surface, gitIgnored)
      .find((file) => isWithin(file.path, surface) && isScanned(file.path));
    const extension = statSync(absolutePath).isFile() ? extensionOf(surface) : null;
    notices.push({
      rule: 'path-not-scanned',
      field: 'compliance.protectedSurfacePaths',
      path: surfacePath,
      extension,
      ...(skipped ? { reason: describeSkip(skipped.reason) } : {}),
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

    const reasons = new Set(scopes.flatMap((scope) => findSkippedFiles(manifestRoot, staticDirectory(scope), gitIgnored)
      .filter((file) => matchesScope(file.path, [scope]))
      .map((file) => describeSkip(file.reason))));
    findings.push({
      rule: 'exception-scope-no-matches',
      severity: 'error',
      file: exception.surface,
      message: reasons.size
        ? `Approved exception "${exception.surface}" matches only files that are not scanned because of ${[...reasons].join(' and ')}. Remove the exception or point it at first-party source.`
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

function scanStrictConsumerViolations({ manifest, sourceFiles, manifestRoot }) {
  const findings = [];
  const normalizedRoot = normalizePath(manifestRoot).replace(/\/$/, '');

  for (const filePath of sourceFiles) {
    const relativePath = normalizePath(filePath).replace(`${normalizedRoot}/`, '');
    const content = stripComments(readFileSync(filePath, 'utf8'));
    const inGdsPackage = /(^|\/)packages\/gds-(?:core|admin|theme)\//.test(relativePath);
    const inDocumentation = /\.(md|mdx)$/.test(relativePath) || /(^|\/)docs\//.test(relativePath);
    const themeOwnedPath = isThemeOwnedPath(relativePath, manifest);

    if (!inGdsPackage && /from\s+['"]@mantine\/core['"]/.test(content)) {
      pushStrictFinding({
        findings,
        manifest,
        normalizedRoot,
        filePath,
        rule: 'strict.import.mantine-core',
        message: `${STRICT_RULE_METADATA['strict.import.mantine-core'].remediation}`,
      });
    }

    if (!inGdsPackage && /from\s+['"]@tabler\/icons-react['"]/.test(content)) {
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
    if (!inDocumentation && hasRawControl(content)) {
      pushStrictFinding({
        findings,
        manifest,
        normalizedRoot,
        filePath,
        rule: 'strict.raw-control',
        message: `${STRICT_RULE_METADATA['strict.raw-control'].remediation}`,
      });
    }

    if (hasBrowserDialog(content)) {
      pushStrictFinding({
        findings,
        manifest,
        normalizedRoot,
        filePath,
        rule: 'strict.browser-dialog',
        message: `${STRICT_RULE_METADATA['strict.browser-dialog'].remediation}`,
      });
    }

    if (!inDocumentation && /<(table|th|td)\b/.test(content)) {
      pushStrictFinding({
        findings,
        manifest,
        normalizedRoot,
        filePath,
        rule: 'strict.raw-table',
        message: `${STRICT_RULE_METADATA['strict.raw-table'].remediation}`,
      });
    }

    if (!inGdsPackage && !inDocumentation && !themeOwnedPath && hasRawColor(stripVarFallbacksForColorScan(content))) {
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

    if (/style\s*=\s*\{\s*\{/.test(content)) {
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

/** A native control other than `<input type="hidden">`, which renders nothing. */
function hasRawControl(content) {
  return [...content.matchAll(/<(button|input|select|textarea)\b/g)].some((match) => {
    if (match[1] !== 'input') return true;
    const start = match.index + match[0].length;
    const attributes = content.slice(start, findTagEnd(content, start));
    return !/(?<![\w-])type\s*=\s*(?:\{\s*)?\\?["'`]hidden\\?["'`]/.test(attributes);
  });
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

export function runComplianceCheck({ manifestPath, currentDate }) {
  const absoluteManifestPath = resolve(manifestPath);
  const manifestRoot = dirname(absoluteManifestPath);
  const manifest = JSON.parse(readFileSync(absoluteManifestPath, 'utf8'));
  const resolvedCurrentDate = getCurrentDate(currentDate);
  const findings = validateManifest(manifest);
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
  for (const filePath of sourceFiles) {
    findings.push(...scanSourceFile(filePath, allowedImports, forbiddenImports, manifest, manifestRoot));
  }

  findings.push(...validateApprovedExceptions(manifest, resolvedCurrentDate));
  findings.push(...validateApprovedExceptionsAgainstRepo({
    manifestRoot,
    manifest,
    walkedFiles: walked.files,
    gitIgnored: walked.ignored,
  }));
  findings.push(...scanThemeGovernance({ manifestRoot, manifest, sourceFiles }));
  findings.push(...scanIdentityProviderBranding({ manifest, manifestRoot, sourceFiles }));
  findings.push(...scanDesignRuleUsage({ manifestRoot, manifest, sourceFiles }));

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
    findings.push(...scanStrictConsumerViolations({ manifest, manifestRoot, sourceFiles }));
  }

  return {
    manifest,
    findings,
    notices: collectNotices({ manifestRoot, manifest, repositoryFiles, gitIgnored: walked.ignored }),
    scanScope: {
      defaultIgnoredDirectories: [...DEFAULT_IGNORED_DIRECTORIES],
      structuralSkips: walked.structuralSkips,
      gitIgnoreApplied: walked.gitIgnoreApplied,
      ignorePaths,
      scannedFileCount: sourceFiles.length,
    },
  };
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
  if (report.notices?.length) {
    lines.push('Not scanned:', ...report.notices.map((notice) => {
      const type = notice.extension === null ? 'no scanned files' : notice.extension || 'no extension';
      return `- ${notice.field}: ${notice.path} (${notice.reason ?? type})`;
    }));
  }
  if (report.scanScope) {
    const { scannedFileCount, gitIgnoreApplied } = report.scanScope;
    lines.push(`Scanned ${scannedFileCount} source file(s); git ignore rules ${gitIgnoreApplied ? 'applied' : 'not applied'}.`);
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
