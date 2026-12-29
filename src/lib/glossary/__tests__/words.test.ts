import { parseLibrary } from "../library";
import { routing } from "@/i18n/routing";
import spellings from "../spellings.json";
import { alignLibrary, formsFor } from "../words";

jest.mock("next-intl/routing", () => ({ defineRouting: (config: unknown) => config }));

const page = (sections: Record<string, [string, string][]>) =>
  Object.entries(sections)
    .map(([letter, rows]) => `## ${letter}\n\n| Term | Definition |\n|---|---|\n${rows.map(([t, d]) => `| ${t} | ${d} |`).join("\n")}\n`)
    .join("\n");

const english = parseLibrary(
  page({
    T: [["Transparent Address", "Fully public."], ["Turnstile", "Counts what goes in and out. [ZIP 209](https://zips.z.cash/zip-0209)"]],
    V: [["Viewing Key", "Lets you view."]],
    Z: [["Zebra", "A node."], ["Zerocash", "A paper."]],
  }),
);

describe("alignLibrary", () => {
  it("knows a translated entry by its place", () => {
    const german = parseLibrary(
      page({
        T: [["Transparente Adresse", "Öffentlich."], ["Drehkreuz", "Zählt. [ZIP 209](https://zips.z.cash/zip-0209)"]],
        V: [["Einsichtsschlüssel", "Nur lesen."]],
        Z: [["Zebra", "Ein Knoten."], ["Zerocash", "Ein Papier."]],
      }),
    );
    const words = alignLibrary(english, german);
    expect(words.get("Transparent Address")?.term).toBe("Transparente Adresse");
    expect(words.get("Turnstile")?.definition).toContain("Zählt.");
    expect(words.size).toBe(5);
  });

  it("rather says nothing than something wrong when a translation lags behind", () => {
    // "Turnstile" isn't translated yet, so the rows under T no longer line up.
    const late = parseLibrary(page({ T: [["Transparente Adresse", "Öffentlich."]], V: [["Einsichtsschlüssel", "Nur lesen."]], Z: [["Zerocash", "Ein Papier."]] }));
    const words = alignLibrary(english, late);
    expect([...words.keys()]).toEqual(["Viewing Key", "Zerocash"]);
  });

  it("leaves out a row whose links belong to another entry", () => {
    const mixedUp = parseLibrary(page({ T: [["Drehkreuz", "Zählt."], ["Transparente Adresse", "Öffentlich. [Mehr](https://example.com)"]] }));
    expect(alignLibrary(english, mixedUp).has("Turnstile")).toBe(false);
  });
});

describe("formsFor", () => {
  it("uses our own spellings in English", () => {
    const forms = formsFor("en", english, english);
    expect(forms["Transparent Address"]).toEqual(expect.arrayContaining(["transparent address", "t-address"]));
    // Too common to explain, or not in the Library.
    expect(forms.Wallet).toBeUndefined();
    expect(forms["Unified Address"]).toBeUndefined();
  });

  it("takes the translated name, the one in brackets and the English one", () => {
    const japanese = parseLibrary(page({ T: [["公開型アドレス（Transparent Address）", "公開。"], ["ターンスタイル（Turnstile）", "数える。[ZIP 209](https://zips.z.cash/zip-0209)"]] }));
    const forms = formsFor("ja", english, japanese);
    expect(forms["Transparent Address"]).toEqual(expect.arrayContaining(["公開型アドレス", "transparent address"]));
    expect(forms.Turnstile).toEqual(expect.arrayContaining(["ターンスタイル", "turnstile"]));
  });

  it("keeps names as names and makes ordinary words lower case", () => {
    const spanish = parseLibrary(page({ T: [["Dirección transparente", "Pública."], ["Torniquete", "Cuenta. [ZIP 209](https://zips.z.cash/zip-0209)"]], Z: [["Zebra", "Un nodo."], ["Zerocash", "Un artículo."]] }));
    const forms = formsFor("es", english, spanish);
    expect(forms.Turnstile).toContain("torniquete");
    expect(forms.Zebra).not.toContain("zebra");
  });

  it("doesn't take a name in brackets that belongs to another entry", () => {
    const arabic = parseLibrary(page({ Z: [["أصول محمية ZSA (Zerocash)", "رموز."], ["Zerocash", "ورقة."]] }));
    const both = parseLibrary(page({ Z: [["ZSA (Zcash Shielded Assets)", "Tokens."], ["Zerocash", "A paper."]] }));
    expect(formsFor("ar", both, arabic)["ZSA (Zcash Shielded Assets)"]).not.toContain("Zerocash");
  });
});

it("explains nothing where the translated entry says something else", () => {
  // The Ewe entry for "Deshielding" says "put into hiding".
  const library = [{ letter: "D", term: "Deshielding", definition: "Out of the pool." }];
  expect(formsFor("de", library, library).Deshielding).toBeDefined();
  expect(formsFor("ee", library, library).Deshielding).toBeUndefined();
});

describe("spellings.json", () => {
  it("only names languages of the site and entries that we explain", () => {
    const everything = Object.keys(spellings.es).concat(Object.values(spellings).flatMap(Object.keys));
    const library = everything.map((term) => ({ letter: "A", term, definition: "x" }));
    const known = Object.keys(formsFor("en", library, library));
    expect([...new Set(everything)].filter((entry) => !known.includes(entry))).toEqual([]);
    expect(Object.keys(spellings).filter((locale) => !routing.locales.includes(locale as (typeof routing.locales)[number]))).toEqual([]);
  });
});

it("starts to explain a word on the day the Library has it", () => {
  const library = (...terms: string[]) => terms.map((term) => ({ letter: "N", term, definition: "New." }));
  expect(formsFor("en", library("NU7"), library("NU7"))).toEqual({ NU7: ["NU7"] });
  const later = library("NU7", "NU8", "Note commitment tree");
  expect(formsFor("en", later, later)).toEqual({ NU7: ["NU7"], NU8: ["NU8"], "Note commitment tree": ["note commitment tree"] });
});
