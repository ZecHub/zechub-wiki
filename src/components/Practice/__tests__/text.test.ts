import english from "../../../../dictionaries/en.json";
import { cleanAmount, duration, fill, formatZec, inEnglishWhereMissing, keepAmountsTogether, toZat } from "../text";

const units = { seconds: "{n} s", minutes: "{n} min", hours: "{n} h" };

describe("formatZec", () => {
  it.each([
    [0, "0"],
    [1, "0.00000001"],
    [2000, "0.00002"],
    [100_000_000, "1"],
    [499_997_000, "4.99997"],
    [80_739_998_000, "807.39998"],
  ])("%i zats are %s ZEC", (zat, text) => {
    expect(formatZec(zat, ".")).toBe(text);
  });

  it("uses the separator of the language", () => {
    expect(formatZec(370_100_000, ",")).toBe("3,701");
  });
});

describe("what a reader types as an amount", () => {
  it.each([
    ["2", "2"],
    ["0.25", "0.25"],
    ["0,25", "0,25"],
    [".5", ".5"],
    ["1.2.3", "1.23"],
    ["1.123456789", "1.12345678"],
    ["-5 ZEC", "5"],
    ["pebble teapot lantern", ""],
    ["٢٫٥", "2.5"],
    ["۲٫۵", "2.5"],
    ["123456789", "1234567"],
  ])("%s becomes %s", (typed, kept) => {
    expect(cleanAmount(typed)).toBe(kept);
  });

  it.each([
    ["", 0],
    [".", 0],
    ["2", 200_000_000],
    ["0.25", 25_000_000],
    ["0,25", 25_000_000],
    [".5", 50_000_000],
    ["3.", 300_000_000],
    ["0.00000001", 1],
    ["9999999.99999999", 999_999_999_999_999],
  ])("%s is %i zats", (kept, zat) => {
    expect(toZat(kept)).toBe(zat);
    expect(Number.isSafeInteger(toZat(kept))).toBe(true);
  });

  it("reads back every amount it shows", () => {
    for (let zat = 0; zat < 2_000_000_000; zat += 7_654_321) {
      expect(toZat(formatZec(zat, "."))).toBe(zat);
      expect(toZat(formatZec(zat, ","))).toBe(zat);
    }
  });
});

describe("duration", () => {
  it.each([
    [1, "25 s"],
    [3, "1 min 15 s"],
    [10, "4 min 10 s"],
    [12, "5 min"],
    [120, "50 min"],
    [144, "1 h"],
    [949, "6 h 35 min"],
    [1593, "11 h"],
  ])("%i blocks take %s", (blocks, text) => {
    // Every number stays on one line with its unit.
    expect(duration(blocks, units)).toBe(text.replace(/(\d) /g, "$1\u00a0"));
  });
});

describe("fill", () => {
  it("puts values into a text and leaves unknown names alone", () => {
    expect(fill("Pay {name} {amount} ZEC", { name: "Ana", amount: 2 })).toBe("Pay Ana 2 ZEC");
    expect(fill("{one} {two}", { one: "1" })).toBe("1 {two}");
  });

  it("keeps values together in a text that runs from right to left", () => {
    expect(fill("{amount}", { amount: "2.5" }, true)).toBe("\u20682.5\u2069");
  });
});

it("keeps every amount on one line with its ZEC, and changes nothing else", () => {
  const copy = keepAmountsTogether(english.practice);
  expect(copy.review.pay).toBe("Pay {name} {amount}\u00a0ZEC");
  expect(copy.exercises.match.solved).toContain("3.7\u00a0ZEC went in");
  expect(JSON.stringify(copy)).not.toMatch(/[\d}] ZEC/);
  expect(JSON.parse(JSON.stringify(copy).replaceAll("\u00a0", " "))).toEqual(english.practice);
});

it("writes amounts from left to right inside Arabic and Persian", () => {
  const copy = keepAmountsTogether(english.practice, true);
  expect(copy.review.pay).toBe("Pay {name} \u2066{amount}\u00a0ZEC\u2069");
  expect(copy.exercises.shop.solved).toContain("got \u20660.25\u00a0ZEC\u2069, but");
  expect(JSON.parse(JSON.stringify(copy).replace(/[\u2066\u2069]/g, ""))).toEqual(keepAmountsTogether(english.practice));
});

describe("a language that misses texts", () => {
  it("shows those in English and keeps its own", () => {
    const copy = inEnglishWhereMissing(english.practice, { title: "Übungs-Wallet", units: { decimal: "," } });
    expect(copy.title).toBe("Übungs-Wallet");
    expect(copy.units).toEqual({ ...english.practice.units, decimal: "," });
    expect(copy.exercises).toEqual(english.practice.exercises);
  });

  it("is all English when it has none", () => {
    expect(inEnglishWhereMissing(english.practice, undefined)).toEqual(english.practice);
  });
});
