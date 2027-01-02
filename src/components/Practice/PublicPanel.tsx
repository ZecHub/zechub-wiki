"use client";

import { useState, type Ref } from "react";
import { Check, CircleCheck, CircleX, FastForward, Hourglass } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Game, Step } from "@/lib/practice/game";
import type { PublicView } from "@/lib/practice/types";
import { balance, blocksToSettle, hasPiecesToCome, publicRecords, type Entry } from "@/lib/practice/wallet";
import PublicRecord, { RecordDetails, type Under } from "./PublicRecord";
import { useTexts } from "./PracticeText";
import { landing, muted, primary, secondary, textButton } from "./styles";

interface Props {
  game: Game;
  send: (step: Step) => void;
  /** Whether the reader has done something yet. Only then do records move. */
  live: boolean;
  /** Where the reader goes from a solved exercise. Null when all are solved. */
  onNext: (() => void) | null;
  onFreePlay: () => void;
  onStartOver: () => void;
  headingRef: Ref<HTMLHeadingElement>;
}

export default function PublicPanel({ game, send, live, onNext, onFreePlay, onStartOver, headingRef }: Props) {
  const { copy, say, zec } = useTexts();
  const [showsMine, setShowsMine] = useState(false);
  const { world, exercise, outcome } = game;
  const records = publicRecords(world);
  const entryOf = (id: string) =>
    world.entries.find((entry) => entry.txIds.includes(id) && entry.person !== "thief");
  // Among other people's payments only who and how much counts.
  const crowded = records.length > 1 && records.some((view) => !entryOf(view.id));
  const canMark = outcome.state === "open" && (exercise.marks?.(game) ?? false);
  const inTheOpen = balance(world).public;
  const empty = {
    wallet: inTheOpen ? say(copy.record.emptyPublic, { amount: zec(inTheOpen) }) : copy.record.empty,
    restore: copy.restore.nothing,
    chat: copy.chat.nothing,
  }[exercise.scene];

  return (
    <div className="min-w-0">
      <h3 ref={headingRef} tabIndex={-1} className={`${landing} text-lg font-semibold text-slate-950 dark:text-white`}>
        {copy.everyone}
      </h3>
      <p className={`mt-1 text-sm ${muted}`}>{copy.record.note}</p>
      <NextUp {...{ game, send, onNext, onFreePlay, onStartOver, canMark }} />
      {crowded && outcome.state === "solved" && !exercise.marks && (
        <button type="button" aria-pressed={showsMine} onClick={() => setShowsMine(!showsMine)} className={`${secondary} mt-4`}>
          {showsMine && <Check size={16} aria-hidden="true" />}
          {copy.record.mine}
        </button>
      )}
      {records.length === 0 ? (
        <p className="mt-5 max-w-prose leading-relaxed text-slate-800 dark:text-slate-100">{empty}</p>
      ) : (
        <ol className="mt-2 divide-y divide-slate-300 dark:divide-slate-700">
          {records.map((view) => (
            <Item
              key={view.id}
              view={view}
              height={world.chain.height}
              entry={entryOf(view.id)}
              brief={crowded}
              live={live}
              isMine={showsMine && !!entryOf(view.id)}
              marked={game.marked.includes(view.id)}
              onMark={canMark ? () => send({ type: "mark", id: view.id }) : undefined}
            />
          ))}
        </ol>
      )}
    </div>
  );
}

/** What the reader wrote and who it was for, to be covered as the record comes in. */
function useUnder(entry: Entry | undefined): Under | undefined {
  const { copy, zec } = useTexts();
  if (!entry || entry.kind === "moved" || entry.kind === "shielded") return undefined;
  const person = entry.person && entry.person !== "thief" ? copy.people[entry.person] : "";
  const amount = `${zec(entry.zat)} ZEC`;
  return entry.kind === "received"
    ? { from: person, to: `${copy.receive.private}, ${amount}` }
    : { from: copy.pay.fromPrivate, to: `${person}, ${amount}`, message: entry.message ? copy.messages[entry.message] : undefined };
}

