"use client";

import Image from "next/image";
import { QRCodeSVG as QRCode } from "qrcode.react";
import { useEffect, useState } from "react";
import { FiCheck, FiCopy, FiHeart, FiShield } from "react-icons/fi";
import { BsArrowUpRight } from "react-icons/bs";
import PenumbraWalletConnect from "../Penumbra/PenumbraWalletConnect";
import useClipboardFeedback from "@/hooks/useClipboardFeedback";

type Token = "zcash" | "penumbra" | "ycash" | "namada" | "dash";

const addresses: Record<Token, string> = {
  zcash: "u1rl2zw85dmjc8m4dmqvtstcyvdjn23n0ad53u5533c97affg9jq208du0vf787vfx4vkd6cd0ma4pxkkuc6xe6ue4dlgjvn9dhzacgk9peejwxdn0ksw3v3yf0dy47znruqftfqgf6xpuelle29g2qxquudxsnnen3dvdx8az6w3tggalc4pla3n4jcs8vf4h29ach3zd8enxulush89",
  ycash: "ys1t2e77wawylp8zky7wq3gzky2j4w6rpgd8632vmvqqj370thgpls8t973qutj4gn5wsc3qmcy56y",
  namada: "znam1qp9v3gvs6dx576wx938kns0xx5ancxgv7z8athjq3gp7qp4uxk9qzdqdwqycpkyp0emtlsg9wlzzr",
  penumbra: "penumbra1jy08usn0vmp05amty8d74c3xt5kv4dg36snzql9ndp2xefmvk3fwmrzytrfdpvxduaak8t76gsdggtgtscd26tknjnkwkxh8us3pprjv0nknmkqmx9h4xermdsw3dl7ev36sx7",
  dash: "dash1zqe06svxpmrnegzd20htgqa0gxkcurhdg8u4r3vxpxyhuyzjx7lq4nap9vzm7wcf5ndv6pqcegyh5",
};

const assets: Record<Token, { label: string; logo: string; artwork: string; symbol: string }> = {
  zcash: { label: "Zcash", logo: "/zcash-logo.png", artwork: "/donation-isometric/i4_zcash_-_isometric.png", symbol: "ZEC" },
  ycash: { label: "Ycash", logo: "/ycash-logo.png", artwork: "/donation-isometric/i3_Ycash_-_Isometric.png", symbol: "YEC" },
  namada: { label: "Namada", logo: "/namada-logo.png", artwork: "/donation-isometric/i2_Namada_-_Isometric.png", symbol: "NAM" },
  penumbra: { label: "Penumbra", logo: "/penumbra-logo.png", artwork: "/donation-isometric/i1_Penumbra_-_Isometric.png", symbol: "UM" },
  dash: { label: "Dash", logo: "/dash-logo.png", artwork: "/donation-isometric/i5_Dash_-_Isometric.png", symbol: "DASH" },
};

