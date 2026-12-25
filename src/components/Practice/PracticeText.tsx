"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useLanguage } from "@/context/LanguageContext";
import type { Zat } from "@/lib/practice/types";
import { duration, fill, formatZec, keepAmountsTogether, type PracticeCopy } from "./text";

interface Texts {
  copy: PracticeCopy;
  /** A number of ZEC, without the unit. */
  zec: (zat: Zat) => string;
  /** How long that many blocks take. */
  time: (blocks: number) => string;
  say: (text: string, values: Record<string, string | number>) => string;
}

const TextContext = createContext<Texts | null>(null);

export function PracticeText({ copy, children }: { copy: PracticeCopy; children: ReactNode }) {
  const rightToLeft = useLanguage().currentLanguage.dir === "rtl";
  const texts = useMemo<Texts>(
    () => ({
      copy: keepAmountsTogether(copy, rightToLeft),
      zec: (zat) => formatZec(zat, copy.units.decimal),
      time: (blocks) => duration(blocks, copy.units),
      say: (text, values) => fill(text, values, rightToLeft),
    }),
    [copy, rightToLeft],
  );
  return <TextContext.Provider value={texts}>{children}</TextContext.Provider>;
}

export function useTexts(): Texts {
  const texts = useContext(TextContext);
  if (!texts) throw new Error("useTexts needs <PracticeText> around it");
  return texts;
}

/** An amount that stays in one piece, also inside Arabic or Persian text. */
export function Amount({ zat, sign = "" }: { zat: Zat; sign?: string }) {
  const { zec } = useTexts();
  return (
    <bdi dir="ltr" className="whitespace-nowrap tabular-nums">
      {sign}
      {zec(zat)} ZEC
    </bdi>
  );
}