function Item({
  view,
  height,
  entry,
  brief,
  live,
  isMine,
  marked,
  onMark,
}: {
  view: PublicView;
  height: number;
  entry: Entry | undefined;
  brief: boolean;
  live: boolean;
  isMine: boolean;
  marked: boolean;
  onMark?: () => void;
}) {
  const { copy, say, time } = useTexts();
  /** Whether it came in while the reader was playing. */
  const [isNew] = useState(live);
  const [open, setOpen] = useState(false);
  const under = useUnder(entry);
  const id = `record-${view.id}`;
  return (
    <li className={`relative pb-4 pt-1 ${isNew ? "practice-new" : ""}`}>
      {onMark && (
        <button
          type="button"
          aria-pressed={marked}
          aria-labelledby={id}
          onClick={onMark}
          className={`absolute -inset-x-3 inset-y-1 cursor-pointer rounded-xl transition-colors duration-150 focus-visible:ring-4 focus-visible:ring-(color:--practice-accent) ${
            marked
              ? "bg-brand/10 ring-2 ring-(color:--practice-accent) dark:bg-brand/20"
              : "hover:bg-slate-200/60 dark:hover:bg-slate-800/60"
          }`}
        />
      )}
      {/* The button lies under the whole record, so a tap anywhere marks it. */}
      <div id={id} className={onMark ? "pointer-events-none relative" : undefined}>
        <div className="flex min-h-11 flex-wrap items-center gap-x-2 text-sm">
          <p id={`${id}-when`} className={`flex items-center gap-2 ${muted}`}>
            {view.minedAt === null && <Hourglass size={14} aria-hidden="true" />}
            {view.minedAt === null
              ? copy.record.waiting
              : say(copy.record.ago, { time: time(Math.max(1, height - view.minedAt)) })}
          </p>
          {isMine && (
            <strong className="rounded-md bg-brand/15 px-2 font-semibold leading-6 text-slate-900 dark:bg-brand/40 dark:text-white">
              {copy.record.yours}
            </strong>
          )}
          {onMark ? (
            <span
              aria-hidden="true"
              className={`ms-auto flex size-6 items-center justify-center rounded-full border-2 ${marked ? "border-(color:--practice-accent) bg-(--practice-fill) text-on-brand" : "border-slate-500 dark:border-slate-400"}`}
            >
              {marked && <Check size={14} strokeWidth={3} />}
            </span>
          ) : (
            <button
              type="button"
              id={`${id}-more`}
              aria-labelledby={`${id}-more ${id}-when`}
              aria-expanded={open}
              aria-controls={`${id}-details`}
              onClick={() => setOpen(!open)}
              className={`${textButton} ms-auto`}
            >
              {copy.record.details}
            </button>
          )}
        </div>
        <PublicRecord view={view} under={under} brief={brief && !open} />
      </div>
      {open && !onMark && <RecordDetails view={view} id={`${id}-details`} />}
    </li>
  );
}

/**
 * The one thing to do or to read now: wait, mark, or see how it went. Its links
 * load nothing in advance, or the server would learn what was just solved.
 */
function NextUp({
  game,
  send,
  onNext,
  onFreePlay,
  onStartOver,
  canMark,
}: Pick<Props, "game" | "send" | "onNext" | "onFreePlay" | "onStartOver"> & { canMark: boolean }) {
  const { copy, say, time } = useTexts();
  const { outcome, world, exercise } = game;
  const box = "mt-4 rounded-xl p-4 sm:p-5";

  if (outcome.state === "solved" && exercise.id !== "free") {
    const texts = copy.exercises[exercise.id];
    return (
      <div className={`${box} bg-emerald-100 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-50`}>
        <h4 className="flex items-center gap-2 text-base font-semibold">
          <CircleCheck size={20} aria-hidden="true" className="shrink-0" />
          {copy.outcome.solved}
        </h4>
        <p className="mt-2 leading-relaxed">{texts.solved}</p>
        {exercise.readOn && (
          <p className="mt-1">
            <Link
              href={exercise.readOn}
              prefetch={false}
              className="inline-flex min-h-11 items-center rounded-lg font-semibold underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-current"
            >
              {texts.more}
            </Link>
          </p>
        )}
        {!onNext && <p className="mt-1 leading-relaxed">{copy.outcome.allSolved}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {onNext ? (
            <button type="button" onClick={onNext} className={primary}>
              {copy.outcome.next}
            </button>
          ) : (
            <>
              <Link href="/wallets" prefetch={false} className={primary}>
                {copy.outcome.wallets}
              </Link>
              <button type="button" onClick={onFreePlay} className={secondary}>
                {copy.outcome.tryFree}
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  if (outcome.state === "again") {
    return (
      <div className={`${box} bg-rose-100 text-rose-950 dark:bg-rose-950 dark:text-rose-50`}>
        <h4 className="flex items-center gap-2 text-base font-semibold">
          <CircleX size={20} aria-hidden="true" className="shrink-0" />
          {copy.outcome.again}
        </h4>
        <p className="mt-2 leading-relaxed">{copy.why[outcome.why]}</p>
        <button type="button" onClick={onStartOver} className={`${primary} mt-4`}>
          {copy.outcome.tryAgain}
        </button>
      </div>
    );
  }

  const blocks = blocksToSettle(world);
  if (blocks) {
    const skips = exercise.waitAtLeast ?? 0;
    return (
      <div className={`${box} border border-slate-300 dark:border-slate-600`}>
        <h4 className="text-balance text-base font-semibold text-slate-950 dark:text-white">
          {hasPiecesToCome(world) ? copy.wait.pieces : copy.wait.heading}
        </h4>
        <p className={`mt-1 ${muted}`}>
          {skips > blocks
            ? say(copy.wait.longer, { time: time(blocks), skip: time(skips) })
            : say(copy.wait.text, { time: time(blocks) })}
        </p>
        <button type="button" onClick={() => send({ type: "wait" })} className={`${primary} mt-3`}>
          <FastForward size={16} aria-hidden="true" className="rtl:rotate-180" />
          {copy.wait.skip}
        </button>
      </div>
    );
  }

  if (canMark) {
    return (
      // It stays in view, because the answer to a wrong pair shows up here.
      <div className={`${box} sticky top-28 z-10 border border-slate-300 bg-slate-50 dark:border-slate-600 dark:bg-[#0b1322]`}>
        <h4 className="text-balance text-base font-semibold text-slate-950 dark:text-white">{copy.exercises.match.marks}</h4>
        <p role="status" className={`${muted} ${game.note ? "mt-1" : ""}`}>
          {game.note === "wrongPair" ? copy.exercises.match.wrongPair : ""}
        </p>
      </div>
    );
  }
  return null;
}
