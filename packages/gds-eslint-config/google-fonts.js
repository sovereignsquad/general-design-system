import { findGoogleFontHosts, findOtherFonts, leadingOtherFont } from './generated-google-fonts.js';

const FAMILY_KEYS = new Set(['fontFamily', 'fontFamilyMonospace', 'font-family', 'ff']);
/** Mantine's own values of the `ff` prop: they read the theme. */
const THEME_FONTS = new Set(['text', 'heading', 'monospace']);
const LANE_URL_READERS = new Set(['cssImportUrl', 'getGdsFontLaneStylesheetUrls']);

const nameOf = (key, computed) => (computed ? undefined : key.type === 'Identifier' || key.type === 'JSXIdentifier' ? key.name : key.value);

/** The strings and templates that can lead the value of `node`. */
function leadingStrings(node) {
  if (!node) return [];
  switch (node.type) {
    case 'Literal': return typeof node.value === 'string' ? [{ node, text: node.value }] : [];
    case 'TemplateLiteral': return [{ node, text: `${node.quasis[0].value.raw}${node.expressions.length ? '${' : ''}` }];
    case 'JSXExpressionContainer':
    case 'TSAsExpression':
    case 'TSSatisfiesExpression': return leadingStrings(node.expression);
    case 'ConditionalExpression': return [...leadingStrings(node.consequent), ...leadingStrings(node.alternate)];
    case 'LogicalExpression': return [...leadingStrings(node.left), ...leadingStrings(node.right)];
    case 'BinaryExpression': return leadingStrings(node.left);
    default: return [];
  }
}

export const googleFontsRule = {
  meta: {
    type: 'problem',
    docs: { description: 'Require a Google font at the front of every font stack, served from the app.' },
    schema: [],
    messages: {
      otherFont: '"{{name}}" leads a font stack and is not a Google font. Lead with a Google font and keep "{{name}}" as fallback only, or read var(--gds-font-family-body), -display or -mono.',
      googleRequest: '"{{name}}" loads fonts from Google\'s servers. styles.css serves every GDS lane; for another Google font install its @fontsource package or use next/font.',
    },
  },
  create(context) {
    const checkStack = (value, isProp = false) => {
      for (const { node, text } of leadingStrings(value)) {
        const name = isProp && THEME_FONTS.has(text) ? null : leadingOtherFont(text);
        if (name) context.report({ node, messageId: 'otherFont', data: { name } });
      }
    };
    const checkText = (node, text) => {
      for (const { family } of findOtherFonts(text)) context.report({ node, messageId: 'otherFont', data: { name: family } });
      for (const { host } of findGoogleFontHosts(text)) context.report({ node, messageId: 'googleRequest', data: { name: host } });
    };
    return {
      Property(node) {
        if (node.parent.type !== 'ObjectExpression') return;
        const name = nameOf(node.key, node.computed);
        if (FAMILY_KEYS.has(name)) checkStack(node.value, name === 'ff');
        if (name === 'fonts' && node.value.type === 'ObjectExpression') {
          for (const font of node.value.properties) {
            if (font.type === 'Property' && ['display', 'body'].includes(nameOf(font.key, font.computed))) checkStack(font.value);
          }
        }
      },
      JSXAttribute(node) {
        if (FAMILY_KEYS.has(node.name.name)) checkStack(node.value, node.name.name === 'ff');
      },
      AssignmentExpression(node) {
        if (node.left.type === 'MemberExpression' && FAMILY_KEYS.has(nameOf(node.left.property, node.left.computed))) checkStack(node.right);
      },
      CallExpression(node) {
        if (node.callee.type === 'Identifier' && node.callee.name === 'createGdsFontStack') checkStack(node.arguments[0]);
      },
      Identifier(node) {
        if (LANE_URL_READERS.has(node.name)) context.report({ node, messageId: 'googleRequest', data: { name: node.name } });
      },
      Literal(node) {
        if (typeof node.value === 'string') checkText(node, node.value);
      },
      TemplateElement(node) {
        checkText(node, node.value.raw);
      },
    };
  },
};
