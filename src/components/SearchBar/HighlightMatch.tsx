"use client";

import { foldText, foldWithOffsets } from "@/lib/search/tokenize";
import { escapeRegExp } from "@/lib/wikiSearch";
import { Fragment } from "react";

type Props = {
  text: string;
  query: string;
  className?: string;
};

/**
 * Splits text into matched and unmatched parts. Matching runs on folded text,
 * as body search does, so "schlussel" marks "Schlüssel"; the parts are cut from
 * the original, so the reader still sees the accents.
 */
function splitMatches(text: string, query: string): { text: string; match: boolean }[] {
  const words = foldText(query).match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu);
  if (!words) return [{ text, match: false }];

  const { folded, offsets } = foldWithOffsets(text);
  const parts: { text: string; match: boolean }[] = [];
  let last = 0;
  for (const m of folded.matchAll(new RegExp(words.map(escapeRegExp).join("|"), "g"))) {
    const start = offsets[m.index];
    // A match can stop inside a letter and its marks; take the whole letter.
    let i = m.index + m[0].length;
    while (i < offsets.length && offsets[i] === offsets[i - 1]) i++;
    const end = offsets[i] ?? text.length;
    if (start < last) continue;
    if (start > last) parts.push({ text: text.slice(last, start), match: false });
    parts.push({ text: text.slice(start, end), match: true });
    last = end;
  }
  if (last < text.length) parts.push({ text: text.slice(last), match: false });
  return parts;
}

/**
 * Highlights query words in text, ignoring case and accents. Safe for plain text fields only.
 */
export function HighlightMatch({ text, query, className }: Props) {
  const parts = splitMatches(text, query);

  return (
    <>
      {parts.map((part, i) => {
        if (!part.match) {
          return <Fragment key={i}>{part.text}</Fragment>;
        }
        return (
          <mark
            key={i}
            className={
              className ??
              "rounded-sm bg-amber-200/90 px-0.5 font-medium text-inherit dark:bg-amber-500/35"
            }
          >
            {part.text}
          </mark>
        );
      })}
    </>
  );
}
