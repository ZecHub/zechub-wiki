import { menuLabelFor } from "@/lib/menuLabel";

// helpers.ts pulls in the server-only content fetcher; menuLabelFor only needs getName.
jest.mock("@/lib/authAndFetch", () => ({}));

const item = "site/Using_Zcash/DEX";
const key = "Using_Zcash/DEX.md";
const yoruba = "Àwọn Pẹpẹ Pàṣípààrọ̀ Aláìní Olùṣàkóso Àárín";
const english = "Decentralised Exchanges on Zcash and Other Chains";

describe("menuLabelFor", () => {
  it("keeps a translated title longer than 36 characters", () => {
    expect(yoruba.length).toBeGreaterThan(36);
    expect(menuLabelFor(item, { [key]: yoruba }, { [key]: english })).toBe(yoruba);
  });

  it("still shortens a long English title to the filename label", () => {
    expect(menuLabelFor(item, { [key]: english }, { [key]: english })).toBe("DEX");
  });

  it("shortens a long untranslated title on a localized page", () => {
    expect(menuLabelFor(item, {}, { [key]: english })).toBe("DEX");
  });

  it("keeps short titles as they are", () => {
    expect(menuLabelFor(item, { [key]: "DEX Yoruba" }, { [key]: "DEX" })).toBe("DEX Yoruba");
  });

  it("keeps the short NU8 trail label even when translated", () => {
    const nu8 = "site/Zcash_Tech/NU8";
    expect(menuLabelFor(nu8, { "Zcash_Tech/NU8.md": "NU8, Ti Ṣàlàyé Lọ́nà Rọrùn Fún Gbogbo Ènìyàn" }, {})).toBe("NU8");
  });
});
