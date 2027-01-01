"use client";

import { useCallback, useEffect, useState } from "react";
import {
  detectZcashNetwork,
  fetchZecPrice,
  resolveQRCode,
  type ZcashNetwork,
} from "../helper";
import { useWasm } from "../hooks/useWasm";
import { GeneratedConfig } from "../ToolTabs";
import WasmInitStatus from "../WasmInitStatus";
import WidgetButtonTrigger from "./WidgetButtonTrigger";
import { config } from "./config";
import { closedPoolNote, formatZecAmount, isShieldedAddress } from "@/lib/zip321";

const INPUT_CLASS = [
  "w-full bg-zinc-50 dark:bg-[#0f1720] border border-zinc-200 dark:border-[#243040]",
  "focus:border-brand focus:ring-2 focus:ring-brand/15",
  "rounded-xl px-4 py-3.5 text-[15px] font-medium outline-none transition-all duration-200",
  "text-zinc-900 dark:text-white placeholder-zinc-300 dark:placeholder-[#2d3e50]",
].join(" ");

const LABEL_CLASS =
  "block text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-400 dark:text-[#5a6a7e] mb-1.5 ml-1";

const WIDGET_API_BASE_URL = config.env.NEXT_PUBLIC_WIDGET_API_BASE_URL;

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

