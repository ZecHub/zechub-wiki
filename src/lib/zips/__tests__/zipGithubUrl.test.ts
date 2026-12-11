/**
 * @jest-environment node
 */
import { zipGithubUrl } from "@/app/[locale]/zips/zips-data";

const BASE = "https://github.com/zcash/zips/blob/main/zips/";

// Checked against github.com/zcash/zips/tree/main/zips on 2026-12-11.
describe("zipGithubUrl", () => {
  it.each([
    [218, "zip-0218.md"],
    [259, "zip-0259.md"],
    [213, "zip-0213.rst"],
    [2003, "zip-2003.rst"],
  ])("links ZIP %i to %s", (n, file) => {
    expect(zipGithubUrl(n)).toBe(BASE + file);
  });
});
