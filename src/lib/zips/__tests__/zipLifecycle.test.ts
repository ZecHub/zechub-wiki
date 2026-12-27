/**
 * @jest-environment node
 */
import { STATUS_ORDER, lifecycleFor } from "@/app/[locale]/zips/zips-data";

describe("lifecycleFor", () => {
  it("ends at Active for an Active ZIP", () => {
    expect(lifecycleFor("Active")).toEqual(["Reserved", "Draft", "Proposed", "Active"]);
  });

  it("ends at Final for every other status", () => {
    for (const status of STATUS_ORDER.filter((s) => s !== "Active")) {
      expect(lifecycleFor(status)).toEqual(["Reserved", "Draft", "Proposed", "Final"]);
    }
  });
});
