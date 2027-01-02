import { makeGlossary } from "../glossary";

jest.mock("next-intl/routing", () => ({ defineRouting: (config: unknown) => config }));

const page = (title: string, term: string, definition: string) => `# ${title}\n\n## Z\n\n| a | b |\n|---|---|\n| ${term} | ${definition} |\n`;

it("explains in the reader's language, under the name the Library has there", () => {
  const glossary = makeGlossary("de", page("Zcash Library", "Zebra", "The full node."), page("Zcash Bibliothek", "Zebra (Node)", "Der Full Node."));
  expect(glossary.name).toBe("Zcash Bibliothek");
  expect(glossary.find("Starte Zebra.")).toEqual([{ id: "Zebra", start: 7, end: 12 }]);
  expect(glossary.cards.Zebra).toEqual({ term: "Zebra (Node)", definition: "Der Full Node.", href: "/de/glossary-and-faqs/zcash-library#z" });
});

it("has no language in the address of the English Library, as everywhere on the wiki", () => {
  const library = page("Zcash Library", "Zebra", "The full node.");
  expect(makeGlossary("en", library, library).cards.Zebra.href).toBe("/glossary-and-faqs/zcash-library#z");
});

it("doesn't offer a word whose entry holds nothing but links", () => {
  const library = page("Zcash Library", "Zebra", "[One](https://one.example) / [Two](https://two.example)");
  const glossary = makeGlossary("en", library, library);
  expect(glossary.cards).toEqual({});
  expect(glossary.find("Run Zebra.")).toEqual([]);
});
