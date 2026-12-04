/** The wiki's existing ASCII fragment spelling, kept for compatibility. */
export function legacyHeadingSlug(text: string): string {
  return text.trim().toLowerCase().replace(/[()]/g, "").replace(/\+/g, "-and-")
    .replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}

/** Russian headings need Unicode letters; ASCII inputs retain their old spelling. */
export function headingSlug(text: string): string {
  return text.trim().toLowerCase().replace(/[()]/g, "").replace(/\+/g, "-and-")
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}

export function headingFragment(fragment: string, locale = "en"): string {
  let decoded = fragment;
  try { decoded = decodeURIComponent(fragment); } catch { /* Keep malformed escapes readable. */ }
  return (locale === "ru" ? headingSlug : legacyHeadingSlug)(decoded);
}
