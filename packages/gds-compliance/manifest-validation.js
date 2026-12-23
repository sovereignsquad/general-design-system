import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { findJsonErrorOffset } from './json-position.js';

// Conditional `then.required` names properties declared on the enclosing object.
const AJV = new Ajv2020({ allErrors: true, strict: true, strictRequired: false, verbose: true });
const SCHEMA = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'gds-adoption.schema.json'), 'utf8'));
const validateSchema = AJV.compile(SCHEMA);
const EXCEPTION_SCHEMA = SCHEMA.properties.approvedExceptions.items;
const EXCEPTION_PROPERTIES = EXCEPTION_SCHEMA.properties;
const BRANDING_PROPERTIES = SCHEMA.properties.compliance.properties.identityProviderBranding.properties;
const STRING_LIST_FIELDS = Object.entries(SCHEMA.properties.compliance.properties)
  .filter(([, property]) => property.type === 'array' && property.items.type === 'string')
  .map(([field]) => field);

function categoryRequirements(category) {
  return EXCEPTION_SCHEMA.allOf.find((branch) => branch.if.properties.category.const === category).then.required;
}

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
const EXCEPTION_CATEGORIES = new Set(EXCEPTION_PROPERTIES.category.enum);
const EXCEPTION_STATUSES = new Set(EXCEPTION_PROPERTIES.status.enum);
const EXCEPTION_REQUIRED_FIELDS = [
  'category',
  'scope',
  'allowedImplementation',
  'mustStillUse',
  'mustNotDo',
  'exitCondition',
  'status',
];
const PRODUCT_AUTHORED_REQUIRED_FIELDS = categoryRequirements('product-authored-experience');
const DEPENDENCY_BOUNDARY_REQUIRED_FIELDS = categoryRequirements('dependency-boundary');
const DEPENDENCY_BOUNDARY_RISK_LEVELS = new Set(EXCEPTION_PROPERTIES.riskLevel.enum);
const DEPENDENCY_BOUNDARY_ENFORCEMENT_MODES = new Set(EXCEPTION_PROPERTIES.enforcementMode.enum);
const IDENTITY_PROVIDER_BRANDING_FIELDS = [
  'approvedProviders',
  'forbiddenCustomizations',
  'allowedVariants',
  'colorAuthority',
  'minTouchTargetPx',
  'policyDocument',
];
function missingExceptionFields(exception) {
  return EXCEPTION_REQUIRED_FIELDS.filter((field) => {
    const value = exception[field];
    return Array.isArray(value) ? value.length === 0 : !value;
  });
}

export const hasRequiredExceptionFields = (exception) => missingExceptionFields(exception).length === 0;

function hasBroadScope(scope) {
  return scope.some((entry) =>
    ['*', '**', 'app/**', 'src/**', './**', '/**'].includes(entry) || /(^|\/)\*\*$/.test(entry));
}

function validateApprovedExceptions(manifest) {
  const findings = [];

  for (const exception of manifest.approvedExceptions ?? []) {
    const missingFields = missingExceptionFields(exception);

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
    }
  }

  return findings;
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const asObjects = (value) => (Array.isArray(value) ? value.filter(isObject) : []);
const asStrings = (value) => (Array.isArray(value) ? value.filter((entry) => typeof entry === 'string' && entry.length > 0) : []);

/** The manifest with wrongly typed lists and entries dropped, so repository rules can read it. */
export function toScannableManifest(manifest) {
  if (!isObject(manifest)) return { approvedExceptions: [], localAdapters: [] };
  const compliance = isObject(manifest.compliance) ? { ...manifest.compliance } : undefined;
  for (const field of STRING_LIST_FIELDS) {
    if (compliance?.[field] != null) compliance[field] = asStrings(compliance[field]);
  }
  return {
    ...manifest,
    ...(manifest.compliance != null ? { compliance } : {}),
    approvedExceptions: asObjects(manifest.approvedExceptions).map((exception) => ({
      ...exception,
      ...(exception.scope != null ? { scope: asStrings(exception.scope) } : {}),
      ...(exception.allowImports != null ? { allowImports: asStrings(exception.allowImports) } : {}),
    })),
    localAdapters: asObjects(manifest.localAdapters)
      .filter((adapter) => typeof adapter.path === 'string' && typeof adapter.contract === 'string'),
  };
}

function describeValue(value) {
  const text = JSON.stringify(value);
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}

