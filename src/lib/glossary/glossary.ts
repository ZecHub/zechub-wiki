import { routing } from "@/i18n/routing";
import { termFinder, type Found } from "./findTerms";
import { parseLibrary, plainDefinition } from "./library";
import { alignLibrary, formsFor } from "./words";

export const LIBRARY_FILE = "/site/Glossary_and_FAQs/Zcash_Library.md";
export const LIBRARY_PATH = "/glossary-and-faqs/zcash-library";

export type Card = { term: string; definition: string; href: string };
export type Glossary = {
  /** What the Zcash Library is called in this language. */
  name: string;
  find: (text: string) => Found[];
  cards: { [id: string]: Card };
};

/** Everything needed to explain words in one language, from the Library in English and in that language. */
export function makeGlossary(locale: string, english: string, translated: string): Glossary {
  const [ours, theirs] = [parseLibrary(english), parseLibrary(translated)];
  const forms = formsFor(locale, ours, theirs);
  const library = `${locale === routing.defaultLocale ? "" : `/${locale}`}${LIBRARY_PATH}`;
  const cards: Glossary["cards"] = {};
  for (const [id, entry] of alignLibrary(ours, theirs)) {
    const definition = forms[id] ? plainDefinition(entry.definition) : "";
    if (definition) cards[id] = { term: entry.term, definition, href: `${library}#${entry.letter.toLowerCase()}` };
  }
  return {
    name: /^#\s+(.+?)\s*$/m.exec(translated)?.[1] ?? "Zcash Library",
    find: termFinder(locale, Object.fromEntries(Object.entries(forms).filter(([id]) => cards[id]))),
    cards,
  };
}
