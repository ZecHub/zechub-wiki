"use client";

import { FormEvent, useEffect, useRef, useState, type ReactNode } from "react";
import { Eye, EyeOff, KeyRound, Lock, OctagonAlert, Sparkles } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { AddressFacts, TransactionFacts } from "@/lib/whatsPublic/facts";
import { readInput, type PastedInput } from "@/lib/whatsPublic/input";
import { EXAMPLE_FACTS } from "@/lib/whatsPublic/example";
import { addressReport, transactionReport, type Report, type Sentence } from "@/lib/whatsPublic/sentences";

// Shows people what their own address or payment gives away. Everything private is
// recognised here in the browser and stays here. Only a public address or a
// transaction ID is sent, and only after the button was pressed.

const TEXT = "text-zinc-600 dark:text-[#c5d0dc]";
const QUIET = "text-zinc-500 dark:text-[#7a8a9e]";
const STRONG = "text-zinc-900 dark:text-white";

type View =
  | { kind: "nothing" }
  | { kind: "loading" }
  | { kind: "message"; text: string }
  | { kind: "secret" | "viewing-key" | "private" }
  | { kind: "mixed"; address: string }
  | { kind: "report"; report: Report; advice: boolean; example?: boolean };

const MESSAGES: Partial<Record<PastedInput["kind"], string>> = {
  empty: "Paste an address or a transaction ID first.",
  broken: "There's a typing mistake in this address: its check digits don't match. Copy it again as a whole.",
  testnet: "This is a testnet address. It holds test coins without value, so there's nothing to look up.",
  unknown: "This doesn't look like a Zcash address or a transaction ID. Addresses start with t1, t3, tex1, u1, tu1, zu1 or zs1.",
};

const PROBLEMS: Record<string, string> = {
  "not-found": "The chain doesn't know this one. A new address has nothing to show until its first payment, and a new payment can take a minute to appear.",
  busy: "Too many people are asking right now. Please try again in a minute.",
  "too-fast": "That was a lot of questions at once. Please try again in a minute.",
};
/** A private key can look exactly like a transaction ID. Only the chain can tell, so we have to say it afterwards. */
const MAYBE_A_KEY = "If that was a private key and not a transaction ID, move your ZEC to a new wallet now: it was sent to our server and to ZecBlock.";
const PROBLEM = "The public record can't be loaded right now. Please try again in a moment.";

/** t1Kz…9fQ: enough to recognise your own, not enough to copy. */
const short = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;

async function lookUp(question: { address: string } | { txid: string }, signal: AbortSignal): Promise<View> {
  const response = await fetch("/api/zecblock/public-view", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(question),
    signal,
  });
  const body = (await response.json().catch(() => null)) as
    | { address?: AddressFacts; transaction?: TransactionFacts; error?: string }
    | null;
  if (response.ok && body?.address) return { kind: "report", report: addressReport(body.address), advice: true };
  if (response.ok && body?.transaction) {
    const { type } = body.transaction;
    return { kind: "report", report: transactionReport(body.transaction), advice: type !== "private" && type !== "mining" };
  }
  const text = PROBLEMS[body?.error ?? ""] ?? PROBLEM;
  return { kind: "message", text: "txid" in question && body?.error === "not-found" ? `${text} ${MAYBE_A_KEY}` : text };
}

