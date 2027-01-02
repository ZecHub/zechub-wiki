"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Lock } from "lucide-react";
import type { Case } from "@/lib/followTheMoney/cases";
import type { Coin, Tx } from "@/lib/followTheMoney/ledger";
import { fill, formatAmount, formatZec, type Copy } from "./copy";

// Money runs from left to right here in every language, like in a drawing.

interface RecordProps {
  c: Case;
  copy: Copy;
  /** The address the player follows. */
  followed: string | null;
  onFollow: (address: string | null) => void;
  /** Lines that matter for the answer, once it's out. */
  proof: ReadonlySet<string>;
}
type SideProps = Omit<RecordProps, "proof">;

function when(minutes: number, copy: Copy) {
  const clock = [Math.floor((minutes % 1440) / 60), minutes % 60].map((n) => String(n).padStart(2, "0")).join(":");
  return `${fill(copy.record.day, { number: Math.floor(minutes / 1440) + 1 })}, ${clock}`;
}

function Address({ address, c, copy, followed, onFollow }: SideProps & { address: string }) {
  const isFollowed = followed === address;
  const name = c.names[address] && copy.names[c.names[address]];
  return (
    <button
      type="button"
      aria-pressed={isFollowed}
      aria-label={fill(copy.record.follow, { address: name ? `${name}, ${address}` : address })}
      onClick={() => onFollow(isFollowed ? null : address)}
      className={`whitespace-nowrap rounded-md border px-1.5 py-1 font-mono text-xs transition-colors ${
        isFollowed
          ? "border-amber-500 bg-amber-400 text-black"
          : address === c.alice
            ? "border-amber-500/60 bg-amber-500/15 text-foreground hover:bg-amber-500/30"
            : "border-border bg-card text-foreground hover:border-amber-500/60"
      }`}
    >
      {name && <span className="mr-1.5 font-sans font-semibold">{name}</span>}
      {address}
    </button>
  );
}

function Side({ coins, pool, ...rest }: SideProps & { coins: Coin[]; pool?: number }) {
  const row = "flex flex-wrap items-center gap-x-2 gap-y-0.5";
  const amount = (zat: number) => (
    <span className="ml-auto whitespace-nowrap font-mono text-xs tabular-nums text-foreground">{formatZec(zat, rest.copy)}</span>
  );
  return (
    <ul className="m-0 flex min-w-0 list-none flex-col gap-1.5 p-0">
      {coins.map((coin) => (
        <li key={coin.address} className={row}>
          <Address address={coin.address} {...rest} />
          {amount(coin.zat)}
        </li>
      ))}
      {pool !== undefined && (
        <li className={row}>
          <span className="inline-flex items-center gap-1 rounded-md bg-zinc-900 px-1.5 py-1 text-xs font-semibold text-emerald-300 dark:bg-black">
            <Lock aria-hidden="true" className="h-3 w-3" />
            {rest.copy.record.pool}
          </span>
          {amount(pool)}
        </li>
      )}
    </ul>
  );
}

function Hidden({ copy }: { copy: Copy }) {
  return (
    <span className="rounded-md bg-zinc-900 px-3 py-0.5 text-center text-xs font-semibold tracking-widest text-emerald-300 dark:bg-black">
      <span aria-hidden="true">? ? ?</span>
      <span className="sr-only">{copy.record.hidden}</span>
    </span>
  );
}

function Line({ tx, number, proof, ...side }: RecordProps & { tx: Tx; number: number }) {
  const { copy } = side;
  const isProof = proof.has(tx.id);
  const time = when(tx.time, copy);
  return (
    <li
      data-proof={isProof || undefined}
      className={`rounded-xl border p-3 transition-colors duration-500 motion-reduce:transition-none ${
        isProof ? "border-amber-500 bg-amber-500/10" : "border-border/60 bg-card/40"
      }`}
    >
      <div className="mb-2 flex flex-wrap justify-between gap-x-4 text-[11px] text-muted-foreground">
        <span>
          {tx.private && <bdi className="mr-2 font-bold text-foreground">{fill(copy.record.line, { number })}</bdi>}
          <bdi>{time}</bdi>
        </span>
        <bdi>{fill(copy.record.fee, { amount: formatZec(tx.fee, copy) })}</bdi>
      </div>
      {tx.private ? (
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
          <Hidden copy={copy} />
          <ArrowRight aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
          <Hidden copy={copy} />
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-1.5 imd:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] imd:gap-4">
          <Side coins={tx.inputs} pool={tx.fromPool} {...side} />
          <ArrowRight aria-hidden="true" className="ml-3 h-4 w-4 rotate-90 text-muted-foreground imd:ml-0 imd:rotate-0" />
          <Side coins={tx.outputs} pool={tx.toPool} {...side} />
        </div>
      )}
    </li>
  );
}