export default function PaymentRequestWidget() {
  const [theme, setTheme] = useState("light");
  const [loading, setLoading] = useState(false);
  const { wasmMmoduleRef, wasmReady } = useWasm();
  const [currency, setCurrency] = useState("usd");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [priceFeedDataSource, setPriceFeedDataSource] = useState({
    rate: "",
    source: "",
  });

  const [payment, setPayment] = useState<Payment>({
    address: "",
    amount: "",
    label: "",
    validation: {
      status: "idle",
    },
  });

  const [generatedConfig, setGeneratedConfig] = useState<GeneratedConfig>({
    address: "xxxxxxxxxxxxxxxx...",
    amount: 0,
    zecUsdRate: 0,
    label: "",
    apiBase: "",
    theme: "",
    target: config.ZCASH_PAYMENT_WIDGET_TARGET,
    disabled: true,
  });

  /* ── Validate when input changes ── */
  const validateAddr = useCallback(
    (addr: string) => {
      addr = addr.trim();

      if (!addr || !wasmMmoduleRef.current) {
        return Validation.idle();
      }

      try {
        const mod = wasmMmoduleRef.current;

        const validateAddress =
          mod.isZcashAddressValid ?? mod.is_valid_zcash_address;
        const typeFn = mod.getZcashAddressType ?? mod.get_zcash_address_type;

        if (!validateAddress) {
          return Validation.invalid("WASM validation functions missing");
        }

        if (!validateAddress(addr)) {
          return Validation.invalid("Not a valid Zcash address");
        }

        return Validation.valid(
          typeFn ? typeFn(addr) : undefined,
          detectZcashNetwork(addr),
        );
      } catch (err: unknown) {
        return Validation.invalid(
          err instanceof Error ? err.message : "Validation failed",
        );
      }
    },
    [wasmMmoduleRef],
  );

  // Flags
  const isLoading = payment.validation.status === "validating";

  const isAmountValid = (() => {
    if (!payment.amount || parseFloat(payment.amount) <= 0) return false;
    if (currency === "zec") {
      try {
        formatZecAmount(payment.amount);
        return true;
      } catch {
        return false;
      }
    }
    return true;
  })();

  const allValid =
    payment.address !== "" &&
    isAmountValid &&
    payment.validation.status === "valid";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setLoading(true);

    try {
      const res = await fetchZecPrice(
        `${WIDGET_API_BASE_URL}/payment-request-uri/zcash-price-feed`,
        payment.amount,
        currency,
      );

      if (!res.ok) {
        throw new Error("PriceConversion: Price conversion failed!");
      }

      const { data } = await res.json();

      if (!data?.amount) {
        throw new Error("PriceConversion: Invalid price data");
      }

      const qrRes = await resolveQRCode(
        `${WIDGET_API_BASE_URL}/payment-request-uri/qrcode`,
        payment.address,
        data.amount,
        payment.label,
      );

      if (!qrRes.ok) {
        throw new Error("QRCode: QR code generation failed!");
      }

      const qrData = await qrRes.json();

      if (!qrData?.data) {
        throw new Error("QRCode: Invalid QR code data");
      }

      setPriceFeedDataSource({
        rate: data.rate,
        source: data.source,
      });

      setGeneratedConfig({
        theme,
        qrData: qrData.data,
        amount: data.amount,
        zecUsdRate: data.rate,
        label: payment.label,
        address: payment.address,
        disabled: data.amount <= 0,
        apiBase: WIDGET_API_BASE_URL,
        validation: payment.validation,
        target: config.ZCASH_PAYMENT_WIDGET_TARGET,
      });
    } catch (err) {
      console.error("handleSubmit::error:", err);
      setSubmitError("Failed to generate. Check inputs or API connection.");
    } finally {
      setLoading(false);
    }
  };

  const isValid = payment.validation.status === "valid";
  const isShielded = isShieldedAddress(payment.address);

  useEffect(() => {
    if (!payment.address.trim() || !wasmReady) return;

    const timer = setTimeout(() => {
      const result = validateAddr(payment.address);

      setPayment((p) => ({
        ...p,
        validation: result,
      }));
    }, 300); // debounce delay

    return () => clearTimeout(timer);
  }, [payment.address, wasmReady, validateAddr]);

  return (
    <>
      <form onSubmit={handleSubmit} className="w-full space-y-4">
        <div className="space-y-6">
          <div className="rounded space-y-2 border-b border-zinc-100 dark:border-[#1e2d3d]">
            {/* Address */}
            <div
              className={`transition-all duration-300 ease-in-out overflow-hidden`}
            >
              <div className="flex justify-between">
                <label htmlFor="payment-widget-address" className={LABEL_CLASS}>
                  Recipient Address:
                </label>
                {payment.validation.status === "valid" && (
                  <span className={LABEL_CLASS}>
                    {payment.validation.network === "mainnet"
                      ? "🟢 Mainnet"
                      : "🟡 Testnet"}{" "}
                    · {payment.validation.addressType}
                  </span>
                )}
              </div>
              <input
                id="payment-widget-address"
                type="text"
                value={payment.address}
                onChange={(e) => {
                  const nextAddress = e.target.value;
                  setSubmitError(null);
                  setPayment((p) => ({
                    ...p,
                    address: nextAddress,
                    validation: nextAddress.trim()
                      ? Validation.validating()
                      : Validation.idle(),
                  }));
                }}
                placeholder="u1..., utest..., t1..., or tm... address"
                className={INPUT_CLASS}
              />
              {payment.validation.status === "valid" && payment.address && (
                <p className="mt-1.5 ml-1 text-[11px] font-mono text-[#5a6a7e]">
                  {isShielded
                    ? "✦ Shielded tx"
                    : payment.address.startsWith("t")
                      ? "◇ Transparent tx"
                      : ""}
                </p>
              )}

              {payment.validation.status === "valid" && closedPoolNote(payment.address) && (
                <p
                  role="note"
                  className="mt-2 rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 text-[13px] text-amber-700 dark:text-amber-300"
                >
                  {closedPoolNote(payment.address)}
                </p>
              )}

              {payment.validation.status === "invalid" && (
                <div className="mt-2 rounded-xl bg-red-500/5 border border-red-500/15 px-4 py-3">
                  <p className="text-[13px] text-red-400 font-medium">
                    {payment.validation.error}
                  </p>
                </div>
              )}

              {isLoading && (
                <div
                  role="status"
                  className="mt-1.5 rounded-xl bg-zinc-500/5 border border-zinc-500/15 px-4 py-3"
                >
                  <p className="text-[13px] text-zinc-500 dark:text-zinc-400 font-medium">
                    Validating…
                  </p>
                </div>
              )}
            </div>

            {/* Label & Theme */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="payment-widget-label" className={LABEL_CLASS}>
                  Label
                </label>
                <input
                  id="payment-widget-label"
                  disabled={!isValid}
                  type="text"
                  value={payment.label}
                  onChange={(e) => {
                    setPayment((p) => ({
                      ...p,
                      label: e.target.value,
                    }));
                  }}
                  placeholder="Payment objective"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="payment-widget-theme" className={LABEL_CLASS}>
                  Theme
                </label>
                <select
                  id="payment-widget-theme"
                  value={theme}
                  disabled={!isValid || loading}
                  onChange={(e) => setTheme(e.target.value)}
                  className={`${INPUT_CLASS} disabled:text-slate-600`}
                >
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </div>
            </div>

            {/* Amount and Currency Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="payment-widget-amount" className={LABEL_CLASS}>
                  Amount{" "}
                </label>
                <input
                  id="payment-widget-amount"
                  disabled={!isValid}
                  type="number"
                  value={payment.amount}
                  onChange={(e) => {
                    setSubmitError(null);
                    setPayment((p) => ({
                      ...p,
                      amount: e.target.value,
                    }));
                  }}
                  placeholder="0.00"
                  className={INPUT_CLASS}
                  step="any"
                  min="0"
                />
                {currency === "zec" && payment.amount && (() => {
                  try {
                    formatZecAmount(payment.amount);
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
                <label
                  htmlFor="payment-widget-currency"
                  className={LABEL_CLASS}
                >
                  Currency
                </label>
                <select
                  id="payment-widget-currency"
                  value={currency}
                  disabled={!isValid || loading}
                  onChange={(e) => setCurrency(e.target.value)}
                  className={`${INPUT_CLASS} disabled:text-slate-600`}
                >
                  <option value="usd">USD</option>
                  <option value="zec">ZEC</option>
                </select>
              </div>
            </div>
          </div>

          {submitError && (
            <div
              role="alert"
              className="rounded-xl bg-red-500/5 border border-red-500/15 px-4 py-3"
            >
              <p className="text-[13px] text-red-500 font-medium">
                {submitError}
              </p>
            </div>
          )}

          <button
            disabled={loading || !allValid}
            className={`w-full py-3.5 px-6 text-white rounded-xl font-semibold text-widget-dark-bg bg-linear-to-r from-brand to-brand-hover shadow-lg active:scale-[0.98] transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none ${loading ? "cursor-not-allowed" : "cursor-pointer"}`}
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                    fill="none"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                Generating...
              </span>
            ) : (
              "Generate Button"
            )}
          </button>

          <div className="text-slate-400 text-xs min-h-4">
            {priceFeedDataSource.source
              ? `Source: ${priceFeedDataSource.source} - ZEC/USD: $${parseFloat(priceFeedDataSource.rate).toFixed(2)}`
              : ""}
          </div>

          <WasmInitStatus wasmReady={wasmReady} />
        </div>
      </form>

      {!generatedConfig.disabled && (
        <>
          {/* Generator Section */}
          <div className="my-8">
            <WidgetButtonTrigger config={generatedConfig} />
          </div>
        </>
      )}
    </>
  );
}
