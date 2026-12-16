/** @jest-environment node */

import { firstAdditions, latestArticles } from "../latestArticles";

const page = (name: string) => ({
  key: `Start_Here/${name}.md`,
  title: "English menu title",
  markdown: `# ${name}\n\nThis is a long enough introduction to describe what the article is about.`,
});

test("keeps the first date through an exact rename and a re-add", () => {
  const dates = firstAdditions([
    "1704067200",
    "",
    "A\tsite/guides/Old.md",
    "1704153600",
    "R100\tsite/guides/Old.md\tsite/guides/New.md",
    "1704240000",
    "A\tsite/guides/New.md",
  ].join("\n"));
  expect(dates.get("site/guides/New.md")).toBe(1704067200);
});

test("uses the translation's own date and heading, including list-only introductions", () => {
  const intro = {
    ...page("Keys"),
    markdown: "# Tus llaves\n\n## Resumen\n\n- Aprende a guardar tus **llaves**.",
  };
  const dates = firstAdditions("1704067200\nA\tsite/Start_Here/Keys.md\n1704153600\nA\ttranslations/es/site/Start_Here/Keys.md");
  expect(latestArticles("es", [intro], dates)).toEqual([{
    href: "/es/start-here/keys",
    title: "Tus llaves",
    section: "Start Here",
    excerpt: "Aprende a guardar tus llaves.",
    added: "2024-01-02",
  }]);
  expect(latestArticles("fr", [intro], dates)).toEqual([]);
});

test("shows the four most recent distinct routable pages, including new uncatalogued titles", () => {
  const pages = [
    ...["One", "Two", "Three", "Four", "Five", "Five"].map(page),
    { ...page("Hidden"), key: "archive/Hidden.md" },
    { ...page("Other"), key: "tutorials/Other.md" },
    { ...page("Empty"), markdown: "" },
  ];
  const dates = new Map(pages.map((p, i) => ["site/" + p.key, 1704067200 + i]));
  const results = latestArticles("en", [...pages, page("Undated")], dates);
  expect(results.map(x => x.href)).toEqual([
    "/start-here/five", "/start-here/four", "/start-here/three", "/start-here/two",
  ]);
  expect(latestArticles("en", pages, new Map())).toEqual([]);
});
