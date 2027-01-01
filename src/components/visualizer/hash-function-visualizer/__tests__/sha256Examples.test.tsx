import { createHash } from "node:crypto";
import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { IntegrityContent } from "../IntegrityContent";
import { IrreversibleContent } from "../IrreversibleContent";
import { OtherPropertiesContent } from "../OtherPropertiesContent";

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

/** Shortens a digest the way the slides do: "ef92b778...e94f". */
const short = (digest: string, head: number, tail = 0) =>
  `${digest.slice(0, head)}...${digest.slice(digest.length - tail)}`;

/** Inputs and hashes on a slide, in reading order. */
const codeBoxes = (slide: ReactElement) =>
  Array.from(render(slide).container.querySelectorAll("code"), (box) => box.textContent);

// Readers can repeat these with any SHA-256 tool, so the slides must show real digests.
describe("SHA-256 examples in the hash lesson", () => {
  it("shows the digests of the original and the tampered transaction", () => {
    expect(codeBoxes(<IntegrityContent />)).toEqual([
      "Transaction: Send 10 ZEC",
      short(sha256("Transaction: Send 10 ZEC"), 7, 6),
      "Transaction: Send 100 ZEC",
      short(sha256("Transaction: Send 100 ZEC"), 7, 6),
    ]);
  });

  it("shows the digest of the password in both directions", () => {
    const digest = short(sha256("password123"), 8, 4);

    expect(codeBoxes(<IrreversibleContent />)).toEqual(['"password123"', digest, "???", digest]);
  });

  it("shows the digests of both spellings in the avalanche demo", () => {
    expect(codeBoxes(<OtherPropertiesContent />)).toEqual([
      '"Zcash"',
      short(sha256("Zcash"), 16),
      '"ZcasH"',
      short(sha256("ZcasH"), 16),
    ]);
  });
});
