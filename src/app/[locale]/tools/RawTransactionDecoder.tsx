"use client";

import { useState } from "react";
import {
  parseZcashTransaction,
  type ParsedTransaction,
} from "@/lib/zcash-tx-parser";
import type { RawTransactionDecoderMessages } from "./tool-messages";

const INPUT_CLASS =
  "w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-3 font-mono text-sm text-zinc-900 outline-none focus:border-[#F4B728] focus:ring-2 focus:ring-[#F4B728]/15 dark:border-[#243040] dark:bg-[#0f1720] dark:text-white";
const LABEL_CLASS =
  "mb-1.5 ml-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500 dark:text-[#7a8a9e]";

const versionLabel = (tx: ParsedTransaction) => {
  if (tx.version === 7) return "v7 (ZIP 248)";
  if (tx.version === 6) return "v6 (Ironwood)";
  if (tx.version === 5) return "v5 (NU5)";
  if (tx.version === 4 && tx.fOverwintered) return "v4 (Sapling)";
  if (tx.version === 3 && tx.fOverwintered) return "v3 (Overwinter)";
  return `v${tx.version}`;
};

export default function RawTransactionDecoder({
  messages,
  locale,
}: {
  messages: RawTransactionDecoderMessages;
  locale: string;
}) {
  const [hex, setHex] = useState("");
  const [network, setNetwork] = useState<"mainnet" | "testnet">("mainnet");
  const [result, setResult] = useState<ParsedTransaction | null>(null);
  const [error, setError] = useState<string | null>(null);

  function decode() {
    setError(null);
    setResult(null);
    try {
      const parsed = parseZcashTransaction(hex, network);
      setResult(parsed);
    } catch (reason) {
      const errorMessage = reason instanceof Error ? reason.message : "";
      const versionMatch = errorMessage.match(/^Unsupported transaction version: (\d+)$/);
      if (errorMessage === "Invalid hex string") setError(messages.errors.invalidHex);
      else if (errorMessage === "Transaction hex is too short") setError(messages.errors.tooShort);
      else if (errorMessage.includes("2 MB limit")) setError(messages.errors.tooLarge);
      else if (versionMatch) {
        setError(messages.errors.unsupportedVersion.replace("{version}", versionMatch[1]));
      } else if (errorMessage === "Unexpected trailing transaction data") {
        setError(messages.errors.trailingData);
      } else if (
        errorMessage.startsWith("Unexpected end") ||
        errorMessage.startsWith("Cannot skip") ||
        errorMessage.includes("trailing bytes") ||
        errorMessage.startsWith("v7 ")
      ) {
        setError(messages.errors.malformed);
      } else {
        setError(messages.errors.decodeFailed);
      }
    }
  }

  function clear() {
    setHex("");
    setResult(null);
    setError(null);
  }

  // Rare kinds of activity get a box only when the transaction has some.
  const joinSplits = result?.joinSplits?.length ?? 0;
  const pqInputs = result?.pqVin?.length ?? 0;
  const pqOutputs = result?.pqVout?.length ?? 0;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#F4B728]/10 bg-[#F4B728]/5 px-4 py-3 text-sm leading-relaxed text-zinc-600 dark:text-[#aab6c4]">
        {messages.privacyNotice}
      </div>

      <div>
        <label className={LABEL_CLASS} htmlFor="raw-zcash-transaction">
          {messages.inputLabel}
        </label>
        <textarea
          id="raw-zcash-transaction"
          value={hex}
          onChange={(event) => setHex(event.target.value)}
          placeholder={messages.inputPlaceholder}
          className={`${INPUT_CLASS} min-h-36 resize-y`}
          autoComplete="off"
          spellCheck={false}
          maxLength={4_000_000}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="sm:w-44">
          <label className={LABEL_CLASS} htmlFor="transaction-network">{messages.networkLabel}</label>
          <select
            id="transaction-network"
            value={network}
            onChange={(event) => setNetwork(event.target.value as "mainnet" | "testnet")}
            className={INPUT_CLASS}
          >
            <option value="mainnet">Mainnet</option>
            <option value="testnet">Testnet</option>
          </select>
        </div>
        <button
          type="button"
          onClick={decode}
          disabled={!hex.trim()}
          className="rounded-xl bg-[#F4B728] px-5 py-3 text-sm font-bold text-[#151e29] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {messages.decodeButton}
        </button>
        {(hex || result || error) && (
          <button
            type="button"
            onClick={clear}
            className="rounded-xl border border-zinc-200 px-4 py-3 text-sm font-semibold text-zinc-700 dark:border-[#243040] dark:text-[#c5d0dc]"
          >
            {messages.clearButton}
          </button>
        )}
      </div>

      {error && <p role="alert" className="text-sm leading-relaxed text-red-600 dark:text-red-400">{error}</p>}

      {result && (
        <section aria-label={messages.resultLabel} className="space-y-4">
          <dl className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm dark:border-[#243040] dark:bg-[#0f1720] sm:grid-cols-3">
            <Summary label={messages.versionLabel} value={versionLabel(result)} />
            <Summary
              label={messages.sizeLabel}
              value={messages.sizeValue.replace(
                "{size}",
                new Intl.NumberFormat(locale).format(result.size),
              )}
            />
            <Summary label={messages.transparentInputs} value={String(result.vin.length)} />
            <Summary label={messages.transparentOutputs} value={String(result.vout.length)} />
            {pqInputs + pqOutputs > 0 && (
              <>
                <Summary label={messages.postQuantumInputs} value={String(pqInputs)} />
                <Summary label={messages.postQuantumOutputs} value={String(pqOutputs)} />
              </>
            )}
            {joinSplits > 0 && (
              <Summary label={messages.sproutJoinSplits} value={String(joinSplits)} />
            )}
            <Summary label={messages.saplingSpends} value={String(result.nSpendsSapling)} />
            <Summary label={messages.saplingOutputs} value={String(result.nOutputsSapling)} />
            <Summary label={messages.orchardActions} value={String(result.orchardActions)} />
            <Summary label={messages.ironwoodActions} value={String(result.ironwoodActions)} />
          </dl>
          <details className="rounded-xl border border-zinc-200 dark:border-[#243040]">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-zinc-700 dark:text-[#c5d0dc]">
              {messages.showDecodedFields}
            </summary>
            <pre className="max-h-[32rem] overflow-auto border-t border-zinc-200 p-4 text-xs leading-relaxed text-zinc-700 dark:border-[#243040] dark:text-[#c5d0dc]">
              {JSON.stringify(result, null, 2)}
            </pre>
          </details>
        </section>
      )}
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-zinc-500 dark:text-[#7a8a9e]">{label}</dt>
      <dd className="mt-1 break-words font-mono text-zinc-900 dark:text-[#e8eef5]">{value}</dd>
    </div>
  );
}
