import type { Glossary } from "./glossary";

/** Where an article is running text. Everything else (headings, links, code, cards …) stays as it is. */
const RUNNING_TEXT = new Set(["p", "ul", "ol", "li", "table", "tbody", "tr", "td", "blockquote", "strong", "em", "b", "i", "div", "section"]);

const textOf = (node: any): string => (node.type === "text" ? node.value : (node.children ?? []).map(textOf).join(""));

/**
 * Turns the first mention of each hard word into a <glossaryword>, which shows what the Zcash Library
 * says about it. The word an article is about is left out: the article itself explains it.
 *
 * Runs last, so the page patterns before it see the article as it was written.
 */
export function rehypeGlossary(glossary: Glossary | null) {
  return (tree: any) => {
    if (!glossary) return;
    const done = new Set<string>();

    const split = (text: string): any[] => {
      const nodes: any[] = [];
      let from = 0;
      for (const { id, start, end } of glossary.find(text)) {
        if (done.has(id)) continue;
        done.add(id);
        if (start > from) nodes.push({ type: "text", value: text.slice(from, start) });
        nodes.push({ type: "element", tagName: "glossaryword", properties: { ...glossary.cards[id], library: glossary.name }, children: [{ type: "text", value: text.slice(start, end) }] });
        from = end;
      }
      return from === 0 ? [] : from < text.length ? [...nodes, { type: "text", value: text.slice(from) }] : nodes;
    };

    const aboutTitle = (node: any): void => {
      if (node.tagName === "h1") for (const { id } of glossary.find(textOf(node))) done.add(id);
      else node.children?.forEach(aboutTitle);
    };

    const walk = (node: any): void => {
      if (!node.children) return;
      node.children = node.children.flatMap((child: any) => {
        if (child.type === "text" && node.type === "element") {
          const parts = split(child.value);
          return parts.length ? parts : [child];
        }
        const drawnDifferently = child.properties?.["data-link-title"] || child.properties?.["data-button-row"];
        if (child.type === "element" && RUNNING_TEXT.has(child.tagName) && !drawnDifferently) walk(child);
        return [child];
      });
    };

    aboutTitle(tree);
    walk(tree);
  };
}