function schemaFinding({ keyword, instancePath, params, data, parentSchema, message }) {
  const property = params.missingProperty ?? params.additionalProperty;
  const path = property === undefined ? instancePath : `${instancePath}/${property}`;
  const subject = `Manifest field ${path || '/'}`;
  const sentences = {
    required: `${subject} is required but missing.`,
    additionalProperties: `${subject} is not a field the schema declares. Remove it.`,
    enum: `${subject} is ${describeValue(data)}; expected one of: ${params.allowedValues?.join(', ')}.`,
    pattern: `${subject} is ${describeValue(data)}. Expected: ${parentSchema?.description ?? params.pattern}`,
  };
  return {
    rule: `manifest.schema.${keyword}`,
    severity: 'error',
    path,
    message: sentences[keyword] ?? `${subject} is ${describeValue(data)}, but it ${message}.`,
  };
}

function validateAgainstSchema(manifest) {
  if (validateSchema(manifest)) return [];
  // `if` only restates the errors of its `then` branch.
  return validateSchema.errors.filter((error) => error.keyword !== 'if').map(schemaFinding);
}

function unique(findings) {
  return [...new Map(findings.map((finding) => [JSON.stringify(finding), finding])).values()];
}

/**
 * Validates a parsed `gds-adoption.json` without reading the repository:
 * - the packaged `gds-adoption.schema.json` (`manifest.schema.<keyword>`, with a JSON-pointer `path`)
 * - required top-level fields and compliance config types (`manifest.missingField`,
 *   `manifest.invalidException`, `manifest.invalidComplianceConfig`)
 * - exception metadata (`exception-*`, `dependency-boundary.*`), except the `removeBy` date rules
 *
 * Paths, exception scopes against files and source rules are checked by `runComplianceCheck`.
 */
export function validateManifest(manifest) {
  if (!isObject(manifest)) return validateAgainstSchema(manifest);
  const scan = toScannableManifest(manifest);
  const findings = [];

  for (const field of SCHEMA.required) {
    if (!(field in manifest)) {
      findings.push({
        rule: 'manifest.missingField',
        severity: 'error',
        message: `Missing required manifest field: ${field}`,
      });
    }
  }

  for (const exception of scan.approvedExceptions) {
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
        const invalidVariants = identityProviderBranding.allowedVariants.filter((value) => !BRANDING_PROPERTIES.allowedVariants.items.enum.includes(String(value).trim().toLowerCase()));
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
          (typeof identityProviderBranding.minTouchTargetPx !== 'number' || identityProviderBranding.minTouchTargetPx < BRANDING_PROPERTIES.minTouchTargetPx.minimum)) {
        findings.push({
          rule: 'manifest.invalidComplianceConfig',
          severity: 'error',
          message: `compliance.identityProviderBranding.minTouchTargetPx must be >= ${BRANDING_PROPERTIES.minTouchTargetPx.minimum} when provided.`,
        });
      }

      if (identityProviderBranding.colorAuthority != null && !BRANDING_PROPERTIES.colorAuthority.enum.includes(identityProviderBranding.colorAuthority)) {
        findings.push({
          rule: 'manifest.invalidComplianceConfig',
          severity: 'error',
          message: `compliance.identityProviderBranding.colorAuthority must be one of: ${BRANDING_PROPERTIES.colorAuthority.enum.join(', ')}.`,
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

  findings.push(...validateApprovedExceptions(scan));

  return unique([...validateAgainstSchema(manifest), ...findings]);
}

/** Reads and parses a manifest; malformed JSON becomes a `manifest.parse` finding. */
export function readManifest(manifestPath) {
  const text = readFileSync(manifestPath, 'utf8');
  try {
    return { manifest: JSON.parse(text), findings: null };
  } catch (error) {
    const before = text.slice(0, findJsonErrorOffset(text)).split('\n');
    return {
      manifest: undefined,
      findings: [{
        rule: 'manifest.parse',
        severity: 'error',
        file: manifestPath,
        message: `Manifest is not valid JSON at line ${before.length}, column ${before.at(-1).length + 1}.`,
      }],
    };
  }
}

/** `validateManifest` findings for a parsed file, located in that file. */
export function validateManifestFile(manifestPath, manifest) {
  return validateManifest(manifest).map((finding) => (
    finding.rule.startsWith('manifest.schema.') ? { ...finding, file: manifestPath } : finding
  ));
}

/** Adapters the path, strict and exception-coverage checks leave out because of their status. */
export function listSkippedAdapters(manifest) {
  return manifest.localAdapters
    .filter((adapter) => adapter.status !== 'active' && adapter.status !== 'exception')
    .map(({ contract, path, status }) => ({
      contract,
      path,
      status,
      reason: `status ${status}: not checked for path existence or strict rules`,
    }));
}
