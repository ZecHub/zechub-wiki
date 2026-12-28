/** Helpers for articles with mistakes, used by components/MDXRemote. */

/** Small slips that translations bring in and MDX can't read. */
export function repairMdx(markdown: string): string {
  const closed = new Set(Array.from(markdown.matchAll(/<\/([A-Z]\w*)>/g), ([, name]) => name));
  return markdown
    // items='[{"text":"6 Kasım 2026'dan beri"}]'" /> – an apostrophe in the text, or a stray quote at the end.
    .replace(
      /='(\[\{(?:(?!='\[\{)[\s\S])*?\}\])'["'”]*(?=\s*\/?>)/g,
      (_match, json: string) => `='${json.replace(/'/g, "&#39;")}'`,
    )
    // </|assistant|> – a marker the translation model left behind.
    .replace(/<\/?\|\w+\|>/g, "")
    // </spanỌkwa – the end of the tag is missing, before a word in another script or at the end of a line.
    .replace(/<\/([a-z][a-z0-9]*)(?=[^\x00-\x7F]|[ \t]*$)/gm, "</$1>")
    // <OrgLinks items='[…]' > – the slash is missing, and the box would take in the rest of the article.
    .replace(/^(<([A-Z]\w*)\b[^\n]*[^/\n])>[ \t]*$/gm, (tag, start: string, name: string) =>
      closed.has(name) ? tag : `${start} />`,
    );
}

const TAG = /<\/?[A-Za-z][\w-]*(?:\s+[\w:-]+(?:=(?:"[^"]*"|'[^']*'))?)*\s*\/?>/g;
const SELF_CLOSING =
  /<((?!br\b)[A-Za-z][\w-]*)((?:\s+[\w:-]+(?:=(?:"[^"]*"|'[^']*'))?)*)\s*\/>/g;

/**
 * The same article for a plain Markdown reader, which takes any text and reads tags the way a browser
 * does: class and not className, no {…} values, no self-closing <div />.
 */
export function mdxToMarkdown(markdown: string): string {
  return markdown
    .replace(/\sclassName=/g, " class=")
    .replace(/\s[\w-]+=(?:\{\{[^{}]*\}\}|\{[^{}]*\})/g, "")
    // A tag over several lines goes on one, because Markdown takes a line that starts with > as a quote.
    .replace(TAG, (tag) => tag.replace(/\s+/g, " "))
    // Markdown reads pictures and **bold** inside a box only after an empty line, MDX always does.
    .replace(/^[ \t]*<\/?[a-z][^<>\n]*>[ \t]*$/gim, "\n$&\n")
    .replace(SELF_CLOSING, "<$1$2></$1>")
    // A video frame has no content, but one that isn't closed takes all the text after it.
    .replace(/<\/iframe>/gi, "")
    .replace(/<iframe\b[^>]{0,2000}>/gi, "$&</iframe>")
    // A comment that never ends would hide the rest of the article.
    .split(/(?<=-->)/)
    .map((part) => (part.endsWith("-->") ? part : part.replace(/<!--/g, "")))
    .join("")
    .split(/\n(?=#{1,6} )/)
    .map(closeBoxes)
    .join("\n");
}

/** A box whose end is broken (</di>) would swallow the rest of the article, so it ends at the next heading. */
function closeBoxes(section: string): string {
  const missing = ["a", "div"].map((tag) => {
    const count = (start: string) => section.match(new RegExp(`${start}${tag}\\b`, "gi"))?.length ?? 0;
    return `</${tag}>`.repeat(Math.max(0, count("<") - count("</")));
  });
  return missing.some(Boolean) ? `${section}\n\n${missing.join("")}\n` : section;
}

/** MDX never reads indented lines as code, and our articles indent their HTML. */
export function remarkNoIndentedCode(this: { data: () => object }) {
  const data = this.data() as { micromarkExtensions?: unknown[] };
  (data.micromarkExtensions ??= []).push({ disable: { null: ["codeIndented"] } });
}

type Node = {
  type: string;
  name?: string | null;
  attributes?: { name?: string; value?: unknown }[];
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
};

/** React stops at a tag with a broken name (<b<i>) and at a style it can't read. Keep only the text. */
export function rehypeReadableTags() {
  const clean = (node: Node): Node[] => {
    if (node.children) node.children = node.children.flatMap(clean);
    if (node.type !== "element") return [node];
    delete node.properties?.style;
    return /^[a-z][\w-]*$/i.test(node.tagName ?? "") ? [node] : (node.children ?? []);
  };
  return (tree: Node) => {
    clean(tree);
  };
}

const EMPTY = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/;

/**
 * Two mistakes compile and fail only while the page is drawn: style="…" as in HTML, and text inside <br> or
 * <img>. This drops such a style and puts the text behind the tag. It changes nothing in other articles.
 */
export function rehypeDrawableTags() {
  const fix = (node: Node): Node[] => {
    if (node.children) node.children = node.children.flatMap(fix);
    if (!node.attributes) return [node];
    node.attributes = node.attributes.filter(({ name, value }) => name !== "style" || typeof value !== "string");
    if (!EMPTY.test(node.name ?? "") || !node.children?.length) return [node];
    return [{ ...node, children: [] }, ...node.children];
  };
  return (tree: Node) => {
    fix(tree);
  };
}
