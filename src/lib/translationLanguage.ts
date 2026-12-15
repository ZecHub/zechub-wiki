export type ScriptName =
  | "Latin"
  | "Arabic"
  | "Cyrillic"
  | "Greek"
  | "Devanagari"
  | "Han"
  | "Hiragana"
  | "Katakana"
  | "Hangul"
  | "Other";

export type DetectorName = "exact" | "script" | "stopword" | "trigram" | "hybrid";

export const DETECTOR_NAMES: DetectorName[] = [
  "exact",
  "script",
  "stopword",
  "trigram",
  "hybrid",
];

export interface ScriptCounts {
  totalLetters: number;
  counts: Record<ScriptName, number>;
}

export interface LanguageProfile {
  locale: string;
  expectedScripts: ScriptName[];
  stopwords: Set<string>;
  trigrams: Map<string, number>;
  trigramNorm: number;
}

export interface DetectorResult {
  detector: DetectorName;
  probability: number;
  reasons: string[];
  exactEnglish: boolean;
  scriptRatio: number;
  latinRatio: number;
  englishStopwordRatio: number;
  localeStopwordRatio: number;
  englishSimilarity: number;
  localeSimilarity: number;
}

export interface TranslationFinding extends DetectorResult {
  locale: string;
  path: string;
  category?: string;
  label?: string;
  text: string;
  englishText?: string;
  excerpt: string;
  verdict: "untranslated" | "review" | "translated";
}

export interface DetectInput {
  locale: string;
  text: string;
  englishText?: string;
  profile?: LanguageProfile;
  englishProfile?: LanguageProfile;
}

const SCRIPT_CHECKS: [ScriptName, RegExp][] = [
  ["Latin", /\p{Script=Latin}/u],
  ["Arabic", /\p{Script=Arabic}/u],
  ["Cyrillic", /\p{Script=Cyrillic}/u],
  ["Greek", /\p{Script=Greek}/u],
  ["Devanagari", /\p{Script=Devanagari}/u],
  ["Han", /\p{Script=Han}/u],
  ["Hiragana", /\p{Script=Hiragana}/u],
  ["Katakana", /\p{Script=Katakana}/u],
  ["Hangul", /\p{Script=Hangul}/u],
];

const emptyScriptCounts = (): Record<ScriptName, number> => ({
  Latin: 0,
  Arabic: 0,
  Cyrillic: 0,
  Greek: 0,
  Devanagari: 0,
  Han: 0,
  Hiragana: 0,
  Katakana: 0,
  Hangul: 0,
  Other: 0,
});

const SCRIPTS_BY_UNICODE: Record<string, ScriptName[]> = {
  Latn: ["Latin"],
  Arab: ["Arabic"],
  Cyrl: ["Cyrillic"],
  Grek: ["Greek"],
  Deva: ["Devanagari"],
  Jpan: ["Han", "Hiragana", "Katakana"],
  Kore: ["Hangul", "Han"],
  Hans: ["Han"],
  Hant: ["Han"],
};

const expectedScriptsCache = new Map<string, ScriptName[]>();

export function expectedScriptsForLocale(locale: string): ScriptName[] {
  const cached = expectedScriptsCache.get(locale);
  if (cached) return cached;

  let scripts: ScriptName[] = ["Latin"];
  try {
    const script = new Intl.Locale(locale).maximize().script;
    scripts = (script && SCRIPTS_BY_UNICODE[script]) || ["Latin"];
  } catch {
    scripts = ["Latin"];
  }
  expectedScriptsCache.set(locale, scripts);
  return scripts;
}

const ENGLISH_STOPWORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "can",
  "for",
  "from",
  "has",
  "have",
  "in",
  "is",
  "it",
  "its",
  "not",
  "of",
  "on",
  "or",
  "that",
  "the",
  "their",
  "this",
  "to",
  "was",
  "with",
  "you",
  "your",
]);

