import type { SearchIndex } from "./client";
import { isCjkPair } from "./tokenize";

type WireIndex = SearchIndex & { cjk?: Record<string, string> };

// Group bigrams by first character. In {"屏":"幕0,8蔽1,12"} the two
// entries are 屏幕 → [0,8] and 屏蔽 → [1,12]. A CJK character can never
// be a decimal digit or comma. Keep all other keys in their original
// order, since type-ahead stops after the first 48 prefix matches.
export function compactIndex(index: SearchIndex): WireIndex {
  const terms: SearchIndex["terms"] = {};
  const cjk: Record<string, string> = {};
  for (const [token, ids] of Object.entries(index.terms)) {
    if (isCjkPair(token)) {
      const head = token[0];
      cjk[head] = (cjk[head] ?? "") + token[1] + ids.join(",");
    } else {
      terms[token] = ids;
    }
  }
  return Object.keys(cjk).length ? { ...index, v: 2, terms, cjk } : index;
}

// Old builds and cached v1 responses remain readable.
export function expandIndex(index: WireIndex): SearchIndex {
  if (!index.cjk) return index;
  const { cjk, ...rest } = index;
  const terms = { ...rest.terms };
  for (const [head, row] of Object.entries(cjk)) {
    for (const [, tail, ids] of row.matchAll(/(.)([0-9,]+)/g)) {
      terms[head + tail] = ids.split(",").map(Number);
    }
  }
  return { ...rest, v: 1, terms };
}
