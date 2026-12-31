import { Fragment, type ReactNode } from 'react';
import { GdsProse, type GdsProseProps } from './GdsProse';
import {
  parseGdsMarkdown,
  type GdsMarkdownBlock,
  type GdsMarkdownInline,
  type GdsMarkdownListItem,
} from './markdown.shared';

/** An application token, such as a mention, rendered as a React node. */
export interface GdsMarkdownToken {
  /** Matched against plain text only, never inside code or links. The `g` flag is added. */
  pattern: RegExp;
  render: (match: RegExpMatchArray) => ReactNode;
}

/** Props for {@link GdsMention}. */
export interface GdsMentionProps {
  children: ReactNode;
  /** The mention is of the current user, and stands out more. */
  self?: boolean;
}

/**
 * A highlighted `@name`, from contrast-checked tokens. Return it from a
 * {@link GdsMarkdownToken} or place it in any message content. Server-safe.
 */
export function GdsMention({ children, self = false }: GdsMentionProps) {
  return <mark data-gds-mention={self ? 'self' : 'other'}>{children}</mark>;
}

/** Props for {@link GdsMarkdown}. */
export interface GdsMarkdownProps extends Pick<GdsProseProps, 'lang' | 'dir' | 'size' | 'inheritColor' | 'component' | 'id' | 'aria-label' | 'aria-labelledby'> {
  /** Markdown source. Raw HTML in it is shown as text. */
  value: string;
  /** Show single newlines as line breaks, as in a chat message. */
  lineBreaks?: boolean;
  /**
   * Extra domain endings that become links without `https://`, such as `['studio', 'co.nz']`. The common ones
   * always do, and an address that starts with `https://` or `www.` is a link with any ending.
   */
  linkDomainEndings?: readonly string[];
  /** Tokens to render, tried in order. */
  tokens?: GdsMarkdownToken[];
}

/** Longest address shown in full. */
const MAX_ADDRESS = 48;

function renderText(value: string, tokens: GdsMarkdownToken[]): ReactNode {
  const [token, ...rest] = tokens;
  if (!token) return value;
  const flags = token.pattern.flags.includes('g') ? token.pattern.flags : `${token.pattern.flags}g`;
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of value.matchAll(new RegExp(token.pattern.source, flags))) {
    if (!match[0]) continue;
    parts.push(renderText(value.slice(last, match.index), rest), token.render(match));
    last = match.index + match[0].length;
  }
  parts.push(renderText(value.slice(last), rest));
  return parts.map((part, index) => <Fragment key={index}>{part}</Fragment>);
}

function renderLink(node: Extract<GdsMarkdownInline, { type: 'link' }>, key: number) {
  const [only, ...others] = node.children;
  const address = !others.length && only?.type === 'text' && /^(?:https?:\/\/|www\.)?[^\s/]+\.[^\s]+$/i.test(only.value) ? only.value : null;
  const long = address !== null && address.length > MAX_ADDRESS;
  return (
    <a
      key={key}
      href={node.href}
      rel="noopener noreferrer nofollow ugc"
      // The visible address is cut; assistive technology and the tooltip get all of it.
      aria-label={long ? address : undefined}
      title={long ? address : undefined}
    >
      {long ? `${address.slice(0, MAX_ADDRESS - 1)}…` : renderInline(node.children, [])}
    </a>
  );
}

function renderInline(nodes: GdsMarkdownInline[], tokens: GdsMarkdownToken[]): ReactNode[] {
  return nodes.map((node, index) => {
    switch (node.type) {
      case 'text': return <Fragment key={index}>{renderText(node.value, tokens)}</Fragment>;
      case 'break': return <br key={index} />;
      case 'code': return <code key={index}>{node.value}</code>;
      case 'strong': return <strong key={index}>{renderInline(node.children, tokens)}</strong>;
      case 'em': return <em key={index}>{renderInline(node.children, tokens)}</em>;
      case 'link': return renderLink(node, index);
    }
  });
}

function renderItem(item: GdsMarkdownListItem, key: number, tokens: GdsMarkdownToken[]) {
  const content = renderInline(item.inline, tokens);
  return (
    <li key={key}>
      {item.checked === undefined ? content : (
        <label><input type="checkbox" checked={item.checked} disabled readOnly /> {content}</label>
      )}
      {renderBlocks(item.blocks, tokens)}
    </li>
  );
}

function renderBlocks(blocks: GdsMarkdownBlock[], tokens: GdsMarkdownToken[]): ReactNode[] {
  return blocks.map((block, index) => {
    switch (block.type) {
      case 'paragraph': return <p key={index}>{renderInline(block.inline, tokens)}</p>;
      case 'heading': {
        const Heading = `h${block.level}` as const;
        return <Heading key={index}>{renderInline(block.inline, tokens)}</Heading>;
      }
      case 'code': return <pre key={index}><code>{block.value}</code></pre>;
      case 'quote': return <blockquote key={index}>{renderBlocks(block.blocks, tokens)}</blockquote>;
      case 'rule': return <hr key={index} />;
      case 'list': {
        const items = block.items.map((item, at) => renderItem(item, at, tokens));
        return block.ordered
          ? <ol key={index} start={block.start === 1 ? undefined : block.start}>{items}</ol>
          : <ul key={index}>{items}</ul>;
      }
    }
  });
}

/**
 * Read-only Markdown: paragraphs, headings, lists (with task items), emphasis, quotes, code and
 * links, rendered as React nodes inside {@link GdsProse}. Raw HTML is shown as text, only
 * `http`, `https`, `mailto`, `tel` and relative addresses become links, and images are links.
 * Server-safe.
 */
export function GdsMarkdown({ value, lineBreaks, linkDomainEndings, tokens = [], ...rest }: GdsMarkdownProps) {
  return <GdsProse {...rest}>{renderBlocks(parseGdsMarkdown(value, { lineBreaks, linkDomainEndings }), tokens)}</GdsProse>;
}
