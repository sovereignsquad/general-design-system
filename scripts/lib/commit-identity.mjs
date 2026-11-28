// Recognises AI tool identities and attribution in commit metadata. Shared by the commit-msg
// hook (.githooks/commit-msg) and the release gate (scripts/verify-commit-authors.mjs).

const AI_IDENTITY = /@anthropic\.com\b|@openai\.com\b|^claude\b|\bchatgpt\b|\bcopilot\b|\bcodex\b|devin-ai|cursoragent|@cursor\.com\b/i;

const AI_MESSAGE_LINE = [
  /^co-authored-by:\s*(?<who>.+)$/i,
  /^claude-session:/i,
  /claude\.ai\/code\/session/i,
  /generated (?:with|by) \[?(?:claude|chatgpt|copilot|codex|cursor)/i,
];

/** True when a "Name <email>" identity belongs to an AI tool. */
export function isAiIdentity(identity) {
  const match = /^(?<name>.*?)\s*<(?<email>[^>]*)>/.exec(identity.trim());
  const name = (match?.groups.name ?? identity).trim();
  const email = (match?.groups.email ?? '').trim();
  return AI_IDENTITY.test(name) || AI_IDENTITY.test(`<${email}>`) || AI_IDENTITY.test(email);
}

/** Lines of a commit message that attribute the commit to an AI tool. */
export function aiAttributionLines(message) {
  return message.split(/\r?\n/).filter((line) => AI_MESSAGE_LINE.some((pattern) => {
    const match = pattern.exec(line.trim());
    if (!match) return false;
    return match.groups?.who === undefined || isAiIdentity(match.groups.who);
  }));
}
