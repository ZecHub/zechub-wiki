import { getFileContentCached, getLocalizedFileContentCached } from "@/lib/authAndFetch";
import { rewriteZcashLibrary } from "@/lib/pageOverrides/zcashLibrary";
import { LIBRARY_FILE, makeGlossary, type Glossary } from "./glossary";

/** The Zcash Library in one language. Without it (GitHub is down …) articles simply have no explanations. */
export async function loadGlossary(locale: string): Promise<Glossary | null> {
  try {
    const [english, translated] = await Promise.all([getFileContentCached(LIBRARY_FILE), getLocalizedFileContentCached(LIBRARY_FILE, locale)]);
    return english && translated ? makeGlossary(locale, rewriteZcashLibrary(english), rewriteZcashLibrary(translated)) : null;
  } catch (error) {
    console.error("[glossary] the Zcash Library could not be loaded:", error);
    return null;
  }
}
