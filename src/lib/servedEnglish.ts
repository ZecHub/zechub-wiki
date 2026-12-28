import stages from "../../scripts/served-en-manifest.json";

/**
 * The text readers of an English article see.
 *
 * About a hundred articles are rewritten by src/lib/pageOverrides before the
 * page shows them. Everything else that reads an article has to do the same:
 * the .md addresses, llms-full.txt and the search index. Otherwise readers are
 * sent to sentences that aren't on the page, and never to the ones that are.
 *
 * Translations are written from this text, so they only need withoutComponents().
 */

type Rewrite = (markdown: string) => string;

/** [["faqPage.ts", "rewriteFaqPage"]], checked in CI by gen-served-en-snapshot.mjs. */
const rewritesOf = new Map(Object.entries(stages as Record<string, string[][]>));

/** Items of <OrgLinks> and <FaqGlance> as a list. */
function asList(items: string): string {
  try {
    return (JSON.parse(items) as { label: string; text?: string; href?: string }[])
      .map(({ label, text, href }) => {
        const name = href ? `[${label}](${href})` : label;
        return text ? `- ${name}: ${text}` : `- ${name}`;
      })
      .join("\n");
  } catch {
    return "";
  }
}

/** The page's own components as the Markdown they stand for. */
export function withoutComponents(markdown: string): string {
  return markdown
    .replace(/^<FaqItem q="([^"]*)">[ \t]*$/gm, "### $1")
    .replace(/^<PointItem\b[^>\n]*?\btitle="([^"]*)"[^>\n]*>[ \t]*$/gm, "#### $1")
    .replace(/^<(?:FaqGlance|OrgLinks) items='(\[.*\])'["']* \/>[ \t]*$/gm, (_, items: string) => asList(items))
    .replace(/^<LinkButton href="([^"]*)" label="([^"]*)"[^>\n]*\/>[ \t]*$/gm, "[$2]($1)")
    .replace(/^<(?:Gallery|LibraryTools|VideoCarousel|DvpnDiagram)\b[^>\n]*\/>[ \t]*$/gm, "")
    .replace(/^<\/?(?:FaqItem|PointItem|PointList)>[ \t]*$/gm, "");
}

/** `path` is the page's address without the first slash: "glossary-and-faqs/faq". */
export async function servedEnglish(path: string, markdown: string): Promise<string> {
  let served = markdown;
  try {
    for (const [file, name] of rewritesOf.get(path.toLowerCase()) ?? []) {
      const rewrites: Record<string, Rewrite> = await import(
        `./pageOverrides/${file.replace(/\.ts$/, "")}`
      );
      served = rewrites[name](served);
    }
  } catch (error) {
    console.error(`${path}: the text on the page couldn't be made, using the original`, error);
    served = markdown;
  }
  return withoutComponents(served);
}
