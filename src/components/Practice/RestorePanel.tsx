"use client";

import { useId, useState, type Ref } from "react";
import { Check } from "lucide-react";
import type { Game, Since, Step } from "@/lib/practice/game";
import { PRACTICE_WORDS } from "@/lib/practice/words";
import Balance from "./Balance";
import { Choice, Sheet, Wrong } from "./forms";
import { useTexts } from "./PracticeText";
import { muted, word as wordButton } from "./styles";
import { PanelTitle } from "./WalletPanel";

/** The last six words of the paper, mixed. */
const BANK = ["harp", "igloo", "rooster", "cello", "kayak", "flute"];

export default function RestorePanel({
  game,
  send,
  headingRef,
}: {
  game: Game;
  send: (step: Step) => void;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const { copy, say } = useTexts();
  const words = copy.restore;
  const complete = game.words === PRACTICE_WORDS.length;

  return (
    <div className="min-w-0">
      <PanelTitle headingRef={headingRef} />
      {game.since ? (
        <Balance world={game.world} />
      ) : (
        <>
          <div className="mt-4 rounded-lg bg-[#fbf6e9] p-4 text-[#2b2416] dark:bg-[#e9e2cf]">
            <h4 className="text-base font-semibold">{words.paper}</h4>
            <ol
              dir="ltr"
              lang="en"
              translate="no"
              className="mt-2 grid grid-flow-col grid-cols-2 grid-rows-12 gap-x-4 text-sm leading-6 imd:grid-cols-3 imd:grid-rows-8"
            >
              {PRACTICE_WORDS.map((word, i) => {
                const typed = i < game.words;
                return (
                  <li key={word} className={`flex items-center gap-1.5 ${typed ? "text-[#4d4430]" : "font-semibold"}`}>
                    <span className="w-6 text-end tabular-nums">{i + 1}</span>
                    <span>{word}</span>
                    {typed && <Check size={14} aria-hidden="true" />}
                  </li>
                );
              })}
            </ol>
            <p className="mt-3 text-sm font-semibold">{words.made}</p>
          </div>
          {complete ? (
            <WhenMade send={send} />
          ) : (
            <div className="mt-6">
              <h4 className="text-base font-semibold text-slate-950 dark:text-white">
                {say(words.nextWord, { number: game.words + 1 })}
              </h4>
              <div dir="ltr" lang="en" translate="no" className="mt-3 grid grid-cols-2 gap-2 imd:grid-cols-3">
                {BANK.map((word) => {
                  const used = PRACTICE_WORDS.findIndex((other) => other === word) < game.words;
                  return (
                    <button
                      key={word}
                      type="button"
                      aria-disabled={used}
                      onClick={() => !used && send({ type: "word", word })}
                      className={wordButton}
                    >
                      {word}
                      {used && <Check size={16} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
              <p role="status" className="mt-3 min-h-6 text-sm font-medium text-rose-800 dark:text-rose-200">
                {game.note === "notNext" ? say(words.notNext, { number: game.words + 1 }) : ""}
              </p>
            </div>
          )}
        </>
      )}
      <p className={`mt-4 max-w-prose text-sm leading-relaxed ${muted}`}>{words.never}</p>
    </div>
  );
}

function WhenMade({ send }: { send: (step: Step) => void }) {
  const { copy } = useTexts();
  const words = copy.restore;
  const id = useId();
  const [when, setWhen] = useState<Since | null>(null);
  const [wrong, setWrong] = useState(false);
  const restore = () => (when ? send({ type: "since", when }) : setWrong(true));
  return (
    <Sheet title={words.since} submit={words.restore} onSubmit={restore}>
      <fieldset aria-describedby={wrong ? id : undefined} className="mt-3">
        <legend className="sr-only">{words.since}</legend>
        <div className="grid gap-2">
          {(["lastMonth", "march", "unknown"] as const).map((value) => (
            <Choice key={value} name={`${id}-since`} value={value} chosen={when} onChoose={setWhen} label={words[value]} />
          ))}
        </div>
      </fieldset>
      {wrong && !when && <Wrong id={id}>{words.choose}</Wrong>}
    </Sheet>
  );
}
