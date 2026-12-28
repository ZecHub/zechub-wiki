import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import stages from "../../../scripts/served-en-manifest.json";
import { servedEnglish, withoutComponents } from "@/lib/servedEnglish";

const snapshot = (path: string) => {
  const file = join(process.cwd(), "served-en-snapshot", `${path.replaceAll("/", "__")}.md`);
  return existsSync(file) ? readFileSync(file, "utf8") : null;
};

describe("the text readers of an English article see", () => {
  it("is the rewritten one where the page rewrites it", async () => {
    const served = await servedEnglish("glossary-and-faqs/gallery/infographics", '<Gallery set="infographics" />\n');
    expect(served).toContain("# Zcash Infographics");
  });

  it("is the original where nothing rewrites it", async () => {
    const original = "# A page nobody rewrites\n\nIts text.\n";
    expect(await servedEnglish("guides/no-such-page", original)).toBe(original);
  });

  it("is the original when a rewrite breaks", async () => {
    const logged = jest.spyOn(console, "error").mockImplementation(() => {});
    jest.resetModules();
    jest.doMock("@/lib/pageOverrides/faqPage", () => ({ rewriteFaqPage: () => { throw new Error("broken"); } }));
    const fresh = await import("@/lib/servedEnglish");
    expect(await fresh.servedEnglish("glossary-and-faqs/faq", "Original")).toBe("Original");
    expect(logged).toHaveBeenCalled();
    jest.dontMock("@/lib/pageOverrides/faqPage");
    logged.mockRestore();
  });

  it("can be made for every page on the list", async () => {
    const broken: string[] = [];
    for (const [path, rewrites] of Object.entries(stages as Record<string, string[][]>)) {
      for (const [file, name] of rewrites) {
        const found = await import(`@/lib/pageOverrides/${file.replace(/\.ts$/, "")}`);
        if (typeof found[name] !== "function") broken.push(`${path}: ${file} ${name}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it("has no page components left, only the Markdown they stand for", () => {
    const left = Object.keys(stages).flatMap((path) => {
      const text = withoutComponents(snapshot(path) ?? "");
      return [...text.matchAll(/<\/?(?:FaqItem|FaqGlance|PointItem|PointList|OrgLinks)\b[^\n]{0,60}/g)].map(([tag]) => `${path}: ${tag}`);
    });
    expect(left).toEqual([]);
  });

  it("reads a list with an apostrophe or a stray quote, as some translations have", () => {
    const list = `<FaqGlance items='[{"label":"zcashd","text":"Zallet αντ' αυτού."}]'" />`;
    expect(withoutComponents(list)).toBe("- zcashd: Zallet αντ' αυτού.");
  });

  it("keeps the link of a button and leaves out what only works on the page", () => {
    const page = [
      `<LinkButton href="/arborist-calls" label="Search the call archive" emphasis="strong" />`,
      `<VideoCarousel list="PL40" label="Recordings" compact="true" />`,
      "<DvpnDiagram />",
      `<LibraryTools letters="A,B" />`,
      `<Gallery set="infographics" />`,
    ].join("\n");
    expect(withoutComponents(page).trim()).toBe("[Search the call archive](/arborist-calls)");
  });

  it("turns questions, points and links into headings and lists", () => {
    const page = [
      `<OrgLinks items='[{"label":"Website","href":"https://example.org"}]' />`,
      `<FaqGlance items='[{"label":"Buy ZEC","text":"On exchanges.","href":"#buy"},{"label":"Fees","text":"Small."}]' />`,
      `<FaqItem q="Is it private?">`,
      "Yes.",
      "</FaqItem>",
      "<PointList>",
      `<PointItem n="1" title="Open your wallet">`,
      "Tap the icon.",
      "</PointItem>",
      "</PointList>",
    ].join("\n");
    expect(withoutComponents(page).split("\n").filter(Boolean)).toEqual([
      "- [Website](https://example.org)",
      "- [Buy ZEC](#buy): On exchanges.",
      "- Fees: Small.",
      "### Is it private?",
      "Yes.",
      "#### Open your wallet",
      "Tap the icon.",
    ]);
  });
});