export function PublicRecord(props: RecordProps) {
  return (
    <ol dir="ltr" aria-label={props.copy.record.title} className="m-0 flex list-none flex-col gap-2 p-0">
      {props.c.ledger.map((tx, k) => (
        <Line key={tx.id} tx={tx} number={k + 1} {...props} />
      ))}
    </ol>
  );
}

const ROW = 66;
const COLUMNS = "grid grid-cols-[minmax(0,5fr)_minmax(0,3fr)_minmax(0,5fr)]";

/** Deposits on the left, withdrawals on the right, and the dark in between. */
export function PoolMap({ c, copy, proof }: { c: Case; copy: Copy; proof: ReadonlySet<string> }) {
  const stayStill = useReducedMotion();
  const going = c.ledger.filter((tx) => tx.toPool);
  const coming = c.ledger.filter((tx) => tx.fromPool);
  const height = Math.max(going.length, coming.length) * ROW;
  const middle = (index: number) => index * ROW + ROW / 2;
  const start = middle(going.findIndex((tx) => tx.inputs[0].address === c.alice));
  const isSure = c.candidates.length === 1;

  const side = (list: Tx[], isIn: boolean) => (
    <ol aria-label={isIn ? copy.record.wentIn : copy.record.cameOut} className="m-0 list-none p-0">
      {list.map((tx) => {
        const { address, zat } = (isIn ? tx.inputs : tx.outputs)[0];
        const isMarked = proof.has(tx.id) || address === c.alice;
        return (
          <li key={tx.id} style={{ height: ROW }} className="flex items-center">
            <div
              data-proof={proof.has(tx.id) || undefined}
              className={`w-full min-w-0 rounded-lg border px-1.5 py-0.5 transition-colors duration-500 motion-reduce:transition-none ${
                isMarked ? "border-amber-500 bg-amber-500/10" : "border-border/60 bg-card/40"
              }`}
            >
              <bdi className="block text-left text-[10px] leading-tight text-muted-foreground">{when(tx.time, copy)}</bdi>
              <div className="font-mono text-xs font-semibold tabular-nums text-foreground">{formatAmount(zat, copy)}</div>
              {address === c.alice ? (
                <b className="block truncate text-[11px] leading-tight text-foreground">{copy.names.alice}</b>
              ) : (
                <div className="font-mono text-[10px] leading-tight text-muted-foreground">{address}</div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );

  return (
    <div dir="ltr">
      <div className={`${COLUMNS} mb-1.5 items-end text-center text-[11px] font-semibold leading-tight text-muted-foreground`}>
        <span>{copy.record.wentIn}</span>
        <span className="flex flex-col items-center gap-0.5 text-emerald-700 dark:text-emerald-400">
          <Lock aria-hidden="true" className="h-3.5 w-3.5" />
          {copy.record.pool}
        </span>
        <span>{copy.record.cameOut}</span>
      </div>
      <div className={COLUMNS}>
        {side(going, true)}
        <div className="relative overflow-hidden bg-zinc-900 dark:bg-black" style={{ height }}>
          {proof.size > 0 && (
            <motion.svg
              aria-hidden="true"
              initial={{ clipPath: "inset(0 100% 0 0)" }}
              animate={{ clipPath: "inset(0 0% 0 0)" }}
              transition={{ duration: stayStill ? 0 : 1.1, ease: "easeInOut" }}
              className="absolute inset-0 h-full w-full"
              viewBox={`0 0 100 ${height}`}
              preserveAspectRatio="none"
            >
              {coming.map((tx, k) =>
                c.candidates.includes(tx.id) ? (
                  <path
                    key={tx.id}
                    d={`M0 ${start} C50 ${start} 50 ${middle(k)} 100 ${middle(k)}`}
                    fill="none"
                    stroke="#f4b728"
                    strokeWidth={isSure ? 3 : 1.5}
                    strokeDasharray={isSure ? undefined : "5 5"}
                    vectorEffect="non-scaling-stroke"
                  />
                ) : null,
              )}
            </motion.svg>
          )}
        </div>
        {side(coming, false)}
      </div>
    </div>
  );
}
