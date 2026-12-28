"use client";

import { Check, Dices, Lightbulb, SearchCheck, X } from "lucide-react";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type RefObject } from "react";
import { Link } from "@/i18n/navigation";
import { CASE_ORDER, NOBODY, evidence, newCase, type Case, type CaseId, type Option } from "@/lib/followTheMoney/cases";
import { VisualizerCanvas } from "../VisualizerCanvas";
import { caseValues, fill, formatZec, useCopy, verdict, type Copy } from "./copy";
import { PoolMap, PublicRecord } from "./Record";

const READ_QUESTION = 10_000;
const READ_ANSWER = 11_000;
const SOLVABLE = CASE_ORDER.filter((id) => id !== "patient" && id !== "private");
const NOTHING: ReadonlySet<string> = new Set();

/** The same for everybody: the server draws it too, and a class can talk it through. */
export const FIRST_GAME = 421_337;
const newSeed = () => Math.floor(Math.random() * 1_000_000);

const PRIMARY = "rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-bold text-black transition-colors hover:bg-amber-300";

type Answers = Partial<Record<CaseId, string>>;

function labelOf({ id, zat, address, line }: Option, copy: Copy): string {
  if (id === NOBODY) return copy.play.nobody;
  if (line !== undefined) return fill(copy.record.line, { number: line });
  if (zat === undefined) return address!;
  return address ? fill(copy.play.withdrawal, { amount: formatZec(zat, copy), address }) : formatZec(zat, copy);
}

/** Scrolls inside the lesson's own frame, so that the page never jumps under the reader. */
function bringUp(element: HTMLElement | null) {
  const frame = element?.closest("section");
  if (element && frame) frame.scrollTop += element.getBoundingClientRect().top - frame.getBoundingClientRect().top - 16;
}

interface Props {
  onComplete?: () => void;
  autoStart?: boolean;
}

