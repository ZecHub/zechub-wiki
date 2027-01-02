/**
 * The Zcash Library (site/Glossary_and_FAQs/Zcash_Library.md) is ZecHub's glossary: one table of
 * "term | definition" per letter. Its translations keep the rows in the same order.
 */
export type LibraryEntry = { letter: string; term: string; definition: string };

const ROW = /^\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*$/;
const RULE = /^\|[\s:|-]+\|\s*$/;

export function parseLibrary(markdown: string): LibraryEntry[] {
  const lines = markdown.split(/\r?\n/);
  let letter = "";
  return lines.flatMap((line, k) => {
    letter = /^##\s+(\S)\s*$/.exec(line)?.[1] ?? letter;
    // The line above the rule is the head of the table, in whatever language.
    const row = RULE.test(line) || RULE.test(lines[k + 1] ?? "") ? null : ROW.exec(line);
    return row ? [{ letter, term: row[1], definition: row[2] }] : [];
  });
}

const LINK = /\[([^\]]*)\]\(((?:[^()]|\([^()]*\))*)\)/g;
const SENTENCE_END = /[.!?؟](?=\s|$)|[。।]/g;

/**
 * The words of a definition, without what only leads on: "[More Info](…)", or a last line such as
 * "[Zallet](…) and the [quick reference](…)" that is no sentence.
 */
export function plainDefinition(markdown: string): string {
  // Links become blanks of the same length, so a full stop inside an address doesn't end a sentence.
  const shape = markdown.trim().replace(LINK, (link) => "\0".repeat(link.length));
  const end = [...shape.matchAll(SENTENCE_END)].at(-1);
  const tailStart = end ? end.index + 1 : 0;
  const tail = shape.slice(tailStart);
  const leadsOn = tail.includes("\0") && (tailStart > 0 || !/[^\0\s/,·|]/.test(tail));
  return (leadsOn ? markdown.trim().slice(0, tailStart) : markdown)
    .replace(LINK, "$1")
    .replace(/\*\*|__|`/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