const LATIN_LOCALE_STOPWORDS: Record<string, string[]> = {
  de: [
    "aber",
    "als",
    "auch",
    "auf",
    "aus",
    "bei",
    "das",
    "dem",
    "den",
    "der",
    "des",
    "die",
    "ein",
    "eine",
    "einer",
    "für",
    "hat",
    "im",
    "ist",
    "kann",
    "mit",
    "nicht",
    "oder",
    "sich",
    "sie",
    "und",
    "von",
    "wird",
    "zu",
  ],
  es: [
    "al",
    "como",
    "con",
    "de",
    "del",
    "el",
    "en",
    "es",
    "esta",
    "este",
    "la",
    "las",
    "los",
    "más",
    "no",
    "o",
    "para",
    "pero",
    "por",
    "que",
    "se",
    "sin",
    "su",
    "un",
    "una",
    "y",
  ],
  fr: [
    "au",
    "aux",
    "avec",
    "ce",
    "ces",
    "dans",
    "de",
    "des",
    "du",
    "en",
    "est",
    "et",
    "la",
    "le",
    "les",
    "ne",
    "ou",
    "par",
    "pas",
    "pour",
    "que",
    "qui",
    "se",
    "sur",
    "un",
    "une",
  ],
  it: [
    "a",
    "al",
    "alla",
    "che",
    "con",
    "da",
    "dei",
    "del",
    "della",
    "di",
    "e",
    "è",
    "gli",
    "i",
    "il",
    "in",
    "la",
    "le",
    "lo",
    "non",
    "o",
    "per",
    "più",
    "sono",
    "su",
    "un",
    "una",
  ],
  pt: [
    "a",
    "ao",
    "aos",
    "as",
    "com",
    "como",
    "da",
    "das",
    "de",
    "do",
    "dos",
    "e",
    "é",
    "em",
    "na",
    "não",
    "no",
    "o",
    "os",
    "ou",
    "para",
    "por",
    "que",
    "se",
    "um",
    "uma",
  ],
  id: [
    "adalah",
    "atau",
    "dan",
    "dari",
    "dengan",
    "di",
    "ini",
    "itu",
    "ke",
    "pada",
    "tidak",
    "untuk",
    "yang",
  ],
  sw: [
    "au",
    "hii",
    "hiyo",
    "kama",
    "kwa",
    "katika",
    "lakini",
    "na",
    "ni",
    "unaweza",
    "wa",
    "ya",
    "za",
  ],
  tr: [
    "bir",
    "bu",
    "da",
    "de",
    "daha",
    "için",
    "ile",
    "olan",
    "olarak",
    "ve",
    "veya",
    "çok",
  ],
  yo: [
    "ati",
    "awọn",
    "bụ",
    "fun",
    "jẹ",
    "kii",
    "le",
    "lori",
    "ni",
    "nke",
    "pẹlu",
    "si",
    "ti",
  ],
  ig: [
    "bụ",
    "ha",
    "ma",
    "maka",
    "na",
    "nke",
    "nwere",
    "site",
    "ya",
  ],
  ak: ["a", "bi", "ma", "mu", "na", "ne", "no", "sɛ", "wɔ", "yɛ"],
  ee: ["be", "kple", "la", "le", "na", "nye", "si", "wo", "ɖe"],
  ha: ["a", "da", "don", "ga", "ko", "na", "wanda", "yana", "za"],
};

