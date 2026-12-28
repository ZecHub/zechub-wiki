"use client";

import { useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { readAddress, type Found } from "@/lib/saplingPause/address";
import type { Choice, Tone } from "@/lib/saplingPause/answers";
import { focus, quiet, strong, text } from "./styles";
import type { SaplingCopy } from "./text";
import Verdict from "./Verdict";

const TONES: Record<Found, Tone> = {
  sapling: "act",
  mixed: "look",
  none: "fine",
  public: "fine",
  sprout: "look",
  testnet: "fine",
  viewingKey: "look",
  secret: "act",
  broken: "look",
  unknown: "look",
};
const NEXT: Choice[] = ["wallet", "words", "walletDat", "key"];

/** Reads an address in the browser. There is no request here, and a secret doesn't stay in the field. */
export default function AddressCheck({ copy, onChoose }: { copy: SaplingCopy; onChoose: (choice: Choice) => void }) {
  const [address, setAddress] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const id = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const { field, clear, note } = copy.answers.address;

  function read(value: string) {
    const result = readAddress(value);
    setAddress(result === "secret" || result === "viewingKey" ? "" : value);
    // While somebody is typing, the first letters say nothing yet.
    setFound(result === "empty" || (result === "unknown" && value.trim().length < 4) ? null : result);
  }

  return (
    <div className="mt-3">
      <div className="flex min-h-11 max-w-2xl items-center justify-between gap-4">
        <label htmlFor={id} className={`text-sm font-semibold ${strong}`}>{field}</label>
        {address && (
          <button
            type="button"
            onClick={() => {
              read("");
              input.current?.focus();
            }}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold hover:text-(color:--accent) ${text} ${focus}`}
          >
            <X aria-hidden="true" className="size-4" />
            {clear}
          </button>
        )}
      </div>
      <textarea
        id={id}
        ref={input}
        value={address}
        onChange={(event) => read(event.target.value)}
        rows={3}
        dir="ltr"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        placeholder="zs1…"
        aria-describedby={`${id}-note`}
        className={`w-full max-w-2xl resize-y rounded-xl border border-slate-400 bg-white px-4 py-3 font-mono text-base break-all text-slate-950 placeholder:text-slate-500 dark:border-slate-500 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-400 ${focus}`}
      />
      <div aria-live="polite" className="mt-4 empty:hidden">
        {found && <Verdict tone={TONES[found]} title={copy.found[found].verdict}>{copy.found[found].text}</Verdict>}
      </div>
      <p id={`${id}-note`} className={`mt-4 max-w-[68ch] leading-relaxed ${quiet}`}>{note}</p>
      {(found === "sapling" || found === "mixed") && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {NEXT.map((choice) => (
            <li key={choice}>
              <button
                type="button"
                onClick={() => onChoose(choice)}
                className={`min-h-11 rounded-lg border border-slate-400 px-4 text-sm font-semibold transition-colors duration-150 hover:bg-slate-100 dark:border-slate-500 dark:hover:bg-slate-800 ${strong} ${focus}`}
              >
                {copy.choices[choice].label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
