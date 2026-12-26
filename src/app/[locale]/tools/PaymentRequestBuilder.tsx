"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import { detectZcashNetwork, type ZcashNetwork, validateZcashAddress } from "./helper";
import { useWasm } from "./hooks/useWasm";
import WasmInitStatus from "./WasmInitStatus";
import GetPaid from "./GetPaid";
import PaymentQRCode from "./PaymentQRCode";
import {
  buildZip321Uri,
  formatZecAmount,
  closedPoolNote,
  isShieldedAddress,
  isTransparentAddress,
  validateZip321Payment,
  MAX_MEMO_BYTES,
} from "@/lib/zip321";

const INPUT_CLASS = [
  "w-full bg-zinc-50 dark:bg-[#0f1720] border border-zinc-200 dark:border-[#243040]",
  "focus:border-brand focus:ring-2 focus:ring-brand/15",
  "rounded-xl px-4 py-3.5 text-[15px] font-medium outline-none transition-all duration-200",
  "text-zinc-900 dark:text-white placeholder-zinc-300 dark:placeholder-[#2d3e50]",
].join(" ");

const LABEL_CLASS =
  "block text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-400 dark:text-[#5a6a7e] mb-1.5 ml-1";

// State type
type ValidationState =
  | { status: "idle" }
  | { status: "validating" }
  | { status: "valid"; addressType?: string; network: ZcashNetwork }
  | { status: "invalid"; error: string };

type Payment = {
  address: string;
  amount: string;
  label: string;
  message: string;
  memo: string;
  validation: ValidationState;
};

const Validation = {
  idle(): ValidationState {
    return { status: "idle" };
  },
  validating(): ValidationState {
    return { status: "validating" };
  },
  invalid(error: string): ValidationState {
    return { status: "invalid", error };
  },
  valid(addressType?: string, network?: ZcashNetwork): ValidationState {
    return { status: "valid", addressType, network: network! };
  },
};

