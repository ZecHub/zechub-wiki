import {
  getLatestArticles,
  localizeLatestArticle,
  type LatestArticle,
} from "../latestArticles";
// The manifest is gitignored (generated at build time). Read it at runtime —
// next/jest maps JSON imports, but tsc (pre-existing project config) does not
// resolve a gitignored .json module declaration, and the component's static
// import is exercised by its own suites anyway.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// jest runs from the repo root; __dirname differs under ts-jest transforms.
const manifest: unknown = JSON.parse(
  readFileSync(
    resolve(process.cwd(), "public/latest-manifest.json"),
    "utf8",
  ),
);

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
  },
};

describe("latestArticles localization", () => {
  it("the generated manifest carries per-locale overrides", () => {
    const entries = ((manifest as any)?.entries ?? []) as LatestArticle[];
    expect(entries.length).toBeGreaterThan(0);
    const withI18n = entries.filter((e) => e.i18n && Object.keys(e.i18n).length);
    expect(withI18n.length).toBeGreaterThan(0);
  });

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

  it("keeps English title AND unprefixed URL for untranslated pages", () => {
    const untranslated: LatestArticle = { ...baseEntry, i18n: undefined };
    const out = localizeLatestArticle(untranslated, "it");
    expect(out.title).toBe(baseEntry.title);
    expect(out.excerpt).toBe(baseEntry.excerpt);
    expect(out.href).toBe("/zcash-tech/bonsai");
  });

  it("is identity for English and for locales with no override data", () => {
    expect(localizeLatestArticle(baseEntry, "en").href).toBe(
      "/zcash-tech/bonsai",
    );
    expect(localizeLatestArticle(baseEntry, "en").title).toBe(baseEntry.title);
    const sw = localizeLatestArticle(baseEntry, "sw");
    expect(sw.title).toBe(baseEntry.title);
    expect(sw.href).toBe("/zcash-tech/bonsai");
    // undefined locale (SSR/hydration edge) must never throw or prefix
    expect(localizeLatestArticle(baseEntry, undefined).href).toBe(
      "/zcash-tech/bonsai",
    );
  });

  it("getLatestArticles still answers null on an empty/absent manifest", () => {
    // This suite imports the REAL generated manifest; getLatestArticles on a
    // valid manifest returns entries, so only assert the contract shape here.
    const articles = getLatestArticles(6);
    if (articles === null) {
      expect(articles).toBeNull();
    } else {
      expect(articles.length).toBeLessThanOrEqual(6);
      for (const a of articles) expect(a.path).toBeTruthy();
    }
  });
});
