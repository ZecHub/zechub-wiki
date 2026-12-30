import { isNewYearSeason } from "../newYearSeason";

describe("isNewYearSeason", () => {
  it.each([
    [2026, 11, 27],
    [2026, 11, 31],
    [2027, 0, 1],
    [2027, 0, 6],
  ])("is on for %i-%i-%i", (y, m, d) => {
    expect(isNewYearSeason(new Date(y, m, d, 12))).toBe(true);
  });

  it.each([
    [2026, 11, 26],
    [2027, 0, 7],
    [2027, 5, 15],
  ])("is off for %i-%i-%i", (y, m, d) => {
    expect(isNewYearSeason(new Date(y, m, d, 12))).toBe(false);
  });

  it("lets the address preview it", () => {
    expect(isNewYearSeason(new Date(2027, 5, 15, 12), "newyear")).toBe(true);
    expect(isNewYearSeason(new Date(2027, 5, 15, 12), "snow")).toBe(false);
  });
});
