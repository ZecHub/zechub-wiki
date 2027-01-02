/**
 * Finds the words of the glossary in a text, in the way each language changes them:
 * "viewing keys", "прозрачного адреса", "direcciones transparentes".
 *
 * A single Latin word with a capital letter is a name ("Sapling", "ZIP") and has to be written like
 * that. Everything else may be written in capitals or not.
 */
export type Found = { id: string; start: number; end: number };

const NO_SPACES = new Set(["ja", "zh"]);
const LATIN = /^[\p{Script=Latin}\p{N}\p{P}\p{S}\p{M}]+$/u;
const LETTER = "[\\p{L}\\p{M}\\p{N}_]";

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");

/** A letter without its accent; nothing for an accent on its own. */
function plainLetter(char: string): string {
  if (/[\u0300-\u036f\u064b-\u0652\u0640]/.test(char)) return "";
  const plain = /[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u.test(char) ? char.normalize("NFD").replace(/\p{M}/gu, "") : char;
  return plain.replace("ς", "σ").replace("ı", "i").replace("ɗ", "d").replace("Ɗ", "D").replace("ƙ", "k").replace("Ƙ", "K").replace(/[أإآ]/, "ا").replace("ي", "ی").replace("ك", "ک").replace("\u00a0", " ");
}
const plainLetters = new Map<string, string>();

/** The text without accents, and where each of its letters was before. */
function fold(text: string): { folded: string; at: number[] } {
  let folded = "";
  const at: number[] = [];
  let k = 0;
  for (const char of text) {
    let plain = char < "\u0080" ? char : plainLetters.get(char);
    if (plain === undefined) plainLetters.set(char, (plain = plainLetter(char)));
    for (let j = 0; j < plain.length; j++) at.push(k);
    folded += plain;
    k += char.length;
  }
  at.push(text.length);
  return { folded, at };
}

/** One word of a term, with the endings (and Arabic beginnings) it can have in a sentence. */
function wordPattern(word: string, locale: string, isLast: boolean): string {
  const cut = (ending: RegExp) => escape(word.replace(ending, ""));
  if (LATIN.test(word) && ["ru", "uk", "el", "ar", "fa", "hi", "ko", "ja", "zh"].includes(locale)) return `${escape(word)}s?`;
  // "memo" is too short to lose an ending: "memes" would be a memo.
  const long = word.length > 4;
  switch (locale) {
    case "en":
      return isLast ? `${escape(word)}(?:e?s)?` : escape(word);
    case "de":
      return long ? `${cut(/e[nrs]?$/i)}\\p{L}{0,3}` : `${escape(word)}s?`;
    case "pt":
      if (/ao$/i.test(word)) return `${cut(/ao$/i)}(?:ao|aos|oes)`;
    // falls through
    case "es":
      return long ? `${cut(/(?:[aoe]s?|s)$/i)}(?:[aoe]?s?|es)` : `${escape(word)}s?`;
    case "fr":
      return long ? `${cut(/(?:es?|s|x)$/i)}(?:e?s?|x)` : `${escape(word)}s?`;
    case "it":
      return long ? `${cut(/[aeio]$/i)}h?[aeio]{0,2}` : `${escape(word)}s?`;
    case "ru":
    case "uk":
      return long ? `${cut(/(?:[ыиоаяеі][ияеі]|[аяеоуюьиіє])$/i)}\\p{L}{0,3}` : /[аеиоуыюя]$/i.test(word) ? escape(word) : `${escape(word)}\\p{L}{0,2}`;
    case "el":
      return long ? `${cut(/(?:[ηοεα]σ|ου|εισ|[αηοιεω])$/i)}\\p{L}{0,4}` : escape(word);
    case "tr":
      return `${escape(word).replace(/k$/i, "[kğg]")}(?:['’]?\\p{L}{0,7})`;
    case "ar":
      return `(?:[وفبکل]{0,2}ال|لل|[وفبکل])?${escape(word.replace(/^ال/, "").replace(/ة$/, ""))}(?:ة|ات|ین|ون|ه|ها|ت)?`;
    case "fa":
      return `${escape(word)}(?:\\u200c?(?:های?(?:ی|[متش](?:ان)?)?|ا?ی|ا?[متش](?:ان)?))?`;
    case "hi":
      return word.length > 2 ? `${cut(/[ाीेो]$/)}[\\p{M}]{0,2}` : escape(word);
    case "id":
      return `${escape(word)}(?:nya)?`;
    default:
      return escape(word);
  }
}

function pattern(form: string, locale: string): string {
  const { folded } = fold(form.normalize("NFC"));
  const words = folded.split(/[\s-]+/).filter(Boolean);
  const between = NO_SPACES.has(locale) ? "[\\s-]*" : locale === "ko" ? "[\\s-]?" : "[\\s-]+";
  const body = words.map((word, k) => wordPattern(word, locale, k === words.length - 1)).join(between);
  // "NU6.3" is another upgrade than NU6, and an invisible joiner means that the word goes on.
  const after = "(?!\\.\\p{N}|\\u200c\\p{L})";
  if (LATIN.test(folded) && ["ja", "zh", "ko"].includes(locale)) return `(?<![\\p{Script=Latin}\\p{N}])${body}(?![\\p{Script=Latin}\\p{N}])${after}`;
  if (NO_SPACES.has(locale)) return body;
  // Korean adds its particles without a space.
  return locale === "ko" ? `(?<!${LETTER})${body}${after}` : `${body}(?!${LETTER})${after}`;
}

const isName = (form: string) => !/[\s-]/.test(form) && LATIN.test(form) && /\p{Lu}/u.test(form);

/** Gives a function that finds every place where one of the terms stands. The longest term wins. */
export function termFinder(locale: string, terms: { [id: string]: readonly string[] }): (text: string) => Found[] {
  const forms = Object.entries(terms)
    .flatMap(([id, all]) => all.map((form) => ({ id, form })))
    .sort((a, b) => b.form.length - a.form.length);
  // Asking once whether a word starts here, instead of once per term, saves most of the time in Arabic.
  const wordStart = NO_SPACES.has(locale) || locale === "ko" ? "" : `(?<!${LETTER})`;
  const kinds = [forms.filter(({ form }) => isName(form)), forms.filter(({ form }) => !isName(form))].map((some, k) => ({
    ids: some.map(({ id }) => id),
    regex: some.length ? new RegExp(`${wordStart}(?:${some.map(({ form }) => `(${pattern(form, locale)})`).join("|")})`, k === 0 ? "gu" : "giu") : null,
  }));

  return (text) => {
    const { folded, at } = fold(text);
    const all = kinds.flatMap(({ ids, regex }) =>
      regex
        ? [...folded.matchAll(regex)].map((match): Found => ({
            id: ids[match.slice(1).findIndex((group) => group !== undefined)],
            start: at[match.index],
            end: at[match.index + match[0].length],
          }))
        : [],
    );
    all.sort((a, b) => a.start - b.start || b.end - a.end);
    const kept: Found[] = [];
    for (const one of all) if (one.start >= (kept.at(-1)?.end ?? 0)) kept.push(one);
    return kept;
  };
}
