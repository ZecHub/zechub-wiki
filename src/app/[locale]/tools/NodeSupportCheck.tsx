"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { ExternalLink, ServerCog } from "lucide-react";
import {
  NODE_SOFTWARE,
  NU7,
  compareVersions,
  countdown,
  parseVersion,
  type Countdown,
  type NodeSoftware,
  type NodeSupport,
} from "@/lib/nodeSupport";

const SOFTWARE = Object.keys(NODE_SOFTWARE) as NodeSoftware[];

const FIELD_CLASS = [
  "w-full bg-zinc-50 dark:bg-[#0f1720] border border-zinc-200 dark:border-[#243040]",
  "focus:border-[#F4B728] focus:ring-2 focus:ring-[#F4B728]/15",
  "rounded-xl px-4 py-3.5 text-[15px] outline-none transition-all duration-200",
  "text-zinc-900 dark:text-white disabled:opacity-60",
].join(" ");

const LABEL_CLASS = "block text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500 dark:text-[#7a8a9e] mb-1.5 ml-1";

const CARD_CLASS = "rounded-xl border border-zinc-200 dark:border-[#243040] bg-zinc-50 dark:bg-[#0f1720] px-4 py-5 imd:px-5";

const STATE_CLASS: Record<Countdown["state"], string> = {
  running: "text-emerald-700 dark:text-emerald-400",
  soon: "text-amber-700 dark:text-amber-400",
  stopped: "text-red-700 dark:text-red-400",
};

const fmt = (n: number) => n.toLocaleString("en-US");

const formatTime = (ts: number) =>
  new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    timeZoneName: "short",
  }).format(new Date(ts * 1000));

const NU7_DATE = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(NU7.time * 1000));

/** Where the release stands next to the one GitHub marks as the latest, which may be the lower number. */
function newestNote(name: string, version: string, newest: string | null) {
  if (newest === null) return `See all ${name} releases:`;
  const order = compareVersions(parseVersion(version)!.numbers, parseVersion(newest)!.numbers);
  if (order === 0) return "This is the newest release.";
  return order < 0 ? `The newest ${name} release is ${newest}.` : `This is newer than ${newest}, which GitHub marks as the latest full release.`;
}

function timeLeft(seconds: number) {
  const hours = Math.max(1, Math.round(seconds / 3600));
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"}`;
  return `${Math.floor(hours / 24)} days`;
}

async function fetchSupport(software: NodeSoftware, version: string | null, signal: AbortSignal): Promise<NodeSupport> {
  const query = new URLSearchParams({ software, ...(version === null ? {} : { version }) });
  const response = await fetch(`/api/node-support?${query}`, { signal });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    throw new Error(typeof body?.error === "string" ? body.error : "Could not check this release.");
  }
  return body as NodeSupport;
}

