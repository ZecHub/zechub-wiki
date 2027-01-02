"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ADDRESSES, shortAddress } from "@/lib/practice/addresses";
import type { Game } from "@/lib/practice/game";
import {
  balance,
  MESSAGES,
  PEOPLE,
  propose,
  type Action,
  type MessageId,
  type PersonId,
  type Problem,
} from "@/lib/practice/wallet";
import { land } from "./land";
import { Amount, useTexts } from "./PracticeText";
import { choice, landing, muted, primary, radio, secondary } from "./styles";
import { cleanAmount, toZat } from "./text";

type Pay = Extract<Action, { type: "pay" }>;
type Move = Extract<Action, { type: "move" }>;

/** Why the wallet can't do it, in the reader's language. */
export function useProblemText(): (problem: Problem) => string {
  const { copy, say, zec } = useTexts();
  const words = copy.problems;
  return (problem) => {
    switch (problem.problem) {
      case "notEnough":
        return problem.most ? say(words.notEnough, { most: zec(problem.most) }) : words.nothingThere;
      case "refused":
        return words.saplingClosed;
      case "unwise":
        return words.publicToPublic;
      default:
        return words[problem.problem];
    }
  };
}

/** A step of the wallet that takes the place of the four buttons. */
export function Sheet({
  title,
  submit,
  onSubmit,
  onBack,
  children,
}: {
  title: ReactNode;
  /** Without a label there is only the way back. */
  submit?: string;
  onSubmit?: () => void;
  onBack?: () => void;
  children?: ReactNode;
}) {
  const { copy } = useTexts();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => land(heading.current), []);
  const go = (event: FormEvent) => {
    event.preventDefault();
    onSubmit?.();
  };
  return (
    <form noValidate onSubmit={go} className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-700">
      <h4 ref={heading} tabIndex={-1} className={`${landing} text-base font-semibold text-slate-950 dark:text-white`}>
        {title}
      </h4>
      {children}
      <div className="mt-5 flex flex-wrap gap-2">
        {submit && (
          <button type="submit" className={primary}>
            {submit}
          </button>
        )}
        {onBack && (
          <button type="button" onClick={onBack} className={secondary}>
            {copy.back}
          </button>
        )}
      </div>
    </form>
  );
}

export function Choice<T extends string>({
  name,
  value,
  chosen,
  onChoose,
  label,
  detail,
  amount,
}: {
  name: string;
  value: T;
  chosen: T | null;
  onChoose: (value: T) => void;
  label: ReactNode;
  /** Below the label. */
  detail?: ReactNode;
  /** At the end of the line. */
  amount?: ReactNode;
}) {
  return (
    <label className={choice}>
      <input
        type="radio"
        name={name}
        value={value}
        checked={chosen === value}
        onChange={() => onChoose(value)}
        className={radio}
      />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 font-medium text-slate-950 dark:text-white">
          {label}
          {amount}
        </span>
        {detail && <span className={`mt-0.5 block text-sm font-normal ${muted}`}>{detail}</span>}
      </span>
    </label>
  );
}

export function Wrong({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="mt-2 text-sm font-medium leading-relaxed text-rose-800 dark:text-rose-200">
      {children}
    </p>
  );
}

const legend = "text-sm font-medium text-slate-900 dark:text-slate-100";

type Field = "to" | "amount" | "from";

/** Which address the reader gives Ana, who then pays at once. */
export function ReceiveForm({ onSend, onBack }: { onSend: (action: Action) => void; onBack: () => void }) {
  const { copy } = useTexts();
  const words = copy.receive;
  const id = useId();
  const [address, setAddress] = useState<"private" | "public" | null>(null);
  const [wrong, setWrong] = useState(false);
  const give = () => (address ? onSend({ type: "receive", address }) : setWrong(true));
  return (
    <Sheet title={words.heading} submit={words.send} onSubmit={give} onBack={onBack}>
      <fieldset aria-describedby={wrong ? id : undefined} className="mt-3">
        <legend className="sr-only">{words.heading}</legend>
        <div className="grid gap-2">
          {(["private", "public"] as const).map((kind) => (
            <Choice
              key={kind}
              name={`${id}-address`}
              value={kind}
              chosen={address}
              onChoose={setAddress}
              label={words[kind]}
              detail={<bdi dir="ltr">{shortAddress(kind === "private" ? ADDRESSES.you : ADDRESSES.youPublic)}</bdi>}
            />
          ))}
        </div>
      </fieldset>
      {wrong && !address && <Wrong id={id}>{words.choose}</Wrong>}
    </Sheet>
  );
}