export function normalizeForLanguage(text: string): string {
  return text
    .normalize("NFC")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[*_`#>~|]/g, " ")
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function tokenizeWords(text: string): string[] {
  return normalizeForLanguage(text)
    .split(/[^\p{L}'-]+/u)
    .filter(Boolean);
}

export function countScripts(text: string): ScriptCounts {
  const counts = emptyScriptCounts();
  let totalLetters = 0;

  for (const char of text.normalize("NFC")) {
    if (!/\p{L}/u.test(char)) continue;
    totalLetters += 1;
    let matched = false;
    for (const [name, pattern] of SCRIPT_CHECKS) {
      if (pattern.test(char)) {
        counts[name] += 1;
        matched = true;
        break;
      }
    }
    if (!matched) counts.Other += 1;
  }

  return { totalLetters, counts };
}

export function buildTrigrams(text: string): Map<string, number> {
  const trigrams = new Map<string, number>();
  const words = normalizeForLanguage(text).match(/\p{L}+/gu) ?? [];

  for (const word of words) {
    const padded = ` ${word} `;
    for (let index = 0; index <= padded.length - 3; index += 1) {
      const trigram = padded.slice(index, index + 3);
      trigrams.set(trigram, (trigrams.get(trigram) ?? 0) + 1);
    }
  }

  return trigrams;
}

const trigramNorm = (trigrams: Map<string, number>) => {
  let sum = 0;
  for (const count of trigrams.values()) sum += count * count;
  return Math.sqrt(sum);
};

const cosineSimilarity = (
  left: Map<string, number>,
  right: Map<string, number>,
) => {
  if (left.size === 0 || right.size === 0) return 0;
  const [small, large] = left.size <= right.size ? [left, right] : [right, left];
  let dot = 0;
  for (const [key, count] of small) {
    const other = large.get(key);
    if (other) dot += count * other;
  }
  const norm = trigramNorm(left) * trigramNorm(right);
  return norm === 0 ? 0 : dot / norm;
};

export function buildLanguageProfile(
  locale: string,
  texts: string[],
): LanguageProfile {
  const trigrams = new Map<string, number>();
  for (const text of texts) {
    for (const [trigram, count] of buildTrigrams(text)) {
      trigrams.set(trigram, (trigrams.get(trigram) ?? 0) + count);
    }
  }

  return {
    locale,
    expectedScripts: expectedScriptsForLocale(locale),
    stopwords: new Set(LATIN_LOCALE_STOPWORDS[locale] ?? []),
    trigrams,
    trigramNorm: trigramNorm(trigrams),
  };
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

const emptyResult = (detector: DetectorName): DetectorResult => ({
  detector,
  probability: 0,
  reasons: [],
  exactEnglish: false,
  scriptRatio: 0,
  latinRatio: 0,
  englishStopwordRatio: 0,
  localeStopwordRatio: 0,
  englishSimilarity: 0,
  localeSimilarity: 0,
});

export function detectExact(input: DetectInput): DetectorResult {
  const result = emptyResult("exact");
  if (!input.englishText) return result;

  const text = normalizeForLanguage(input.text);
  const english = normalizeForLanguage(input.englishText);
  result.exactEnglish = text.length > 0 && text === english;
  result.probability = result.exactEnglish ? 1 : 0;
  if (result.exactEnglish) result.reasons.push("matches English definition exactly");
  return result;
}

export function detectScript(input: DetectInput): DetectorResult {
  const result = emptyResult("script");
  const counts = countScripts(input.text);
  const expected = expectedScriptsForLocale(input.locale);
  const expectedLetters = expected.reduce(
    (total, script) => total + counts.counts[script],
    0,
  );

  result.scriptRatio =
    counts.totalLetters === 0 ? 0 : expectedLetters / counts.totalLetters;
  result.latinRatio =
    counts.totalLetters === 0
      ? 0
      : counts.counts.Latin / counts.totalLetters;

  if (expected.includes("Latin")) {
    return result;
  }
  if (counts.totalLetters < 3) {
    return result;
  }

  if (result.latinRatio >= 0.6 && result.scriptRatio <= 0.2) {
    result.probability = 0.98;
    result.reasons.push("text is mostly Latin but locale uses another script");
  } else if (result.latinRatio >= 0.3 && result.scriptRatio < 0.5) {
    result.probability = 0.82;
    result.reasons.push("text has substantial Latin content for this locale");
  } else if (result.scriptRatio < 0.2) {
    result.probability = 0.6;
    result.reasons.push("text has little of the locale's expected script");
  }

  return result;
}

export function detectStopword(input: DetectInput): DetectorResult {
  const result = emptyResult("stopword");
  const words = tokenizeWords(input.text);
  if (words.length === 0) {
    result.reasons.push("no words to score");
    return result;
  }

  const englishHits = words.filter((word) => ENGLISH_STOPWORDS.has(word)).length;
  const localeStopwords = input.profile?.stopwords ?? new Set<string>();
  const localeHits = localeStopwords.size
    ? words.filter((word) => localeStopwords.has(word)).length
    : 0;

  result.englishStopwordRatio = englishHits / words.length;
  result.localeStopwordRatio = localeHits / words.length;

  const difference = result.englishStopwordRatio - result.localeStopwordRatio;
  result.probability = clamp01(0.5 + difference * 1.6);
  if (difference > 0.1) result.reasons.push("English function words dominate");
  if (words.length < 4) {
    result.probability = Math.min(result.probability, 0.55);
  }

  return result;
}

export function detectTrigram(input: DetectInput): DetectorResult {
  const result = emptyResult("trigram");
  if (!input.profile || !input.englishProfile) {
    result.reasons.push("missing language profile");
    return result;
  }

  const letters = (normalizeForLanguage(input.text).match(/\p{L}/gu) ?? []).length;
  if (letters < 3) {
    return result;
  }

  const trigrams = buildTrigrams(input.text);
  result.englishSimilarity = cosineSimilarity(
    trigrams,
    input.englishProfile.trigrams,
  );
  result.localeSimilarity = cosineSimilarity(trigrams, input.profile.trigrams);
  const difference = result.englishSimilarity - result.localeSimilarity;
  result.probability = clamp01(0.5 + difference * 1.8);

  if (difference > 0.08) result.reasons.push("trigrams are closer to English");
  if (letters < 20) {
    result.probability = Math.min(result.probability, 0.65);
  }

  return result;
}

const mergeReasons = (...results: DetectorResult[]) =>
  Array.from(new Set(results.flatMap((result) => result.reasons)));

export function detectHybrid(input: DetectInput): DetectorResult {
  const exact = detectExact(input);
  const script = detectScript(input);
  const stopword = detectStopword(input);
  const trigram = detectTrigram(input);
  const result = emptyResult("hybrid");
  result.exactEnglish = exact.exactEnglish;
  result.scriptRatio = script.scriptRatio;
  result.latinRatio = script.latinRatio;
  result.englishStopwordRatio = stopword.englishStopwordRatio;
  result.localeStopwordRatio = stopword.localeStopwordRatio;
  result.englishSimilarity = trigram.englishSimilarity;
  result.localeSimilarity = trigram.localeSimilarity;

  if (exact.exactEnglish) {
    result.probability = 1;
    result.reasons = mergeReasons(exact, script, stopword, trigram);
    return result;
  }

  const expected = expectedScriptsForLocale(input.locale);
  if (!expected.includes("Latin")) {
    result.probability = Math.max(script.probability, exact.probability);
    result.reasons = mergeReasons(script, stopword, trigram);
    return result;
  }

  let probability = Math.max(stopword.probability, trigram.probability);
  if (stopword.probability > 0.6 && trigram.probability > 0.6) {
    probability = Math.min(0.99, probability + 0.1);
  }
  result.probability = probability;
  result.reasons = mergeReasons(script, stopword, trigram);
  return result;
}

export const DETECTORS: Record<
  DetectorName,
  (input: DetectInput) => DetectorResult
> = {
  exact: detectExact,
  script: detectScript,
  stopword: detectStopword,
  trigram: detectTrigram,
  hybrid: detectHybrid,
};

export function detectTranslation(
  input: DetectInput,
  detector: DetectorName = "hybrid",
): DetectorResult {
  return DETECTORS[detector](input);
}

export function toFinding(
  input: DetectInput & {
    path: string;
    category?: string;
    label?: string;
    threshold?: number;
    reviewThreshold?: number;
  },
  detector: DetectorName = "hybrid",
): TranslationFinding {
  const result = detectTranslation(input, detector);
  const threshold = input.threshold ?? 0.8;
  const reviewThreshold = input.reviewThreshold ?? 0.5;
  const excerpt =
    input.text.length > 180 ? `${input.text.slice(0, 177)}...` : input.text;

  return {
    ...result,
    locale: input.locale,
    path: input.path,
    category: input.category,
    label: input.label,
    text: input.text,
    englishText: input.englishText,
    excerpt,
    verdict:
      result.reasons.length === 0
        ? "translated"
        : result.probability >= threshold
          ? "untranslated"
          : result.probability >= reviewThreshold
            ? "review"
            : "translated",
  };
}
