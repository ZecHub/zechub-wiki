/**
 * Unicode-safe heading slug shared by every heading-anchor producer and
 * in-page link consumer (MdxComponent h1–h4, MdxLink "#href", page.tsx jump
 * lists). One implementation, because a producer/consumer split would break
 * scroll targeting the moment they disagree.
 *
 * History: all three call sites rolled their own ASCII-only slug
 * (`[^\w\s-]`), which silently deleted non-Latin words — a Cyrillic heading
 * like "Что такое Zcash" collapsed to "-zcash" and every Persian heading
 * collapsed to "" (then collided). Verified 17 Dec on main. `\w` is
 * ASCII-only in JavaScript; `\p{L}\p{N}` with the `u` flag keeps Greek,
 * Cyrillic, Arabic, Devanagari, CJK, etc.
 *
 * The `+` → `-and-` rule is load-bearing for legacy anchors ("C+d" → "c-and-d")
 * — EN pages linked `#c-and-d` before this existed, so the mapping must stay.
 */
export function unicodeSlugify(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[()]/g, "")
    .replace(/\+/g, "-and-")
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
