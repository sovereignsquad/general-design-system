import { describe, expect, it } from 'vitest';
import { aiAttributionLines, isAiIdentity } from './commit-identity.mjs';

describe('isAiIdentity', () => {
  it.each([
    'Claude <noreply@anthropic.com>',
    'Some Name <bot@anthropic.com>',
    'ChatGPT <x@example.com>',
    'Copilot <198982749+Copilot@users.noreply.github.com>',
    'devin-ai-integration[bot] <x@users.noreply.github.com>',
    'Cursor Agent <cursoragent@cursor.com>',
  ])('flags %s', (identity) => expect(isAiIdentity(identity)).toBe(true));

  it.each([
    'moldovancsaba <maintainer@example.com>',
    'Moldovan Csaba Zoltan <moldovancsaba@users.noreply.github.com>',
    'GitHub <noreply@github.com>',
    'github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>',
  ])('allows %s', (identity) => expect(isAiIdentity(identity)).toBe(false));
});

describe('aiAttributionLines', () => {
  it('finds AI co-author trailers, session lines and generated-by notes', () => {
    const message = [
      'fix: something',
      '',
      'Co-Authored-By: Claude Opus <noreply@anthropic.com>',
      'Claude-Session: https://claude.ai/code/session_01abc',
      'Generated with [Claude Code](https://claude.com/claude-code)',
    ].join('\n');
    expect(aiAttributionLines(message)).toHaveLength(3);
  });

  it('allows a human co-author and mentions of CLAUDE.md', () => {
    const message = 'docs: update CLAUDE.md rule 9\n\nCo-authored-by: Moldovan Csaba Zoltan <moldovancsaba@users.noreply.github.com>';
    expect(aiAttributionLines(message)).toEqual([]);
  });
});
