"use client";

import { useRef, useState, type Ref } from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Shield } from "lucide-react";
import type { Game, Step } from "@/lib/practice/game";
import type { Action } from "@/lib/practice/wallet";
import Activity from "./Activity";
import Balance from "./Balance";
import { MoveForm, PayForm, ReceiveForm } from "./forms";
import { useTexts } from "./PracticeText";
import Review from "./Review";
import { landing, muted, tile } from "./styles";

const ACTIONS = [
  { type: "receive", Icon: ArrowDownLeft },
  { type: "shield", Icon: Shield },
  { type: "pay", Icon: ArrowUpRight },
  { type: "move", Icon: ArrowLeftRight },
] as const;

/** Where the reader is: at the buttons, in a form, or reading the review. */
type Place =
  | { at: "home"; notNow: boolean }
  | { at: "form"; type: Exclude<Action["type"], "shield">; draft: Action | null }
  | { at: "review"; action: Action };

const HOME: Place = { at: "home", notNow: false };

export function PanelTitle({ headingRef }: { headingRef: Ref<HTMLHeadingElement> }) {
  const { copy } = useTexts();
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h3 ref={headingRef} tabIndex={-1} className={`${landing} text-lg font-semibold text-slate-950 dark:text-white`}>
        {copy.you}
      </h3>
      <span className="rounded-full bg-[#f4b728] px-3 py-1 text-sm font-semibold text-[#1a1200]">{copy.pretend}</span>
    </div>
  );
}

/** The reader's half: what they have, what they can do, and what they did. */
export default function WalletPanel({
  game,
  send,
  headingRef,
}: {
  game: Game;
  send: (step: Step) => void;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const { copy } = useTexts();
  const [place, setPlace] = useState<Place>(HOME);
  const buttons = useRef<Partial<Record<Action["type"], HTMLButtonElement | null>>>({});
  const over = game.outcome.state !== "open";

  const start = (type: Action["type"]) => {
    if (!game.exercise.opens(game).includes(type)) setPlace({ at: "home", notNow: true });
    else if (type === "shield") setPlace({ at: "review", action: { type } });
    else setPlace({ at: "form", type, draft: null });
  };
  const goHome = (from: Action["type"]) => {
    setPlace(HOME);
    // The buttons are back only after React has drawn them.
    requestAnimationFrame(() => buttons.current[from]?.focus());
  };
  const confirm = (action: Action) => {
    setPlace(HOME);
    send(action);
  };
  const review = (action: Action) => setPlace({ at: "review", action });

  return (
    <div className="min-w-0">
      <PanelTitle headingRef={headingRef} />
      <Balance world={game.world} />
      {place.at === "home" && !over && (
        <div className="@container mt-6">
          <div className="grid grid-cols-2 gap-2 @md:grid-cols-4">
            {ACTIONS.map(({ type, Icon }) => (
              <button
                key={type}
                ref={(button) => {
                  buttons.current[type] = button;
                }}
                type="button"
                onClick={() => start(type)}
                className={tile}
              >
                <Icon size={18} aria-hidden="true" className="shrink-0 rtl:-scale-x-100" />
                {copy.actions[type]}
              </button>
            ))}
          </div>
          <p role="status" className={`text-sm ${muted} ${place.notNow ? "mt-3" : ""}`}>
            {place.notNow ? copy.actions.notNow : ""}
          </p>
        </div>
      )}
      {place.at === "form" && place.type === "receive" && (
        <ReceiveForm onSend={confirm} onBack={() => goHome("receive")} />
      )}
      {place.at === "form" && place.type === "pay" && (
        <PayForm
          game={game}
          draft={place.draft?.type === "pay" ? place.draft : null}
          onReview={review}
          onBack={() => goHome("pay")}
        />
      )}
      {place.at === "form" && place.type === "move" && (
        <MoveForm
          game={game}
          draft={place.draft?.type === "move" ? place.draft : null}
          onReview={review}
          onBack={() => goHome("move")}
        />
      )}
      {place.at === "review" && (
        <Review
          game={game}
          action={place.action}
          onSend={confirm}
          onBack={() => {
            const { action } = place;
            if (action.type === "shield") goHome(action.type);
            else setPlace({ at: "form", type: action.type, draft: action });
          }}
        />
      )}
      {place.at === "home" && <Activity world={game.world} />}
    </div>
  );
}
