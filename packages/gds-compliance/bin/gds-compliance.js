#!/usr/bin/env node
import {
  createAdoptionReport,
  createExceptionLifecycleReport,
  ensureManifestExists,
  formatAdoptionReport,
  formatExceptionLifecycleReport,
  formatReport,
  runComplianceCheck,
  runManifestValidation,
  updateCssBaseline,
} from '../index.js';

const COMMANDS = ['check', 'validate-manifest', 'adoption-report', 'check-design-rules'];
// Deprecated in 8.0.0. Removed in 10.0.0.
const DEPRECATED_COMMANDS = {
  exceptions: 'No exception is accepted. This command lists the manifest entries to remove; use check.',
  'expire-check': 'No exception is accepted, so none can expire. This command runs check; use check.',
  'update-baseline': 'No baseline is accepted.',
};
const [, , command, ...rest] = process.argv;

function getArg(name, fallback) {
  const flagIndex = rest.findIndex((arg) => arg === name);
  if (flagIndex === -1) {
    return fallback;
  }
  return rest[flagIndex + 1] ?? fallback;
}

const manifestPath = getArg('--manifest', './gds-adoption.json');
const format = getArg('--format', 'text');
const currentDate = getArg('--current-date');

try {
  ensureManifestExists(manifestPath);
} catch (error) {
  console.error(String(error));
  process.exit(1);
}

if (!COMMANDS.includes(command) && !Object.hasOwn(DEPRECATED_COMMANDS, command ?? '')) {
  console.error(`Usage: gds-compliance <${COMMANDS.join('|')}> --manifest ./gds-adoption.json [--format text|json|md|html] [--current-date YYYY-MM-DD]`);
  process.exit(1);
}

if (Object.hasOwn(DEPRECATED_COMMANDS, command)) {
  console.error(`gds-compliance ${command} is deprecated and will be removed in 10.0.0. ${DEPRECATED_COMMANDS[command]}`);
}

if (command === 'update-baseline') {
  try {
    updateCssBaseline();
  } catch (error) {
    console.error(error.message);
  }
  process.exit(1);
}

const report = command === 'validate-manifest'
  ? runManifestValidation({ manifestPath })
  : runComplianceCheck({ manifestPath });

// An unreadable manifest has nothing for the other views to report.
if (command !== 'validate-manifest' && !report.scanScope) {
  console.log(formatReport(report, format));
  process.exit(1);
}

let shown = report;
if (command === 'adoption-report') {
  console.log(formatAdoptionReport(createAdoptionReport(report, { currentDate }), format));
} else if (command === 'exceptions') {
  console.log(formatExceptionLifecycleReport(createExceptionLifecycleReport(report.manifest, { currentDate }), format));
} else {
  // A filtered view of the same findings, not an independent scan.
  if (command === 'check-design-rules') {
    shown = { ...report, findings: report.findings.filter((finding) => finding.rule.startsWith('design-rule.')) };
  }
  console.log(formatReport(shown, format));
}

process.exit(shown.findings.some((finding) => finding.severity === 'error') ? 1 : 0);
