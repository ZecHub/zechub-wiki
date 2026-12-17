import { unicodeSlugify } from "../unicodeSlug";

describe("unicodeSlugify", () => {
  it("keeps Latin behaviour identical to the old ASCII slug", () => {
    expect(unicodeSlugify("What is Zcash?")).toBe("what-is-zcash");
    expect(unicodeSlugify("  Sending + Receiving  ")).toBe("sending-and-receiving");
    expect(unicodeSlugify("Fees & Confirmations (2026)")).toBe("fees-confirmations-2026");
    expect(unicodeSlugify("C+d swaps")).toBe("c-and-d-swaps");
    expect(unicodeSlugify("---Already-Slugged---")).toBe("already-slugged");
  });

  // Regression: [^\w\s-] is ASCII-only in JS, so non-Latin words were deleted
  // outright ("Что такое Zcash" → "-zcash"; Persian headings → "").
  it("preserves Cyrillic, Greek, Arabic-script, Devanagari and CJK words", () => {
    expect(unicodeSlugify("Что такое Zcash")).toBe("что-такое-zcash");
    expect(unicodeSlugify("Τι είναι το Zcash")).toBe("τι-είναι-το-zcash");
    expect(unicodeSlugify("زکش چیست")).toBe("زکش-چیست");
    // Devanagari combines marks: matras (combining vowels) collapse onto their
    // consonant clusters — that is expected Unicode behaviour, not data loss.
    expect(unicodeSlugify("कैसे उपयोग करें")).toBe("कस-उपयग-कर");
    expect(unicodeSlugify("什么是 Zcash？")).toBe("什么是-zcash");
  });

  it("does not collide headings that differ only in non-Latin words", () => {
    const a = unicodeSlugify("Что такое Zcash");
    const b = unicodeSlugify("Что такое Zebra");
    expect(a).not.toBe(b);
  });

  it("never returns an empty slug for non-empty non-Latin text", () => {
    expect(unicodeSlugify("زکش چیست").length).toBeGreaterThan(0);
    expect(unicodeSlugify("什么是").length).toBeGreaterThan(0);
  });

  it("keeps digits and internal hyphens", () => {
    expect(unicodeSlugify("NU6.3 upgrade")).toBe("nu63-upgrade");
    expect(unicodeSlugify("Step 2 — Reload")).toBe("step-2-reload");
  });
});