const DonationComp = () => {
  const [selectedCurrency, setSelectedCurrency] = useState<Token>("zcash");
  const [imgFade, setImgFade] = useState(false);
  const [isPenumbraVisible, setIsPenumbraVisible] = useState(false);
  const address = addresses[selectedCurrency];
  const asset = assets[selectedCurrency];
  const { copy, status, isCopying, reset } = useClipboardFeedback(address);

  useEffect(() => {
    setIsPenumbraVisible(selectedCurrency === "penumbra");
  }, [selectedCurrency]);

  const selectCurrency = (token: Token) => {
    if (token === selectedCurrency) return;
    reset();
    setImgFade(true);
    window.setTimeout(() => {
      setSelectedCurrency(token);
      setImgFade(false);
    }, 400);
  };

  return (
    <section className="relative isolate mx-auto w-full max-w-6xl overflow-hidden px-4 pb-16 pt-4 sm:px-6 lg:px-8">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-72 w-[38rem] -translate-x-1/2 rounded-full bg-brand/10 blur-3xl" />

      <div className="mx-auto mb-8 max-w-3xl text-center sm:mb-10">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-brand dark:text-brand-soft">
          <FiHeart aria-hidden="true" className="h-3.5 w-3.5" />
          Community-funded education
        </div>
        <h2 className="text-balance text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-5xl">Keep private knowledge open.</h2>
        <p className="mx-auto mt-4 max-w-2xl text-pretty text-base leading-7 text-slate-600 dark:text-slate-300 sm:text-lg">Your support keeps ZecHub independent, accessible, and useful to anyone learning about Zcash and privacy technology.</p>
      </div>

      <div className="grid overflow-hidden rounded-[2rem] border border-brand/20 bg-white/80 shadow-[0_24px_80px_-32px_rgba(6,25,47,0.45)] backdrop-blur dark:bg-slate-950/70 lg:grid-cols-[0.82fr_1.18fr]">
        <aside className="relative hidden min-h-[620px] overflow-hidden bg-[color:var(--color-surface)] p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <div aria-hidden="true" className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand/25 blur-3xl" />
          <div aria-hidden="true" className="absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-[#f4b728]/10 blur-3xl" />
          <div className="relative">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-[#f4b728] shadow-lg shadow-black/10"><FiShield aria-hidden="true" className="h-6 w-6" /></div>
            <h3 className="mt-8 max-w-xs text-3xl font-bold leading-tight">Built for the people building a more private internet.</h3>
            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-300">ZecHub is a public-good resource. Every contribution helps us document the ecosystem, support new learners, and amplify community work.</p>
          </div>
          <div className="relative"><div className="mb-5 h-px w-full bg-white/15" /><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#f4b728]">No account required</p><p className="mt-2 text-sm text-slate-300">Send any amount directly from your wallet.</p></div>
        </aside>

        <div className="p-5 sm:p-8 lg:p-10">
          <div className="mb-7 flex items-start justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand dark:text-brand-soft">Choose a network</p><h3 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">Make a contribution</h3></div>
            <div className="hidden rounded-xl border border-brand/20 bg-brand/5 px-3 py-2 text-right sm:block"><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand dark:text-brand-soft">Selected</p><p className="mt-0.5 text-sm font-semibold text-slate-800 dark:text-slate-100">{asset.symbol}</p></div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {(Object.keys(assets) as Token[]).map((token) => {
              const item = assets[token];
              const active = token === selectedCurrency;
              return <button key={token} type="button" onClick={() => selectCurrency(token)} aria-pressed={active} className={`group flex min-h-[74px] flex-col items-center justify-center gap-2 rounded-2xl border px-2 py-3 text-center text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950 ${active ? "border-brand bg-brand/10 text-brand shadow-sm dark:text-brand-soft" : "border-slate-200 bg-slate-50/70 text-slate-600 hover:border-brand/40 hover:bg-brand/5 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300 dark:hover:border-brand/40"}`}><Image src={item.logo} alt="" width={26} height={26} className={`h-6 w-6 object-contain transition-transform group-hover:scale-110 ${active ? "scale-110" : ""}`} /><span>{item.label}</span></button>;
            })}
          </div>

          <div className="mt-8 grid gap-7 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:items-center">
            <div className="flex justify-center rounded-3xl border border-brand/15 bg-brand/[0.04] p-6 dark:bg-brand/[0.08]"><div className={`transition-opacity duration-300 ${imgFade ? "opacity-0" : "opacity-100"}`}><Image src={asset.artwork} alt="" width={210} height={210} className="h-44 w-44 object-contain sm:h-52 sm:w-52" priority /></div></div>

            <div className="min-w-0">
              <div className="mb-4 flex items-center gap-2"><div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-on-brand"><FiShield aria-hidden="true" className="h-4 w-4" /></div><div><p className="text-sm font-bold text-slate-950 dark:text-white">{asset.label} donation address</p><p className="text-xs text-slate-500 dark:text-slate-400">Scan or copy to send {asset.symbol}</p></div></div>
              <div className="flex justify-center rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10"><QRCode value={address} size={190} level="M" includeMargin bgColor="#ffffff" fgColor="#06192F" data-testid="donation-qr" /></div>
              <div className="mt-4 flex items-stretch gap-2"><div className="min-w-0 flex-1 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 dark:border-white/10 dark:bg-white/[0.04]">{status === "error" ? <textarea aria-label="Donation address" readOnly value={address} rows={4} onFocus={(event) => event.currentTarget.select()} className="block w-full resize-none bg-transparent font-mono text-xs leading-5 text-slate-700 outline-none dark:text-slate-200" /> : <p className="break-all font-mono text-xs leading-5 text-slate-700 dark:text-slate-200">{address}</p>}</div><button type="button" onClick={copy} disabled={!address || isCopying || imgFade} className="flex w-12 shrink-0 items-center justify-center rounded-xl bg-brand text-on-brand shadow-sm transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950" title="Copy address" aria-label="Copy address">{status === "copied" ? <FiCheck aria-hidden="true" className="h-5 w-5" /> : <FiCopy aria-hidden="true" className="h-5 w-5" />}</button></div>
              <p role="status" aria-live="polite" className="min-h-5 pt-2 text-center text-xs text-slate-500 dark:text-slate-400">{isCopying ? "Copying…" : status === "copied" ? "Copied to clipboard" : status === "error" ? "Could not copy. Select the address to copy manually." : ""}</p>
            </div>
          </div>

          {isPenumbraVisible && <div className="mt-7 rounded-2xl border border-brand/20 bg-brand/5 p-4 dark:bg-brand/10"><PenumbraWalletConnect /></div>}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400"><span className="inline-flex items-center gap-1.5"><FiShield aria-hidden="true" className="text-brand" /> Shielded-first giving</span><a href="https://zechub.wiki" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand no-underline hover:underline dark:text-brand-soft">Learn about ZecHub <BsArrowUpRight aria-hidden="true" /></a></div>
        </div>
      </div>
    </section>
  );
};

export default DonationComp;
