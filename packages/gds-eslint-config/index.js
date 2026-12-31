import { googleFontsRule } from './google-fonts.js';
import { noRawNumericDesignValuesRule } from './numeric-values.js';

const RAW_COLOR_PATTERN = /#(?:[0-9a-fA-F]{3,8})\b|rgb[a]?\s*\(/;
const RAW_SPACING_PATTERN = /\b(?:padding|margin|gap|radius|borderRadius)\s*:\s*['"`]?\d+(?:px|rem)/;
const DEFAULT_FORBIDDEN_IMPORTS = ['@/components/ui/', '@radix-ui/', 'tailwindcss', 'lucide-react'];

function shouldIgnoreFile(filename = '') {
  return /(?:^|\/)(?:dist|coverage|node_modules)\//.test(filename);
}

function isForbiddenImport(source, allowedImports) {
  if (allowedImports.includes(source)) {
    return false;
  }

  return DEFAULT_FORBIDDEN_IMPORTS.some((entry) => {
    if (entry.endsWith('/')) {
      return source.startsWith(entry);
    }
    if (entry === 'tailwindcss') {
      return source === 'tailwindcss' || source.startsWith('tailwindcss/');
    }
    return source === entry;
  });
}

const BACKGROUND_KEYS = new Set(['background', 'backgroundColor', 'background-color', 'bg']);
const CSS_BACKGROUND_DECLARATION = /(?<![^\s;{"'`])(?:background-color|background)\s*:/g;
const COMPARISON_OPERATORS = new Set(['==', '===', '!=', '!==']);

/** The value of each CSS background declaration in `text`: up to `;`, `}` or a closing quote outside `(...)` and `${...}`. */
function cssBackgroundValues(text) {
  const values = [];
  for (const match of text.matchAll(CSS_BACKGROUND_DECLARATION)) {
    let start = match.index + match[0].length;
    while (/\s/.test(text[start] ?? '')) start += 1;
    let parens = 0;
    let braces = 0;
    let end = start;
    for (; end < text.length; end += 1) {
      const ch = text[end];
      if (ch === '(') parens += 1;
      else if (ch === ')') parens -= 1;
      else if (ch === '$' && text[end + 1] === '{') { braces += 1; end += 1; } else if (ch === '{' && braces > 0) braces += 1;
      else if (ch === '}' && braces > 0) braces -= 1;
      else if (parens <= 0 && braces === 0 && ';{}"\'<'.includes(ch)) break;
    }
    values.push(text.slice(start, end));
  }
  return values;
}

/** The string and template nodes that can become the value of `node`; object keys and comparison operands are not values. */
function valueStrings(node, sourceCode, found = []) {
  if (!node || typeof node.type !== 'string') return found;
  if (node.type === 'Literal') {
    if (typeof node.value === 'string') found.push({ node, text: node.value });
    return found;
  }
  if (node.type === 'TemplateElement') {
    found.push({ node, text: node.value.raw });
    return found;
  }
  if (node.type === 'BinaryExpression' && COMPARISON_OPERATORS.has(node.operator)) return found;
  for (const key of sourceCode.visitorKeys[node.type] ?? []) {
    if (node.type === 'Property' && key === 'key') continue;
    for (const child of [node[key]].flat()) valueStrings(child, sourceCode, found);
  }
  return found;
}

/** True if `token` (a `--gds-*` variable name) appears in `text` at a name boundary -- not as a prefix of a longer, unrelated variable name (e.g. `--gds-brand-accent-tint`). */
function containsAccentToken(text, token) {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\w-])${escaped}(?![\\w-])`).test(text);
}

function createNoAccentAsBackgroundRule(options) {
  const accentVars = options.accentBackgroundVariables ?? [];
  const allowedAccentBackgrounds = options.allowedAccentBackgrounds ?? [];

  if (options.accentBackgroundVariables !== undefined && accentVars.length === 0) {
    throw new Error(
      'gds-eslint-config: no-accent-as-background was configured with accentBackgroundVariables: [] -- ' +
      'an empty list makes the rule fire on nothing. Pass the real list (see ' +
      '@sovereignsquad/gds-eslint-config/generated-accent-background-vars.js) or omit the option to leave the rule off.',
    );
  }

  return {
    meta: {
      type: 'problem',
      docs: {
        description: 'Forbid accent-classed GDS tokens (scarce by design intent, issue #644) as a background fill.',
      },
      schema: [],
      messages: {
        accentAsBackground:
          'Token "{{token}}" is classified accent (issue #644) -- meant to be scarce, never a background ' +
          'fill. Use a dominant- or secondary-classed token, or add a reviewed entry to allowedAccentBackgrounds ' +
          'if this is deliberate.',
      },
    },
    create(context) {
      const filename = context.filename ?? '';
      if (shouldIgnoreFile(filename) || accentVars.length === 0) {
        return {};
      }

      const sourceCode = context.sourceCode;
      const reported = new Set();

      const checkText = (node, text) => {
        for (const token of accentVars) {
          if (allowedAccentBackgrounds.includes(token) || !containsAccentToken(text, token)) continue;
          const key = `${node.range[0]}:${token}`;
          if (reported.has(key)) continue;
          reported.add(key);
          context.report({ node, messageId: 'accentAsBackground', data: { token } });
        }
      };

      const checkValue = (name, value) => {
        if (!BACKGROUND_KEYS.has(name)) return;
        for (const { node, text } of valueStrings(value, sourceCode)) checkText(node, text);
      };

      const checkCss = (node, text) => {
        for (const value of cssBackgroundValues(text)) checkText(node, value);
      };

      return {
        Property(node) {
          if (node.parent.type !== 'ObjectExpression' || node.computed) return;
          checkValue(node.key.type === 'Identifier' ? node.key.name : node.key.value, node.value);
        },
        JSXAttribute(node) {
          checkValue(node.name.name, node.value);
        },
        AssignmentExpression(node) {
          if (node.left.type !== 'MemberExpression' || node.left.computed) return;
          checkValue(node.left.property.name, node.right);
        },
        Literal(node) {
          if (typeof node.value === 'string') checkCss(node, node.value);
        },
        TemplateLiteral(node) {
          checkCss(node, sourceCode.getText(node).slice(1, -1));
        },
      };
    },
  };
}

function createRules(options = {}) {
  const allowedImports = options.allowedImports ?? [];

  return {
  'no-raw-design-values': {
    meta: {
      type: 'problem',
      docs: {
        description: 'Forbid raw colors and spacing/radius values in feature UI code.',
      },
      schema: [],
      messages: {
        rawColor: 'Use GDS theme tokens instead of raw color literals in feature UI code.',
        rawSpacing: 'Use GDS spacing and radius tokens instead of hard-coded layout values in feature UI code.',
      },
    },
    create(context) {
      const filename = context.filename ?? '';
      if (shouldIgnoreFile(filename) || /(?:^|\/)(?:theme|tokens)\//.test(filename)) {
        return {};
      }

      const reportNode = (node, messageId) => {
        context.report({ node, messageId });
      };

      return {
        Literal(node) {
          if (typeof node.value !== 'string') {
            return;
          }

          if (RAW_COLOR_PATTERN.test(node.value)) {
            reportNode(node, 'rawColor');
          }

          if (RAW_SPACING_PATTERN.test(node.value)) {
            reportNode(node, 'rawSpacing');
          }
        },
        TemplateElement(node) {
          if (RAW_COLOR_PATTERN.test(node.value.raw)) {
            reportNode(node, 'rawColor');
          }

          if (RAW_SPACING_PATTERN.test(node.value.raw)) {
            reportNode(node, 'rawSpacing');
          }
        },
      };
    },
  },
  'require-exported-jsdoc': {
    meta: {
      type: 'suggestion',
      docs: {
        description: 'Require a JSDoc comment on top-level exported components, hooks, and functions.',
      },
      schema: [],
      messages: {
        missingJsdoc: 'Exported {{kind}} "{{name}}" needs a JSDoc comment explaining what it does and when to use it.',
      },
    },
    create(context) {
      const filename = context.filename ?? '';
      if (shouldIgnoreFile(filename) || /\.test\.[jt]sx?$/.test(filename)) {
        return {};
      }

      const sourceCode = context.sourceCode ?? context.getSourceCode();

      const hasLeadingJsdoc = (node) => {
        const comments = sourceCode.getCommentsBefore(node);
        const last = comments[comments.length - 1];
        return Boolean(last && last.type === 'Block' && last.value.startsWith('*'));
      };

      const checkDeclaration = (node, kind, name) => {
        if (!name || !hasLeadingJsdoc(node)) {
          if (name) {
            context.report({ node, messageId: 'missingJsdoc', data: { kind, name } });
          }
        }
      };

      return {
        ExportNamedDeclaration(node) {
          const decl = node.declaration;
          if (!decl) return;

          if (decl.type === 'FunctionDeclaration') {
            checkDeclaration(node, 'function', decl.id?.name);
          } else if (decl.type === 'ClassDeclaration') {
            checkDeclaration(node, 'class', decl.id?.name);
          } else if (decl.type === 'TSInterfaceDeclaration') {
            checkDeclaration(node, 'interface', decl.id?.name);
          } else if (decl.type === 'VariableDeclaration') {
            for (const declarator of decl.declarations) {
              if (declarator.id?.type === 'Identifier') {
                checkDeclaration(node, 'export', declarator.id.name);
              }
            }
          }
        },
      };
    },
  },
  'no-forbidden-ui-imports': {
    meta: {
      type: 'problem',
      docs: {
        description: 'Forbid legacy or non-approved UI imports where GDS should be used.',
      },
      schema: [],
      messages: {
        forbiddenImport: 'Import from canonical GDS surfaces instead of {{source}}.',
      },
    },
    create(context) {
      const filename = context.filename ?? '';
      if (shouldIgnoreFile(filename)) {
        return {};
      }

      return {
        ImportDeclaration(node) {
          const source = node.source.value;
          if (typeof source === 'string' && isForbiddenImport(source, allowedImports)) {
            context.report({
              node,
              messageId: 'forbiddenImport',
              data: { source },
            });
          }
        },
      };
    },
  },
  'no-accent-as-background': createNoAccentAsBackgroundRule(options),
  'no-raw-numeric-design-values': noRawNumericDesignValuesRule,
  'google-fonts': googleFontsRule,
  };
}

export function resolveAllowedImports(manifest = {}) {
  const imports = new Set();
  for (const exception of manifest.approvedExceptions ?? []) {
    if (exception.dependency) {
      imports.add(exception.dependency);
    }
    for (const value of exception.allowImports ?? []) {
      imports.add(value);
    }
  }
  return [...imports];
}

export function createGdsConfig(options = {}) {
  const rules = createRules(options);
  const config = [
    {
      plugins: {
        gds: {
          meta: {
            name: '@sovereignsquad/gds-eslint-config',
          },
          rules,
        },
      },
      rules: {
        'gds/no-raw-design-values': 'error',
        'gds/no-forbidden-ui-imports': 'error',
      },
    },
  ];

  // Opt-in only: not enabled by default yet. Turning this on repo-wide today
  // would fail the zero-tolerance lint gate against the ~891 currently
  // undocumented public exports found by the JSDoc backfill audit (issue
  // #414). A consuming package's own eslint.config.js can enable it early,
  // scoped to files it has already backfilled, via `jsdocFiles`.
  if (options.enforceExportedJsdoc) {
    config.push({
      files: options.jsdocFiles ?? ['**/*.{ts,tsx}'],
      rules: {
        'gds/require-exported-jsdoc': 'error',
      },
    });
  }

  // Opt-in: the rule has no default variable list to check against. Pass
  // accentBackgroundVariables (see generated-accent-background-vars.js) to enable it.
  if (options.accentBackgroundVariables) {
    config.push({
      rules: {
        'gds/no-accent-as-background': 'error',
      },
    });
  }

  // Opt-in: existing apps hold values these rules report.
  if (options.numericDesignValues) {
    config.push({
      rules: {
        'gds/no-raw-numeric-design-values': 'error',
      },
    });
  }

  // Opt-in until 8.0.0, for the same reason.
  if (options.googleFonts) {
    config.push({
      rules: {
        'gds/google-fonts': 'error',
      },
    });
  }

  if (options.themePaths !== undefined) {
    if (!Array.isArray(options.themePaths) || options.themePaths.length === 0) {
      throw new Error('gds-eslint-config: themePaths must list at least one file or glob; omit the option otherwise.');
    }
    config.push({
      files: options.themePaths,
      rules: {
        'gds/no-raw-design-values': 'off',
        'gds/no-raw-numeric-design-values': 'off',
      },
    });
  }

  return config;
}

export const gdsConfig = createGdsConfig();

export default gdsConfig;
