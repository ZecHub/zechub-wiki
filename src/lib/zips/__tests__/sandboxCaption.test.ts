/**
 * @jest-environment node
 */
import { sandboxCaption } from "@/app/[locale]/zips/zips-data";

describe("sandboxCaption", () => {
  it.each([
    [226, "Draft", "ZIP 0226 · Draft"],
    [230, "Withdrawn", "ZIP 0230 · Withdrawn"],
    [231, "Draft", "ZIP 0231 · Draft"],
    [233, "Draft", "ZIP 0233 · NU8 · Draft"], // ZIP 280
    [234, "Draft", "ZIP 0234 · Draft"],
    [235, "Final", "ZIP 0235 · NU7 · Final"], // ZIP 259
  ] as const)("names the upgrade of ZIP %i only if it was deployed", (num, status, caption) => {
    expect(sandboxCaption(num, status)).toBe(caption);
  });
});