/** You are the spy. Four cases can be solved from the public record, two can't. */
export const FollowTheMoneyVisualizer = ({ onComplete, autoStart = false }: Props) => {
  const copy = useCopy();
  const [seed, setSeed] = useState(FIRST_GAME);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [choice, setChoice] = useState<string | null>(null);
  const [hints, setHints] = useState(0);
  const [followed, setFollowed] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(autoStart);
  const start = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const result = useRef<HTMLDivElement>(null);

  // Play All starting or stopping while the game is open.
  const [previousAutoStart, setPreviousAutoStart] = useState(autoStart);
  if (autoStart !== previousAutoStart) {
    setPreviousAutoStart(autoStart);
    setIsPlaying(autoStart);
  }

  const id = CASE_ORDER[index];
  const c = useMemo(() => newCase(id, seed), [id, seed]);
  const given = answers[id];
  const proof = useMemo(() => (given === undefined ? NOTHING : new Set(evidence(c))), [c, given]);
  const isLast = index === CASE_ORDER.length - 1;
  const text = copy.cases[id];
  const values = caseValues(c, copy);

  function open(next: number) {
    setIndex(next);
    setChoice(null);
    setHints(0);
    setFollowed(null);
    requestAnimationFrame(() => bringUp(start.current));
  }

  function reveal(option: string) {
    setAnswers((all) => ({ ...all, [id]: option }));
    setFollowed(null);
    requestAnimationFrame(() => bringUp(result.current));
  }

  function restart() {
    setSeed(newSeed());
    setAnswers({});
    setIsPlaying(false);
    open(0);
  }

  /** The button that was pressed is gone afterwards, so the keyboard needs a new place. */
  function moveOn(act: () => void, to: RefObject<HTMLElement | null>) {
    act();
    requestAnimationFrame(() => to.current?.focus({ preventScroll: true }));
  }

  /** Whoever starts to think for themselves shouldn't be told the answer after ten seconds. */
  function think(act: () => void) {
    setIsPlaying(false);
    act();
  }

  const goOn = useEffectEvent(() => {
    if (given === undefined) reveal(c.answer);
    else if (!isLast) open(index + 1);
    else {
      setIsPlaying(false);
      onComplete?.();
    }
  });
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setTimeout(goOn, given === undefined ? READ_QUESTION : READ_ANSWER);
    return () => clearTimeout(timer);
  }, [isPlaying, given, id]);

  return (
    <VisualizerCanvas
      title={copy.title}
      description={copy.description}
      currentStep={index}
      totalSteps={CASE_ORDER.length}
      isPlaying={isPlaying}
      onPrevious={() => index > 0 && open(index - 1)}
      onNext={() => !isLast && open(index + 1)}
      onPlay={() => setIsPlaying(true)}
      onPause={() => setIsPlaying(false)}
      onRestart={restart}
      iconHeader={<SearchCheck aria-hidden="true" className="hidden h-8 w-8 text-amber-500 imd:block" />}
    >
      <div ref={start} className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-3 py-4 imd:py-6">
        <CasePicker copy={copy} index={index} answers={answers} seed={seed} onOpen={open} />

        <div>
          <h2 ref={heading} tabIndex={-1} className="m-0 text-lg font-semibold text-foreground outline-none imd:text-xl">
            {index + 1}. {text.title}
          </h2>
          <p className="mb-0 mt-1.5 text-sm leading-relaxed text-muted-foreground imd:text-base">{fill(text.story, values)}</p>
        </div>

        {given !== undefined && (
          <div ref={result} tabIndex={-1} className="flex flex-col items-start gap-3 rounded-xl border border-border bg-card/60 p-4 outline-none">
            <Verdict c={c} choice={given} copy={copy} />
            <p className="m-0 text-sm leading-relaxed text-foreground">{fill(text.why, values)}</p>
            <p className="m-0 text-sm leading-relaxed text-muted-foreground">{text.lesson}</p>
            {!isLast && (
              <button type="button" onClick={() => moveOn(() => open(index + 1), heading)} className={PRIMARY}>
                {copy.play.next}
              </button>
            )}
          </div>
        )}

        {isLast && given !== undefined && <Ending copy={copy} answers={answers} seed={seed} onRestart={() => moveOn(restart, heading)} />}

        {id === "shortcut" || id === "patient" ? (
          <PoolMap c={c} copy={copy} proof={proof} />
        ) : (
          <>
            {id !== "private" && <Followed c={c} copy={copy} address={followed} />}
            <PublicRecord c={c} copy={copy} followed={followed} onFollow={(address) => think(() => setFollowed(address))} proof={proof} />
          </>
        )}

        {given === undefined && (
          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-3 p-0 text-base font-semibold text-foreground">{text.question}</legend>
            <div aria-live="polite" className="flex flex-col text-sm leading-relaxed text-foreground">
              {[text.hint1, text.hint2].slice(0, hints).map((hint) => (
                <p key={hint} className="mb-3 mt-0">{fill(hint, values)}</p>
              ))}
            </div>
            {hints < 2 && (
              <button
                type="button"
                onClick={() => think(() => setHints(hints + 1))}
                className="mb-3 inline-flex items-center gap-1.5 rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-amber-500/60"
              >
                <Lightbulb aria-hidden="true" className="h-4 w-4" />
                {hints ? copy.play.anotherHint : copy.play.hint}
              </button>
            )}
            <div className="grid gap-2 imd:grid-cols-2">
              {c.options.map((option) => (
                <label
                  key={option.id}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm text-foreground transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-amber-500 ${
                    choice === option.id ? "border-amber-500 bg-amber-500/15" : "border-border hover:border-amber-500/60"
                  }`}
                >
                  <input
                    type="radio"
                    name={`answer-${id}`}
                    value={option.id}
                    checked={choice === option.id}
                    onChange={() => think(() => setChoice(option.id))}
                    className="accent-amber-500"
                  />
                  <span className="min-w-0 break-words">{labelOf(option, copy)}</span>
                </label>
              ))}
            </div>
            <button
              type="button"
              disabled={choice === null}
              onClick={() => choice !== null && moveOn(() => reveal(choice), result)}
              className={`${PRIMARY} mt-3 disabled:cursor-not-allowed disabled:opacity-40`}
            >
              {copy.play.answer}
            </button>
          </fieldset>
        )}

        <p className="m-0 text-xs text-muted-foreground">{copy.play.madeUp}</p>
      </div>
    </VisualizerCanvas>
  );
};

function CasePicker({ copy, index, answers, seed, onOpen }: { copy: Copy; index: number; answers: Answers; seed: number; onOpen: (index: number) => void }) {
  return (
    <ol aria-label={copy.play.cases} className="m-0 flex list-none justify-center gap-1.5 p-0 imd:gap-2">
      {CASE_ORDER.map((id, k) => {
        const given = answers[id];
        const good = given !== undefined && verdict(newCase(id, seed), given).good;
        const Icon = good ? Check : X;
        const name = fill(copy.play.case, { number: k + 1, title: copy.cases[id].title });
        return (
          <li key={id}>
            <button
              type="button"
              aria-current={k === index ? "step" : undefined}
              aria-label={given === undefined ? name : `${name}, ${good ? copy.play.right : copy.play.wrong}`}
              onClick={() => onOpen(k)}
              className={`grid h-9 w-9 place-items-center rounded-full border text-sm font-bold transition-colors ${
                k === index ? "border-amber-500 bg-amber-400 text-black" : "border-border text-foreground hover:border-amber-500/60"
              }`}
            >
              {given === undefined ? k + 1 : <Icon aria-hidden="true" className="h-4 w-4" />}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** What the record says about the address the player tapped. */
function Followed({ c, copy, address }: { c: Case; copy: Copy; address: string | null }) {
  if (!address) return <p className="-mb-2 mt-0 text-sm text-muted-foreground">{copy.record.tap}</p>;
  const total = (side: "inputs" | "outputs") =>
    c.ledger.flatMap((tx) => tx[side]).reduce((zat, coin) => (coin.address === address ? zat + coin.zat : zat), 0);
  const lines = c.ledger.filter((tx) => [...tx.inputs, ...tx.outputs].some((coin) => coin.address === address)).length;
  const [received, handedOver] = [total("outputs"), total("inputs")];
  return (
    <p
      aria-live="polite"
      className="sticky top-2 z-10 -mb-2 mt-0 flex flex-wrap gap-x-4 gap-y-0.5 rounded-lg border border-amber-500 bg-background px-3 py-2 text-sm text-foreground"
    >
      <bdi className="font-mono font-semibold">{address}</bdi>
      <span>{fill(copy.record.lines, { number: lines })}</span>
      {received > 0 && <span>{fill(copy.record.received, { amount: formatZec(received, copy) })}</span>}
      {handedOver > 0 && <span>{fill(copy.record.handedOver, { amount: formatZec(handedOver, copy) })}</span>}
    </p>
  );
}

function Verdict({ c, choice, copy }: { c: Case; choice: string; copy: Copy }) {
  const { good, text } = verdict(c, choice);
  const Icon = good ? Check : X;
  return (
    <p className="m-0 flex items-center gap-2 text-base font-semibold text-foreground">
      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-white ${good ? "bg-emerald-600" : "bg-zinc-600"}`}>
        <Icon aria-hidden="true" className="h-4 w-4" />
      </span>
      {copy.verdict[text]}
    </p>
  );
}

/** "Use a <link>wallet</link>." with the words in between as a link. */
function WithLink({ text, href }: { text: string; href: string }) {
  const [before, words, after] = text.split(/<\/?link>/);
  return (
    <>
      {before}
      <Link href={href} className="font-semibold text-amber-700 underline dark:text-amber-400">{words}</Link>
      {after}
    </>
  );
}

function Ending({ copy, answers, seed, onRestart }: { copy: Copy; answers: Answers; seed: number; onRestart: () => void }) {
  const solved = SOLVABLE.filter((id) => answers[id] === newCase(id, seed).answer).length;
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-amber-500 bg-amber-500/10 p-4">
      <p className="m-0 text-base font-semibold text-foreground">{fill(copy.end.score, { number: solved, total: SOLVABLE.length })}</p>
      <p className="m-0 text-sm text-foreground">{copy.end.how}</p>
      <ul className="m-0 flex list-disc flex-col gap-1 ps-5 text-sm leading-relaxed text-foreground">
        <li><WithLink text={copy.end.wallet} href="/wallets" /></li>
        <li>{copy.end.pay}</li>
        <li><WithLink text={copy.end.takeOut} href="/tools?tool=linkability" /></li>
      </ul>
      <button type="button" onClick={onRestart} className={`${PRIMARY} inline-flex items-center gap-2`}>
        <Dices aria-hidden="true" className="h-4 w-4" />
        {copy.play.again}
      </button>
    </div>
  );
}

export default FollowTheMoneyVisualizer;
