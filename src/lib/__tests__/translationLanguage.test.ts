import { readdirSync } from "node:fs";
import { join } from "node:path";
import {
  buildLanguageProfile,
  buildTrigrams,
  countScripts,
  detectExact,
  detectHybrid,
  detectScript,
  detectStopword,
  detectTrigram,
  expectedScriptsForLocale,
  normalizeForLanguage,
  toFinding,
  type ScriptName,
} from "../translationLanguage";

const dictionaryLocales = readdirSync(join(process.cwd(), "dictionaries"))
  .filter((file) => file.endsWith(".json"))
  .map((file) => file.replace(/\.json$/, ""))
  .sort();

const englishLocale = "en";
const latinLocales = dictionaryLocales.filter((locale) =>
  expectedScriptsForLocale(locale).includes("Latin"),
);
const latinLocale = latinLocales.find(
  (locale) =>
    locale !== englishLocale &&
    buildLanguageProfile(locale, []).stopwords.size > 0,
)!;
const latinStopwords = Array.from(
  buildLanguageProfile(latinLocale, []).stopwords,
);
const localizedTexts = [
  latinStopwords.slice(0, 10).join(" "),
  [...latinStopwords.slice(5), ...latinStopwords.slice(0, 5)].join(" "),
];
const localizedText = localizedTexts[0];

const englishTexts = [
  "The wallet supports sending and receiving Zcash privately with shielded transactions.",
  "This feature lets you view your transaction history and balance.",
  "You can use the wallet to make payments with shielded transactions.",
  "The address book saves the addresses you use most often for later payments.",
];
const englishText = englishTexts[0];

const scriptSamples: Partial<Record<ScriptName, string>> = {
  Arabic: "تدعم المحفظة إرسال واستقبال زيكاش بشكل خاص.",
  Cyrillic: "Кошелек поддерживает отправку и получение Zcash.",
  Greek: "Το πορτοφόλι υποστηρίζει αποστολή και λήψη Zcash.",
  Devanagari: "वॉलेट Zcash भेजने और प्राप्त करने का समर्थन करता है।",
  Han: "钱包支持发送和接收 Zcash。",
  Hiragana: "ウォレットは Zcash を送受信できます。",
  Katakana: "ウォレットは Zcash を送受信できます。",
  Hangul: "지갑은 Zcash를 보내고 받을 수 있습니다.",
};

const nonLatinCase = dictionaryLocales
  .map((locale) => {
    const scripts = expectedScriptsForLocale(locale);
    if (scripts.includes("Latin")) return null;
    const text = scripts
      .map((script) => scriptSamples[script])
      .find((sample): sample is string => Boolean(sample));
    return text ? { locale, text } : null;
  })
  .find((item): item is { locale: string; text: string } => item !== null)!;

const latinProfile = buildLanguageProfile(latinLocale, localizedTexts);
const englishProfile = buildLanguageProfile(englishLocale, englishTexts);

describe("translationLanguage", () => {
  it("derives an expected script profile for every dictionary locale", () => {
    for (const locale of dictionaryLocales) {
      expect(expectedScriptsForLocale(locale).length).toBeGreaterThan(0);
    }
  });

  it("counts scripts and ignores punctuation", () => {
    const counts = countScripts(
      `Zcash — ${scriptSamples.Arabic ?? ""} 123`,
    );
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
      locale: latinLocale,
      text: englishText,
      englishText,
    });
    expect(result.exactEnglish).toBe(true);
    expect(result.probability).toBe(1);
  });

  it("flags Latin text in a non-Latin locale", () => {
    const result = detectScript({
      locale: nonLatinCase.locale,
      text: englishText,
      englishText,
    });
    expect(result.probability).toBeGreaterThanOrEqual(0.95);
    expect(result.latinRatio).toBeGreaterThan(0.9);
  });

  it("does not flag localized text in its own script", () => {
    const result = detectScript({
      locale: nonLatinCase.locale,
      text: nonLatinCase.text,
    });
    expect(result.probability).toBeLessThan(0.2);
    expect(result.scriptRatio).toBeGreaterThan(0.9);
  });

  it("gets no script signal for any Latin-script locale", () => {
    for (const locale of latinLocales) {
      const result = detectScript({
        locale,
        text: englishText,
        englishText,
      });
      expect(result.probability).toBe(0);
      expect(result.reasons).toHaveLength(0);
    }
  });

  it("uses English function words to flag an English fallback", () => {
    const result = detectStopword({
      locale: latinLocale,
      text: englishText,
      englishText,
      profile: latinProfile,
    });
    expect(result.probability).toBeGreaterThan(0.8);
    expect(result.englishStopwordRatio).toBeGreaterThan(
      result.localeStopwordRatio,
    );
  });

  it("does not flag localized text as English", () => {
    const result = detectStopword({
      locale: latinLocale,
      text: localizedText,
      englishText,
      profile: latinProfile,
    });
    expect(result.probability).toBeLessThan(0.4);
    expect(result.localeStopwordRatio).toBeGreaterThan(
      result.englishStopwordRatio,
    );
  });

  it("compares character trigrams against English and locale profiles", () => {
    const englishResult = detectTrigram({
      locale: latinLocale,
      text: englishText,
      englishText,
      profile: latinProfile,
      englishProfile,
    });
    expect(englishResult.englishSimilarity).toBeGreaterThan(
      englishResult.localeSimilarity,
    );
    expect(englishResult.probability).toBeGreaterThan(0.7);

    const localizedResult = detectTrigram({
      locale: latinLocale,
      text: localizedText,
      englishText,
      profile: latinProfile,
      englishProfile,
    });
    expect(localizedResult.localeSimilarity).toBeGreaterThan(
      localizedResult.englishSimilarity,
    );
    expect(localizedResult.probability).toBeLessThan(0.4);
  });

  it("builds non-empty trigram maps", () => {
    const trigrams = buildTrigrams(englishText);
    expect(trigrams.size).toBeGreaterThan(20);
    expect(trigrams.has(" th")).toBe(true);
  });

  it("combines detectors into a high-confidence finding", () => {
    const result = detectHybrid({
      locale: latinLocale,
      text: englishText,
      englishText,
      profile: latinProfile,
      englishProfile,
    });
    expect(result.probability).toBeGreaterThanOrEqual(0.8);

    const finding = toFinding(
      {
        locale: latinLocale,
        text: englishText,
        englishText,
        profile: latinProfile,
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
      locale: latinLocale,
      text: localizedText,
      englishText,
      profile: latinProfile,
      englishProfile,
    });
    expect(result.probability).toBeLessThan(0.5);
  });

  it("does not review a weak signal without supporting reasons", () => {
    const result = detectStopword({
      locale: latinLocale,
      text: "Zcash wallet",
      englishText: "Zcash wallet",
      profile: latinProfile,
    });
    expect(result.probability).toBe(0.5);
    expect(result.reasons).toHaveLength(0);

    const finding = toFinding(
      {
        locale: latinLocale,
        text: "Zcash wallet",
        englishText: "Zcash wallet",
        profile: latinProfile,
        englishProfile,
        path: "wallets.filterInfo.items.Features.Zcash",
      },
      "stopword",
    );
    expect(finding.verdict).toBe("translated");
  });
});
