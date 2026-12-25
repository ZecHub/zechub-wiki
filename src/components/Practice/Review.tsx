"use client";

import type { ReactNode } from "react";
import type { Game } from "@/lib/practice/game";
import { propose, type Action, type Proposal } from "@/lib/practice/wallet";
import { Sheet, useProblemText } from "./forms";
import { Amount, useTexts } from "./PracticeText";
import PublicRecord from "./PublicRecord";
import { muted } from "./styles";

/** Everything about a transaction before it goes out, and what will show. */
export default function Review({
  game,
  action,
  onSend,
  onBack,
}: {
  game: Game;
  action: Action;
  onSend: (action: Action) => void;
  onBack: () => void;
}) {
  const { copy, say, zec, time } = useTexts();
  const problemText = useProblemText();
  const words = copy.review;
  const proposal = propose(game.world, action);
  if ("problem" in proposal) {
    return (
      <Sheet title={copy.actions[action.type]} onBack={onBack}>
        <p className="mt-2 max-w-prose leading-relaxed text-slate-800 dark:text-slate-100">{problemText(proposal)}</p>
      </Sheet>
    );
  }

  const { fee, pieces, views, next, verdict } = proposal;
  const entry = next.entries[next.entries.length - 1];
  const inPieces = pieces.length > 0;
  const total = entry.zat + (action.type === "pay" || inPieces ? 0 : fee);
  const title = {
    receive: "",
    shield: say(words.shield, { amount: zec(total) }),
    pay: action.type === "pay" ? say(words.pay, { name: copy.people[action.to], amount: zec(total) }) : "",
    move: say(words.move, { amount: zec(total) }),
  }[action.type];
  const atOnce = action.type === "move" && !inPieces;

  return (
    <Sheet
      title={title}
      submit={verdict.answer === "unwise" || atOnce ? words.anyway : words.confirm}
      onSubmit={() => onSend(action)}
      onBack={onBack}
    >
      <dl className="mt-3 text-sm leading-6">
        {pieces.map(({ zat, inBlocks }, i) => (
          <Fact key={i} label={say(words.piece, { time: time(inBlocks) })} value={<Amount zat={zat} />} />
        ))}
        {entry.message && <Fact label={copy.pay.message} value={copy.messages[entry.message]} />}
        <Fact label={words.fee} value={<Amount zat={fee} />} />
        <Rest {...{ action, proposal, inPieces }} />
      </dl>
      <h5 className="mt-5 text-sm font-semibold text-slate-950 dark:text-white">{words.willSee}</h5>
      <p className={`mt-1 max-w-prose text-sm leading-relaxed ${muted}`}>{words[whatShows(action, proposal)]}</p>
      {!inPieces && (
        <div className="mt-2 rounded-lg bg-slate-100 p-3 dark:bg-slate-950">
          <PublicRecord view={views[0]} />
        </div>
      )}
    </Sheet>
  );
}

function whatShows(action: Action, { asks, pieces }: Proposal) {
  if (!asks) return "nothing";
  if (action.type === "shield") return "asksShield";
  if (action.type === "move") return pieces.length ? "asksPieces" : "asksNow";
  return action.type === "pay" && action.from === "public" ? "asksPublic" : "asksShop";
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-0.5">
      <dt className={muted}>{label}</dt>
      <dd className="text-end font-medium text-slate-950 dark:text-white">{value}</dd>
    </div>
  );
}

/** What the reader ends up with: the last line of the summary. */
function Rest({ action, proposal, inPieces }: { action: Action; proposal: Proposal; inPieces: boolean }) {
  const { copy } = useTexts();
  const words = copy.review;
  const { next } = proposal;
  const inPool = (pool: string) =>
    next.coins.filter((coin) => coin.pool === pool).reduce((zat, coin) => zat + coin.zat, 0);
  if (action.type === "pay") {
    return action.from === "private" ? (
      <Fact label={words.leftPrivate} value={<Amount zat={inPool("ironwood")} />} />
    ) : (
      <Fact label={words.leftPublic} value={<Amount zat={inPool("public")} />} />
    );
  }
  if (inPieces) return <Fact label={words.stays} value={<Amount zat={inPool("orchard")} />} />;
  return <Fact label={words.arrives} value={<Amount zat={next.entries[next.entries.length - 1].zat} />} />;
}