export default function PaymentRequestBuilder() {
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"advanced" | "get-paid">(() =>
    searchParams?.get("tool") === "get-paid" ? "get-paid" : "advanced",
  );
  const [copied, setCopied] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const fieldId = useId();

  const [payments, setPayments] = useState<Payment[]>([
    {
      address: "",
      amount: "",
      label: "",
      message: "",
      memo: "",
      validation: { status: "idle" },
    },
  ]);

  const { wasmError, wasmModule, wasmMmoduleRef, wasmReady } = useWasm();

  const [loading, setLoading] = useState(false);
  const [validation, setValidation] = useState<ValidationState>({
    status: "idle",
  });

  /* ── Validate when input changes ── */
  const validateAddr = useCallback(
    (addr: string) => {
      addr = addr.trim();

      if (!addr || !wasmMmoduleRef.current) {
        return Validation.idle();
      }

      setLoading(true);
      try {
        const mod = wasmMmoduleRef.current;
        const result = validateZcashAddress(addr, mod);
        if (!result.valid) return Validation.invalid(result.error ?? "Validation failed");
        return Validation.valid(result.addressType, detectZcashNetwork(addr));
      } catch (err: unknown) {
        return Validation.invalid(
          err instanceof Error ? err.message : "Validation failed",
        );
      } finally {
        setLoading(false);
      }
    },
    [wasmMmoduleRef],
  );

  // debounce validation per row
  useEffect(() => {
    if (!wasmReady) return;

    const addresses = payments.map((p) => p.address.trim());

    const timers = addresses.map((addr, i) =>
      setTimeout(() => {
        setPayments((prev) => {
          if (prev[i].address.trim() !== addr) return prev;

          const next = [...prev];
          const nextValidation = validateAddr(addr);

          if (
            JSON.stringify(next[i].validation) ===
            JSON.stringify(nextValidation)
          ) {
            return prev;
          }

          next[i] = {
            ...next[i],
            validation: nextValidation,
          };

          return next;
        });
      }, 200),
    );

    return () => timers.forEach(clearTimeout);
  }, [payments, wasmReady, validateAddr]);

  // Flags
  const isLoading = validation.status === "validating";

  const allValid =
    payments.length > 0 &&
    payments.every((p) => {
      if (p.validation.status !== "valid") return false;
      const v = validateZip321Payment({
        address: p.address,
        amount: p.amount || undefined,
        memo: p.memo || undefined,
        label: p.label || undefined,
        message: p.message || undefined,
      });
      return v.valid;
    });

  const uri = useMemo(() => {
    if (!allValid) return null;

    try {
      return buildZip321Uri(
        payments.map((p) => ({
          address: p.address,
          amount: p.amount || undefined,
          label: p.label || undefined,
          message: p.message || undefined,
          memo: p.memo || undefined,
        })),
      );
    } catch {
      return null;
    }
  }, [payments, allValid]);

  const deferredURI = useDeferredValue(uri);

  const copyURI = () => {
    if (!uri) return;

    navigator.clipboard.writeText(uri).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const updatePayment = (i: number, field: keyof Payment, value: string) => {
    setPayments((prev) => {
      const next = [...prev];
      next[i] = { ...next[i], [field]: value };
      return next;
    });
  };

  const addPayment = () => {
    setPayments((p) => {
      const next = [
        ...p,
        {
          address: "",
          amount: "",
          label: "",
          message: "",
          memo: "",
          validation: { status: "idle" },
        },
      ];

      const newIndex = next.length - 1;
      setActiveIndex(newIndex);

      // smoother UX: slight delay ensures DOM is ready before scroll
      setTimeout(() => {
        const el = itemRefs.current[newIndex];
        el?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 50);

      return next as any;
    });
  };

  const removePayment = (i: number) => {
    setPayments((prev) => {
      const next = prev.filter((_, idx) => idx !== i);
      // set active to last item (or 0 if empty safety)
      const newIndex = next.length > 0 ? next.length - 1 : 0;
      setActiveIndex(newIndex);

      return next;
    });
  };

  return (
    <div className="w-full space-y-4">
      <div
        role="group"
        aria-label="Payment request mode"
        className="inline-flex rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-[#243040] dark:bg-[#0f1720]"
      >
        {(
          [
            ["advanced", "Advanced"],
            ["get-paid", "Get Paid"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => setMode(id)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              mode === id
                ? "bg-zinc-900 text-white dark:bg-[#e8edf3] dark:text-zinc-900"
                : "text-zinc-500 hover:text-zinc-800 dark:text-[#7a8a9e] dark:hover:text-[#e8edf3]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "get-paid" ? (
        <GetPaid
          wasmError={wasmError}
          wasmModule={wasmModule}
          wasmReady={wasmReady}
        />
      ) : (
      <div className="space-y-6">
        {payments.map((p, i) => {
          // refs array is sized in an effect
          const isActive = i === activeIndex;
          const v = p.validation;

          const isValid = p.validation.status === "valid";
          const isShielded = isShieldedAddress(p.address);
          const id = `${fieldId}-${i}`;

          return (
            <div
              key={i}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              className="rounded space-y-2 border-b border-zinc-100 dark:border-[#1e2d3d]"
            >
              {payments.length > 1 && (
                <div
                  onClick={() => setActiveIndex(i)}
                  className="flex justify-between items-center cursor-pointer dark:bg-slate-600 p-2.5 mb-4"
                >
                  <div
                    className={`text-xs font-mono block text-[11px] font-semibold uppercase tracking-widest text-zinc-400 dark:text-slate-400`}
                  >
                    {p.address
                      ? `${p.address.slice(0, 12)}...`
                      : `Recipient ${i + 1}`}
                  </div>

                  <div className="text-xs">
                    {v.status === "valid" && "✓"}
                    {v.status === "invalid" && "⚠"}
                    {v.status === "validating" && "..."}
                  </div>
                </div>
              )}

              {isActive && (
                <>
                  {/* Address */}
                  <div
                    className={`transition-all duration-300 ease-in-out overflow-hidden ${isActive ? "max-h-175 opacity-100" : "max-h-0 opacity-0"}`}
                  >
                    <div className="flex justify-between">
                      <label htmlFor={`${id}-address`} className={LABEL_CLASS}>Recipient Address:</label>
                      {p.validation.status === "valid" && (
                        <span className={LABEL_CLASS}>
                          {p.validation.network === "mainnet"
                            ? "🟢 Mainnet"
                            : "🟡 Testnet"}{" "}
                          · {p.validation.addressType}
                        </span>
                      )}
                    </div>
                    <input
                      id={`${id}-address`}
                      type="text"
                      value={p.address}
                      onChange={(e) =>
                        updatePayment(i, "address", e.target.value)
                      }
                      placeholder="u1..., utest..., t1..., or tm... address"
                      aria-invalid={p.validation.status === "invalid" || undefined}
                      aria-describedby={
                        p.validation.status === "invalid"
                          ? `${id}-address-error`
                          : undefined
                      }
                      className={INPUT_CLASS}
                    />
                    {p.validation.status === "valid" && p.address && (
                      <p className="mt-1.5 ml-1 text-[11px] font-mono text-[#5a6a7e]">
                        {isShielded
                          ? "✦ Shielded — encrypted memo enabled"
                          : p.address.startsWith("t")
                            ? "◇ Transparent address"
                            : ""}
                      </p>
                    )}

                    {p.validation.status === "valid" && closedPoolNote(p.address) && (
                      <p
                        role="note"
                        className="mt-2 rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 text-[13px] text-amber-700 dark:text-amber-300"
                      >
                        {closedPoolNote(p.address)}
                      </p>
                    )}

                    {p.validation.status === "invalid" && (
                      <div className="mt-2 rounded-xl bg-red-500/5 border border-red-500/15 px-4 py-3">
                        <p
                          id={`${id}-address-error`}
                          role="alert"
                          className="text-[13px] text-red-400 font-medium"
                        >
                          {p.validation.error}
                        </p>
                      </div>
                    )}

                    {isLoading && (
                      <div className="mt-1.5 rounded-xl bg-red-500/5 border border-red-500/15 px-4 py-3">
                        <p className="text-[13px] text-red-500 font-medium">
                          Validating…
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Amount + Label */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor={`${id}-amount`} className={LABEL_CLASS}>Amount (ZEC)</label>
                      <input
                        id={`${id}-amount`}
                        disabled={!isValid}
                        type="number"
                        value={p.amount}
                        onChange={(e) =>
                          updatePayment(i, "amount", e.target.value)
                        }
                        placeholder="0.00"
                        className={INPUT_CLASS}
                        step="any"
                        min="0"
                      />
                      {p.amount && (() => {
                        try {
                          formatZecAmount(p.amount);
                          return null;
                        } catch (err) {
                          return (
                            <p className="mt-1 ml-1 text-[11px] text-red-500 font-medium">
                              {err instanceof Error ? err.message : "Invalid amount"}
                            </p>
                          );
                        }
                      })()}
                    </div>
                    <div>
                      <label htmlFor={`${id}-label`} className={LABEL_CLASS}>Label</label>
                      <input
                        id={`${id}-label`}
                        disabled={!isValid}
                        type="text"
                        value={p.label}
                        onChange={(e) =>
                          updatePayment(i, "label", e.target.value)
                        }
                        placeholder="Recipient name"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  {/* Message */}
                  <div>
                    <label htmlFor={`${id}-message`} className={LABEL_CLASS}>Message (public note)</label>
                    <input
                      id={`${id}-message`}
                      disabled={!isValid}
                      type="text"
                      value={p.message}
                      onChange={(e) =>
                        updatePayment(i, "message", e.target.value)
                      }
                      placeholder="What's this payment for?"
                      className={INPUT_CLASS}
                    />
                  </div>

                  {/* Memo — shielded only */}
                  {isShielded ? (
                    <div>
                      <div className="flex justify-between items-center mb-1.5 ml-1">
                        <label
                          htmlFor={`${id}-memo`}
                          className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-400 dark:text-[#5a6a7e]"
                        >
                          Encrypted Memo
                        </label>
                        <span
                          className={`text-[10px] font-mono ${
                            new TextEncoder().encode(p.memo || "").length >
                            MAX_MEMO_BYTES
                              ? "text-red-500 font-bold"
                              : "text-zinc-400 dark:text-[#5a6a7e]"
                          }`}
                        >
                          {new TextEncoder().encode(p.memo || "").length}/
                          {MAX_MEMO_BYTES} bytes
                        </span>
                      </div>
                      <textarea
                        id={`${id}-memo`}
                        disabled={!isValid}
                        value={p.memo}
                        onChange={(e) =>
                          updatePayment(i, "memo", e.target.value)
                        }
                        placeholder="Private memo — only the recipient reads this"
                        rows={3}
                        className={`${INPUT_CLASS} resize-y font-mono text-sm min-h-[72px]`}
                      />
                      {new TextEncoder().encode(p.memo || "").length >
                        MAX_MEMO_BYTES && (
                        <p className="mt-1 ml-1 text-[11px] text-red-500 font-medium">
                          Memo exceeds maximum 512-byte limit (ZIP 321).
                        </p>
                      )}
                      <p className="mt-1 ml-1 text-[10px] font-mono text-[#3d4e60]">
                        Encoded as base64url per ZIP-321
                      </p>
                    </div>
                  ) : p.address && isTransparentAddress(p.address) && p.memo ? (
                    <div className="mt-2 rounded-xl bg-amber-500/10 border border-amber-500/20 px-4 py-3">
                      <p className="text-[13px] text-amber-500 font-medium">
                        Memos are not supported for transparent addresses in ZIP 321.
                      </p>
                    </div>
                  ) : null}

                  {payments.length > 1 && (
                    <div className="my-4">
                      <button
                        onClick={() => removePayment(i)}
                        className="text-red-500 text-xs cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
        <div>
          {/* Add multiple recipients */}
          <button
            onClick={addPayment}
            className="text-sm underline cursor-pointer"
          >
            + Add recipient
          </button>
        </div>

        {/* Generated URI */}
        <div>
          <label className={LABEL_CLASS}>Generated URI</label>
          <div
            className={`relative rounded-xl px-4 py-3.5 font-mono text-[13px] leading-relaxed break-all min-h-[48px] transition-all duration-300 ${
              uri
                ? "bg-brand/5 border border-brand/20 text-brand dark:text-brand-soft"
                : "border border-dashed border-zinc-200 dark:border-[#243040] text-zinc-400 dark:text-[#3d4e60]"
            }`}
          >
            {uri || "Enter an address to generate a payment URI..."}
            {uri && (
              <span className="absolute top-1.5 right-3 text-[9px] font-bold uppercase tracking-wider bg-brand/15 text-brand dark:text-brand-soft px-2 py-0.5 rounded">
                ZIP-321
              </span>
            )}
          </div>
        </div>

        {/* QR */}
        {deferredURI && (
          <div className="flex justify-center pt-1">
            <div className="p-4 bg-white rounded-2xl shadow-xl shadow-black/10 dark:shadow-brand/5 border border-zinc-100 dark:border-[#243040]">
              <PaymentQRCode value={deferredURI} />
            </div>
          </div>
        )}

        {/* Copy button */}
        <button
          onClick={copyURI}
          disabled={!allValid}
          className={`w-full py-3.5 rounded-xl text-sm font-bold tracking-wide transition-all duration-200 active:scale-[0.98] ${
            uri
              ? "bg-gradient-to-r from-brand to-brand-hover text-white hover:shadow-lg hover:shadow-brand/15 hover:-translate-y-0.5 cursor-pointer"
              : "bg-zinc-100 dark:bg-[#0f1720] border border-zinc-200 dark:border-[#243040] text-zinc-400 dark:text-[#3d4e60] cursor-not-allowed"
          }`}
        >
          {copied
            ? "✓ Copied to clipboard!"
            : uri
              ? "Copy Payment URI"
              : "Enter an address to continue"}
        </button>

        <WasmInitStatus wasmReady={wasmReady} />
      </div>
      )}
    </div>
  );
}
