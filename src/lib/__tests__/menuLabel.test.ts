import { menuLabelFor } from "@/lib/menuLabel";
import { getSideMenuLabel } from "@/lib/sideMenuLabel";

jest.mock("@/lib/authAndFetch", () => ({}));

const item = "site/guides/Long_Title";
const key = "guides/Long_Title.md";
const russian = "Доказательства с нулевым разглашением и системы с выходами-приманками";

describe("shared sidebar label policy", () => {
  it("keeps a 36-character title and falls back to the filename at 37", () => {
    expect(menuLabelFor(item, { [key]: "x".repeat(36) })).toBe("x".repeat(36));
    expect(menuLabelFor(item, { [key]: "x".repeat(37) })).toBe("Long Title");
  });
  it("applies the same length rule to the English manifest fallback", () => {
    expect(menuLabelFor(item, {}, { [key]: "English title" })).toBe("English title");
    expect(menuLabelFor(item, {}, { [key]: "A long English title over the thirty-six character limit" })).toBe("Long Title");
  });
  it.each(["en", "ar", "ja", "it", "fr", undefined])("retains the shared policy outside Russian (%s)", (locale) => {
    expect(getSideMenuLabel(item, { [key]: "x".repeat(37) }, {}, locale)).toBe("Long Title");
    expect(getSideMenuLabel(item, { [key]: "Short title" }, {}, locale)).toBe("Short title");
  });
  it("keeps the original duplicate-Basics correction", () => {
    expect(menuLabelFor("site/Start_Here/ZEC_Use_Cases", {}, { "Start_Here/ZEC_Use_Cases.md": "Zcash Basics" })).toBe("ZEC Use Cases");
  });
});

describe("Russian sidebar titles", () => {
  it("retains the reviewed Russian title above 36 characters only for ru", () => {
    expect(getSideMenuLabel(item, { [key]: russian }, {}, "ru")).toBe(russian);
    expect(menuLabelFor(item, { [key]: russian })).toBe("Long Title");
  });
  it.each([undefined, "", "   "])("uses English for an absent/blank Russian title (%s)", (title) => {
    const titles: Record<string, string> = title === undefined ? {} : { [key]: title };
    expect(getSideMenuLabel(item, titles, { [key]: "English fallback" }, "ru")).toBe("English fallback");
  });
  it("trims a Russian title and uses the filename only when no title exists", () => {
    expect(getSideMenuLabel(item, { [key]: "  Русский заголовок  " }, {}, "ru")).toBe("Русский заголовок");
    expect(getSideMenuLabel(item, {}, {}, "ru")).toBe("Long Title");
  });
  it("does not replace a Russian title with the duplicate English H1 workaround", () => {
    expect(getSideMenuLabel("site/Start_Here/ZEC_Use_Cases", { "Start_Here/ZEC_Use_Cases.md": "Сценарии использования ZEC" }, { "Start_Here/ZEC_Use_Cases.md": "Zcash Basics" }, "ru")).toBe("Сценарии использования ZEC");
  });
});
