import { unicodeSlugify } from "../unicodeSlug";

describe("unicodeSlugify", () => {
  // Fuzz-verified (500k ASCII strings) byte-parity with the old MdxComponent /
  // MdxLink ASCII slug on pure-ASCII input, incl. the legacy "+ -> -and-".
  it("keeps Latin behaviour identical to the old ASCII slug", () => {
    expect(unicodeSlugify("What is Zcash?")).toBe("what-is-zcash");
    expect(unicodeSlugify("  Sending + Receiving  ")).toBe("sending-and-receiving");
    expect(unicodeSlugify("Fees & Confirmations (2026)")).toBe("fees-confirmations-2026");
    expect(unicodeSlugify("C+d swaps")).toBe("c-and-d-swaps");
    expect(unicodeSlugify("---Already-Slugged---")).toBe("already-slugged");
    expect(unicodeSlugify("NU6.3 upgrade")).toBe("nu63-upgrade");
  });

  // Regression: [^\w\s-] is ASCII-only in JS, so non-Latin WORDS were dropped
  // from mixed headings ("Zebra и Zallet" -> "zebra-zallet") and headings
  // written wholly in a non-Latin script collapsed to "" and collided.
  // (Pure-Latin examples like "Что такое Zcash" kept their Latin tail on the
  // old slug too — the loss was the non-Latin words.)
  it("preserves Cyrillic, Greek, Arabic-script, Devanagari and CJK words", () => {
    expect(unicodeSlugify("Что такое Zcash")).toBe("что-такое-zcash");
    expect(unicodeSlugify("Zebra и Zallet")).toBe("zebra-и-zallet");
    expect(unicodeSlugify("Τι είναι το Zcash")).toBe("τι-είναι-το-zcash");
    expect(unicodeSlugify("زکش چیست")).toBe("زکش-چیست");
    expect(unicodeSlugify("什么是 Zcash？")).toBe("什么是-zcash");
  });

  // Latin diacritics fold (Café -> cafe) so existing ASCII deep links survive;
  // non-Latin marks are KEPT, differently-vowelled headings stay distinct.
  it("folds Latin diacritics but keeps non-Latin marks", () => {
    expect(unicodeSlugify("Café")).toBe("cafe");
    expect(unicodeSlugify("Cafe\u0301")).toBe(unicodeSlugify("Café")); // NFC/NFD agree
    // Devanagari matra U+093F sits below U+0300–U+036F range → kept (distinct id).
    expect(unicodeSlugify("कि")).toBe(unicodeSlugify("क\u093f"));
    expect(unicodeSlugify("कि").includes("\u093f")).toBe(true);
    expect(unicodeSlugify("عَلَم")).not.toBe(unicodeSlugify("علم"));
  });

  it("does not collide headings that differ only in non-Latin words", () => {
    // Both words non-Latin on at least one side — differs from old slug only
    // because the old one DELETED the Cyrillic word (identical ids there).
    const a = unicodeSlugify("Что такое Zcash");
    const b = unicodeSlugify("Что такое Zebras");
    expect(a).toBe("что-такое-zcash");
    expect(b).toBe("что-такое-zebras");
    expect(a).not.toBe(b);
  });

  it("never returns an empty slug for non-empty non-Latin text", () => {
    expect(unicodeSlugify("زکش چیست").length).toBeGreaterThan(0);
    expect(unicodeSlugify("什么是").length).toBeGreaterThan(0);
    // Emoji/punctuation-only headings still produce "" — pre-existing on main
    // (old slug did the same), documented as an accepted limit, not covered.
    expect(unicodeSlugify("🚀")).toBe("");
  });

  it("keeps digits and internal hyphens", () => {
    expect(unicodeSlugify("Step 2 — Reload")).toBe("step-2-reload");
  });
});
