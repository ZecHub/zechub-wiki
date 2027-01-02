"use client";

import { useEffect, useRef, type ReactNode, type Ref } from "react";
import { BadgeCheck } from "lucide-react";
import type { Game, Reply, Step } from "@/lib/practice/game";
import Activity from "./Activity";
import Balance from "./Balance";
import { useTexts } from "./PracticeText";
import { muted, secondary } from "./styles";
import { PanelTitle } from "./WalletPanel";

/** A message from "support", and what the reader answers. */
export default function ChatPanel({
  game,
  send,
  headingRef,
}: {
  game: Game;
  send: (step: Step) => void;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const { copy } = useTexts();
  const words = copy.chat;
  const { replies } = game;
  const asked = replies.includes("ask");
  const choices = useRef<HTMLDivElement>(null);
  // The button that was tapped is gone, so the focus moves to what is left.
  useEffect(() => {
    if (asked) choices.current?.querySelector("button")?.focus();
  }, [asked]);
  const answers = (["ask", "send", "block"] as const satisfies readonly Reply[]).filter(
    (reply) => !replies.includes(reply),
  );
  return (
    <div className="min-w-0">
      <PanelTitle headingRef={headingRef} />
      <Balance world={game.world} />
      <Activity world={game.world} />
      <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-700">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h4 className="text-base font-semibold text-slate-950 dark:text-white">{words.from}</h4>
          {asked && (
            <p className={`flex items-center gap-1 text-sm font-medium ${muted}`}>
              <BadgeCheck size={16} aria-hidden="true" />
              {words.badge}
            </p>
          )}
        </div>
        <div role="log">
          <ol className="mt-3 grid gap-2 leading-relaxed">
            <Message>{words.first}</Message>
            <Message>{words.second}</Message>
            {asked && <Message mine>{words.asked}</Message>}
            {asked && <Message>{words.proof}</Message>}
            {replies.includes("send") && <Message mine>{words.words}</Message>}
          </ol>
        </div>
        {replies.includes("block") && <p className={`mt-4 text-sm ${muted}`}>{words.blocked}</p>}
      </div>
      {game.outcome.state === "open" && (
        <div ref={choices} role="group" aria-label={words.reply} className="mt-5 grid gap-2">
          {answers.map((reply) => (
            <button key={reply} type="button" onClick={() => send({ type: "reply", reply })} className={secondary}>
              {words[reply]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Message({ mine = false, children }: { mine?: boolean; children: ReactNode }) {
  return (
    <li
      className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${
        mine
          ? "ms-auto rounded-ee-md bg-(--practice-fill) text-on-brand"
          : "rounded-es-md bg-slate-200 text-slate-950 dark:bg-slate-700 dark:text-white"
      }`}
    >
      {children}
    </li>
  );
}
