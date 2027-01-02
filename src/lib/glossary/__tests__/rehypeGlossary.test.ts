import { makeGlossary } from "../glossary";
import { rehypeGlossary } from "../rehypeGlossary";

jest.mock("next-intl/routing", () => ({ defineRouting: (config: unknown) => config }));

const LIBRARY = `# Zcash Library

## T

| Term | Definition |
|------|-----------|
| Turnstile | Counts what enters and leaves a pool. |

## V

| Term | Definition |
|------|-----------|
| Viewing Key | Lets you view a balance, not spend it. [More](https://example.com) |
`;
const glossary = makeGlossary("en", LIBRARY, LIBRARY);

type Node = { type: string; tagName?: string; name?: string; value?: string; properties?: Record<string, unknown>; children?: Node[] };
const h = (tagName: string, ...children: (Node | string)[]): Node => ({
  type: "element",
  tagName,
  properties: {},
  children: children.map((child) => (typeof child === "string" ? { type: "text", value: child } : child)),
});
const run = (...children: Node[]) => {
  const tree: Node = { type: "root", children };
  rehypeGlossary(glossary)(tree);
  return tree;
};
/** The article as a reader sees it, with [[ ]] around each word that can be tapped. */
const read = (node: Node): string => {
  const inside = (node.children ?? []).map(read).join("");
  return node.type === "text" ? node.value! : node.tagName === "glossaryword" ? `[[${inside}]]` : inside;
};

it("marks a hard word in a sentence and hands its explanation over", () => {
  const tree = run(h("p", "Give them your viewing keys, not your seed."));
  expect(read(tree)).toBe("Give them your [[viewing keys]], not your seed.");
  expect(tree.children![0].children![1]).toEqual({
    type: "element",
    tagName: "glossaryword",
    properties: { term: "Viewing Key", definition: "Lets you view a balance, not spend it.", href: "/glossary-and-faqs/zcash-library#v", library: "Zcash Library" },
    children: [{ type: "text", value: "viewing keys" }],
  });
});

it("explains each word once, where it comes first", () => {
  const tree = run(h("p", "A viewing key and a turnstile."), h("p", "The turnstile again, and the viewing key."));
  expect(read(tree)).toBe("A [[viewing key]] and a [[turnstile]].The turnstile again, and the viewing key.");
});

it("looks into lists, quotes, tables and bold text", () => {
  expect(read(run(h("ul", h("li", h("strong", "Viewing key"), ": read only"))))).toBe("[[Viewing key]]: read only");
  expect(read(run(h("blockquote", h("p", "The turnstile counts."))))).toBe("The [[turnstile]] counts.");
  expect(read(run(h("table", h("tbody", h("tr", h("td", "Turnstile"))))))).toBe("[[Turnstile]]");
});

it.each(["h2", "a", "code", "pre", "th", "communitycard", "button"])("leaves <%s> as it is and explains the word further down", (tag) => {
  const tree = run(h(tag, "turnstile"), h("p", h(tag, "turnstile"), " and a turnstile."));
  expect(read(tree)).toBe("turnstileturnstile and a [[turnstile]].");
});

it("doesn't explain the word that the whole article is about", () => {
  const tree = run(h("h1", "What is a ", h("em", "turnstile"), "?"), h("p", "A turnstile needs no viewing key."));
  expect(read(tree)).toBe("What is a turnstile?A turnstile needs no [[viewing key]].");
});

it("leaves components written in the article alone", () => {
  const component: Node = { type: "mdxJsxFlowElement", name: "Gallery", children: [h("p", "A turnstile.")] };
  expect(read(run(component))).toBe("A turnstile.");
});

it("leaves the paragraphs alone that the wiki draws as a title or as buttons", () => {
  const title = h("p", "Turnstile");
  title.properties = { "data-link-title": "true" };
  const buttons = h("p", "Turnstile");
  buttons.properties = { "data-button-row": "true" };
  expect(read(run(title, buttons))).toBe("TurnstileTurnstile");
});

it("changes nothing without a glossary", () => {
  const tree: Node = { type: "root", children: [h("p", "A turnstile.")] };
  rehypeGlossary(null)(tree);
  expect(read(tree)).toBe("A turnstile.");
});
