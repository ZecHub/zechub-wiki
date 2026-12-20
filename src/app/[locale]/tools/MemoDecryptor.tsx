"use client";

import { useState, type FormEvent } from "react";
import type { MemoDecryptorMessages } from "./tool-messages";

type InputMode = "hex" | "txid";
type Decoder = {
  decryptMemo: (hex: string, key: string) => Promise<{ memo: string; amount: number }>;
  detectKeyType: (key: string) => string;
};

let decoderPromise: Promise<Decoder> | undefined;

function getDecoder() {
  if (!decoderPromise) {
    decoderPromise = import("@cipherscan/zcash-decoder")
      .then(({ ZcashWASM }) => ZcashWASM.init())
      .catch((error: unknown) => {
        decoderPromise = undefined;
        throw error;
      });
  }
  return decoderPromise;
}

const INPUT_CLASS =
  "w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-3 text-sm text-zinc-900 outline-none focus:border-[#F4B728] focus:ring-2 focus:ring-[#F4B728]/15 dark:border-[#243040] dark:bg-[#0f1720] dark:text-white";
const LABEL_CLASS =
  "mb-1.5 ml-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500 dark:text-[#7a8a9e]";
const TXID_RE = /^[0-9a-f]{64}$/i;

export default function MemoDecryptor({
  messages,
  locale,
}: {
  messages: MemoDecryptorMessages;
  locale: string;
}) {
  const [mode, setMode] = useState<InputMode>("txid");
  const [txid, setTxid] = useState("");
  const [rawHex, setRawHex] = useState("");
  const [viewingKey, setViewingKey] = useState("");
  const [memo, setMemo] = useState<string | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decrypt(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMemo(null);
    setAmount(null);

    const key = viewingKey.trim();
    if (!key) {
      setError(messages.errors.missingKey);
      return;
    }
    if (mode === "hex" && rawHex.replace(/\s/g, "").length > 4_000_000) {
      setError(messages.errors.rawHexTooLarge);
      return;
    }
    if (mode === "txid" && !TXID_RE.test(txid.trim())) {
      setError(messages.errors.invalidTxid);
      return;
    }

    setBusy(true);
    try {
      let hex = rawHex;
      if (mode === "txid") {
        const response = await fetch(`/api/zecblock/transaction/${txid.trim()}/raw`, {
          cache: "no-store",
        });
        if (!response.ok) {
          throw new Error(response.status === 404
            ? messages.errors.transactionNotFound
            : messages.errors.transactionFetchFailed);
        }
        const body = await response.json().catch(() => null);
        if (typeof body?.hex !== "string") {
          throw new Error(messages.errors.invalidApiResponse);
        }
        hex = body.hex;
      }

      const decoder = await getDecoder();
      const keyType = decoder.detectKeyType(key);
      if (keyType === "unknown") {
        throw new Error(messages.errors.invalidKey);
      }
      const result = await decoder.decryptMemo(hex.replace(/\s/g, ""), key);
      setMemo(result.memo);
      setAmount(result.amount);
      setViewingKey("");
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "";
      setError(Object.values(messages.errors).includes(message)
        ? message
        : messages.errors.decryptFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={decrypt} className="space-y-5">
      <div className="rounded-xl border border-[#F4B728]/10 bg-[#F4B728]/5 px-4 py-3 text-sm leading-relaxed text-zinc-600 dark:text-[#aab6c4]">
        {messages.privacyNotice}
      </div>

      <fieldset className="space-y-2">
        <legend className={LABEL_CLASS}>{messages.transactionSource}</legend>
        <div className="flex flex-wrap gap-4 text-sm text-zinc-700 dark:text-[#c5d0dc]">
          <label className="flex items-center gap-2">
            <input type="radio" name="memo-source" checked={mode === "txid"} onChange={() => setMode("txid")} />
            {messages.transactionIdSource}
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="memo-source" checked={mode === "hex"} onChange={() => setMode("hex")} />
            {messages.rawHexSource}
          </label>
        </div>
      </fieldset>

      {mode === "txid" ? (
        <div>
          <label className={LABEL_CLASS} htmlFor="memo-txid">{messages.txidLabel}</label>
          <input
            id="memo-txid"
            value={txid}
            onChange={(event) => setTxid(event.target.value)}
            className={`${INPUT_CLASS} font-mono`}
            autoComplete="off"
            spellCheck={false}
            maxLength={64}
          />
        </div>
      ) : (
        <div>
          <label className={LABEL_CLASS} htmlFor="memo-raw-hex">{messages.rawHexLabel}</label>
          <textarea
            id="memo-raw-hex"
            value={rawHex}
            onChange={(event) => setRawHex(event.target.value)}
            className={`${INPUT_CLASS} min-h-32 resize-y font-mono`}
            autoComplete="off"
            spellCheck={false}
            maxLength={4_000_000}
          />
        </div>
      )}

      <div>
        <label className={LABEL_CLASS} htmlFor="memo-viewing-key">{messages.viewingKeyLabel}</label>
        <input
          id="memo-viewing-key"
          type="password"
          value={viewingKey}
          onChange={(event) => setViewingKey(event.target.value)}
          className={INPUT_CLASS}
          autoComplete="off"
          spellCheck={false}
          maxLength={4096}
        />
      </div>

      <button
        type="submit"
        disabled={busy || !viewingKey || (mode === "hex" ? !rawHex.trim() : !txid.trim())}
        className="rounded-xl bg-[#F4B728] px-5 py-3 text-sm font-bold text-[#151e29] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {busy ? messages.submitting : messages.submitButton}
      </button>

      {error && <p role="alert" className="text-sm leading-relaxed text-red-600 dark:text-red-400">{error}</p>}
      {memo !== null && (
        <section aria-label={messages.decryptedMemoLabel} className="space-y-2 rounded-xl border border-[#F4B728]/20 bg-[#F4B728]/5 p-4">
          {amount !== null && amount > 0 && (
            <p className="m-0 text-sm text-zinc-700 dark:text-[#c5d0dc]">
              {messages.amountReceived}: <strong>{amount.toLocaleString(locale)} ZEC</strong>
            </p>
          )}
          <p className="m-0 whitespace-pre-wrap break-words font-mono text-sm leading-relaxed text-zinc-900 dark:text-white">
            {memo || messages.emptyMemo}
          </p>
        </section>
      )}
    </form>
  );
}
