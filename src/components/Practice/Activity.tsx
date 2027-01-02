"use client";

import { Check, Hourglass } from "lucide-react";
import type { Entry, World } from "@/lib/practice/wallet";
import { Amount, useTexts } from "./PracticeText";
import { muted } from "./styles";

/** The reader's own list, with the names and messages that only they see. */
export default function Activity({ world }: { world: World }) {
  if (!world.entries.length) return null;
  return (
    <ul className="mt-6 divide-y divide-slate-200 border-t border-slate-200 text-sm leading-6 dark:divide-slate-700 dark:border-slate-700">
      {[...world.entries].reverse().map((entry) => (
        <li key={entry.txIds[0]} className="py-3">
          <Line entry={entry} />
          {entry.txIds.length > 1 && <Pieces entry={entry} world={world} />}
        </li>
      ))}
    </ul>
  );
}

function Line({ entry }: { entry: Entry }) {
  const { copy, say, zec } = useTexts();
  const words = copy.activity;
  const name = entry.person && entry.person !== "thief" ? copy.people[entry.person] : "";
  const title = {
    received: say(words.received, { name }),
    paid: entry.person === "thief" ? words.stolen : say(words.paid, { name }),
    shielded: words.shielded,
    moved: words.moved,
  }[entry.kind];
  return (
    <>
      <p className="flex justify-between gap-3 font-medium text-slate-950 dark:text-white">
        <span>{title}</span>
        <Amount zat={entry.zat} sign={entry.kind === "paid" ? "\u2212" : entry.kind === "received" ? "+" : ""} />
      </p>
      <p className={`flex justify-between gap-3 ${muted}`}>
        <span>
          {entry.message && <q>{copy.messages[entry.message]}</q>}
          {entry.address === "private" && words.atPrivate}
          {entry.address === "public" && words.atPublic}
        </span>
        {entry.fee > 0 && <bdi className="tabular-nums">{say(words.fee, { amount: zec(entry.fee) })}</bdi>}
      </p>
    </>
  );
}

function Pieces({ entry, world }: { entry: Entry; world: World }) {
  const { copy, say, zec, time } = useTexts();
  const { chain } = world;
  // The first transaction only prepares the pieces and moves nothing itself.
  const pieces = entry.txIds.slice(1).map((id) => {
    const planned = chain.later.find((item) => item.tx.id === id);
    const tx = (planned ?? chain.entries.find((item) => item.tx.id === id))!.tx;
    return { id, zat: -tx.leavesPool.ironwood, inBlocks: planned ? planned.at - chain.height : 0 };
  });
  return (
    <ul className={`mt-2 space-y-1 ${muted}`}>
      {pieces.map(({ id, zat, inBlocks }) => (
        <li key={id} className="flex items-center gap-2 tabular-nums">
          {inBlocks ? <Hourglass size={14} aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
          {inBlocks
            ? say(copy.activity.pieceLater, { amount: zec(zat), time: time(inBlocks) })
            : say(copy.activity.pieceDone, { amount: zec(zat) })}
        </li>
      ))}
    </ul>
  );
}
