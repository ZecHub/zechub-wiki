import {
  buildLanguageProfile,
  buildTrigrams,
  countScripts,
  detectExact,
  detectHybrid,
  detectScript,
  detectStopword,
  detectTrigram,
  normalizeForLanguage,
  toFinding,
} from "../translationLanguage";

const englishTexts = [
  "The wallet supports sending and receiving Zcash privately with shielded transactions.",
  "This feature lets you view your transaction history and balance.",
  "You can use the wallet to make payments with shielded transactions.",
  "The address book saves the addresses you use most often for later payments.",
];

const germanTexts = [
  "Die Wallet unterstützt das Senden und Empfangen von Zcash privat mit abgeschirmten Transaktionen.",
  "Diese Funktion zeigt dir deine Transaktionshistorie und deinen Kontostand.",
  "Du kannst mit der Wallet Zahlungen mit abgeschirmten Transaktionen senden.",
  "Das Adressbuch speichert die Adressen, die du am häufigsten für spätere Zahlungen verwendest.",
];

const englishText = englishTexts[0];
const germanText = germanTexts[0];
const arabicText = "تدعم المحفظة إرسال واستقبال زيكاش بشكل خاص.";

const englishProfile = buildLanguageProfile("en", englishTexts);
const germanProfile = buildLanguageProfile("de", germanTexts);

describe("translationLanguage", () => {
  it("counts scripts and ignores punctuation", () => {
    const counts = countScripts("Zcash — مرحبا 123");
    expect(counts.totalLetters).toBeGreaterThan(0);
    expect(counts.counts.Latin).toBeGreaterThan(0);
    expect(counts.counts.Arabic).toBeGreaterThan(0);
  });

  it("normalizes markdown, urls, and punctuation", () => {
    expect(
      normalizeForLanguage(
        "**Wallet** – see [Viewing Keys](https://example.com) and `ZEC`.",
      ),
    ).toBe("wallet see viewing keys and zec");
  });

  it("flags an exact English definition", () => {
    const result = detectExact({
      locale: "de",
      text: englishText,
      englishText,
    });
    expect(result.exactEnglish).toBe(true);
    expect(result.probability).toBe(1);
  });

  it("flags Latin text in a non-Latin locale", () => {
    const result = detectScript({
      locale: "ar",
      text: englishText,
      englishText,
    });
    expect(result.probability).toBeGreaterThanOrEqual(0.95);
    expect(result.latinRatio).toBeGreaterThan(0.9);
  });

  it("does not flag Arabic text in an Arabic locale", () => {
    const result = detectScript({
      locale: "ar",
      text: arabicText,
    });
    expect(result.probability).toBeLessThan(0.2);
    expect(result.scriptRatio).toBeGreaterThan(0.9);
  });

  it("gets no script signal for Latin-script locales", () => {
    const result = detectScript({
      locale: "yo",
      text: englishText,
      englishText,
    });
    expect(result.probability).toBe(0);
    expect(result.reasons).toHaveLength(0);
  });

  it("uses English function words to flag an English fallback", () => {
    const result = detectStopword({
      locale: "de",
      text: englishText,
      englishText,
      profile: germanProfile,
    });
    expect(result.probability).toBeGreaterThan(0.8);
    expect(result.englishStopwordRatio).toBeGreaterThan(
      result.localeStopwordRatio,
    );
  });

  it("does not flag German text as English", () => {
    const result = detectStopword({
      locale: "de",
      text: germanText,
      englishText,
      profile: germanProfile,
    });
    expect(result.probability).toBeLessThan(0.4);
    expect(result.localeStopwordRatio).toBeGreaterThan(
      result.englishStopwordRatio,
    );
  });

  it("compares character trigrams against English and locale profiles", () => {
    const englishResult = detectTrigram({
      locale: "de",
      text: englishText,
      englishText,
      profile: germanProfile,
      englishProfile,
    });
    expect(englishResult.englishSimilarity).toBeGreaterThan(
      englishResult.localeSimilarity,
    );
    expect(englishResult.probability).toBeGreaterThan(0.7);

    const germanResult = detectTrigram({
      locale: "de",
      text: germanText,
      englishText,
      profile: germanProfile,
      englishProfile,
    });
    expect(germanResult.localeSimilarity).toBeGreaterThan(
      germanResult.englishSimilarity,
    );
    expect(germanResult.probability).toBeLessThan(0.4);
  });

  it("builds non-empty trigram maps", () => {
    const trigrams = buildTrigrams(englishText);
    expect(trigrams.size).toBeGreaterThan(20);
    expect(trigrams.has(" th")).toBe(true);
  });

  it("combines detectors into a high-confidence finding", () => {
    const result = detectHybrid({
      locale: "de",
      text: englishText,
      englishText,
      profile: germanProfile,
      englishProfile,
    });
    expect(result.probability).toBeGreaterThanOrEqual(0.8);

    const finding = toFinding(
      {
        locale: "de",
        text: englishText,
        englishText,
        profile: germanProfile,
        englishProfile,
        path: "wallets.filterInfo.items.Features.Shielded Transactions",
        category: "Features",
        label: "Shielded Transactions",
      },
      "hybrid",
    );
    expect(finding.verdict).toBe("untranslated");
    expect(finding.category).toBe("Features");
  });

  it("leaves a translated entry unflagged", () => {
    const result = detectHybrid({
      locale: "de",
      text: germanText,
      englishText,
      profile: germanProfile,
      englishProfile,
    });
    expect(result.probability).toBeLessThan(0.5);
  });

  it("does not review a weak signal without supporting reasons", () => {
    const result = detectStopword({
      locale: "de",
      text: "Zcash wallet",
      englishText: "Zcash wallet",
      profile: germanProfile,
    });
    expect(result.probability).toBe(0.5);
    expect(result.reasons).toHaveLength(0);

    const finding = toFinding(
      {
        locale: "de",
        text: "Zcash wallet",
        englishText: "Zcash wallet",
        profile: germanProfile,
        englishProfile,
        path: "wallets.filterInfo.items.Features.Zcash",
      },
      "stopword",
    );
    expect(finding.verdict).toBe("translated");
  });
});
