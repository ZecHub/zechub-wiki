import { parseLibrary, plainDefinition } from "../library";

const PAGE = `# Zcash Library

### Quick Navigation
[A](#a) | [B](#b)

## B

| Term | Definition |
|------|-----------|
| Block | A Block is a record. |

## V

| Term | Definition |
|------|-----------|
| Viewing Key | A key that lets you **view** a balance. Not spend it. [More Info](https://example.com/a_(b)) |
| Blogs | [One](https://one.example) / [Two](https://two.example) |
`;

it("reads every entry of the Library in its order, without the head of each table", () => {
  expect(parseLibrary(PAGE).map(({ term }) => term)).toEqual(["Block", "Viewing Key", "Blogs"]);
});

it("doesn't depend on the words in the head, which are translated too", () => {
  const german = PAGE.replaceAll("| Term | Definition |", "| Begriff | Definition |");
  expect(parseLibrary(german).map(({ term }) => term)).toEqual(["Block", "Viewing Key", "Blogs"]);
});

it("keeps the words of a definition and leaves out signs and trailing links", () => {
  expect(plainDefinition("A key that lets you **view** a balance. Not spend it. [More Info](https://example.com/a_(b))")).toBe(
    "A key that lets you view a balance. Not spend it.",
  );
  expect(plainDefinition("Specified in [ZIP 316](https://zips.z.cash/zip-0316). [Unified addresses](/using-zcash/unified-addresses)")).toBe("Specified in ZIP 316.");
  expect(plainDefinition("Runs `zebrad` on [this node](/a), like the others.")).toBe("Runs zebrad on this node, like the others.");
});

it("leaves out a last line that only names further reading", () => {
  const zallet = "Replaces the zcashd wallet. Move your `wallet.dat` across. [Zallet](/zcash-tech/zallet) and the [Zallet quick reference](/using-zcash/zallet-quick-reference-guide)";
  expect(plainDefinition(zallet)).toBe("Replaces the zcashd wallet. Move your wallet.dat across.");
  // A sentence stays a sentence, with or without its full stop.
  expect(plainDefinition("Burns fees. Specified in [ZIP 234](https://zips.z.cash/zip-0234), under review in 2026.")).toBe("Burns fees. Specified in ZIP 234, under review in 2026.");
  expect(plainDefinition("A proposal, see [ZIP 1](https://zips.z.cash/zip-0001)")).toBe("A proposal, see ZIP 1");
});

it("has nothing to say when a definition is only links", () => {
  expect(plainDefinition("[One](https://one.example) / [Two](https://two.example)")).toBe("");
});
