/**
 * @jest-environment node
 */
import { pickCurrentStatus } from "../pick-current-status";

describe("pickCurrentStatus", () => {
  // Status cells as published on https://zips.z.cash/ on 2026-12-26.
  it.each([
    ["ZIP 316", "[Revision 0] Active, [Revision 1] Withdrawn, [Revision 2] Draft", "Active"],
    ["ZIP 317", "[Revision 0] Active, [Revision 1: NU6.3] Active, [Revision 2] Proposed, [Revision 3: NU8] Draft", "Active"],
    ["ZIP 207", "[Revision 0: Canopy, Revision 1: NU6, Revision 2: NU7] Final", "Final"],
    ["ZIP 48", "[Revision 0] Draft, [Revision 1] Draft", "Draft"],
    ["ZIP 155", "Proposed", "Proposed"],
  ])("reads %s", (_zip, cell, expected) => {
    expect(pickCurrentStatus(cell)).toBe(expected);
  });

  it("uses the last status when no revision is in use", () => {
    expect(pickCurrentStatus("[Revision 0] Withdrawn, [Revision 1] Draft")).toBe("Draft");
  });
});
