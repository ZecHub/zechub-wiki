"use client";

import type { MouseEvent } from "react";
import { Check } from "lucide-react";
import { EXERCISES, FREE_PLAY } from "@/lib/practice/exercises";
import type { ExerciseId } from "@/lib/practice/game";
import { linkTo } from "./address";
import { useTexts } from "./PracticeText";
import { muted } from "./styles";
import type { useProgress } from "./useProgress";

export default function ExerciseList({
  current,
  progress,
  onOpen,
}: {
  current: ExerciseId;
  progress: ReturnType<typeof useProgress>;
  onOpen: (id: ExerciseId) => void;
}) {
  const { copy, say } = useTexts();
  const { solved, keeps, blocked, setKeeps } = progress;
  const open = (event: MouseEvent, id: ExerciseId) => {
    // Opening one in a new tab still works.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onOpen(id);
  };
  return (
    <section aria-labelledby="practice-list" className="mt-14">
      <h2 id="practice-list" className="text-2xl font-semibold text-slate-950 dark:text-white">
        {copy.list.heading}
      </h2>
      <p className={`mt-1 ${muted}`}>{say(copy.solvedOf, { done: solved.length, total: EXERCISES.length })}</p>
      <ol className="mt-4 grid gap-x-10 lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-5">
        {[...EXERCISES, FREE_PLAY].map(({ id }, i) => {
          const done = solved.includes(id);
          const isCurrent = id === current;
          return (
            <li key={id} className="border-b border-slate-300 dark:border-slate-700">
              <a
                href={linkTo(id)}
                onClick={(event) => open(event, id)}
                aria-current={isCurrent ? "step" : undefined}
                className={`flex min-h-14 items-center gap-3 rounded-lg px-2 py-2 transition-colors duration-150 hover:bg-slate-200/60 focus-visible:ring-2 focus-visible:ring-(color:--practice-accent) dark:hover:bg-slate-800/70 ${isCurrent ? "font-semibold text-slate-950 dark:text-white" : "text-slate-800 dark:text-slate-100"}`}
              >
                <span
                  aria-hidden="true"
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${
                    done
                      ? "bg-emerald-700 text-white"
                      : isCurrent
                        ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950"
                        : "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100"
                  }`}
                >
                  {done ? <Check size={16} strokeWidth={3} /> : i < EXERCISES.length ? i + 1 : "+"}
                </span>
                {copy.exercises[id].title}
                {done && <span className="sr-only">({copy.list.solved})</span>}
              </a>
            </li>
          );
        })}
      </ol>
      <label className="mt-6 flex min-h-11 w-fit cursor-pointer items-center gap-3 text-slate-900 dark:text-slate-100">
        <input
          type="checkbox"
          checked={keeps}
          onChange={(event) => setKeeps(event.target.checked)}
          className="size-5 shrink-0 rounded-[4px] border-slate-500 text-(color:--practice-fill) focus:ring-0 focus:ring-offset-0 focus-visible:ring-2 focus-visible:ring-(color:--practice-accent) dark:border-slate-400 dark:not-checked:bg-transparent dark:checked:border-(color:--practice-accent)"
        />
        {copy.list.keep}
      </label>
      <p role="status" className={`max-w-prose text-sm ${muted}`}>
        {blocked ? copy.list.cantKeep : copy.list.keepNote}
      </p>
    </section>
  );
}
