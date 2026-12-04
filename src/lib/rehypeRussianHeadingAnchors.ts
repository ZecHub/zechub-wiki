import reviewedAnchors from "./russianHeadingAnchors.json";
import { headingSlug, legacyHeadingSlug } from "./headingAnchors";

type Anchor = { id: string; aliases: string[] };
const anchors = reviewedAnchors as Record<string, Record<string, Anchor>>;
const textOf = (node: any): string => node.type === "text" ? String(node.value ?? "") : (node.children ?? []).map(textOf).join("");
const idOf = (node: any): string | undefined => node.properties?.id ?? node.attributes?.find((attr: any) => attr.name === "id")?.value;

/**
 * The reviewed map preserves English source anchors and older Russian fragments
 * for the ATX headings translated in the December 2026 review. English/Russian
 * heading depth sequences were checked before pairing them; matching uses exact
 * text at runtime, never position or a network request. The remaining HTML heading
 * already has an explicit ID. Run after article formatting, so numbered headings
 * and explicit IDs from localized frontend blocks have their final form.
 */
export function rehypeRussianHeadingAnchors({ locale, contentPath }: { locale: string; contentPath: string }) {
  const route = contentPath.replace(/^\/?(?:translations\/ru\/)?site\//i, "").replace(/\.md$/i, "").replace(/_/g, "-").toLowerCase();
  return (tree: any) => {
    if (locale !== "ru") return;
    const headings: any[] = [];
    const occupied = new Set<string>();
    const walk = (node: any) => {
      const tag = node.tagName ?? node.name;
      if (/^h[1-6]$/.test(tag ?? "")) headings.push(node);
      else if (typeof idOf(node) === "string" && idOf(node)) occupied.add(idOf(node)!);
      (node.children ?? []).forEach(walk);
    };
    walk(tree);
    const records = headings.map((node) => {
      const title = textOf(node).trim();
      const reviewed = anchors[route]?.[title];
      const explicit = idOf(node);
      const base = explicit || reviewed?.id || headingSlug(title) || "section";
      return { node, title, reviewed, explicit, base, id: base };
    });
    // Reserve explicit targets before choosing generated IDs or aliases.
    records.forEach(({ explicit }) => { if (explicit) occupied.add(explicit); });
    records.forEach((record) => {
      if (!record.explicit) {
        let suffix = 2;
        while (occupied.has(record.id)) record.id = `${record.base}-${suffix++}`;
        occupied.add(record.id);
      }
      if (record.node.type === "element") record.node.properties = { ...record.node.properties, id: record.id };
      else {
        record.node.attributes = (record.node.attributes ?? []).filter((attr: any) => attr.name !== "id");
        record.node.attributes.push({ type: "mdxJsxAttribute", name: "id", value: record.id });
      }
    });
    records.forEach(({ node, title, reviewed, id }) => {
      const aliases = new Set([headingSlug(title), legacyHeadingSlug(title), reviewed?.id, ...(reviewed?.aliases ?? [])]);
      const targets: any[] = [];
      aliases.forEach((alias) => {
        if (!alias || alias === id || occupied.has(alias)) return;
        occupied.add(alias);
        targets.push({ type: "element", tagName: "span", properties: { id: alias, ariaHidden: true, className: ["scroll-mt-20"] }, children: [] });
      });
      node.children = [...targets, ...(node.children ?? [])];
    });
  };
}
