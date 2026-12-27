/**
 * Unicode-safe heading slug shared by every heading-anchor producer and
 * in-page link consumer (MdxComponent h1-h3 + its `a` "#href" handler,
 * page.tsx jump lists). One implementation, because a producer/consumer split
 * would break scroll targeting the moment they disagree.
 *
 * History: the call sites rolled their own ASCII-only slug (`[^\w\s-]`), which
 * dropped every non-Latin word from heading text — a heading like
 * "Zebra и Zallet" lost both Cyrillic words, and headings written wholly in a
 * non-Latin script collapsed to "" and collided with each other. `\w` is
 * ASCII-only in JavaScript; `\p{L}\p{N}` with the `u` flag keeps Cyrillic,
 * Greek, Arabic, Devanagari, CJK, etc.
 *
 * Latin-parity guard: combining marks are stripped ONLY when the base letter
 * is Latin ("Café" -> "Cafe", parity with the old ASCII slug so existing
 * Latin-script deep links keep working), while marks on non-Latin scripts are
 * preserved (`\p{M}`) — differently-vowelled Devanagari/Arabic headings get
 * distinct ids. NFC-normalized first so NFC and NFD source text agree.
 *
 * The `+` -> `-and-` rule is load-bearing for legacy anchors ("C+d" ->
 * "c-and-d") — the `#c-and-d` spelling is what the old MdxLink slug produced.
 *
 * Known limits, accepted: emoji/punctuation-only headings still yield an
 * empty id (pre-existing on main, unchanged here); duplicated heading texts
 * on one page still share an id (stateless slugger, also pre-existing).
 */
export function unicodeSlugify(text: string): string {
  const folded = [...text.normalize("NFC")].map((ch) => {
    const d = ch.normalize("NFD");
    if (d.length > 1 && /[\u0300-\u036f]/.test(d.slice(1))) {
      if (/[A-Za-z\u00c0-\u00ff\u0100-\u017f\u0180-\u024f]/.test(d[0])) {
        return d[0];
      }
    }
    return ch;
  }).join("");
  return folded
    .trim()
    .toLowerCase()
    .replace(/[()]/g, "")
    .replace(/\+/g, "-and-")
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
