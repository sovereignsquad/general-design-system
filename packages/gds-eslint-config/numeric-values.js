// gds/no-raw-numeric-design-values: hand-written sizes in style props and style objects.
import { findRawValues, propertyFamily, suggestToken } from './generated-design-values.js';

/** Mantine style props and spacing props, by the CSS property each one sets. */
const STYLE_PROPS = {
  m: 'margin', mt: 'margin-top', mb: 'margin-bottom', ml: 'margin-left', mr: 'margin-right', ms: 'margin-inline-start', me: 'margin-inline-end', mx: 'margin-inline', my: 'margin-block',
  p: 'padding', pt: 'padding-top', pb: 'padding-bottom', pl: 'padding-left', pr: 'padding-right', ps: 'padding-inline-start', pe: 'padding-inline-end', px: 'padding-inline', py: 'padding-block',
  w: 'width', h: 'height', miw: 'min-width', maw: 'max-width', mih: 'min-height', mah: 'max-height', size: 'width',
  fz: 'font-size', fw: 'font-weight', lh: 'line-height', lts: 'letter-spacing', zIndex: 'z-index',
  top: 'top', left: 'left', bottom: 'bottom', right: 'right', inset: 'inset',
  radius: 'border-radius', bdrs: 'border-radius',
  gap: 'gap', rowGap: 'row-gap', columnGap: 'column-gap', spacing: 'gap', verticalSpacing: 'row-gap', horizontalSpacing: 'column-gap',
};
const STYLE_ATTRIBUTES = new Set(['style', 'styles', 'sx', 'css', 'vars']);
const STYLE_NAME = /^(?:style|styles|sx)$|(?:Style|Styles|Sx|_STYLE|_STYLES)$/;
/** Mantine helpers that turn a pixel number into a length. */
const UNIT_HELPERS = new Set(['rem', 'em']);
const SPACE_PROPERTY = /^(?:margin|padding)|gap$/;

const cssName = (key) => (key.startsWith('--') ? key : key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`));
const keyName = (node) => (node.computed ? null : node.key.type === 'Identifier' ? node.key.name : String(node.key.value ?? ''));

/** The number and string nodes that can become the value of `node`, with the text of each. */
function* values(node) {
  if (!node) return;
  switch (node.type) {
    case 'Literal':
      if (typeof node.value === 'number' || typeof node.value === 'string') yield { node, value: node.value };
      break;
    case 'UnaryExpression':
      if (node.operator === '-' && typeof node.argument.value === 'number') yield { node, value: -node.argument.value };
      break;
    case 'TemplateLiteral':
      // A hole stands for an unknown value, so only lengths written out in full are read.
      yield { node, value: node.quasis.map((quasi) => quasi.value.raw).join(' var(--hole) ') };
      break;
    case 'JSXExpressionContainer':
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
      yield* values(node.expression);
      break;
    case 'ConditionalExpression':
      yield* values(node.consequent);
      yield* values(node.alternate);
      break;
    case 'LogicalExpression':
      yield* values(node.left);
      yield* values(node.right);
      break;
    case 'ArrayExpression':
      for (const element of node.elements) yield* values(element);
      break;
    case 'CallExpression':
      if (UNIT_HELPERS.has(node.callee.name) && typeof node.arguments[0]?.value === 'number') {
        yield { node, value: `${node.arguments[0].value}px` };
      }
      break;
    default:
  }
}

/** The raw values in one value of `property`; a plain number means pixels unless the property is unitless. */
function rawValues(property, value) {
  if (typeof value === 'string') {
    // A bare number in a string is a pixel length to Mantine and React.
    const bare = /^\s*-?\d*\.?\d+\s*$/.test(value) ? Number(value) : null;
    if (bare === null) return findRawValues(property, value);
    return rawValues(property, bare);
  }
  const family = propertyFamily(property);
  if (value === 0 || !family) return [];
  const unitless = family === 'weight' || family === 'lineHeight' || family === 'zIndex'
    || property === 'flex' || property.startsWith('grid-');
  if (!unitless) return [`${value}px`];
  return findRawValues(property, String(value));
}

function isStyleContext(node, sourceCode) {
  const typedAsStyle = (annotation) => Boolean(annotation) && /CSSProperties/.test(sourceCode.getText(annotation));
  for (let child = node; child.parent; child = child.parent) {
    const parent = child.parent;
    if (parent.type === 'JSXAttribute') return STYLE_ATTRIBUTES.has(parent.name.name);
    if (parent.type === 'VariableDeclarator') {
      return STYLE_NAME.test(parent.id.name ?? '') || typedAsStyle(parent.id.typeAnnotation);
    }
    if (parent.type === 'Property' && parent.value === child && STYLE_ATTRIBUTES.has(keyName(parent))) return true;
    if ((parent.type === 'TSAsExpression' || parent.type === 'TSSatisfiesExpression') && typedAsStyle(parent.typeAnnotation)) return true;
    if (parent.returnType && typedAsStyle(parent.returnType)) return true;
  }
  return false;
}

export const noRawNumericDesignValuesRule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Forbid hand-written sizes, weights, line heights, radii and stacking layers in style props and style objects.',
    },
    schema: [],
    messages: {
      rawValue: 'Raw value {{raw}} in {{property}}. {{suggestion}}',
    },
  },
  create(context) {
    const filename = context.filename ?? '';
    if (/(?:^|\/)(?:dist|coverage|node_modules|theme|tokens)\//.test(filename)) return {};
    const sourceCode = context.sourceCode;

    const check = (property, valueNode, written) => {
      for (const { node, value } of values(valueNode)) {
        const raw = rawValues(property, value);
        if (!raw.length) continue;
        let suggestion = suggestToken(property, raw[0]);
        const token = suggestion.match(/var\(--gds-space-([a-z0-9-]+)\)/)?.[1];
        // Mantine negates a spacing name with a leading minus; only a margin can be negative.
        const sign = raw[0].startsWith('-') ? '-' : '';
        if (written && token && SPACE_PROPERTY.test(property) && (!sign || property.startsWith('margin'))) {
          suggestion += ` As a prop: ${written}="${sign}${token}".`;
        }
        context.report({ node, messageId: 'rawValue', data: { raw: raw.join(', '), property: written ?? property, suggestion } });
      }
    };

    return {
      JSXAttribute(attribute) {
        const name = attribute.name.name;
        const property = Object.hasOwn(STYLE_PROPS, name) ? STYLE_PROPS[name] : null;
        const element = attribute.parent.name;
        // Intrinsic elements and SVG shapes take their own attributes, not style props.
        if (!property || !attribute.value || (element.type === 'JSXIdentifier' && /^[a-z]/.test(element.name))) return;
        const inner = attribute.value.type === 'JSXExpressionContainer' ? attribute.value.expression : attribute.value;
        if (inner.type !== 'ObjectExpression') {
          check(property, inner, name);
          return;
        }
        // Responsive values: `p={{ base: 4, sm: 'md' }}`.
        for (const entry of inner.properties) if (entry.type === 'Property') check(property, entry.value, name);
      },
      Property(node) {
        if (node.parent.type !== 'ObjectExpression') return;
        const key = keyName(node);
        if (!key || !isStyleContext(node, sourceCode)) return;
        check(cssName(key), node.value);
      },
    };
  },
};
