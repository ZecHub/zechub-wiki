import { useCallback, useEffect, useRef, useState } from "react";
import { isRecentDeposits, withRecent, type Deposits, type RecentDeposits } from "@/lib/amilinkable/recent";
import type { ShieldEvent } from "@/lib/amilinkable/shields";

export interface KnownDeposits extends Deposits {
  /** How long before the last look at the sources `countedTo` was. */
  behindMs: number;
}

export type DepositsState = { status: "loading" } | { status: "error"; message: string } | ({ status: "ready" } & KnownDeposits);

/** Two checks within this time use the same deposits. A block comes about every 25 seconds. */
const REUSE_MS = 20_000;
/** The 30-day list is 400 KB, and the server asks for a new one every five minutes. */
const LIST_REUSE_MS = 5 * 60_000;
/** A little longer than the server waits for ZecBlock. */
const LIMIT_MS = 10_000;

/** Null if they cannot be loaded: the 30-day list alone still answers most of the question. */
async function loadRecent(): Promise<RecentDeposits | null> {
  try {
    const response = await fetch("/api/zecblock/deposits", { signal: AbortSignal.timeout(LIMIT_MS) });
    const body: unknown = await response.json();
    return response.ok && isRecentDeposits(body) ? body : null;
  } catch {
    return null;
  }
}

/**
 * The deposits an amount is compared with: a 30-day list plus the newest ones,
 * which `refresh` reads again before every check.
 */
export function useDeposits(loadList: (signal: AbortSignal) => Promise<ShieldEvent[]>) {
  const [state, setState] = useState<DepositsState>({ status: "loading" });
  const list = useRef<{ at: number; events: ShieldEvent[] }>({ at: 0, events: [] });
  const recent = useRef<RecentDeposits | null>(null);
  const last = useRef<{ at: number; known: KnownDeposits } | null>(null);

  const combine = useCallback((answer: RecentDeposits | null): KnownDeposits => {
    if (answer) recent.current = answer;
    const now = Date.now();
    const deposits = withRecent(list.current.events, recent.current, now);
    return { ...deposits, behindMs: now - deposits.countedTo, upToDate: deposits.upToDate && answer !== null };
  }, []);

  const publish = useCallback((known: KnownDeposits) => {
    last.current = { at: Date.now(), known };
    setState({ status: "ready", ...known });
    return known;
  }, []);

  const refresh = useCallback(async (): Promise<KnownDeposits> => {
    if (last.current?.known.upToDate && Date.now() - last.current.at < REUSE_MS) return last.current.known;
    const answer = await loadRecent();
    let known = combine(answer);
    // The newest deposits are missing, or the tab was open for so long that they no longer reach back to the list.
    if (!known.upToDate && Date.now() - list.current.at >= LIST_REUSE_MS) {
      const events = await loadList(AbortSignal.timeout(LIMIT_MS)).catch(() => null);
      if (events) {
        list.current = { at: Date.now(), events };
        known = combine(answer);
      }
    }
    return publish(known);
  }, [combine, loadList, publish]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([loadList(controller.signal), loadRecent()])
      .then(([events, answer]) => {
        if (controller.signal.aborted) return;
        list.current = { at: Date.now(), events };
        publish(combine(answer));
      })
      .catch((e) => {
        if (!controller.signal.aborted) setState({ status: "error", message: e instanceof Error ? e.message : "Could not load recent deposits." });
      });
    return () => controller.abort();
  }, [combine, loadList, publish]);

  return { state, refresh };
}
