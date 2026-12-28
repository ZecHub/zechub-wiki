"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AtSign, CircleQuestionMark, Clock, FileKey, KeyRound, Landmark, ScrollText, Smartphone, Usb, UsersRound, type LucideIcon,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { anchorOf, ANSWERS, choiceAt, CHOICES, LINKS, TOOLS, type Choice, type Tool } from "@/lib/saplingPause/answers";
import type { Shown } from "@/lib/saplingPause/status";
import AddressCheck from "./AddressCheck";
import { focus, link, quiet, strong, text } from "./styles";
import type { SaplingCopy } from "./text";
import Verdict from "./Verdict";

const ICONS: Record<Choice, LucideIcon> = {
  wallet: Smartphone,
  words: ScrollText,
  walletDat: FileKey,
  key: KeyRound,
  address: AtSign,
  hardware: Usb,
  exchange: Landmark,
  multisig: UsersRound,
  unsure: CircleQuestionMark,
};

/** The parts of an answer that not every answer has. */
interface AnswerCopy {
  verdict: string;
  why: string;
  steps?: string[];
  missed?: string;
  note?: string;
}

interface Props {
  copy: SaplingCopy;
  stage: Shown;
  /** Whether the date is still to come. */
  ahead: boolean;
}

export default function SaplingCheck({ copy, stage, ahead }: Props) {
  const [open, setOpen] = useState<Choice | null>(null);
  const buttons = useRef(new Map<Choice, HTMLButtonElement>());
  const keepInPlace = useRef<{ choice: Choice; top: number } | null>(null);

  useEffect(() => {
    // A link such as /sapling#wallet-dat opens that answer, also when it is on this page.
    function follow() {
      const choice = choiceAt(window.location.hash);
      if (!choice) return;
      setOpen(choice);
      requestAnimationFrame(() => buttons.current.get(choice)?.scrollIntoView({ block: "start" }));
    }
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  // When an answer further up closes, the button under the finger must not move.
  useLayoutEffect(() => {
    const kept = keepInPlace.current;
    keepInPlace.current = null;
    const button = kept && buttons.current.get(kept.choice);
    if (kept && button) window.scrollBy({ top: button.getBoundingClientRect().top - kept.top, behavior: "instant" });
  }, [open]);

  function choose(choice: Choice) {
    const button = buttons.current.get(choice);
    if (button) keepInPlace.current = { choice, top: button.getBoundingClientRect().top };
    const next = open === choice ? null : choice;
    setOpen(next);
    window.history.replaceState(null, "", next ? `#${anchorOf(next)}` : window.location.pathname + window.location.search);
  }

  function jumpTo(choice: Choice) {
    setOpen(choice);
    window.history.replaceState(null, "", `#${anchorOf(choice)}`);
    requestAnimationFrame(() => {
      const button = buttons.current.get(choice);
      button?.scrollIntoView({ block: "start" });
      button?.focus({ preventScroll: true });
    });
  }

  // Each answer stands right after its button. "dense" lets the other buttons
  // of the row fill the gap, so on wide screens it opens below the row.
  return (
    <div className="mt-6 grid grid-flow-row-dense gap-3 imd:grid-cols-2 lg:grid-cols-3">
      {CHOICES.map((choice) => {
        const Icon = ICONS[choice];
        const { label, hint } = copy.choices[choice];
        const isOpen = open === choice;
        const [id, panel] = [`choice-${anchorOf(choice)}`, `answer-${anchorOf(choice)}`];
        return [
          <h3 key={choice} className="contents">
            <button
              ref={(button) => {
                if (button) buttons.current.set(choice, button);
              }}
              id={id}
              type="button"
              aria-expanded={isOpen}
              aria-controls={panel}
              onClick={() => choose(choice)}
              className={`flex min-h-20 scroll-mt-32 items-center gap-4 rounded-xl border px-4 py-3 text-start font-[family-name:var(--font-body)] transition-colors duration-150 ${focus} ${
                isOpen
                  ? "border-(color:--accent) bg-brand/10 dark:bg-brand/25"
                  : "border-slate-300 bg-white hover:border-slate-500 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:hover:border-slate-400 dark:hover:bg-slate-800"
              }`}
            >
              <Icon aria-hidden="true" className={`size-6 shrink-0 ${isOpen ? "text-(color:--accent)" : quiet}`} />
              <span className="min-w-0">
                <span className={`block font-semibold leading-snug ${strong}`}>{label}</span>
                <span className={`mt-0.5 block text-sm leading-snug break-words ${quiet}`}>{hint}</span>
              </span>
            </button>
          </h3>,
          <section
            key={`${choice}-answer`}
            id={panel}
            aria-labelledby={id}
            hidden={!isOpen}
            className="col-span-full mb-3 rounded-2xl border border-(color:--accent) bg-white p-5 imd:p-7 dark:bg-slate-900"
          >
            <Answer choice={choice} copy={copy} stage={stage} ahead={ahead} onChoose={jumpTo} />
          </section>,
        ];
      })}
    </div>
  );
}

interface AnswerProps extends Props {
  choice: Choice;
  onChoose: (choice: Choice) => void;
}

function Answer({ choice, copy, stage, ahead, onChoose }: AnswerProps) {
  const { tone, tools: all, links: everyLink = [], missed: shared, dated, stepsInPause } = ANSWERS[choice];
  const { verdict, why, steps: every = [], note, missed = shared && copy.missed[shared] }: AnswerCopy = copy.answers[choice];
  const paused = stage === "paused";
  // An answer that names the date makes way for the new state once the date is over.
  const isOver = dated && !ahead;
  const steps = paused && stepsInPause ? stepsInPause.map((k) => every[k]) : every;
  const tools = paused && isOver ? undefined : all;
  const links = paused ? everyLink.filter((name) => name !== "moving") : everyLink;
  return (
    <>
      {isOver ? (
        <Verdict tone="look" title={copy.status.stage[stage]}>
          {paused ? <>{missed}<span className="mt-3 block">{why}</span></> : why}
        </Verdict>
      ) : (
        <Verdict tone={tone} title={verdict}>{why}</Verdict>
      )}
      {choice === "address" && <AddressCheck copy={copy} onChoose={onChoose} />}
      {choice !== "address" && (steps.length > 0 || note) && (
        <div className={`mt-6 grid gap-x-10 gap-y-6 ${tools ? "lg:grid-cols-[3fr_2fr]" : ""}`}>
          <div>
            <ol className="max-w-[68ch] space-y-3 empty:hidden">
              {steps.map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-slate-200 text-sm font-semibold tabular-nums text-slate-900 dark:bg-slate-700 dark:text-white">
                    {index + 1}
                  </span>
                  <span className={`min-w-0 pt-0.5 leading-relaxed ${text}`}>{step}</span>
                </li>
              ))}
            </ol>
            {note && <p className={`max-w-[68ch] leading-relaxed ${steps.length ? "mt-4" : ""} ${quiet}`}>{note}</p>}
          </div>
          {tools && <Tools tools={tools} copy={copy} />}
        </div>
      )}
      {missed && !isOver && (ahead || paused) && (
        <div className="mt-6 flex gap-3 rounded-xl bg-slate-100 p-4 dark:bg-slate-800">
          <Clock aria-hidden="true" className={`mt-0.5 size-5 shrink-0 ${quiet}`} />
          <div className="min-w-0">
            <p className={`font-semibold ${strong}`}>{ahead ? copy.missedHeading : copy.status.stage.paused}</p>
            <p className={`mt-1 max-w-[68ch] leading-relaxed ${text}`}>{missed}</p>
          </div>
        </div>
      )}
      {links.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-3">
          {links.map((name) => (
            <li key={name}>
              {LINKS[name].startsWith("/") ? (
                <Link href={LINKS[name]} className={link}>{copy.tools[name]}</Link>
              ) : (
                <a href={LINKS[name]} target="_blank" rel="noopener noreferrer" className={link}>{copy.tools[name]}</a>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Tools({ tools, copy }: { tools: Tool[]; copy: SaplingCopy }) {
  return (
    <div>
      <p className={`font-semibold ${strong}`}>{copy.toolsHeading}</p>
      <ul className="mt-2 divide-y divide-slate-200 dark:divide-slate-700">
        {tools.map((tool) => {
          const { name, version, systems, href } = TOOLS[tool];
          return (
            <li key={tool} className="py-3 first:pt-1">
              <a href={href} target="_blank" rel="noopener noreferrer" className={link}>
                {name}
                <span className="sr-only">, {copy.tools.official}</span>
              </a>
              <p className={`mt-1 text-sm leading-relaxed ${text}`}>{copy.tools[tool]}</p>
              <p className={`mt-1 text-sm leading-relaxed ${quiet}`}>
                <bdi dir="ltr">{systems}</bdi> · {copy.tools.version.replace("{version}", version)}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
