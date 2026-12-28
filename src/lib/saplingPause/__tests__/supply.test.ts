/** @jest-environment node */
import fs from "node:fs/promises";
import { saplingSupply } from "../supply";

afterEach(() => jest.restoreAllMocks());

const file = (text: string) => jest.spyOn(fs, "readFile").mockResolvedValue(text);

describe("the ZEC still in Sapling", () => {
  it("comes from the file behind the dashboard", async () => {
    const supply = await saplingSupply();
    expect(supply).toBeGreaterThan(0);
    expect(supply).toBeLessThan(21_000_000);
  });

  it("is the newest value", async () => {
    file('[{"supply": 3, "close": "12/26/2026"}, {"supply": 2, "close": "12/27/2026"}]');
    expect(await saplingSupply()).toBe(2);
  });

  it("is left out when the file is missing, empty or broken", async () => {
    jest.spyOn(fs, "readFile").mockRejectedValue(new Error("ENOENT"));
    expect(await saplingSupply()).toBeNull();
    for (const text of ["", "[]", '[{"supply": 0}]', '[{"supply": "241450"}]']) {
      file(text);
      expect(await saplingSupply()).toBeNull();
    }
  });
});
