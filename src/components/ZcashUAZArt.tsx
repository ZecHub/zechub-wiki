"use client";

import { QRCodeSVG as QRCode } from "qrcode.react";
import { FiCheck, FiCopy, FiShield } from "react-icons/fi";
import useClipboardFeedback from "@/hooks/useClipboardFeedback";

const ua = "u1rl2zw85dmjc8m4dmqvtstcyvdjn23n0ad53u5533c97affg9jq208du0vf787vfx4vkd6cd0ma4pxkkuc6xe6ue4dlgjvn9dhzacgk9peejwxdn0ksw3v3yf0dy47znruqftfqgf6xpuelle29g2qxquudxsnnen3dvdx8az6w3tggalc4pla3n4jcs8vf4h29ach3zd8enxulush89";

const zArt = `   u1rl2zw85dmjc8m4dmqvtstcyvdjn23n0ad53u
   5533c97affg9jq208du0vf787vfx4vkd6cd0ma
                                    4pxk
                                  kuc6
                                xe6u
                              e4dl
                            gjvn
                          9dhz
                        acgk
                      9pee
                    jwxd
                  n0ks
                w3v3
              yf0d
            y47z
          nruq
        ftfq
      gf6xpuelle29g2qxquudxsnnen3dvdx8az6w3t
      ggalc4pla3n4jcs8vf4h29ach3zd8enxulush89`;

export default function ZcashUAZArt() {
  const { copy, status, isCopying } = useClipboardFeedback(ua);

  return (
    <section className="mx-auto w-full max-w-4xl px-4 pb-16 pt-4 sm:px-6">
      <div className="mx-auto mb-8 max-w-2xl text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#f4b728]/30 bg-[#f4b728]/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#b77d00] dark:text-[#f4cf75]"><FiShield aria-hidden="true" className="h-3.5 w-3.5" /> Shielded by default</div>
        <h2 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-5xl">Give with a Zcash Unified Address.</h2>
        <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-slate-600 dark:text-slate-300">Send support directly to ZecHub using a shielded address designed to protect your financial privacy.</p>
      </div>

      <div className="overflow-hidden rounded-[2rem] border border-[#f4b728]/35 bg-[color:var(--color-surface)] shadow-[0_24px_80px_-30px_rgba(244,183,40,0.45)]">
        <div className="grid items-center gap-8 p-5 sm:p-8 md:grid-cols-[0.9fr_1.1fr] md:p-10">
          <div className="flex justify-center rounded-3xl border border-[#f4b728]/20 bg-black/20 p-5">
            <QRCode value={ua} size={250} level="H" fgColor="#f4b728" bgColor="#06192F" className="h-auto max-w-full rounded-2xl border-4 border-[#f4b728]/70 p-3" data-testid="donation-qr" />
          </div>
          <div className="text-white">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#f4b728]">Zcash Unified Address</p>
            <h3 className="mt-3 text-2xl font-bold leading-tight sm:text-3xl">One address. Strong privacy.</h3>
            <p className="mt-3 text-sm leading-6 text-slate-300">Scan the QR code with your wallet, or copy the full address below. No account or form is required.</p>
            <pre className="mt-6 max-h-40 overflow-auto rounded-2xl border border-white/10 bg-black/25 p-4 font-mono text-[11px] leading-[1.08] text-[#f4b728]" aria-label="Zcash address art">{zArt}</pre>
            <button type="button" onClick={copy} disabled={isCopying} className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#f4b728] px-5 py-3 text-sm font-bold text-[#06192F] shadow-lg shadow-[#f4b728]/15 transition hover:bg-[#f7c956] disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b728] focus-visible:ring-offset-2 focus-visible:ring-offset-[#06192F]" aria-label="Copy Full Unified Address">
              {status === "copied" ? <FiCheck aria-hidden="true" className="h-5 w-5" /> : <FiCopy aria-hidden="true" className="h-5 w-5" />}
              {isCopying ? "Copying…" : status === "copied" ? "Copied!" : "Copy Full Unified Address"}
            </button>
            <p role="status" aria-live="polite" className="min-h-5 pt-3 text-center text-xs text-slate-300">{isCopying ? "Copying…" : status === "copied" ? "Copied to clipboard" : status === "error" ? "Could not copy. Select and copy the address manually." : ""}</p>
            {status === "error" && <label className="mt-3 block text-xs font-semibold text-slate-200">Full unified address<textarea readOnly value={ua} rows={5} onFocus={(event) => event.currentTarget.select()} aria-label="Full unified address" className="mt-2 block w-full rounded-xl border border-white/15 bg-black/25 p-3 font-mono text-xs leading-5 text-white outline-none" /></label>}
          </div>
        </div>
      </div>
    </section>
  );
}
