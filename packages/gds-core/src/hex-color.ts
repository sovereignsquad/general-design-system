/** Lowercase `#rrggbb` of a 3 or 6 digit hex colour, with or without `#`; `null` for anything else. */
export function normalizeGdsHexColor(text: string): string | null {
  const digits = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim())?.[1].toLowerCase();
  if (!digits) return null;
  return `#${digits.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits}`;
}
