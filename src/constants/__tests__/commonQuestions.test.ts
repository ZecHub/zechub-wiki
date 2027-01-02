import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { commonQuestions } from "@/constants/commonQuestions";
import { searcher } from "@/constants/searcher";
import { buildSearchIndex } from "@/lib/searchIndex";
import { unicodeSlugify } from "@/lib/unicodeSlug";
import { searchWiki } from "@/lib/wikiSearch";

const items = [
  ...commonQuestions,
  ...buildSearchIndex({ englishTitles: {}, staticEntries: searcher }),
];
const first = (query: string) => searchWiki(items, query)[0];

describe("common questions", () => {
  it("come first when they are asked like this", () => {
    expect(commonQuestions.filter((question) => first(question.name) !== question)).toEqual([]);
  });

  it.each([
    ["my phone was stolen", "What if I lose my phone or my seed phrase?"],
    ["support is asking for my seed phrase", "How do I keep my seed phrase safe?"],
    ["zec transaction still pending", "My transaction is stuck. Should I send it again?"],
    ["how much are the fees", "How much does it cost to send ZEC?"],
    ["balance is 0 after restoring", "Why does my wallet show a balance of zero?"],
    ["withdraw from binance", "How do I move ZEC from an exchange to my wallet?"],
    ["buy without kyc", "Can I get ZEC without showing an ID?"],
    ["who founded zcash", "Who created Zcash?"],
    ["halving date", "When is the next halving?"],
  ])("come first when they are asked in other words: %s", (query, name) => {
    expect(first(query)?.name).toBe(name);
  });

  it("lead to one section each, which exists as far as the page is stored here", () => {
    const urls = commonQuestions.map(({ url }) => url);
    expect(new Set(urls).size).toBe(urls.length);

    let checked = 0;
    const missing = urls.filter((url) => {
      const [page, section] = url.split("#");
      const file = join(process.cwd(), "served-en-snapshot", `${page.slice(1).replaceAll("/", "__")}.md`);
      if (!existsSync(file)) return false;
      checked++;
      const headings = readFileSync(file, "utf8").matchAll(/^#{1,3} (?:(?:Step )?\d+[.:] )?(.+)$|<FaqItem q="(.+)">/gm);
      const ids = [...headings].map((heading) => unicodeSlugify((heading[1] ?? heading[2]).replace(/<[^>]+>/g, "")));
      return !ids.includes(section);
    });
    expect(checked).toBeGreaterThan(30);
    expect(missing).toEqual([]);
  });
});
