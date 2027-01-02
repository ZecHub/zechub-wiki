import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PRACTICE_WORDS } from "../words";

// https://github.com/bitcoin/bips/blob/master/bip-0039/english.txt
const real = readFileSync(
  join(__dirname, "fixtures/bip39-english.txt"),
  "utf8",
).split(/\s+/).filter(Boolean);

describe("the 24 practice words", () => {
  it("are 24 different words", () => {
    expect(PRACTICE_WORDS).toHaveLength(24);
    expect(new Set(PRACTICE_WORDS).size).toBe(24);
  });

  it("can't be anybody's real words", () => {
    expect(real).toHaveLength(2048);
    for (const word of PRACTICE_WORDS) expect(real).not.toContain(word);
  });

  it("aren't completed to a real word either, because wallets need only four letters", () => {
    const starts = new Set(real.map((word) => word.slice(0, 4)));
    for (const word of PRACTICE_WORDS) {
      expect(starts.has(word.slice(0, 4))).toBe(false);
    }
  });
});