export function PayForm({
  game,
  draft,
  onReview,
  onBack,
}: {
  game: Game;
  /** What the reader entered before, when they come back from the review. */
  draft: Pay | null;
  onReview: (action: Pay) => void;
  onBack: () => void;
}) {
  const { copy, zec } = useTexts();
  const words = copy.pay;
  const problemText = useProblemText();
  const id = useId();
  const { people, paysFrom } = game.exercise;
  const [to, setTo] = useState<PersonId | null>(draft?.to ?? (people.length === 1 ? people[0] : null));
  const [from, setFrom] = useState(draft?.from ?? (paysFrom.length === 1 ? paysFrom[0] : null));
  const [amount, setAmount] = useState(draft ? zec(draft.zat) : "");
  const [message, setMessage] = useState<MessageId | null>(draft?.message ?? null);
  const [wrong, setWrong] = useState<{ at: Field | "all"; text: string } | null>(null);
  const fields = useRef<HTMLDivElement>(null);
  const has = balance(game.world);
  const noRoom = to !== null && PEOPLE[to].takes === "public";

  /** Says it at the field and goes there, because the form can be taller than a phone. */
  const stop = (at: Field, text: string) => {
    setWrong({ at, text });
    const inputs = [...fields.current!.querySelectorAll<HTMLInputElement>(`[data-field="${at}"] input`)];
    (inputs.find((input) => input.checked) ?? inputs[0]).focus();
  };
  const review = () => {
    if (!to) return stop("to", words.choosePerson);
    const zat = toZat(amount);
    if (!zat) return stop("amount", copy.problems.noAmount);
    if (!from) return stop("from", words.chooseFrom);
    const action: Pay = { type: "pay", to, zat, from, message: noRoom ? null : message };
    const result = propose(game.world, action);
    if (!("problem" in result)) return onReview(action);
    const text = problemText(result);
    if (result.problem === "notEnough" || result.problem === "stillWaiting") return stop("amount", text);
    setWrong({ at: "all", text });
  };
  /** A new choice is judged anew. */
  const choose =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      setWrong(null);
      set(value);
    };
  const error = (at: Field | "all") => wrong?.at === at && <Wrong id={`${id}-wrong`}>{wrong.text}</Wrong>;
  const describedBy = (at: Field) => (wrong?.at === at ? `${id}-wrong` : undefined);

  return (
    <Sheet title={words.heading} submit={words.review} onSubmit={review} onBack={onBack}>
      <div ref={fields} className="mt-3 grid gap-5">
        {people.length === 1 ? (
          <div>
            <p className={legend}>{words.to}</p>
            <p className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 text-slate-950 dark:text-white">
              <span className="font-medium">{copy.people[people[0]]}</span>
              <bdi dir="ltr" className={`text-sm ${muted}`}>
                {shortAddress(PEOPLE[people[0]].address)}
              </bdi>
            </p>
          </div>
        ) : (
          <fieldset data-field="to" aria-describedby={describedBy("to")}>
            <legend className={legend}>{words.to}</legend>
            <div className="mt-2 grid gap-2">
              {people.map((person) => (
                <Choice
                  key={person}
                  name={`${id}-to`}
                  value={person}
                  chosen={to}
                  onChoose={choose(setTo)}
                  label={copy.people[person]}
                  detail={<bdi dir="ltr">{shortAddress(PEOPLE[person].address)}</bdi>}
                />
              ))}
            </div>
            {error("to")}
          </fieldset>
        )}

        <div data-field="amount">
          <label htmlFor={`${id}-amount`} className={legend}>
            {words.amount}
          </label>
          <input
            id={`${id}-amount`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            dir="ltr"
            value={amount}
            onChange={(event) => {
              // The most they can pay stays in view while they type.
              if (wrong?.text === copy.problems.noAmount) setWrong(null);
              setAmount(cleanAmount(event.target.value));
            }}
            aria-invalid={wrong?.at === "amount"}
            aria-describedby={describedBy("amount")}
            className="mt-2 block h-12 w-full scroll-mt-40 rounded-lg border border-slate-400 bg-white px-4 text-lg tabular-nums text-slate-950 focus:border-(color:--practice-accent) focus:ring-2 focus:ring-(color:--practice-accent) rtl:text-right dark:border-slate-500 dark:bg-slate-950 dark:text-white dark:focus:border-(color:--practice-accent)"
          />
          {error("amount")}
        </div>

        {noRoom ? (
          <p className={`text-sm ${muted}`}>{words.noRoom}</p>
        ) : (
          <div>
            <label htmlFor={`${id}-message`} className={legend}>
              {words.message}
            </label>
            <select
              id={`${id}-message`}
              value={message ?? ""}
              onChange={(event) => setMessage((event.target.value || null) as MessageId | null)}
              className="mt-2 block h-12 w-full rounded-lg border border-slate-400 bg-white px-4 text-base text-slate-950 focus:border-(color:--practice-accent) focus:ring-2 focus:ring-(color:--practice-accent) dark:border-slate-500 dark:bg-slate-950 dark:text-white dark:focus:border-(color:--practice-accent)"
            >
              <option value="">{words.noMessage}</option>
              {MESSAGES.map((key) => (
                <option key={key} value={key}>
                  {copy.messages[key]}
                </option>
              ))}
            </select>
          </div>
        )}

        {paysFrom.length > 1 && (
          <fieldset data-field="from" aria-describedby={describedBy("from")}>
            <legend className={legend}>{words.from}</legend>
            <div className="mt-2 grid gap-2">
              {paysFrom.map((source) => (
                <Choice
                  key={source}
                  name={`${id}-from`}
                  value={source}
                  chosen={from}
                  onChoose={choose(setFrom)}
                  label={source === "private" ? words.fromPrivate : words.fromPublic}
                  amount={<Amount zat={has[source]} />}
                />
              ))}
            </div>
            {error("from")}
          </fieldset>
        )}
      </div>
      {error("all")}
    </Sheet>
  );
}

