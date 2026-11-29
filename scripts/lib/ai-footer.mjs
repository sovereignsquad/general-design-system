// Removes an AI attribution footer from the end of issue or PR text: trailing lines that
// attribute the text to an AI tool (scripts/lib/commit-identity.mjs) and the `---` rule that
// introduces them. Text elsewhere, including prose that mentions a tool, is left as it is.

import { aiAttributionLines } from './commit-identity.mjs';

const isAttribution = (line) => aiAttributionLines(line).length > 0;

/** `text` without its trailing AI footer; returns `text` unchanged when it has none. */
export function stripAiFooter(text) {
  if (!text) return text;
  const lines = text.split('\n');
  let end = lines.length;
  const skipBlank = () => { while (end > 0 && lines[end - 1].trim() === '') end -= 1; };
  skipBlank();
  const footerStart = end;
  while (end > 0 && isAttribution(lines[end - 1].replace(/\r$/, ''))) {
    end -= 1;
    skipBlank();
  }
  if (end === footerStart) return text;
  if (end > 0 && /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(lines[end - 1])) {
    end -= 1;
    skipBlank();
  }
  return lines.slice(0, end).join('\n');
}
