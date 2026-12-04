import { headingFragment, headingSlug, legacyHeadingSlug } from "../headingAnchors";
import { rehypeRussianHeadingAnchors } from "../rehypeRussianHeadingAnchors";
import reviewed from "../russianHeadingAnchors.json";

const heading = (title: string, level = 2, id?: string): any => ({ type: "element", tagName: `h${level}`, properties: id ? { id } : {}, children: [{ type: "text", value: title }] });
const ids = (node: any): string[] => [node.properties?.id, ...(node.children ?? []).flatMap(ids)].filter(Boolean);

it("preserves ASCII spelling and normalizes raw or encoded Cyrillic fragments", () => {
  expect(headingSlug(" Zcash (Mainnet) + test_net ")).toBe(legacyHeadingSlug(" Zcash (Mainnet) + test_net "));
  expect(headingFragment("%D0%A7%D0%B0%D1%81%D1%82%D1%8B%D0%B5%20%D0%B2%D0%BE%D0%BF%D1%80%D0%BE%D1%81%D1%8B", "ru")).toBe("частые-вопросы");
  expect(() => headingFragment("%incomplete", "ru")).not.toThrow();
});

it("preserves every reviewed source ID and every nonempty previous fragment", () => {
  for (const [route, entries] of Object.entries(reviewed)) {
    for (const [title, entry] of Object.entries(entries)) {
      const node = heading(title);
      const tree = { type: "root", children: [node] };
      rehypeRussianHeadingAnchors({ locale: "ru", contentPath: route })(tree);
      expect(node.properties.id).toBe(entry.id);
      expect(ids(tree)).toEqual(expect.arrayContaining([...entry.aliases, headingSlug(title)]));
    }
  }
});

it("gives all six levels Unicode IDs and keeps nonempty old ASCII aliases", () => {
  const tree = { type: "root", children: [heading("Что такое Zcash?", 1), heading("Частые вопросы", 4), heading("Проверка", 5), heading("Ответ", 6)] };
  rehypeRussianHeadingAnchors({ locale: "ru", contentPath: "unmapped/page" })(tree);
  expect(ids(tree)).toEqual(expect.arrayContaining(["что-такое-zcash", "zcash", "частые-вопросы", "проверка", "ответ"]));
});

it("keeps explicit anchors and avoids collisions between duplicate headings and aliases", () => {
  const tree = { type: "root", children: [heading("Частые вопросы"), heading("Частые вопросы"), heading("Что такое Zcash?"), heading("Указанный раздел", 3, "zcash")] };
  rehypeRussianHeadingAnchors({ locale: "ru", contentPath: "unmapped/page" })(tree);
  expect(tree.children[0].properties.id).toBe("частые-вопросы");
  expect(tree.children[1].properties.id).toBe("частые-вопросы-2");
  expect(tree.children[3].properties.id).toBe("zcash");
  expect(new Set(ids(tree)).size).toBe(ids(tree).length);
});

it.each(["en", "it"])("leaves %s trees exactly unchanged", (locale) => {
  const tree = { type: "root", children: [heading("A title")] };
  const before = JSON.stringify(tree);
  rehypeRussianHeadingAnchors({ locale, contentPath: "anywhere" })(tree);
  expect(JSON.stringify(tree)).toBe(before);
});


it("resolves filename aliases from the content path instead of the URL route", () => {
  const node = heading("Поймите, что означает основная сеть");
  rehypeRussianHeadingAnchors({ locale: "ru", contentPath: "/site/Glossary_and_FAQs/ZecHub_Hackathon_Builders_Guide.md" })({ type: "root", children: [node] });
  expect(node.properties.id).toBe("understand-what-mainnet-means");
});

it("matches rendered text inside notranslate spans, excluding the HTML markup from IDs", () => {
  const node = heading("");
  node.children = [{ type: "element", tagName: "span", properties: { translate: "no", className: ["notranslate"] }, children: [{ type: "text", value: "Mastodon / Децентрализованные социальные сети" }] }];
  rehypeRussianHeadingAnchors({ locale: "ru", contentPath: "site/Zcash_Community/Community_Links.md" })({ type: "root", children: [node] });
  expect(node.properties.id).toBe("mastodon-decentralized-social");
  expect(ids(node).some((id) => id.includes("translate"))).toBe(false);
});