export default function WhatsPublic() {
  const [input, setInput] = useState("");
  const [view, setView] = useState<View>({ kind: "nothing" });
  const running = useRef<AbortController | null>(null);
  const result = useRef<HTMLDivElement>(null);

  useEffect(() => () => running.current?.abort(), []);

  function show(next: View) {
    setView(next);
    if (next.kind !== "loading" && next.kind !== "nothing") requestAnimationFrame(() => result.current?.focus({ preventScroll: true }));
  }

  function stop() {
    running.current?.abort();
    running.current = null;
  }

  async function ask(question: { address: string } | { txid: string }) {
    stop();
    const controller = new AbortController();
    running.current = controller;
    show({ kind: "loading" });
    const next = await lookUp(question, controller.signal).catch((): View => ({ kind: "message", text: PROBLEM }));
    if (running.current === controller) show(next);
  }

  function change(value: string) {
    stop();
    const { kind } = readInput(value);
    // A key must not stay on the screen, not even until the button is pressed.
    if (kind === "secret" || kind === "viewing-key") {
      setInput("");
      show({ kind });
      return;
    }
    setInput(value);
    setView({ kind: "nothing" });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    stop();
    const pasted = readInput(input);
    if (pasted.kind === "public") void ask({ address: pasted.address });
    else if (pasted.kind === "transaction") void ask({ txid: pasted.txid });
    else if (pasted.kind === "mixed") show({ kind: "mixed", address: pasted.address });
    else if (pasted.kind === "private") show({ kind: "private" });
    else show({ kind: "message", text: MESSAGES[pasted.kind] ?? PROBLEM });
  }

  function example(next: View) {
    stop();
    setInput("");
    show(next);
  }

  return (
    <form onSubmit={submit} dir="ltr" lang="en" className="space-y-5">
      <div className={`flex gap-3 rounded-xl border border-[#F4B728]/10 bg-[#F4B728]/5 px-4 py-3 text-sm leading-relaxed ${QUIET}`}>
        <Lock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#F4B728]" />
        <p>
          Paste your own address or a payment of yours. A private address never leaves your browser. For a public address or a transaction ID,
          our server asks{" "}
          <a href="https://zecblock.com" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#8a6200] hover:underline dark:text-[#F4B728]">
            ZecBlock
          </a>
          , a block explorer. ZecBlock sees the address, but not who is asking, and we don&apos;t store it.
        </p>
      </div>

      <div>
        <label htmlFor="whats-public-input" className={`mb-1.5 ml-1 block text-[11px] font-semibold uppercase tracking-[0.1em] ${QUIET}`}>
          Your address or transaction ID
        </label>
        <textarea
          id="whats-public-input"
          value={input}
          onChange={(event) => change(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          rows={3}
          placeholder="t1… or u1…"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={`w-full resize-y rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3.5 font-mono text-[15px] break-all outline-none transition-all duration-200 placeholder:text-zinc-500 focus:border-[#F4B728] focus:ring-2 focus:ring-[#F4B728]/15 dark:border-[#243040] dark:bg-[#0f1720] dark:placeholder:text-[#7a8a9e] ${STRONG}`}
        />
        <div className={`mt-2 flex flex-wrap items-center gap-2 text-xs ${QUIET}`}>
          <span>See an example:</span>
          <ExampleButton onClick={() => example({ kind: "report", report: addressReport(EXAMPLE_FACTS), advice: true, example: true })}>
            public address
          </ExampleButton>
          <ExampleButton onClick={() => example({ kind: "private" })}>private address</ExampleButton>
        </div>
      </div>

      <button
        type="submit"
        disabled={view.kind === "loading" || !input.trim()}
        className="w-full rounded-xl bg-gradient-to-r from-[#F4B728] to-[#d9a520] px-4 py-3 text-sm font-bold text-[#151e29] transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
      >
        {view.kind === "loading" ? "Reading the public record…" : "Show me what the world sees"}
      </button>

      {view.kind !== "nothing" && view.kind !== "loading" && (
        <div
          ref={result}
          tabIndex={-1}
          aria-live="polite"
          className="flex flex-col items-start gap-4 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-5 outline-none sm:px-5 dark:border-[#243040] dark:bg-[#0f1720]"
        >
          <Result view={view} onAsk={(address) => void ask({ address })} />
        </div>
      )}
    </form>
  );
}

function ExampleButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-full border border-zinc-200 px-2.5 py-1 font-medium transition-colors hover:border-[#F4B728]/50 dark:border-[#243040] ${TEXT}`}
    >
      <Sparkles aria-hidden="true" className="h-3 w-3" />
      {children}
    </button>
  );
}

function Headline({ icon: Icon, tone, children }: { icon: typeof Eye; tone: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${tone}`}>
        <Icon aria-hidden="true" className="h-5 w-5" />
      </span>
      <h3 className={`m-0 text-[16px] font-semibold leading-snug ${STRONG}`}>{children}</h3>
    </div>
  );
}

const SEEN = "border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-400";
const HIDDEN = "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
const TONE = { seen: SEEN, hidden: HIDDEN };
const ICON = { seen: Eye, hidden: EyeOff };
const DANGER = "border-red-500/20 bg-red-500/10 text-red-700 dark:text-red-400";

function Sentences({ sentences }: { sentences: Sentence[] }) {
  return (
    <ul className="m-0 w-full list-none divide-y divide-zinc-200 p-0 dark:divide-[#243040]">
      {sentences.map(({ tone, title, text }) => {
        const Icon = ICON[tone];
        return (
          <li key={title} className="flex gap-3 py-3 first:pt-0 last:pb-0">
            <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border ${TONE[tone]}`}>
              <Icon aria-hidden="true" className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <div className={`text-sm font-semibold ${STRONG}`}>
                {title}
                <span className="sr-only">{tone === "seen" ? " (anyone can see this)" : " (nobody can see this)"}</span>
              </div>
              <p className={`m-0 text-sm leading-relaxed break-words ${TEXT}`}>{text}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const PRIVATE: Sentence[] = [
  { tone: "hidden", title: "What you have", text: "Nobody can look up a balance." },
  { tone: "hidden", title: "What went in and out", text: "Nobody can read amounts, dates or how often you were paid." },
  { tone: "hidden", title: "Who you deal with", text: "Nobody can read who paid you or whom you paid." },
  { tone: "hidden", title: "Your other addresses", text: "Nobody can tell from the chain that they belong together." },
];

function Result({ view, onAsk }: { view: View; onAsk: (address: string) => void }) {
  switch (view.kind) {
    case "message":
      return <p className={`m-0 text-sm leading-relaxed ${TEXT}`}>{view.text}</p>;
    case "secret":
      return (
        <>
          <Headline icon={OctagonAlert} tone={DANGER}>Careful, that looks like seed words or a private key</Headline>
          <p className={`m-0 text-sm leading-relaxed ${TEXT}`}>
            We removed it from the field, and it wasn&apos;t sent anywhere. Whoever has it can take your ZEC. Never paste it into a website, this
            one included. If you&apos;ve entered it on another site, move your ZEC to a new wallet now.
          </p>
        </>
      );
    case "viewing-key":
      return (
        <>
          <Headline icon={KeyRound} tone={SEEN}>That&apos;s a viewing key, not an address</Headline>
          <p className={`m-0 text-sm leading-relaxed ${TEXT}`}>
            We removed it from the field, and it wasn&apos;t sent anywhere. Whoever has it can read your payments, but can&apos;t spend your ZEC. The{" "}
            <Link href="/tools?tool=viewing-key" className="font-semibold text-[#8a6200] underline dark:text-[#F4B728]">Viewing Key Inspector</Link> shows you what exactly.
          </p>
        </>
      );
    case "private":
      return (
        <>
          <Headline icon={EyeOff} tone={HIDDEN}>Nobody can read anything about a private address</Headline>
          <Sentences sentences={PRIVATE} />
          <p className={`m-0 text-xs leading-relaxed ${QUIET}`}>
            Only you see it, and people you gave a viewing key. Whoever pays you knows about that one payment. This was checked in your browser: no
            address was sent anywhere.
          </p>
        </>
      );
    case "mixed":
      return (
        <>
          <Headline icon={Eye} tone={SEEN}>This address has a private part and a public one</Headline>
          <p className={`m-0 text-sm leading-relaxed ${TEXT}`}>
            Most wallets pay the private part, and then nobody can read anything. But some wallets and exchanges can only pay the public part,{" "}
            <span className={`font-mono ${STRONG}`}>{short(view.address)}</span>, and everyone can see that. So far nothing was sent anywhere.
          </p>
          <button
            type="button"
            onClick={() => onAsk(view.address)}
            className={`rounded-xl border border-[#F4B728]/50 px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-[#F4B728]/10 ${STRONG}`}
          >
            Look up the public part
          </button>
        </>
      );
    case "report":
      return (
        <>
          <Headline icon={ICON[view.report.tone]} tone={TONE[view.report.tone]}>{view.report.headline}</Headline>
          {view.example && <p className={`m-0 text-xs ${QUIET}`}>A made-up example. No real person&apos;s address.</p>}
          <Sentences sentences={view.report.sentences} />
          {view.report.basis.map((line) => (
            <p key={line} className={`m-0 text-xs leading-relaxed ${QUIET}`}>{line}</p>
          ))}
          {view.advice && <Advice />}
        </>
      );
    default:
      return null;
  }
}

function Advice() {
  const link = "font-semibold text-[#8a6200] underline dark:text-[#F4B728]";
  return (
    <div className="w-full border-t border-zinc-200 pt-4 dark:border-[#243040]">
      <h4 className={`m-0 text-sm font-semibold ${STRONG}`}>What you can do</h4>
      <ol className={`mb-0 mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed ${TEXT}`}>
        <li>
          Use a <Link href="/wallets" className={link}>wallet with private addresses</Link> and give out only those from now on.
        </li>
        <li>Move what you have on public addresses into the private pool.</li>
        <li>
          If you ever take some out again, use a different amount and don&apos;t hurry. The{" "}
          <Link href="/tools?tool=linkability" className={link}>Linkability Check</Link> tells you whether the two can be connected.
        </li>
      </ol>
      <p className={`mb-0 mt-3 text-xs leading-relaxed ${QUIET}`}>
        What&apos;s on the public record stays there for good. But from the day you switch, there&apos;s nothing new to read.
      </p>
    </div>
  );
}
