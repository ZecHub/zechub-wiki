/** Strip tab/LF/CR and other controls that browsers remove during URL scheme parsing. */
export function normalizeUrl(value: string): string {
  return value.replace(/[\t\n\r\f\v\u0000-\u001F\u007F]/g, "").trim();
}

export function isScriptUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const n = normalizeUrl(value);
  return /^(javascript|vbscript):/i.test(n);
}

/**
 * A bare relative link to a content file, such as "FROST.md",
 * "../Using_Zcash/Unified_Addresses.md" or "Viewing_Keys.md#incoming-viewing-keys".
 * ASCII word characters and "-" only, separated by "/" or ".", so it can't hold a
 * scheme (":"), a host ("//" or a backslash), an encoded or decoded character
 * reference ("%", "&"), whitespace or control characters.
 */
const CONTENT_FILE_LINK = /^(?:\.{1,2}\/)*[\w-]+(?:[/.][\w-]+)*\.md(?:#[\w-]*)?$/i;

export function isContentFileLink(value: unknown): value is string {
  return typeof value === "string" && CONTENT_FILE_LINK.test(value);
}

/** Positive allow-list for URL-bearing attributes after normalization. */
export function isAllowedUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const n = normalizeUrl(value);
  if (!n) return false;
  if (n.startsWith("#") || n.startsWith("/") || n.startsWith("./") || n.startsWith("../")) return true;
  // Checked on the value as written, so nothing a browser would strip or decode can precede it.
  if (isContentFileLink(value)) return true;
  return /^(https?|mailto):/i.test(n);
}
