import { getFileContentCached, getLocalizedFileContentCached } from "@/lib/authAndFetch";
import { loadGlossary } from "../loadGlossary";

jest.mock("next-intl/routing", () => ({ defineRouting: (config: unknown) => config }));
jest.mock("@/lib/authAndFetch", () => ({ getFileContentCached: jest.fn(), getLocalizedFileContentCached: jest.fn() }));
const english = jest.mocked(getFileContentCached);
const localized = jest.mocked(getLocalizedFileContentCached);

const library = (title: string, definition: string) => `# ${title}\n\n## R\n\n| a | b |\n|---|---|\n| Recovery Phrase | ${definition} |\n`;
const OLD = "A sequence of 12 or 24 letters and numbers used to back up a wallet.";

it("says what the Library page says, with the corrections the wiki makes there", async () => {
  english.mockResolvedValue(library("Zcash Library", OLD));
  localized.mockResolvedValue(library("Zcash Library", OLD));
  expect((await loadGlossary("en"))?.cards["Recovery Phrase"].definition).toBe("A sequence of 12 or 24 words used to back up a wallet.");
});

it("doesn't tell somebody with a u1 address that theirs isn't private", async () => {
  const page = "## S\n\n| a | b |\n|---|---|\n| Shielded Address | Also called zaddr. Starts with z. Hides sender, receiver, amount, and memo using zk-SNARKs. |\n";
  english.mockResolvedValue(page);
  localized.mockResolvedValue(page);
  expect((await loadGlossary("en"))?.cards["Shielded Address"].definition).toBe(
    "Also called zaddr. Usually starts with u1, older ones with zs1. Hides sender, receiver, amount, and memo using zk-SNARKs.",
  );
});

it("takes the definitions from the reader's language", async () => {
  english.mockResolvedValue(library("Zcash Library", OLD));
  localized.mockResolvedValue(library("Zcash Bibliothek", "Eine Folge aus Wörtern."));
  const glossary = await loadGlossary("de");
  expect(localized).toHaveBeenLastCalledWith("/site/Glossary_and_FAQs/Zcash_Library.md", "de");
  expect(glossary?.cards["Recovery Phrase"].definition).toBe("Eine Folge aus Wörtern.");
});

it("never stands in the way of an article", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  english.mockRejectedValue(new Error("rate limit"));
  localized.mockResolvedValue(library("Zcash Library", OLD));
  expect(await loadGlossary("en")).toBeNull();
  english.mockResolvedValue(null);
  expect(await loadGlossary("en")).toBeNull();
});
