import { isSnowSeason } from "../snowSeason";

describe("isSnowSeason", () => {
  it.each([
    [2026, 11, 1],
    [2026, 11, 25],
    [2026, 11, 31],
    [2027, 0, 1],
    [2027, 0, 6],
  ])("is on for %i-%i-%i", (y, m, d) => {
    expect(isSnowSeason(new Date(y, m, d, 12))).toBe(true);
  });

  it.each([
    [2026, 10, 30],
    [2027, 0, 7],
    [2027, 5, 15],
  ])("is off for %i-%i-%i", (y, m, d) => {
    expect(isSnowSeason(new Date(y, m, d, 12))).toBe(false);
  });
});
