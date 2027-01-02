"use client";

import { useEffect, useEffectEvent, useReducer, useRef, useState } from "react";
import { Lightbulb, RotateCcw } from "lucide-react";
import { EXERCISES, FREE_PLAY } from "@/lib/practice/exercises";
import { begin, play, type Exercise, type ExerciseId, type Step } from "@/lib/practice/game";
import { moveTo, useAskedExercise, useKnowsAddress } from "./address";
import ChatPanel from "./ChatPanel";
import ExerciseList from "./ExerciseList";
import { land } from "./land";
import { PracticeText, useTexts } from "./PracticeText";
import PublicPanel from "./PublicPanel";
import RestorePanel from "./RestorePanel";
import { landing, muted, quiet } from "./styles";
import type { PracticeCopy } from "./text";
import { useProgress } from "./useProgress";
import WalletPanel from "./WalletPanel";
import "./practice.css";

export default function PracticeWallet({ copy }: { copy: PracticeCopy }) {
  return (
    <PracticeText copy={copy}>
      <Practice />
    </PracticeText>
  );
}

function Practice() {
  const asked = useAskedExercise();
  const knowsAddress = useKnowsAddress();
  const progress = useProgress();
  const { solved } = progress;
  const isOpen = ({ id }: Exercise) => !solved.includes(id);
  const exercise = asked ?? EXERCISES.find(isOpen) ?? EXERCISES[0];
  /** Counts what the reader opened. The first exercise doesn't take the focus. */
  const [opened, setOpened] = useState(0);

  const open = (id: ExerciseId) => {
    if (id !== asked?.id) moveTo(id, "pushState");
    setOpened(opened + 1);
  };
  const others = [...EXERCISES.slice(EXERCISES.indexOf(exercise) + 1), ...EXERCISES];
  const next = others.find((other) => isOpen(other) && other.id !== exercise.id);

  return (
    <>
      <div className={knowsAddress ? undefined : "practice-early"}>
        {/* Until React runs, practice.css finds out here if a link asks for another exercise. */}
        {!knowsAddress && [...EXERCISES.slice(1), FREE_PLAY].map(({ id }) => <i key={id} id={id} hidden />)}
        <Play
          key={`${exercise.id}-${opened}`}
          exercise={exercise}
          takesFocus={opened > 0}
          solved={solved}
          // Solving it must not swap it for the next one.
          onFirstStep={() => moveTo(exercise.id, "replaceState")}
          onSolved={progress.markSolved}
          onNext={next ? () => open(next.id) : null}
          onFreePlay={() => open("free")}
          onStartOver={() => open(exercise.id)}
        />
      </div>
      <ExerciseList current={exercise.id} progress={progress} onOpen={open} />
    </>
  );
}

/** One exercise from its first step to its answer. */
function Play({
  exercise,
  takesFocus,
  solved,
  onFirstStep,
  onSolved,
  onNext,
  onFreePlay,
  onStartOver,
}: {
  exercise: Exercise;
  takesFocus: boolean;
  solved: readonly ExerciseId[];
  onFirstStep: () => void;
  onSolved: (id: ExerciseId) => void;
  onNext: (() => void) | null;
  onFreePlay: () => void;
  onStartOver: () => void;
}) {
  const { copy, say } = useTexts();
  const [game, dispatch] = useReducer(play, exercise, begin);
  const [live, setLive] = useState(false);
  const [showsHint, setShowsHint] = useState(false);
  const lastStep = useRef<Step["type"] | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const you = useRef<HTMLHeadingElement>(null);
  const everyone = useRef<HTMLHeadingElement>(null);
  const texts = copy.exercises[exercise.id];
  const number = EXERCISES.indexOf(exercise) + 1;

  const send = (step: Step) => {
    if (!live) {
      setLive(true);
      onFirstStep();
    }
    lastStep.current = step.type;
    dispatch(step);
  };

  const follow = useEffectEvent(() => {
    const step = lastStep.current;
    lastStep.current = null;
    if (!step) {
      if (takesFocus) land(title.current);
      return;
    }
    if (game.outcome.state === "solved") onSolved(exercise.id);
    const isPayment = step === "receive" || step === "shield" || step === "pay" || step === "move";
    if (game.outcome.state !== "open" || isPayment) land(everyone.current);
    else if (step === "wait") land(exercise.marks?.(game) ? everyone.current : you.current);
  });
  useEffect(() => follow(), [game]);

  const Panel = { wallet: WalletPanel, restore: RestorePanel, chat: ChatPanel }[exercise.scene];
  return (
    // One layer above the site's snow: in front of an amount, a flake looks like a decimal point.
    <section
      aria-labelledby="practice-title"
      className="relative z-41 mt-8 rounded-2xl border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900"
    >
      <div className="border-b border-slate-300 p-5 dark:border-slate-700 imd:p-7">
        <h2
          id="practice-title"
          ref={title}
          tabIndex={-1}
          className={`${landing} text-2xl font-semibold text-slate-950 dark:text-white`}
        >
          {texts.title}
        </h2>
        <p className="mt-2 max-w-prose text-base leading-relaxed text-slate-800 dark:text-slate-100">{texts.task}</p>
        {showsHint && (
          <p className={`mt-3 max-w-prose leading-relaxed ${muted}`} id="practice-hint">
            {texts.hint}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <div className="-ms-4 flex flex-wrap">
            <button
              type="button"
              aria-expanded={showsHint}
              aria-controls="practice-hint"
              onClick={() => setShowsHint(!showsHint)}
              className={quiet}
            >
              <Lightbulb size={16} aria-hidden="true" />
              {copy.hint}
            </button>
            {live && (
              <button type="button" onClick={onStartOver} className={quiet}>
                <RotateCcw size={16} aria-hidden="true" />
                {copy.startOver}
              </button>
            )}
          </div>
          {number > 0 && (
            <div className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm ${muted}`}>
              {say(copy.exerciseOf, { number, total: EXERCISES.length })}
              <span aria-hidden="true" className="flex gap-1">
                {EXERCISES.map(({ id }) => (
                  <span
                    key={id}
                    className={`h-1.5 w-4 rounded-full ${
                      solved.includes(id)
                        ? "bg-emerald-600 dark:bg-emerald-400"
                        : id === exercise.id
                          ? "bg-slate-900 dark:bg-white"
                          : "bg-slate-300 dark:bg-slate-700"
                    }`}
                  />
                ))}
              </span>
            </div>
          )}
        </div>
      </div>
      <div className="grid lg:grid-cols-2">
        <div className="min-w-0 p-5 imd:p-7">
          {/* The other half can be a long list. This one stays beside it. */}
          <div className="lg:sticky lg:top-28">
            <Panel game={game} send={send} headingRef={you} />
          </div>
        </div>
        <div className="min-w-0 rounded-b-2xl border-t border-slate-300 bg-slate-50 p-5 dark:border-slate-700 dark:bg-[#0b1322] imd:p-7 lg:rounded-es-none lg:border-s lg:border-t-0">
          <PublicPanel
            {...{ game, send, live, onNext, onFreePlay, onStartOver }}
            headingRef={everyone}
          />
        </div>
      </div>
    </section>
  );
}
