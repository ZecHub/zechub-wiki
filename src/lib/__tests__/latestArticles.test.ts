import {
  localizeLatestArticle,
  type LatestArticle,
} from "../latestArticles";

// Fixture-only suite: the manifest is generated at BUILD time and gitignored,
// so CI (jest without prebuild) must not read it. The generated artifact's
// shape is exercised by the build itself; localizeLatestArticle is pure and
// needs no manifest.
const baseEntry: LatestArticle = {
  path: "/zcash-tech/bonsai",
  title: "Bonsai, Explained Simply",
  section: "Zcash Tech",
  firstCommit: "2026-12-04",
  excerpt: "Every payment in a cryptocurrency includes a digital signature.",
  isNew: true,
  i18n: {
    it: {
      title: "Bonsai, spiegato in modo semplice",
      excerpt: "Ogni pagamento in criptovaluta include una firma digitale.",
    },
    // title-only locale: excerpt must fall back per field
    fr: { title: "Bonsai, expliqué simplement" },
    // excerpt-only locale: excerpt resolves, title and href stay English
    sw: { excerpt: "Bonzi ni mti wa kiafrika..." },
    // empty-string excerpt must fall back to English, never render blank
    de: { title: "Bonsai, einfach erklärt", excerpt: "" },
  },
};

describe("latestArticles localization", () => {
  it("localizes title, excerpt and href for a covered locale", () => {
    const out = localizeLatestArticle(baseEntry, "it");
    expect(out.title).toBe("Bonsai, spiegato in modo semplice");
    expect(out.excerpt).toBe(
      "Ogni pagamento in criptovaluta include una firma digitale.",
    );
    expect(out.href).toBe("/it/zcash-tech/bonsai");
  });

  it("falls back PER FIELD when a locale only overrides the title", () => {
    const out = localizeLatestArticle(baseEntry, "fr");
    expect(out.title).toBe("Bonsai, expliqué simplement");
    expect(out.excerpt).toBe(baseEntry.excerpt);
    expect(out.href).toBe("/fr/zcash-tech/bonsai");
  });

  it("resolves an excerpt-only override independently", () => {
    const out = localizeLatestArticle(baseEntry, "sw");
    expect(out.excerpt).toBe("Bonzi ni mti wa kiafrika...");
    expect(out.title).toBe(baseEntry.title);
    expect(out.href).toBe("/zcash-tech/bonsai");
  });

  it("never renders an empty localized excerpt — falls back to English", () => {
    const out = localizeLatestArticle(baseEntry, "de");
    expect(out.title).toBe("Bonsai, einfach erklärt");
    expect(out.excerpt).toBe(baseEntry.excerpt);
  });

  it("keeps English title AND unprefixed URL for untranslated pages", () => {
    const untranslated: LatestArticle = { ...baseEntry, i18n: undefined };
    const out = localizeLatestArticle(untranslated, "it");
    expect(out.title).toBe(baseEntry.title);
    expect(out.excerpt).toBe(baseEntry.excerpt);
    expect(out.href).toBe("/zcash-tech/bonsai");
  });

  it("is identity for English, missing data and undefined locale", () => {
    expect(localizeLatestArticle(baseEntry, "en").href).toBe(
      "/zcash-tech/bonsai",
    );
    expect(localizeLatestArticle(baseEntry, "en").title).toBe(baseEntry.title);
    // undefined locale (SSR/hydration edge) must never throw or prefix
    expect(localizeLatestArticle(baseEntry, undefined).href).toBe(
      "/zcash-tech/bonsai",
    );
  });
});
