import { compactIndex, expandIndex } from "../compact";
import { loadIndex, search, type SearchIndex } from "../client";

const fixture: SearchIndex = {
  v: 1,
  locale: "zh",
  generated: "fixture",
  docs: [
    ["A", "/zh/a", "屏蔽"],
    ["B", "/zh/b", "屏幕"],
  ],
  terms: {
    "屏蔽": [0, 1], "屏幕": [1], "屏": [0], "中文": [0, 12, 101],
    "取引": [0], "한글": [1], "test": [1], "v2": [1], "20": [1],
  },
  titles: { "屏幕": [1] },
  aliases: {},
};

test("CJK pairs retain every posting, including id zero and multi-digit gaps", () => {
  const packed = compactIndex(fixture);
  expect(packed.cjk?.["屏"]).toBe("蔽0,1幕1");
  expect(packed.terms).toEqual({ "屏": [0], test: [1], v2: [1], "20": [1] });
  expect(expandIndex(JSON.parse(JSON.stringify(packed)))).toEqual(fixture);
  expect(expandIndex(fixture)).toBe(fixture);
});

test("a word-only index needs no new format", () => {
  const words = { ...fixture, terms: { zcash: [0, 1] } };
  expect(compactIndex(words)).toBe(words);
});

test("the normal loader restores a compact response before the first query", async () => {
  const original = global.fetch;
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => compactIndex(fixture) });
  try {
    const loaded = await loadIndex("zh", "/test-compact");
    for (const query of ["屏蔽", "屏幕", "屏", "test", "屏蔽 test"]) {
      expect(search(loaded, query)).toEqual(search(fixture, query));
    }
    expect(global.fetch).toHaveBeenCalledTimes(1);
  } finally {
    global.fetch = original;
  }
});