/** All at once or in round pieces. The wallet explains both before it asks. */
export function MoveForm({
  game,
  draft,
  onReview,
  onBack,
}: {
  game: Game;
  draft: Move | null;
  onReview: (action: Action) => void;
  onBack: () => void;
}) {
  const { copy, say, time } = useTexts();
  const words = copy.move;
  const id = useId();
  const problemText = useProblemText();
  const [how, setHow] = useState<Move["how"] | null>(draft?.how ?? null);
  const [wrong, setWrong] = useState(false);
  const plan = propose(game.world, { type: "move", how: "pieces" });
  const single = propose(game.world, { type: "move", how: "now" });
  if ("problem" in single) return <Sheet title={words.heading} onBack={onBack}>{<p className="mt-2">{problemText(single)}</p>}</Sheet>;

  const pieces = "problem" in plan ? [] : plan.pieces;
  return (
    <Sheet
      title={words.heading}
      submit={copy.pay.review}
      onSubmit={() => (how ? onReview({ type: "move", how }) : setWrong(true))}
      onBack={onBack}
    >
      <fieldset aria-describedby={wrong ? id : undefined} className="mt-3">
        <legend className="sr-only">{words.heading}</legend>
        <div className="grid gap-2">
          <Choice name={`${id}-how`} value="now" chosen={how} onChoose={setHow} label={words.now} detail={words.nowNote} />
          {pieces.length > 0 && (
            <Choice
              name={`${id}-how`}
              value="pieces"
              chosen={how}
              onChoose={setHow}
              label={words.pieces}
              detail={say(words.piecesNote, { count: pieces.length, time: time(pieces[pieces.length - 1].inBlocks) })}
            />
          )}
        </div>
      </fieldset>
      {wrong && !how && <Wrong id={id}>{words.choose}</Wrong>}
    </Sheet>
  );
}