export default function NodeSupportCheck() {
  const [software, setSoftware] = useState<NodeSoftware>("zebra");
  const [version, setVersion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<NodeSupport | null>(null);
  const [newest, setNewest] = useState<Partial<Record<NodeSoftware, NodeSupport | string>>>({});
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    for (const id of SOFTWARE) {
      fetchSupport(id, null, controller.signal)
        .then((support) => setNewest((all) => ({ ...all, [id]: support })))
        .catch((err: Error) => {
          if (!controller.signal.aborted) setNewest((all) => ({ ...all, [id]: err.message }));
        });
    }
    return () => {
      controller.abort();
      controllerRef.current?.abort();
    };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const support = await fetchSupport(software, version, controller.signal);
      if (!controller.signal.aborted) setResult(support);
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not check this release.");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-3 rounded-xl bg-[#F4B728]/5 border border-[#F4B728]/10 px-4 py-3 text-sm text-zinc-600 dark:text-[#7a8a9e]">
        <ServerCog aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#F4B728]" />
        <p className="m-0">
          Every Zebra and Zakura release runs up to a fixed mainnet block and then shuts down. Install a newer release before that, or
          your node goes offline. Testnet nodes don&apos;t stop this way.
        </p>
      </div>

      <section aria-label="Newest releases" className="grid grid-cols-1 gap-3 imd:grid-cols-2">
        {SOFTWARE.map((id) => {
          const support = newest[id];
          return (
            <div key={id} data-testid={`newest-${id}`} className={CARD_CLASS}>
              {support === undefined || typeof support === "string" ? (
                <>
                  <h3 className="m-0 text-sm font-semibold text-zinc-900 dark:text-white">{NODE_SOFTWARE[id].name}</h3>
                  <p className="m-0 mt-2 text-sm text-zinc-500 dark:text-[#7a8a9e]">{support ?? "Checking…"}</p>
                </>
              ) : (
                <Support support={support} heading={`${NODE_SOFTWARE[id].name} ${support.version}`} />
              )}
            </div>
          );
        })}
      </section>

      <form onSubmit={submit} aria-busy={busy}>
        <div className="grid grid-cols-1 gap-4 imd:grid-cols-2">
          <div>
            <label htmlFor="node-software" className={LABEL_CLASS}>
              Your node
            </label>
            <select
              id="node-software"
              value={software}
              onChange={(event) => setSoftware(event.target.value as NodeSoftware)}
              className={FIELD_CLASS}
            >
              {SOFTWARE.map((id) => (
                <option key={id} value={id}>
                  {NODE_SOFTWARE[id].name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="node-version" className={LABEL_CLASS}>
              Its version
            </label>
            <input
              id="node-version"
              type="text"
              value={version}
              onChange={(event) => setVersion(event.target.value)}
              placeholder={software === "zebra" ? "8.0.0" : "1.10.2"}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              aria-describedby={error ? "node-hint node-error" : "node-hint"}
              className={`${FIELD_CLASS} font-mono`}
            />
          </div>
        </div>
        <p id="node-hint" className="mb-0 ml-1 mt-2 text-xs text-zinc-500 dark:text-[#7a8a9e]">
          <code>{NODE_SOFTWARE[software].command}</code> prints it.
        </p>
        <button
          type="submit"
          disabled={busy || !version.trim()}
          className="mt-4 w-full rounded-xl bg-gradient-to-r from-[#F4B728] to-[#d9a520] px-4 py-3 text-sm font-bold text-[#151e29] transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? "Checking…" : "Check this release"}
        </button>
        {error && (
          <p id="node-error" role="alert" className="mb-0 mt-4 text-sm leading-relaxed text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
      </form>

      <div aria-live="polite">
        {result && (
          <div data-testid="node-result" className={CARD_CLASS}>
            <Support support={result} heading={`${NODE_SOFTWARE[result.software].name} ${result.version}`} />
          </div>
        )}
      </div>

      <p className="m-0 text-xs leading-relaxed text-zinc-500 dark:text-[#7a8a9e]">
        The last block is read from each release&apos;s own source code on GitHub, and the current height comes from ZecBlock. The date
        assumes a block every 25 seconds, so it can move by a few hours. The node looks once an hour and can stop up to an hour later.
      </p>
    </div>
  );
}

function Support({ support, heading }: { support: NodeSupport; heading: string }) {
  const { software, version, newest, lastHeight, tip } = support;
  const { name, repo } = NODE_SOFTWARE[software];
  const count = lastHeight === null ? null : countdown(lastHeight, tip);
  const state = count?.state ?? "stopped";

  return (
    <>
      <h3 className="m-0 text-sm font-semibold text-zinc-900 dark:text-white">{heading}</h3>
      <p className={`m-0 mt-2 text-xl font-bold ${STATE_CLASS[state]}`}>
        {count === null
          ? "Can't follow mainnet"
          : state === "stopped"
            ? "No longer runs"
            : `Stops in about ${timeLeft(count.stopsAt - tip.time)}`}
      </p>
      <p className="m-0 mt-1 text-sm leading-relaxed text-zinc-600 dark:text-[#c5d0dc]">
        {count === null
          ? `It doesn't know the NU7 rules, so it can't go past block ${fmt(NU7.height - 1)}. NU7 began with the next one, on ${NU7_DATE}.`
          : state === "stopped"
            ? `Its last block was ${fmt(lastHeight!)}, and mainnet is at ${fmt(tip.height)}.`
            : `Its last block is ${fmt(lastHeight!)}, around ${formatTime(count.stopsAt)}. That is ${fmt(count.blocksLeft)} blocks from now.`}
      </p>
      <p className="m-0 mt-3 text-sm text-zinc-600 dark:text-[#c5d0dc]">
        {newestNote(name, version, newest)}{" "}
        <a
          href={`https://github.com/${repo}/releases${newest === null ? "" : `/tag/v${newest}`}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline dark:text-[#F4B728]"
        >
          {newest === null ? "GitHub" : "Release notes"} <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
        </a>
      </p>
    </>
  );
}
